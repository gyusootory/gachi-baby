import type { Cat, ResolvedEvent } from '../types';
import { parseDate, toISO, addDays } from './date';

export interface DayCell {
  iso: string;
  day: number;
  inMonth: boolean;
}

/** 일요일 시작 7열 × 6행 달력. 앞뒤 달 날짜도 채워 격자 모양을 유지한다. */
export function monthGrid(year: number, month0: number): DayCell[] {
  const first = new Date(Date.UTC(year, month0, 1));
  const startPad = first.getUTCDay(); // 0=일
  const start = addDays(first, -startPad);
  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = addDays(start, i);
    cells.push({
      iso: toISO(d),
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() === month0 && d.getUTCFullYear() === year,
    });
  }
  return cells;
}

export type DayKind = 'single' | 'start' | 'end' | 'ongoing';

export interface DayItem {
  event: ResolvedEvent;
  kind: DayKind;
}

export const DAY_KIND_LABEL: Record<DayKind, string> = {
  single: '이날',
  start: '시작',
  end: '마감',
  ongoing: '진행 중',
};

/** 그 날짜에 '닿는' 일정: 하루짜리, 시작일, 마감일, 기간 중 */
export function dayItemOf(event: ResolvedEvent, iso: string): DayItem | null {
  if (iso < event.fromISO || iso > event.toISO) return null;
  if (event.fromISO === event.toISO) return { event, kind: 'single' };
  if (iso === event.fromISO) return { event, kind: 'start' };
  if (iso === event.toISO) return { event, kind: 'end' };
  return { event, kind: 'ongoing' };
}

export function dayItems(events: ResolvedEvent[], iso: string): DayItem[] {
  const out: DayItem[] = [];
  for (const e of events) {
    const item = dayItemOf(e, iso);
    if (item) out.push(item);
  }
  const weight: Record<DayKind, number> = { start: 0, single: 1, end: 2, ongoing: 3 };
  return out.sort((a, b) => {
    if (a.event.done !== b.event.done) return a.event.done ? 1 : -1;
    if (weight[a.kind] !== weight[b.kind]) return weight[a.kind] - weight[b.kind];
    return a.event.priority - b.event.priority;
  });
}

/** 날짜 칸에 찍을 카테고리 점 — 끝난 일은 빼고, 중복 없이 최대 3개 */
export function dayDots(items: DayItem[]): Cat[] {
  const out: Cat[] = [];
  for (const { event } of items) {
    if (!event.done && !out.includes(event.cat)) out.push(event.cat);
    if (out.length >= 3) break;
  }
  return out;
}

/** 이번 달에 일정이 있는 날 수 (달력 아래 요약용) */
export function busyDays(events: ResolvedEvent[], year: number, month0: number): number {
  const cells = monthGrid(year, month0).filter((c) => c.inMonth);
  let n = 0;
  for (const c of cells) {
    if (dayItems(events, c.iso).some((i) => !i.event.done)) n += 1;
  }
  return n;
}

/** 달 이동 */
export function shiftMonth(year: number, month0: number, delta: number): { year: number; month0: number } {
  const d = new Date(Date.UTC(year, month0 + delta, 1));
  return { year: d.getUTCFullYear(), month0: d.getUTCMonth() };
}

export function todayParts(todayISO: string): { year: number; month0: number } {
  const d = parseDate(todayISO);
  return { year: d.getUTCFullYear(), month0: d.getUTCMonth() };
}
