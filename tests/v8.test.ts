import { describe, expect, it } from 'vitest';
import type { Child } from '../src/types';
import {
  POSTNATAL,
  PRENATAL,
  clampWeek,
  growthSnapshot,
  lengthText,
  postnatalStageFor,
  prenatalStageFor,
  prenatalWeek,
  weightText,
} from '../src/data/growthStages';
import homeSrc from '../src/pages/Home.tsx?raw';
import growthSheetSrc from '../src/components/GrowthSheet.tsx?raw';
import stageIconSrc from '../src/components/BabyStageIcon.tsx?raw';
import growthSrc from '../src/data/growthStages.ts?raw';
import swSrc from '../public/sw.js?raw';

/**
 * v8 · 시기별 아기 아이콘 + 성장 스토리텔링
 * - 임신 주차 계산(예정일 기준)이 정확한가
 * - 4~42주, 0~84개월이 빈 구간 없이 덮이는가
 * - 평균 크기·몸무게가 주수·개월에 따라 늘어나는가
 * - 다자녀 각 아이의 시기(출산 전·영아·유아)가 따로 계산되는가
 * - 홈 히어로의 아기 아이콘·시기 카드가 상세 시트로 이어지는가
 */

const TODAY = '2026-11-30';
const TORI: Child = {
  nickname: '토리',
  birthDate: '2027-02-02',
  isDueDate: true,
  dueDate: '2027-02-02',
  gestWeeks: 40,
  birthOrder: 1,
};
const DURI: Child = {
  nickname: '두리',
  birthDate: '2024-05-10',
  isDueDate: false,
  dueDate: null,
  birthOrder: 2,
};
const SERI: Child = {
  nickname: '세리',
  birthDate: '2020-03-15',
  isDueDate: false,
  dueDate: null,
  birthOrder: 3,
};

describe('임신 주차 계산', () => {
  it('예정일 2027-02-02 · 오늘 2026-11-30 → 임신 31주차(30주 6일), 64일 남음', () => {
    const r = prenatalWeek('2027-02-02', TODAY);
    expect(r.daysLeft).toBe(64);
    expect(r.week).toBe(31);
    expect(r.daysInto).toBe(6);
  });

  it('예정일 당일은 40주차 0일', () => {
    const r = prenatalWeek('2026-12-08', '2026-12-08');
    expect(r.week).toBe(40);
    expect(r.daysInto).toBe(0);
    expect(r.daysLeft).toBe(0);
  });

  it('예정일 하루 전은 40주차 6일, 일주일 전은 39주차 0일', () => {
    expect(prenatalWeek('2026-12-08', '2026-12-07')).toMatchObject({ week: 40, daysInto: 6 });
    expect(prenatalWeek('2026-12-08', '2026-12-01')).toMatchObject({ week: 39, daysInto: 0 });
  });

  it('4~42주 밖은 4·42로 잘라 낸다', () => {
    expect(clampWeek(-3)).toBe(4);
    expect(clampWeek(88)).toBe(42);
    expect(prenatalStageFor(1).week).toBe(4);
    expect(prenatalStageFor(60).week).toBe(42);
  });
});

describe('출산 전 데이터 (4~42주)', () => {
  it('모든 주차가 빠짐없이 이어지고, 표시 문구가 비어 있지 않다', () => {
    expect(PRENATAL.length).toBe(39);
    PRENATAL.forEach((s, i) => {
      expect(s.week).toBe(4 + i);
      expect(s.size.length).toBeGreaterThan(0);
      expect(s.tag.length).toBeGreaterThan(0);
      expect(s.line.length).toBeGreaterThan(10);
      // 모바일에서 술술 읽히는 2~4문장
      expect(s.story.length).toBeGreaterThan(40);
      expect(s.points.length).toBe(2);
      expect(s.icon.length).toBeGreaterThan(0);
    });
  });

  it('키와 몸무게가 주차에 따라 늘어난다 (42주는 키가 거의 그대로)', () => {
    for (let i = 1; i < PRENATAL.length; i++) {
      const prev = PRENATAL[i - 1];
      const cur = PRENATAL[i];
      expect(cur.lengthCm).toBeGreaterThanOrEqual(prev.lengthCm - 0.4);
      expect(cur.weightG).toBeGreaterThanOrEqual(prev.weightG);
    }
    expect(PRENATAL[PRENATAL.length - 1].weightG).toBeGreaterThan(3500);
  });

  it('31주는 양배추 · 41cm · 1.5kg (아이사랑 태아성장 기준)', () => {
    const s = prenatalStageFor(31);
    expect(s.size).toBe('양배추');
    expect(s.lengthCm).toBe(41.1);
    expect(s.weightG).toBe(1502);
  });

  it('시기에 따라 아이콘이 씨앗 → 태아 → 만삭으로 바뀐다', () => {
    expect(prenatalStageFor(4).icon).toBe('seed');
    expect(prenatalStageFor(9).icon).toBe('embryo');
    expect(prenatalStageFor(16).icon).toBe('fetus');
    expect(prenatalStageFor(31).icon).toBe('fetus-big');
    expect(prenatalStageFor(36).icon).toBe('due');
    const icons = new Set(PRENATAL.map((s) => s.icon));
    expect(icons.size).toBeGreaterThanOrEqual(5);
  });
});

describe('출산 후 데이터 (0개월~만 7세)', () => {
  it('0~84개월을 빈 구간 없이 덮는다', () => {
    let cursor = 0;
    for (const s of POSTNATAL) {
      expect(s.fromMonths).toBe(cursor);
      expect(s.toMonths).toBeGreaterThanOrEqual(s.fromMonths);
      cursor = s.toMonths + 1;
    }
    expect(cursor).toBeGreaterThanOrEqual(85);
  });

  it('경계 개월이 알맞은 시기로 간다', () => {
    expect(postnatalStageFor(0).id).toBe('newborn');
    expect(postnatalStageFor(1).id).toBe('newborn');
    expect(postnatalStageFor(2).id).toBe('m2-3');
    expect(postnatalStageFor(3).id).toBe('m2-3');
    expect(postnatalStageFor(6).id).toBe('m6-7');
    expect(postnatalStageFor(12).id).toBe('m10-12');
    expect(postnatalStageFor(18).id).toBe('m13-18');
    expect(postnatalStageFor(19).id).toBe('m19-24');
    expect(postnatalStageFor(24).id).toBe('m19-24');
    expect(postnatalStageFor(25).id).toBe('m25-36');
    expect(postnatalStageFor(30).id).toBe('m25-36');
    expect(postnatalStageFor(35).id).toBe('m25-36');
    expect(postnatalStageFor(36).id).toBe('y3');
    expect(postnatalStageFor(47).id).toBe('y3');
    expect(postnatalStageFor(48).id).toBe('y4');
    expect(postnatalStageFor(59).id).toBe('y4');
    expect(postnatalStageFor(60).id).toBe('y5');
    expect(postnatalStageFor(71).id).toBe('y5');
    expect(postnatalStageFor(72).id).toBe('y6');
    expect(postnatalStageFor(83).id).toBe('y6');
    expect(postnatalStageFor(84).id).toBe('y7');
    expect(postnatalStageFor(95).id).toBe('y7');
  });

  it('시기마다 아이콘·문구가 채워져 있다', () => {
    POSTNATAL.forEach((s) => {
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.heightRange).toMatch(/cm/);
      expect(s.weightRange).toMatch(/kg/);
      expect(s.story.length).toBeGreaterThan(40);
      expect(s.points.length).toBe(2);
      expect(s.tip.length).toBeGreaterThan(8);
      expect(s.icon.length).toBeGreaterThan(0);
    });
    const icons = new Set(POSTNATAL.map((s) => s.icon));
    expect(icons.size).toBeGreaterThanOrEqual(10);
  });

  it('연령별 키·몸무게가 2017 성장도표 중앙값 언저리다', () => {
    // 만 3세 남 96.5 · 여 95.4cm / 만 5세 남 109.6 · 여 108.4cm / 만 7세 남 122.1 · 여 120.8cm
    expect(postnatalStageFor(36).heightRange).toBe('96~104cm');
    expect(postnatalStageFor(60).heightRange).toBe('108~116cm');
    expect(postnatalStageFor(84).heightRange).toBe('121~128cm');
  });
});

describe('아이별 시기 스냅샷', () => {
  it('토리(출산 전) → 임신 31주차 · 양배추 · 41.1cm · 1.5kg', () => {
    const g = growthSnapshot(TORI, TODAY);
    expect(g.kind).toBe('prenatal');
    expect(g.title).toBe('임신 31주차');
    expect(g.tag).toBe('양배추만 해요');
    expect(g.metrics).toBe('약 41.1cm · 1.5kg');
    expect(g.icon).toBe('fetus-big');
    expect(g.rows[2]).toEqual({ k: '비교', v: '양배추' });
    expect(g.next?.label).toBe('임신 32주차');
    expect(g.source).toContain('아이사랑');
  });

  it('두리(30개월) → 생후 30개월 · 질문이 시작되는 때, 다음은 만 3세', () => {
    const g = growthSnapshot(DURI, TODAY);
    expect(g.kind).toBe('postnatal');
    expect(g.title).toBe('생후 30개월');
    expect(g.tag).toBe('질문이 시작돼요');
    expect(g.metrics).toBe('약 87~97cm · 11.5~14.6kg');
    expect(g.icon).toBe('talker');
    expect(g.next?.label).toBe('만 3세');
    expect(g.source).toContain('성장도표');
  });

  it('세리(만 6세) → 초등학교가 보이는 때', () => {
    const g = growthSnapshot(SERI, TODAY);
    expect(g.title).toBe('만 6세 8개월');
    expect(g.tag).toBe('초등학교가 보여요');
    expect(g.rows[2]).toEqual({ k: '시기', v: '만 6세' });
    expect(g.next?.label).toBe('만 7세');
  });

  it('태어난 지 열흘 → 생후 10일, 신생아기', () => {
    const g = growthSnapshot({ ...DURI, birthDate: '2026-11-20' }, TODAY);
    expect(g.title).toBe('생후 10일');
    expect(g.tag).toBe('잠이 일이에요');
    expect(g.icon).toBe('swaddle');
  });

  it('같은 날짜라도 아이마다 시기가 다르다', () => {
    const titles = [TORI, DURI, SERI].map((c) => growthSnapshot(c, TODAY).title);
    expect(new Set(titles).size).toBe(3);
    const icons = [TORI, DURI, SERI].map((c) => growthSnapshot(c, TODAY).icon);
    expect(new Set(icons).size).toBe(3);
  });

  it('미숙아는 24개월 전까지 교정연령으로 시기를 고른다', () => {
    const early: Child = {
      nickname: '몽이',
      birthDate: '2026-06-01',
      isDueDate: false,
      dueDate: '2026-07-20',
      gestWeeks: 32,
    };
    const g = growthSnapshot(early, TODAY);
    expect(postnatalStageFor(5).id).toBe('m4-5');
    expect(g.tag).toBe('뒤집기를 시작해요');
    expect(g.rows[3].v).toContain('교정 4개월');
  });

  it('예정일을 넘긴 아이는 태어난 것으로 계산한다', () => {
    const late: Child = { ...TORI, birthDate: '2026-11-25', dueDate: '2026-11-25' };
    const g = growthSnapshot(late, TODAY);
    expect(g.kind).toBe('postnatal');
    expect(g.title).toBe('생후 5일');
  });
});

describe('표시 문구', () => {
  it('1kg 미만은 g, 그 이상은 kg 소수 한 자리', () => {
    expect(weightText(0)).toBe('1g 미만');
    expect(weightText(875)).toBe('875g');
    expect(weightText(1502)).toBe('1.5kg');
    expect(weightText(3462)).toBe('3.5kg');
    expect(lengthText(0.1)).toBe('1cm 미만');
    expect(lengthText(41.1)).toBe('41.1cm');
  });
});

describe('화면 연결', () => {
  it('홈 히어로의 아기 아바타는 누를 수 있는 버튼이고, 시기 카드가 시기 이야기를 연다', () => {
    expect(homeSrc).toContain('hero-ring-mark');
    expect(homeSrc).toMatch(/<button[^>]*className="hero-ring-mark"/);
    // v9.1부터 동그란 아이콘은 아이 정보 수정 시트를 열고, 시기 이야기는 아래 시기 카드가 맡는다
    expect(homeSrc).toMatch(/className="hero-stage" onClick=\{\(\) => setGrowthOpen\(true\)\}/);
    expect(homeSrc).toContain('growthSnapshot');
    expect(homeSrc).toContain('<GrowthSheet');
    expect(homeSrc).toContain('hero-stage');
  });

  it('상세 시트에 평균 크기·이야기·포인트·다음 시기가 있다', () => {
    for (const key of ['growth-stats', 'growth-story', 'growth-points', 'growth-next', 'snapshot.source']) {
      expect(growthSheetSrc).toContain(key);
    }
  });

  it('아이콘은 시기 값으로 그림을 고른다', () => {
    for (const stage of [
      'seed',
      'embryo',
      'fetus',
      'fetus-big',
      'due',
      'swaddle',
      'lie',
      'tummy',
      'sit',
      'crawl',
      'cruise',
      'walk',
      'toddler',
      'talker',
      'preschool',
      'kid',
      'big-kid',
    ]) {
      expect(stageIconSrc).toContain(`stage === '${stage}'`);
    }
  });

  it('성장 데이터는 출처와 개인차 안내를 함께 들고 있다', () => {
    expect(growthSrc).toContain('아이사랑');
    expect(growthSrc).toContain('2017 소아청소년 성장도표');
    expect(growthSrc).toContain('초음파로 잰 우리 아기 수치가 가장 정확해요');
    expect(growthSrc).toContain('아이마다 속도가 달라요');
  });

  it('서비스워커 캐시 키가 v8 이후로 올라가 있다', () => {
    // v9(시기별 3D 클레이 캐릭터), v9.1(아기 아이콘 → 아이 정보 수정), v9.2(부모의 역할)에서 다시 올렸다.
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-v(8|9|9\.1|9\.2)-2026-/);
  });
});
