import { it, expect } from 'vitest';

/**
 * v9.7.3 전수 점검 — 생일 7종 × 출생 주수 5종 × 하루씩 약 3,200일을 돌며
 * 화면 글(시기 카드·나이)에 NaN·undefined·마이너스 나이가 없는지, 캐릭터 파일·월 묶음·ICS·출처 참조가 맞는지 확인한다.
 */
import events from '../data/events.json';
import facts from '../data/facts.json';
import { resolveAll, monthGroups, rankNow, phaseCounts } from '../src/lib/engine';
import { ageText } from '../src/lib/ageText';
import { growthSnapshot, prenatalWeek } from '../src/data/growthStages';
import { characterKey, allCharacterKeys } from '../src/lib/characters';
import { addDays, parseDate, toISO, ageInMonths, ageInMonthsDays } from '../src/lib/date';
import { buildICS } from '../src/lib/ics';
import type { Child, EventSeed } from '../src/types';

const seeds = events as unknown as EventSeed[];
const iso = (s: string, n: number) => toISO(addDays(parseDate(s), n));
const issues = new Set<string>();
const cats = new Map<string, number>();
const log = (m: string) => { const c = m.split(' ')[0]; cats.set(c, (cats.get(c) ?? 0) + 1); if ((cats.get(c) ?? 0) <= 4) issues.add(m); };

it('전 기간·전 케이스 점검: 이상 문구·어긋난 월 묶음·없는 캐릭터·깨진 참조가 없다', () => {
  // 1 facts 참조
  for (const s of seeds) for (const v of (s as any).src ?? []) if (!(facts as any)[v]) log(`no fact ${v} in ${s.id}`);
  // 2 중복 id
  const ids = seeds.map((s) => s.id); if (new Set(ids).size !== ids.length) log('dup ids');
  // 3 dependsOn
  for (const s of seeds) for (const d of s.dependsOn ?? []) if (!ids.includes(d)) log(`dep ${d} missing in ${s.id}`);
  const keys = new Set(allCharacterKeys());
  const births = ['2024-01-31', '2024-02-29', '2025-03-31', '2026-01-31', '2026-08-31', '2026-12-31', '2027-02-01'];
  for (const b of births) for (const gest of [null, 40, 36, 30, 25] as const) {
    const child: Child = { nickname: 't', birthDate: b, isDueDate: false, dueDate: gest && gest < 37 ? iso(b, (40 - gest) * 7) : null, gestWeeks: gest, birthOrder: 1, gender: 'girl' };
    const evs = resolveAll(seeds, child, '2026-12-15', {});
    // 4 from<=to
    for (const e of evs) { if (e.fromISO > e.toISO) log(`from>to ${e.id} ${b}`); if (e.hardISO && e.hardISO < e.fromISO) log(`hard<from ${e.id}`); }
    // 5 monthGroups vs ageInMonths
    for (const [m, list] of monthGroups(evs, b)) for (const e of list) { const a = e.stage === 'prenatal' ? -1 : Math.max(0, ageInMonths(b, e.fromISO)); if (a !== m) log(`group ${e.id} birth ${b}: group ${m} vs age ${a}`); }
    // 6 ICS
    const ics = buildICS(evs, child);
    if (typeof ics === 'string' && /NaN|undefined/.test(ics)) log(`ics bad ${b}`);
    for (let d = -300; d <= 2900; d += 1) {
      const today = iso(b, d);
      const c2 = { ...child };
      const g = growthSnapshot(c2, today);
      const t = ageText(c2, today);
      const k = characterKey(c2, today);
      const all = JSON.stringify(g) + JSON.stringify(t);
      if (/NaN|undefined|-\d+개월|-\d+일/.test(all)) log(`text ${b} g${gest} ${today}: ${g.title} | ${t.meta} | ${g.rows.map((r) => r.v).join(',')}`);
      if (!keys.has(k)) log(`char ${k} ${b} ${today}`);
      if (d === 0 && g.kind !== 'postnatal') log(`birthday kind ${b}`);
    }
    rankNow(evs); phaseCounts(evs);
  }
  // 7 prenatal consistency
  for (let left = -20; left <= 300; left++) { const r = prenatalWeek(iso('2027-02-01', 0), iso('2027-02-01', -left)); const since = 280 - left; if (since >= 28 && since <= 294 && r.week * 7 + r.daysInto !== since) log(`week ${left}`); }
  // 8 ageInMonthsDays days < 31, monotonic
  let prev = -1; for (let d = 0; d < 2000; d++) { const t = iso('2024-01-31', d); const r = ageInMonthsDays('2024-01-31', t); if (r.days > 30 || r.months < prev) log(`amd ${t}`); prev = r.months; }
  expect([...issues]).toEqual([]);
});

it('월말생(1/31)의 2/28 일정은 생후 1개월 묶음에 들어간다', () => {
  const child: Child = { nickname: 't', birthDate: '2026-01-31', isDueDate: false, dueDate: null, gestWeeks: 40, birthOrder: 1 };
  const evs = resolveAll(seeds, child, '2026-12-15', {});
  const groups = monthGroups(evs, child.birthDate);
  expect(groups.get(1)?.some((e) => e.id === 'vac_hepb2')).toBe(true);
  expect(groups.get(0)?.some((e) => e.id === 'vac_hepb2')).toBeFalsy();
});

it('미숙아가 원래 예정일 전이면 마이너스 교정연령 대신 “원래 예정일까지 N일”', () => {
  const child: Child = { nickname: 't', birthDate: '2026-12-01', isDueDate: false, dueDate: null, gestWeeks: 30, birthOrder: 1 };
  // 30주 출생 → 원래 예정일 = 12-01 + 70일 = 2027-02-09
  expect(ageText(child, '2026-12-15').meta).toContain('원래 예정일까지 56일');
  expect(growthSnapshot(child, '2026-12-15').rows[3].v).toContain('원래 예정일까지 56일');
  expect(ageText(child, '2027-03-09').meta).toContain('교정 1개월');
});

it('예정일로 등록했어도 날짜가 지나면 “출생을 기다리는 중”을 띄우지 않는다', async () => {
  const home = (await import('../src/pages/Home.tsx?raw')).default as string;
  const settings = (await import('../src/pages/Settings.tsx?raw')).default as string;
  expect(home).toContain("child.birthDate > today ? '출생을 기다리는 중'");
  expect(settings).toContain("kid.isDueDate && kid.birthDate > today ? '출생예정 '");
});
