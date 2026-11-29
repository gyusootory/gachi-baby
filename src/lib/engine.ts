import type { Child, EventSeed, Phase, ResolvedEvent, Status } from '../types';
import { diffDays, resolve } from './date';

export function getStatus(fromISO: string, toISO: string, today: string, done: boolean): Status {
  if (done) return 'done';
  if (today < fromISO) return 'upcoming';
  if (today <= toISO) return diffDays(today, toISO) <= 7 ? 'closing' : 'open';
  return 'overdue';
}

function urgencyScore(daysLeft: number): number {
  if (daysLeft < 0) return 120;
  if (daysLeft === 0) return 100;
  if (daysLeft <= 7) return 70;
  if (daysLeft <= 30) return 40;
  return 10;
}

/** 0.4*urgency + 0.25*money + 0.25*irreversible + 0.1*dependency */
export function scoreEvent(seed: EventSeed, daysLeft: number): number {
  const urgency = urgencyScore(daysLeft);
  const krw = seed.amount?.krw ?? 0;
  const money = krw >= 1_000_000 ? 100 : krw >= 100_000 ? 60 : krw > 0 ? 30 : 0;
  const irreversible = seed.hardDeadline ? 100 : 30;
  const depN = seed.dependsOn?.length ?? 0;
  const dependency = depN >= 3 ? 50 : depN > 0 ? 20 : 0;
  return 0.4 * urgency + 0.25 * money + 0.25 * irreversible + 0.1 * dependency;
}

export function resolveEvent(
  seed: EventSeed,
  child: Child,
  today: string,
  checks: Record<string, number>
): ResolvedEvent {
  const fromISO = resolve(seed.window.from, child.birthDate);
  const toISO = resolve(seed.window.to, child.birthDate);
  const hardISO = seed.hardDeadline ? resolve(seed.hardDeadline, child.birthDate) : undefined;
  const done = Boolean(checks[seed.id]);
  const status = getStatus(fromISO, toISO, today, done);
  const daysLeft = diffDays(today, toISO);
  return {
    ...seed,
    fromISO,
    toISO,
    hardISO,
    status,
    daysLeft,
    score: scoreEvent(seed, daysLeft),
    done,
  };
}

export function resolveAll(
  seeds: EventSeed[],
  child: Child,
  today: string,
  checks: Record<string, number>
): ResolvedEvent[] {
  return seeds.map((s) => resolveEvent(s, child, today, checks));
}

/**
 * 타임라인 3구분의 단일 판정 함수.
 * 홈의 '놓친 마감'(missedDeadlines)도 이 함수를 그대로 쓰므로 수치가 어긋날 수 없다.
 */
export function phaseOf(e: ResolvedEvent): Phase {
  if (e.done) return 'done';
  return e.status === 'overdue' ? 'missed' : 'planned';
}

export const PHASE_ORDER: Phase[] = ['planned', 'missed', 'done'];

export function phaseCounts(events: ResolvedEvent[]): Record<Phase, number> {
  const counts: Record<Phase, number> = { planned: 0, missed: 0, done: 0 };
  for (const e of events) counts[phaseOf(e)] += 1;
  return counts;
}

export function filterByPhase(events: ResolvedEvent[], phase: Phase | 'all'): ResolvedEvent[] {
  if (phase === 'all') return events;
  return events.filter((e) => phaseOf(e) === phase);
}

/**
 * 지금 당장 할 일 후보 전체 순서: 지금 할 수 있는 일(진행 중·마감 임박) 먼저,
 * 그다음 가까운 예정. 지난 일은 '놓친 마감'에서 따로 보여준다.
 */
export function rankNow(events: ResolvedEvent[]): ResolvedEvent[] {
  const active = events.filter((e) => !e.done && (e.status === 'open' || e.status === 'closing'));
  const upcoming = events
    .filter((e) => !e.done && e.status === 'upcoming')
    .sort((a, b) => a.fromISO.localeCompare(b.fromISO));
  return [...active.sort(compareRank), ...upcoming];
}

/** Top3 (위젯 미리보기 등) */
export function topThree(events: ResolvedEvent[]): ResolvedEvent[] {
  return rankNow(events).slice(0, 3);
}

/** 이번 주 마감: 오늘 기준 7일 안에 끝나는, 아직 안 한 일 */
export function closingSoon(events: ResolvedEvent[]): ResolvedEvent[] {
  return events
    .filter((e) => !e.done && e.status === 'closing')
    .sort((a, b) => a.toISO.localeCompare(b.toISO));
}

/** 받을 돈: 아직 기한이 지나지 않은, 금액이 확인된 지원금 */
export function moneyItems(events: ResolvedEvent[]): ResolvedEvent[] {
  return events
    .filter((e) => !e.done && e.status !== 'overdue' && (e.amount?.krw ?? 0) > 0)
    .sort((a, b) => a.toISO.localeCompare(b.toISO));
}

export function compareRank(a: ResolvedEvent, b: ResolvedEvent): number {
  if (b.score !== a.score) return b.score - a.score;
  const ah = a.hardDeadline ? 1 : 0;
  const bh = b.hardDeadline ? 1 : 0;
  if (bh !== ah) return bh - ah;
  if (a.toISO !== b.toISO) return a.toISO.localeCompare(b.toISO);
  return a.priority - b.priority;
}

/** 놓친 마감: 기한이 지났고 완료하지 않은 일 */
export function missedDeadlines(events: ResolvedEvent[]): ResolvedEvent[] {
  return events
    .filter((e) => phaseOf(e) === 'missed')
    .sort((a, b) => {
      const ah = a.hardDeadline ? 1 : 0;
      const bh = b.hardDeadline ? 1 : 0;
      if (bh !== ah) return bh - ah;
      return b.toISO.localeCompare(a.toISO);
    });
}

/** 다음 30일 안에 시작하는 일 */
export function nextUpcoming(events: ResolvedEvent[], today: string): ResolvedEvent[] {
  return events
    .filter((e) => !e.done && e.status === 'upcoming' && diffDays(today, e.fromISO) <= 31)
    .sort((a, b) => a.fromISO.localeCompare(b.fromISO));
}

export function moneySoon(events: ResolvedEvent[]): number {
  return moneyItems(events).reduce((sum, e) => sum + (e.amount?.krw ?? 0), 0);
}

/** 카드에 보여줄 한 줄 이유 */
export function whyNow(e: ResolvedEvent): string {
  if (e.note) {
    const first = e.note.split(/(?<=[.!?])\s/)[0];
    if (first && first.length <= 78) return first;
    if (first) return first.slice(0, 76) + '…';
  }
  if (e.status === 'overdue') return e.hardDeadline ? '기한이 지나 되돌릴 수 없어요.' : '기간이 지났어요. 공식 링크를 확인하세요.';
  if (e.status === 'closing') return '마감이 일주일 안으로 다가왔어요.';
  if (e.status === 'open') return '지금 처리할 수 있는 일이에요.';
  return '곧 시작되는 일이에요.';
}

/** 타임라인 월 그룹 (from 기준 생후 개월) */
export function monthGroups(events: ResolvedEvent[], birthDate: string): Map<number, ResolvedEvent[]> {
  const map = new Map<number, ResolvedEvent[]>();
  for (const e of events) {
    const months = ageMonthsOf(e.fromISO, birthDate);
    const key = Math.max(0, months);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(e);
  }
  return map;
}

function ageMonthsOf(iso: string, birthISO: string): number {
  const [by, bm, bd] = birthISO.split('-').map(Number);
  const [y, m, d] = iso.split('-').map(Number);
  let months = (y - by) * 12 + (m - bm);
  if (d < bd) months -= 1;
  return months;
}
