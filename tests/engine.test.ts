import { describe, expect, it } from 'vitest';
import events from '../data/events.json';
import facts from '../data/facts.json';
import type { Cat, Child, EventSeed, ResolvedEvent } from '../src/types';
import {
  addMonths,
  ageInMonths,
  ageInMonthsDays,
  correctedAge,
  diffDays,
  parseDate,
  resolve,
  toISO,
} from '../src/lib/date';
import {
  resolveEvent,
  scoreEvent,
  topThree,
  rankNow,
  closingSoon,
  moneyItems,
  moneySoon,
  filterByPhase,
  missedDeadlines,
  phaseCounts,
  phaseOf,
} from '../src/lib/engine';
import { buildICS, countValarms } from '../src/lib/ics';
import { busyDays, dayDots, dayItems, monthGrid, shiftMonth, todayParts } from '../src/lib/calendar';
import { CAT_LABEL, CAT_ORDER } from '../src/lib/format';

const seeds = events as EventSeed[];
const find = (id: string): EventSeed => {
  const e = seeds.find((s) => s.id === id);
  if (!e) throw new Error(`no seed ${id}`);
  return e;
};

const TORI: Child = { nickname: '토리', birthDate: '2027-02-02', isDueDate: false };
const TODAY = '2026-11-29';

function resolved(id: string, today = TODAY, checks: Record<string, number> = {}): ResolvedEvent {
  return resolveEvent(find(id), TORI, today, checks);
}

describe('날짜 계산', () => {
  it('1. addMonths(2027-01-31, 1) = 2027-02-28', () => {
    expect(toISO(addMonths(parseDate('2027-01-31'), 1))).toBe('2027-02-28');
  });

  it('2. resolve({m:33,plusDays:15}) = 2029-11-17 (유치원 일반모집 시작)', () => {
    expect(resolve({ m: 33, plusDays: 15 }, '2027-02-02')).toBe('2029-11-17');
  });

  it('14. D+104 = 2027-05-17', () => {
    expect(resolve({ d: 104 }, '2027-02-02')).toBe('2027-05-17');
  });

  it('15. ageInMonths(2027-02-02, 2028-02-02) = 12', () => {
    expect(ageInMonths('2027-02-02', '2028-02-02')).toBe(12);
  });

  it('16. 교정연령: 34주 출생(예정일 2027-03-16), 2028-02-02 기준 = 10개월 17일', () => {
    const child: Child = {
      nickname: '토리',
      birthDate: '2027-02-02',
      isDueDate: false,
      dueDate: '2027-03-16',
      gestWeeks: 34,
    };
    expect(correctedAge(child, '2028-02-02')).toEqual({ months: 10, days: 17 });
    expect(ageInMonthsDays('2027-03-16', '2028-02-02')).toEqual({ months: 10, days: 17 });
  });
});

describe('이벤트 기간 (토리 2027-02-02)', () => {
  it('3. 로타 1차 마감 = 2027-05-17', () => {
    expect(resolved('vac_rota1').toISO).toBe('2027-05-17');
  });

  it('4. 로타 2·3차 마감 = 2027-10-02', () => {
    expect(resolved('vac_rota2').toISO).toBe('2027-10-02');
    expect(resolved('vac_rota3').toISO).toBe('2027-10-02');
  });

  it('5. 검진 1차 2027-02-16 ~ 2027-03-09', () => {
    const e = resolved('chk_1');
    expect([e.fromISO, e.toISO]).toEqual(['2027-02-16', '2027-03-09']);
  });

  it('6. 검진 2차 2027-06-02 ~ 2027-08-02', () => {
    const e = resolved('chk_2');
    expect([e.fromISO, e.toISO]).toEqual(['2027-06-02', '2027-08-02']);
  });

  it('7. 검진 8차 2032-08-02 ~ 2033-01-02', () => {
    const e = resolved('chk_8');
    expect([e.fromISO, e.toISO]).toEqual(['2032-08-02', '2033-01-02']);
  });

  it('8. 구강 4차 2031-08-02 ~ 2032-07-02', () => {
    const e = resolved('chk_dental4');
    expect([e.fromISO, e.toISO]).toEqual(['2031-08-02', '2032-07-02']);
  });

  it('9. 첫만남 사용기한 = 2029-02-02', () => {
    expect(resolved('ben_first_meeting').hardISO).toBe('2029-02-02');
  });

  it('10. 부모급여 60일(출생일 포함) = 2027-04-02', () => {
    expect(resolved('ben_parent_pay').toISO).toBe('2027-04-02');
  });

  it('11. 취학통지 2033-12-03 ~ 2033-12-20', () => {
    const e = resolved('admin_school_notice');
    expect([e.fromISO, e.toISO]).toEqual(['2033-12-03', '2033-12-20']);
  });

  it('12. 초등 입학 2034-03-02', () => {
    expect(resolved('admin_school_entry').fromISO).toBe('2034-03-02');
  });

  it('13. 유치원 우선모집 2029-11-02 ~ 2029-11-04', () => {
    const e = resolved('admin_kinder_priority');
    expect([e.fromISO, e.toISO]).toEqual(['2029-11-02', '2029-11-04']);
  });
});

describe('상태·Top3', () => {
  it('17. 2027-05-15 로타 = closing', () => {
    expect(resolved('vac_rota1', '2027-05-15').status).toBe('closing');
  });

  it('18. 2027-05-18 로타 = overdue', () => {
    expect(resolved('vac_rota1', '2027-05-18').status).toBe('overdue');
  });

  it('19. 출생신고·행복출산·첫만남 완료 상태에서 2027-05-10 Top1 = 로타 1차', () => {
    const checks = {
      admin_birth_report: Date.now(),
      admin_happybirth: Date.now(),
      ben_first_meeting: Date.now(),
    };
    const all = seeds.map((s) => resolveEvent(s, TORI, '2027-05-10', checks));
    expect(topThree(all)[0].id).toBe('vac_rota1');
  });

  it('20. .ics: VEVENT 수 = 이벤트 수, VALARM 2개씩', () => {
    const all = seeds.map((s) => resolveEvent(s, TORI, TODAY, {}));
    const ics = buildICS(all, TORI, ['D-7', 'D-1']);
    expect((ics.match(/BEGIN:VEVENT/g) || []).length).toBe(seeds.length);
    expect(countValarms(ics)).toBe(seeds.length * 2);
    expect(ics).toContain('UID:20270202-vac_rota1@gachi-baby');
    expect(ics).toContain('TRIGGER;VALUE=DATE-TIME:20270326T000000Z');
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics).toContain('\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20270518');
    const lines = ics.split('\r\n');
    expect(Math.max(...lines.map((l) => new TextEncoder().encode(l).length))).toBeLessThanOrEqual(75);
  });
});

describe('데이터 무결성', () => {
  it('시드 이벤트 105개(임신 중 18개·민간 선택 5개 포함), id 중복 없음', () => {
    expect(seeds.length).toBe(105);
    expect(new Set(seeds.map((s) => s.id)).size).toBe(seeds.length);
  });

  it('모든 이벤트에 src·verifiedAt·url이 있고, src는 FACT_LEDGER에 존재', () => {
    for (const e of seeds) {
      expect(e.src.length, e.id).toBeGreaterThan(0);
      // v10.7.8 임신 중 할 일은 2026-12-20에 공식 출처로 확인
      expect(['2026-11-29', '2026-12-20', '2026-12-22'], e.id).toContain(e.verifiedAt);
      expect(e.url.startsWith('https://'), e.id).toBe(true);
      for (const s of e.src) expect(facts as Record<string, unknown>, `${e.id}:${s}`).toHaveProperty([s]);
    }
  });

  it('카테고리는 지원금·행정·건강·보육 4개로 통일된다', () => {
    const cats = [...new Set(seeds.map((s) => s.cat))].sort();
    expect(cats).toEqual(['ADM', 'BEN', 'CAR', 'HEA']);
    expect(CAT_ORDER).toEqual(['BEN', 'ADM', 'HEA', 'CAR']);
    expect(CAT_LABEL).toEqual({ BEN: '지원금', ADM: '행정', HEA: '건강·접종', CAR: '보육·발달' });
    expect(seeds.filter((s) => s.cat === 'BEN')).toHaveLength(15);
    expect(seeds.filter((s) => s.cat === 'ADM')).toHaveLength(19);
    expect(seeds.filter((s) => s.cat === 'HEA')).toHaveLength(46);
    expect(seeds.filter((s) => s.cat === 'CAR')).toHaveLength(25);
  });

  it('점수식: 100만원·하드데드라인·D-7 이벤트는 55점', () => {
    expect(scoreEvent(find('vac_rota1'), 7)).toBeCloseTo(55, 5);
  });

  it('diffDays 방향', () => {
    expect(diffDays('2027-02-02', '2027-05-17')).toBe(104);
  });
});

describe('홈 요약·지금 당장 할 일', () => {
  it('후보는 완료·놓친 마감을 빼고, 예정은 시작이 빠른 순으로 담는다', () => {
    const all = seeds.map((s) => resolveEvent(s, TORI, TODAY, {}));
    const pool = rankNow(all);
    expect(pool).toHaveLength(all.filter((e) => !e.done && e.status !== 'overdue').length);
    expect(pool.every((e) => ['open', 'closing', 'upcoming'].includes(e.status))).toBe(true);
    const upcoming = pool.filter((e) => e.status === 'upcoming');
    expect(upcoming.map((e) => e.id)).toEqual(
      [...upcoming].sort((a, b) => a.fromISO.localeCompare(b.fromISO)).map((e) => e.id)
    );
  });

  it('완료한 일은 후보에서 빠진다', () => {
    const checks = { admin_birth_report: Date.now() };
    const all = seeds.map((s) => resolveEvent(s, TORI, TODAY, checks));
    expect(rankNow(all).some((e) => e.id === 'admin_birth_report')).toBe(false);
  });

  it('이번 주 마감은 마감 임박만, 마감이 빠른 순', () => {
    const may = seeds.map((s) => resolveEvent(s, TORI, '2027-05-15', {}));
    const list = closingSoon(may);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((e) => e.status === 'closing' && !e.done)).toBe(true);
    expect(list.map((e) => e.id)).toContain('vac_rota1');
    const tos = list.map((e) => e.toISO);
    expect(tos).toEqual([...tos].sort());
  });

  it('받을 돈 합계는 항목 금액의 합과 같다', () => {
    const all = seeds.map((s) => resolveEvent(s, TORI, TODAY, {}));
    const items = moneyItems(all);
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((e) => (e.amount?.krw ?? 0) > 0 && !e.done && e.status !== 'overdue')).toBe(true);
    expect(moneySoon(all)).toBe(items.reduce((sum, e) => sum + (e.amount?.krw ?? 0), 0));
  });
});

describe('캘린더 달력', () => {
  const mk = (id: string, from: string, to: string, cat: Cat = 'HEA', done = false) =>
    ({ id, fromISO: from, toISO: to, cat, done, priority: 0, status: 'upcoming' }) as unknown as ResolvedEvent;

  it('한 달은 일요일 시작 42칸, 2026년 11월은 30일', () => {
    const cells = monthGrid(2026, 10);
    expect(cells).toHaveLength(42);
    expect(new Date(`${cells[0].iso}T00:00:00Z`).getUTCDay()).toBe(0);
    expect(cells.filter((c) => c.inMonth)).toHaveLength(30);
    expect(cells.find((c) => c.iso === '2026-11-01')?.inMonth).toBe(true);
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month0: 0 });
    expect(todayParts('2026-11-29')).toEqual({ year: 2026, month0: 10 });
  });

  it('날짜별로 시작·마감·진행 중·하루짜리를 구분한다', () => {
    const evs = [mk('a', '2026-11-01', '2026-11-03'), mk('b', '2026-11-02', '2026-11-02')];
    expect(dayItems(evs, '2026-11-01').map((i) => i.kind)).toEqual(['start']);
    expect(dayItems(evs, '2026-11-02').map((i) => i.kind)).toEqual(['single', 'ongoing']);
    expect(dayItems(evs, '2026-11-03').map((i) => i.kind)).toEqual(['end']);
    expect(dayItems(evs, '2026-11-04')).toHaveLength(0);
  });

  it('카테고리 점은 중복 없이 최대 3개, 완료한 일도 표시', () => {
    const evs = [
      mk('1', '2026-11-05', '2026-11-05', 'ADM'),
      mk('2', '2026-11-05', '2026-11-05', 'BEN'),
      mk('3', '2026-11-05', '2026-11-05', 'HEA'),
      mk('4', '2026-11-05', '2026-11-05', 'CAR'),
      mk('5', '2026-11-05', '2026-11-05', 'ADM'),
      mk('6', '2026-11-05', '2026-11-05', 'BEN', true),
    ];
    const dots = dayDots(dayItems(evs, '2026-11-05'));
    expect(dots).toHaveLength(3);
    expect(new Set(dots).size).toBe(3);

    const onlyDone = [mk('7', '2026-11-06', '2026-11-06', 'HEA', true)];
    expect(dayDots(dayItems(onlyDone, '2026-11-06'))).toEqual(['HEA']);
  });

  it('이번 달 일정이 있는 날 수를 센다', () => {
    const evs = [
      mk('a', '2026-11-01', '2026-11-03'),
      mk('b', '2026-11-02', '2026-11-02'),
      mk('c', '2026-12-01', '2026-12-01'),
      mk('d', '2026-11-07', '2026-11-07', 'CAR', true),
    ];
    expect(busyDays(evs, 2026, 10)).toBe(4);
  });
});


describe('타임라인 3구분 (예정 · 놓침 · 완료)', () => {
  const all = (today: string, checks: Record<string, number> = {}) =>
    seeds.map((s) => resolveEvent(s, TORI, today, checks));

  it('기한 전·진행 중·마감 임박은 모두 예정', () => {
    expect(phaseOf(resolved('vac_rota1', '2027-01-10'))).toBe('planned'); // upcoming
    expect(phaseOf(resolved('vac_rota1', '2027-04-01'))).toBe('planned'); // open
    expect(phaseOf(resolved('vac_rota1', '2027-05-15'))).toBe('planned'); // closing
  });

  it('기한이 지났고 완료하지 않았으면 놓침', () => {
    expect(phaseOf(resolved('vac_rota1', '2027-05-18'))).toBe('missed');
    expect(phaseOf(resolved('vac_rota1', '2028-01-01'))).toBe('missed');
  });

  it('완료 체크가 있으면 기한이 지나도 완료', () => {
    expect(phaseOf(resolved('vac_rota1', '2028-01-01', { vac_rota1: 1 }))).toBe('done');
    expect(phaseOf(resolved('vac_rota1', '2027-01-01', { vac_rota1: 1 }))).toBe('done');
  });

  it('세 구분 합계가 전체 개수와 같다(겹침·누락 없음)', () => {
    for (const today of ['2026-11-29', '2027-05-10', '2028-08-20', '2031-03-01']) {
      const events = all(today);
      const counts = phaseCounts(events);
      expect(counts.planned + counts.missed + counts.done).toBe(events.length);
      expect(filterByPhase(events, 'planned').length).toBe(counts.planned);
      expect(filterByPhase(events, 'missed').length).toBe(counts.missed);
      expect(filterByPhase(events, 'done').length).toBe(counts.done);
    }
  });

  it('놓침 수치는 홈의 놓친 마감(missedDeadlines)과 100% 일치한다', () => {
    const checks = { admin_birth_report: 1, vac_rota1: 1, chk_1: 1 };
    for (const today of ['2026-12-01', '2027-05-18', '2028-02-02', '2029-06-30']) {
      const events = all(today, checks);
      expect(phaseCounts(events).missed).toBe(missedDeadlines(events).length);
      expect(filterByPhase(events, 'missed').map((e) => e.id).sort()).toEqual(
        missedDeadlines(events).map((e) => e.id).sort()
      );
    }
  });

  it('완료로 체크하면 놓침이 줄고 완료가 늘어난다', () => {
    const today = '2028-02-02';
    const before = phaseCounts(all(today));
    const missedOne = all(today).find((e) => phaseOf(e) === 'missed')!;
    const after = phaseCounts(all(today, { [missedOne.id]: 1 }));
    expect(after.missed).toBe(before.missed - 1);
    expect(after.done).toBe(before.done + 1);
    expect(after.planned).toBe(before.planned);
  });
});
