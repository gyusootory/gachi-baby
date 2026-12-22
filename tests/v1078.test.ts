import { describe, expect, it } from 'vitest';
import events from '../data/events.json';
import facts from '../data/facts.json';
import type { Child, EventSeed } from '../src/types';
import { PRENATAL_GROUP, monthGroups, phaseCounts, rankNow, resolveAll } from '../src/lib/engine';

/**
 * v10.7.8 — 임신 중 할 일. 출생예정일 아기(임신 8주·33주)에게 '배우자 육아휴직'이 맨 위에 오던 문제.
 * 원인: 일정이 모두 출생 이후(0~7세)라서 출생 50일 전에 시작하는 배우자 휴가가 늘 가장 빨랐다.
 */
const seeds = events as EventSeed[];
const TODAY = '2026-12-20';
const due = (d: string): Child => ({ nickname: '토리', birthDate: d, isDueDate: true, dueDate: d, gestWeeks: 40, birthOrder: 1, gender: 'unknown' });
const ids = (list: { id: string }[]) => list.map((e) => e.id);

describe('v10.7.8 임신 중 할 일', () => {
  it('임신 중 할 일 14개는 모두 공식 출처(facts)가 있다', () => {
    const pre = seeds.filter((s) => s.stage === 'prenatal' && !s.optional);
    expect(pre).toHaveLength(14);
    for (const s of pre) for (const v of s.src) expect(facts as Record<string, unknown>, `${s.id}:${v}`).toHaveProperty([v]);
  });

  it('임신 8주(예정일 2027-07-31): 맨 위는 임신 중 할 일, 배우자 휴가는 위 3개에 없다', () => {
    const evs = resolveAll(seeds, due('2027-07-31'), TODAY, {});
    const top = ids(rankNow(evs).slice(0, 3));
    expect(top.every((id) => id.startsWith('pre_'))).toBe(true);
    expect(top).not.toContain('admin_parental_leave');
    expect(top).toContain('pre_voucher');
    expect(top).toContain('pre_health_center');
    // NT는 11주부터라 아직 '예정'
    expect(evs.find((e) => e.id === 'pre_nt')?.status).toBe('upcoming');
    expect(phaseCounts(evs).missed).toBe(0);
  });

  it('임신 33주: 지난 임신 검사는 놓침으로 세지 않고 빠지며, 백일해 접종이 진행 중', () => {
    // 2026-12-20이 임신 33주 1일 → 예정일 = 오늘 + 6주 6일
    const evs = resolveAll(seeds, due('2027-02-07'), TODAY, {});
    expect(ids(evs)).not.toContain('pre_nt');
    expect(ids(evs)).not.toContain('pre_gdm');
    expect(evs.find((e) => e.id === 'pre_tdap')?.status).toMatch(/open|closing/);
    expect(phaseCounts(evs).missed).toBe(0);
    expect(ids(rankNow(evs).slice(0, 3))).not.toContain('admin_parental_leave');
  });

  it('완료 체크한 지난 임신 검사는 완료로 남는다', () => {
    const evs = resolveAll(seeds, due('2027-02-07'), TODAY, { pre_nt: 1 });
    expect(evs.find((e) => e.id === 'pre_nt')?.done).toBe(true);
  });

  it('이미 태어난 아기에게는 임신 중 할 일이 하나도 없다(놓침도 없다)', () => {
    const born: Child = { nickname: 'a', birthDate: '2026-06-01', isDueDate: false, dueDate: null, gestWeeks: 40, birthOrder: 1 };
    const evs = resolveAll(seeds, born, TODAY, {});
    expect(evs.filter((e) => e.stage === 'prenatal')).toHaveLength(0);
  });

  it('타임라인에서 임신 중 할 일은 "임신 중" 묶음(-1)에 모인다', () => {
    const evs = resolveAll(seeds, due('2027-07-31'), TODAY, {});
    const g = monthGroups(evs, '2027-07-31');
    expect((g.get(PRENATAL_GROUP) ?? []).every((e) => e.stage === 'prenatal')).toBe(true);
    expect([...g.keys()].sort((a, b) => a - b)[0]).toBe(PRENATAL_GROUP);
  });

  it('지원금 금액은 공식 확인값(100만원)과 같다', () => {
    const v = seeds.find((s) => s.id === 'pre_voucher')!;
    expect(v.amount?.krw).toBe(1_000_000);
    expect((facts as Record<string, { value: string }>).V43.value).toContain('100만원');
  });
});

describe('v10.7.8 임신 중 할 일 — 빠짐·겹침 점검', () => {
  const pre = seeds.filter((s) => s.stage === 'prenatal' && !s.optional);
  const days = (o: { d?: number }) => o.d ?? 0;

  it('4개 카테고리(지원금·행정·건강·보육 준비 중 해당)가 모두 들어 있다', () => {
    const cats = new Set(pre.map((s) => s.cat));
    for (const c of ['BEN', 'ADM', 'HEA']) expect(cats, c).toContain(c);
  });

  it('제목·id가 겹치지 않는다', () => {
    expect(new Set(pre.map((s) => s.title)).size).toBe(pre.length);
    expect(new Set(pre.map((s) => s.id)).size).toBe(pre.length);
  });

  it('모든 임신 중 할 일은 임신 4주~출생 전 안에 있고 from ≤ to', () => {
    for (const s of pre) {
      expect(days(s.window.from), s.id).toBeGreaterThanOrEqual(-36 * 7);
      expect(days(s.window.to), s.id).toBeLessThanOrEqual(0);
      expect(days(s.window.from), s.id).toBeLessThanOrEqual(days(s.window.to));
    }
  });

  it('임신 4주부터 39주까지 매주 할 일이 하나 이상 있다(빈 주 없음)', () => {
    for (let w = 4; w <= 39; w++) {
      const d = (w - 40) * 7 + 3;
      const active = pre.filter((s) => days(s.window.from) <= d && d <= days(s.window.to));
      expect(active.length, `임신 ${w}주`).toBeGreaterThan(0);
    }
  });

  it('검사·접종은 서로 다른 항목이다(같은 검사를 두 번 넣지 않음)', () => {
    const tests = pre.filter((s) => s.kind === 'checkup' || s.kind === 'vaccine').map((s) => s.title);
    expect(tests).toEqual(expect.arrayContaining(['첫 산전 진찰·임신확인서 받기', '1차 기형아 검사(목덜미투명대·NT)', '2차 기형아 검사(쿼드)', '정밀 초음파', '임신성 당뇨 선별검사', '막달 검사(B군 연쇄구균 등)', '임신부 백일해(Tdap) 접종', '임신부 독감 무료 접종']));
    expect(tests).toHaveLength(8);
  });
});
