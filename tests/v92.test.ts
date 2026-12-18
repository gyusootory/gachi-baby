import { describe, expect, it } from 'vitest';
import type { Child } from '../src/types';
import { POSTNATAL, PRENATAL, growthSnapshot, postnatalStageFor, prenatalStageFor } from '../src/data/growthStages';
import growthSheetSrc from '../src/components/GrowthSheet.tsx?raw';
import growthSrc from '../src/data/growthStages.ts?raw';
import cssSrc from '../src/styles/v3.css?raw';
import aboutSrc from '../src/pages/About.tsx?raw';
import swSrc from '../public/sw.js?raw';

/**
 * v9.2 · 시기별 상세 시트에 '이 시기 부모의 역할'
 * - 출산 전 39단계 + 출산 후 14단계, 모두 53단계에 부모가 챙길 일이 2~3개씩 있는가
 * - 그 내용이 단계마다 다르고, 그 시기 상황(검진·접종·이유식·놀이 등)에 맞는가
 * - 상세 시트가 그 값을 '이 시기 부모의 역할' 카드로 보여 주는가
 * - 캐시 키를 v9.2로 올려 옛 화면이 남지 않는가
 */

const TODAY = '2026-12-01';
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
  gestWeeks: 38,
  birthOrder: 2,
};

const ALL_STAGES = [
  ...PRENATAL.map((s) => ({ label: `임신 ${s.week}주`, role: s.parentRole, points: s.points })),
  ...POSTNATAL.map((s) => ({ label: s.period, role: s.parentRole, points: s.points })),
];

describe('v9.2 · 53단계 모두 부모의 역할을 들고 있다', () => {
  it('출산 전 39 · 출산 후 14 = 53단계다', () => {
    expect(PRENATAL.length).toBe(39);
    expect(POSTNATAL.length).toBe(14);
    expect(ALL_STAGES.length).toBe(53);
  });

  it('모든 단계에 2~3개의 항목이 빈틈없이 들어 있다', () => {
    ALL_STAGES.forEach(({ label, role }) => {
      expect(Array.isArray(role), label).toBe(true);
      expect(role.length, label).toBeGreaterThanOrEqual(2);
      expect(role.length, label).toBeLessThanOrEqual(3);
      role.forEach((item) => {
        expect(item.trim(), label).toBe(item);
        expect(item.length, `${label} · ${item}`).toBeGreaterThanOrEqual(10);
        // 한 줄에 한 가지 일 — 모바일 390px 카드에서 두 줄을 넘지 않는 분량
        expect(item.length, `${label} · ${item}`).toBeLessThanOrEqual(30);
        // 시트 전체가 해요체라 부모의 역할도 같은 말투로 끝난다
        expect(item.endsWith('요'), `${label} · ${item}`).toBe(true);
      });
    });
  });

  it('단계 안에서 같은 말을 두 번 하지 않는다', () => {
    ALL_STAGES.forEach(({ label, role }) => {
      expect(new Set(role).size, label).toBe(role.length);
    });
  });

  it('단계마다 다른 내용이라 시기를 넘겨도 같은 카드가 반복되지 않는다', () => {
    const items = ALL_STAGES.flatMap((s) => s.role);
    expect(items.length).toBeGreaterThanOrEqual(106);
    expect(new Set(items).size).toBe(items.length);
  });

  it('이번 시기 이야기 포인트를 그대로 옮겨 적지 않는다', () => {
    ALL_STAGES.forEach(({ label, role, points }) => {
      role.forEach((item) => {
        expect(points, `${label} · ${item}`).not.toContain(item);
      });
    });
  });
});

describe('v9.2 · 시기에 맞는 내용인가', () => {
  it('임신 초기는 엽산·산부인과 진료·생활 습관부터 시작한다', () => {
    expect(PRENATAL[0].parentRole.join(' ')).toContain('엽산');
    expect(PRENATAL[0].parentRole.join(' ')).toContain('산부인과');
    expect(prenatalStageFor(6).parentRole.join(' ')).toContain('입덧');
  });

  it('임신 중기는 기형아 검사·초음파·태동 확인이 들어 있다', () => {
    expect(prenatalStageFor(10).parentRole.join(' ')).toContain('기형아 검사');
    expect(prenatalStageFor(16).parentRole.join(' ')).toContain('기형아 검사');
    expect(prenatalStageFor(17).parentRole.join(' ')).toContain('정밀 초음파');
    expect(prenatalStageFor(18).parentRole.join(' ')).toContain('태동');
  });

  it('임신 후기는 출산 준비·태동 확인·응급 신호로 모인다', () => {
    expect(prenatalStageFor(27).parentRole.join(' ')).toContain('산후조리원');
    expect(prenatalStageFor(32).parentRole.join(' ')).toContain('출산가방');
    expect(prenatalStageFor(33).parentRole.join(' ')).toContain('출생신고');
    expect(prenatalStageFor(37).parentRole.join(' ')).toContain('양수');
    expect(prenatalStageFor(39).parentRole.join(' ')).toContain('출혈');
    expect(prenatalStageFor(41).parentRole.join(' ')).toContain('태동');
  });

  it('출산 직후는 수유·배변 기록과 안전한 수면, 출생신고부터다', () => {
    const role = postnatalStageFor(0).parentRole.join(' ');
    expect(role).toContain('배변');
    expect(role).toContain('재우');
    expect(role).toContain('출생신고');
  });

  it('영아기는 접종·이유식·집 안 안전이 시기마다 붙는다', () => {
    expect(postnatalStageFor(2).parentRole.join(' ')).toContain('접종');
    expect(postnatalStageFor(5).parentRole.join(' ')).toContain('이유식');
    expect(postnatalStageFor(6).parentRole.join(' ')).toContain('이유식');
    expect(postnatalStageFor(8).parentRole.join(' ')).toContain('콘센트');
    expect(postnatalStageFor(12).parentRole.join(' ')).toContain('MMR');
    expect(postnatalStageFor(14).parentRole.join(' ')).toContain('뒤보기');
    expect(postnatalStageFor(20).parentRole.join(' ')).toContain('배변훈련');
  });

  it('유아·학령기는 놀이·검진·입학 준비로 이어진다', () => {
    expect(postnatalStageFor(30).parentRole.join(' ')).toContain('화면');
    expect(postnatalStageFor(36).parentRole.join(' ')).toContain('유치원');
    expect(postnatalStageFor(60).parentRole.join(' ')).toContain('검진');
    expect(postnatalStageFor(72).parentRole.join(' ')).toContain('취학통지');
    expect(postnatalStageFor(84).parentRole.join(' ')).toContain('입학');
  });
});

describe('v9.2 · 상세 시트로 흘러가는가', () => {
  it('출산 전 스냅샷이 그 주차의 부모의 역할을 그대로 옮긴다', () => {
    const g = growthSnapshot(TORI, TODAY);
    expect(g.kind).toBe('prenatal');
    expect(g.parentRole).toEqual(prenatalStageFor(31).parentRole);
    expect(g.parentRole.length).toBe(3);
  });

  it('출산 후 스냅샷도 그 시기의 부모의 역할을 그대로 옮긴다', () => {
    const g = growthSnapshot(DURI, TODAY);
    expect(g.kind).toBe('postnatal');
    expect(g.parentRole).toEqual(postnatalStageFor(30).parentRole);
    expect(g.parentRole).toContain('하루 한 권 그림책 읽기를 이어 가요');
  });

  it('상세 시트가 부모의 역할 카드를 그린다', () => {
    expect(growthSheetSrc).toContain('이 시기 부모의 역할');
    expect(growthSheetSrc).toContain('growth-role');
    expect(growthSheetSrc).toMatch(/snapshot\.parentRole\.map/);
    expect(growthSheetSrc).toMatch(/aria-label="이 시기 부모의 역할"/);
    expect(growthSheetSrc).toContain('<ul className="growth-role-list">');
  });

  it('카드 모양이 다른 섹션과 겹치지 않고 다크 모드도 있다', () => {
    for (const key of [
      '.growth-role {',
      '.growth-role-head h3 {',
      '.growth-role-list li {',
      '.growth-role-list li i {',
      "[data-theme='dark'] .growth-role {",
    ]) {
      expect(cssSrc).toContain(key);
    }
  });

  it('앱 정보 탭의 최근 변경에도 v9.2 한 줄이 있다', () => {
    expect(aboutSrc).toContain('이 시기 부모의 역할');
    expect(aboutSrc).toContain('53단계');
  });

  it('데이터 타입이 parentRole을 필수로 잡아 빠뜨리면 빌드가 막힌다', () => {
    const prenatalBlock = growthSrc.slice(growthSrc.indexOf('export interface PrenatalStage'), growthSrc.indexOf('export interface PostnatalStage'));
    const postnatalBlock = growthSrc.slice(growthSrc.indexOf('export interface PostnatalStage'), growthSrc.indexOf('/* ------------------------------------------------------------------ */\n/* 출산 전'));
    expect(prenatalBlock).toContain('parentRole: string[]');
    expect(postnatalBlock).toContain('parentRole: string[]');
    expect(growthSrc).toMatch(/parentRole: stage\.parentRole,/g);
  });
});

describe('v9.2 · 서비스워커', () => {
  it('캐시 키를 v9.2로 올려 부모의 역할이 없는 옛 시트가 남지 않게 한다', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v9\.(2|3|4|5|6|7|7\.1|7\.2|7\.3)-2026-12-01|v10(?:\.[1234])?-2026-12-18)'/);
    expect(swSrc).not.toContain("'gachi-baby-v9.1-2026-12-01'");
  });
});
