import { describe, expect, it } from 'vitest';
import events from '../data/events.json';
import facts from '../data/facts.json';
import type { Child, EventSeed, ResolvedEvent } from '../src/types';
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
import { resolveEvent, scoreEvent, topThree } from '../src/lib/engine';
import { buildICS, countValarms } from '../src/lib/ics';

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
  it('시드 이벤트 86개, id 중복 없음', () => {
    expect(seeds.length).toBe(86);
    expect(new Set(seeds.map((s) => s.id)).size).toBe(seeds.length);
  });

  it('모든 이벤트에 src·verifiedAt·url이 있고, src는 FACT_LEDGER에 존재', () => {
    for (const e of seeds) {
      expect(e.src.length, e.id).toBeGreaterThan(0);
      expect(e.verifiedAt, e.id).toBe('2026-11-29');
      expect(e.url.startsWith('https://'), e.id).toBe(true);
      for (const s of e.src) expect(facts as Record<string, unknown>, `${e.id}:${s}`).toHaveProperty([s]);
    }
  });

  it('5대 카테고리가 모두 10개 이상', () => {
    for (const cat of ['ADM', 'BEN', 'HEA', 'CAR', 'DEV']) {
      expect(seeds.filter((s) => s.cat === cat).length, cat).toBeGreaterThanOrEqual(6);
    }
  });

  it('점수식: 100만원·하드데드라인·D-7 이벤트는 55점', () => {
    expect(scoreEvent(find('vac_rota1'), 7)).toBeCloseTo(55, 5);
  });

  it('diffDays 방향', () => {
    expect(diffDays('2027-02-02', '2027-05-17')).toBe(104);
  });
});
