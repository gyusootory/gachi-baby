import { describe, expect, it } from 'vitest';
import type { Child } from '../src/types';
import {
  CHARACTER_COUNT,
  allCharacterKeys,
  characterKey,
  characterSrc,
  genderOf,
  genderPrefix,
  postnatalCharacterKey,
  postnatalCharacterStage,
  prenatalCharacterKey,
} from '../src/lib/characters';
import { migrateSaved, normalizeChild } from '../src/lib/children';
import { growthSnapshot, postnatalStageFor } from '../src/data/growthStages';
import homeSrc from '../src/pages/Home.tsx?raw';
import growthSheetSrc from '../src/components/GrowthSheet.tsx?raw';
import settingsSrc from '../src/pages/Settings.tsx?raw';
import onboardingSrc from '../src/pages/Onboarding.tsx?raw';
import genderChipsSrc from '../src/components/GenderChips.tsx?raw';
import childFormFieldsSrc from '../src/components/ChildFormFields.tsx?raw';
import childFormLibSrc from '../src/lib/childForm.ts?raw';
import swSrc from '../public/sw.js?raw';
import manifestRaw from '../public/characters/manifest.json?raw';

/**
 * v9 · 시기별 3D 클레이 캐릭터 83종 + 성별(아직 몰라요·아들·딸)
 * - 임신 4~42주, 출생 후 0개월~만 7세가 빈 구간 없이 83개 파일에 연결되는가
 * - 성별을 고르지 않은 아이(그리고 예전에 저장한 아이)도 그림이 비지 않는가
 * - 매핑이 실제 public/characters 파일과 정확히 맞는가
 * - 홈 진행률 링·시기 카드·성장 시트가 그 캐릭터를 그리는가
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
const baby = (monthsAgoISO: string, gender?: Child['gender']): Child => ({
  nickname: '아이',
  birthDate: monthsAgoISO,
  isDueDate: false,
  dueDate: null,
  gestWeeks: 40,
  birthOrder: 1,
  gender,
});

describe('v9 · 출산 전 주수 → 캐릭터', () => {
  it('4~42주는 주수 그대로, 범위를 벗어나면 양끝으로 붙는다', () => {
    expect(prenatalCharacterKey(4)).toBe('prenatal_4w');
    expect(prenatalCharacterKey(31)).toBe('prenatal_31w');
    expect(prenatalCharacterKey(42)).toBe('prenatal_42w');
    expect(prenatalCharacterKey(1)).toBe('prenatal_4w');
    expect(prenatalCharacterKey(0)).toBe('prenatal_4w');
    expect(prenatalCharacterKey(43)).toBe('prenatal_42w');
    expect(prenatalCharacterKey(Number.NaN)).toBe('prenatal_40w');
  });

  it('출산 전 아이는 예정일 기준 주차의 캐릭터를 쓴다 — 2027-02-02 예정, 2026-12-01 → 31주', () => {
    expect(characterKey(TORI, TODAY)).toBe('prenatal_31w');
    expect(characterSrc(TORI, TODAY)).toBe('/characters/prenatal_31w.webp');
  });

  it('예정일을 넘긴 아이는 태어난 것으로 보고 출생 후 캐릭터로 넘어간다', () => {
    const late: Child = { ...TORI, birthDate: '2026-11-28', dueDate: '2026-11-28' };
    expect(characterKey(late, TODAY)).toBe('boy_0m');
  });
});

describe('v9 · 출생 후 개월·연령 → 캐릭터', () => {
  it('0~12개월은 개월 수 그대로', () => {
    const expected = [
      'boy_0m',
      'boy_1m',
      'boy_2m',
      'boy_3m',
      'boy_4m',
      'boy_5m',
      'boy_6m',
      'boy_7m',
      'boy_8m',
      'boy_9m',
      'boy_10m',
      'boy_11m',
      'boy_12m',
    ];
    expect(expected.map((k) => k.split('_')[1])).toHaveLength(13);
    for (let m = 0; m <= 12; m += 1) {
      expect(postnatalCharacterKey(m, 'boy')).toBe(`boy_${m}m`);
    }
  });

  it('시기 묶음 경계 — 13~15 → 15m, 16~18 → 18m, 19~21 → 21m, 22~29 → 24m', () => {
    const cases: [number, string][] = [
      [13, '15m'],
      [14, '15m'],
      [15, '15m'],
      [16, '18m'],
      [17, '18m'],
      [18, '18m'],
      [19, '21m'],
      [20, '21m'],
      [21, '21m'],
      [22, '24m'],
      [29, '24m'],
    ];
    for (const [m, stage] of cases) expect(postnatalCharacterStage(m)).toBe(stage);
  });

  it('만 나이 구간 — 30~47 → 3y, 48~59 → 4y, 60~71 → 5y, 72~83 → 6y, 84+ → 7y', () => {
    const cases: [number, string][] = [
      [30, '3y'],
      [35, '3y'],
      [47, '3y'],
      [48, '4y'],
      [59, '4y'],
      [60, '5y'],
      [71, '5y'],
      [72, '6y'],
      [83, '6y'],
      [84, '7y'],
      [95, '7y'],
      [120, '7y'],
    ];
    for (const [m, stage] of cases) expect(postnatalCharacterStage(m)).toBe(stage);
  });

  it('성별 — girl 이면 girl_, boy·고르지 않음이면 boy_', () => {
    expect(genderPrefix('girl')).toBe('girl_');
    expect(genderPrefix('boy')).toBe('boy_');
    expect(genderPrefix('unknown')).toBe('boy_');
    expect(genderPrefix(undefined)).toBe('boy_');
    expect(postnatalCharacterKey(12, 'girl')).toBe('girl_12m');
    expect(postnatalCharacterKey(12, 'unknown')).toBe('boy_12m');
    expect(postnatalCharacterKey(48, 'girl')).toBe('girl_4y');
  });

  it('아이의 실제 생년월일로 개월을 세어 캐릭터를 고른다', () => {
    expect(characterKey(baby('2026-12-01'), TODAY)).toBe('boy_0m'); // 태어난 날
    expect(characterKey(baby('2025-12-01'), TODAY)).toBe('boy_12m'); // 만 1세
    expect(characterKey(baby('2025-12-01', 'girl'), TODAY)).toBe('girl_12m');
    expect(characterKey(baby('2024-08-01', 'girl'), TODAY)).toBe('girl_24m'); // 생후 28개월
    expect(characterKey(baby('2022-12-01'), TODAY)).toBe('boy_4y'); // 만 4세
    expect(characterKey(baby('2023-06-01'), TODAY)).toBe('boy_3y'); // 만 3세 6개월
    expect(characterKey(baby('2019-12-01', 'girl'), TODAY)).toBe('girl_7y'); // 만 7세
  });

  it('미숙아는 시기 이야기와 같은 교정연령으로 그림을 고른다', () => {
    const preterm = baby('2026-01-01', 'boy');
    const withWeeks: Child = { ...preterm, gestWeeks: 32 };
    // 생활연령 11개월 · 8주 미숙 → 교정 9개월대
    const snap = growthSnapshot(withWeeks, TODAY);
    expect(snap.kind).toBe('postnatal');
    expect(characterKey(withWeeks, TODAY)).toBe('boy_9m');
    // 24개월이 지나면 교정연령을 쓰지 않는다
    const older: Child = { ...baby('2023-06-01'), gestWeeks: 32 };
    const months = growthSnapshot(older, TODAY).title;
    expect(months).toContain('만 3세');
    expect(characterKey(older, TODAY)).toBe('boy_3y');
  });
});

describe('v9 · 83종 파일과 매핑이 정확히 맞는다', () => {
  const manifest = JSON.parse(manifestRaw) as { key: string; file: string; exists: boolean }[];

  it('manifest가 83종이고 모두 존재한다고 적혀 있다', () => {
    expect(manifest).toHaveLength(83);
    expect(manifest.every((m) => m.exists)).toBe(true);
    expect(CHARACTER_COUNT).toBe(83);
  });

  it('매핑이 만들 수 있는 키가 manifest 키와 정확히 같다', () => {
    const fromManifest = manifest.map((m) => m.key).sort();
    expect(allCharacterKeys().sort()).toEqual(fromManifest);
  });

  it('0~120개월·1~45주를 모두 훑어도 없는 파일을 가리키지 않는다', () => {
    const keys = new Set(manifest.map((m) => m.key));
    for (let m = 0; m <= 120; m += 1) {
      for (const g of ['boy', 'girl', 'unknown'] as const) {
        expect(keys.has(postnatalCharacterKey(m, g))).toBe(true);
      }
    }
    for (let w = 1; w <= 45; w += 1) {
      expect(keys.has(prenatalCharacterKey(w))).toBe(true);
    }
  });

  it('manifest 파일 이름과 키가 어긋나지 않는다', () => {
    for (const m of manifest) expect(m.file).toBe(`${m.key}.webp`);
  });

  it('출산 후 시기 묶음이 성장 이야기 구간과 겹치지 않고 이어진다', () => {
    // 성장 이야기의 만 3세 구간(36~47개월)은 캐릭터 3y, 만 4세(48~59)는 4y 로 이어진다
    expect(postnatalStageFor(36).id).toBe('y3');
    expect(postnatalCharacterStage(36)).toBe('3y');
    expect(postnatalStageFor(48).id).toBe('y4');
    expect(postnatalCharacterStage(48)).toBe('4y');
    expect(postnatalStageFor(84).id).toBe('y7');
    expect(postnatalCharacterStage(84)).toBe('7y');
  });
});

describe('v9 · 성별 저장·마이그레이션', () => {
  it('아직 성별이 없던 저장 데이터는 unknown으로 무손실 이어진다', () => {
    const legacy = {
      children: [
        {
          id: 'kid1',
          nickname: '토리',
          birthDate: '2027-02-02',
          isDueDate: true,
          dueDate: '2027-02-02',
          gestWeeks: 40,
          region: '남양주시',
          birthOrder: 1,
          completedIds: { vac_bcg: 1764000000000, chk_1: 1764000001000 },
        },
      ],
      activeChildId: 'kid1',
      prefs: { theme: 'dark' },
      onboardedAt: 1764000000000,
    };
    const saved = migrateSaved(legacy);
    const first = saved.children[0];
    expect(first.gender).toBe('unknown');
    // 나머지 정보·완료 체크는 하나도 사라지지 않는다
    expect(first.nickname).toBe('토리');
    expect(first.birthDate).toBe('2027-02-02');
    expect(first.region).toBe('남양주시');
    expect(first.completedIds).toEqual({ vac_bcg: 1764000000000, chk_1: 1764000001000 });
    expect(saved.activeChildId).toBe('kid1');
    expect(saved.prefs).toEqual({ theme: 'dark' });
    expect(saved.onboardedAt).toBe(1764000000000);
    // 그 아이 그림도 비지 않는다
    expect(characterKey({ ...first }, TODAY)).toBe('prenatal_31w');
  });

  it('예전 단일 아이 구조(v6)도 성별 unknown으로 옮겨진다', () => {
    const saved = migrateSaved({
      child: { nickname: '두리', birthDate: '2024-05-10', isDueDate: false, gestWeeks: 40, birthOrder: 2 },
      checks: { vac_bcg: 5 },
    });
    expect(saved.children[0].gender).toBe('unknown');
    expect(saved.children[0].completedIds).toEqual({ vac_bcg: 5 });
    // 2024-05-10 태어난 아이 · 2026-12-01 → 생후 30개월 (30~47개월은 3y)
    expect(characterKey(saved.children[0], TODAY)).toBe('boy_3y');
  });

  it('boy·girl은 그대로 살리고, 모르는 값은 unknown으로 읽는다', () => {
    const base = { nickname: '아이', birthDate: '2025-12-01', isDueDate: false };
    expect(normalizeChild({ ...base, gender: 'girl' })?.gender).toBe('girl');
    expect(normalizeChild({ ...base, gender: 'boy' })?.gender).toBe('boy');
    for (const junk of ['female', 'GIRL', 1, true, null, undefined, {}]) {
      expect(normalizeChild({ ...base, gender: junk })?.gender).toBe('unknown');
    }
    expect(genderOf({ gender: 'girl' })).toBe('girl');
    expect(genderOf({})).toBe('unknown');
    expect(genderOf(null)).toBe('unknown');
  });

  it('성별을 바꾸면 그 아이의 캐릭터만 바뀐다', () => {
    const kid = baby('2025-12-01', 'boy');
    expect(characterKey(kid, TODAY)).toBe('boy_12m');
    expect(characterKey({ ...kid, gender: 'girl' }, TODAY)).toBe('girl_12m');
    expect(characterKey({ ...kid, gender: 'unknown' }, TODAY)).toBe('boy_12m');
  });
});

describe('v9 · 화면 연결', () => {
  it('온보딩에 성별 칩 세 개가 있다', () => {
    expect(onboardingSrc).toContain('<GenderChips');
    expect(onboardingSrc).toContain('gender,');
    expect(genderChipsSrc).toContain('아직 몰라요');
    expect(genderChipsSrc).toContain('아들');
    expect(genderChipsSrc).toContain('딸');
    expect(genderChipsSrc).toMatch(/aria-pressed=\{value === o\.value\}/);
  });

  it('아이 정보 수정 화면에서도 성별을 바꿀 수 있다', () => {
    // v9.1에서 입력 칸을 ChildFormFields로 모아 설정과 홈 수정 시트가 같은 칸을 쓴다
    expect(childFormFieldsSrc).toContain('<GenderChips');
    expect(childFormFieldsSrc).toContain('gender');
    expect(settingsSrc).toContain('ChildFormFields');
    expect(childFormLibSrc).toContain('genderOf(child)');
  });

  it('홈 진행률 링 가운데와 시기 카드가 그 시기 캐릭터 이미지를 그린다', () => {
    expect(homeSrc).toContain('characterSrc');
    expect(homeSrc).toMatch(/<button[^>]*className="hero-ring-mark"/);
    expect(homeSrc).toContain('hero-ring-face');
    expect(homeSrc).toMatch(/<img src=\{artSrc\} alt="" width=\{52\}/);
    expect(homeSrc).toMatch(/<img src=\{character\} alt="" width=\{48\}/);
    // 그림이 없어도 아래 시기 카드는 그대로 시기 이야기를 연다
    expect(homeSrc).toMatch(/className="hero-stage" onClick=\{\(\) => setGrowthOpen\(true\)\}/);
    expect(homeSrc).toContain('<GrowthSheet');
  });

  it('성장 시트 상단에 지금 시기 캐릭터가 크게 들어간다', () => {
    expect(growthSheetSrc).toContain('artSrc');
    expect(growthSheetSrc).toMatch(/className="growth-art"[\s\S]*<img src=\{artSrc\}/);
  });

  it('서비스워커가 v9 키로 캐릭터를 캐시한다', () => {
    // v9.1·v9.2에서 캐시 키를 올렸다 — v9 키가 그대로면 옛 캐릭터 목록이 남는다
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v9\.(1|2|3|4|5|6|7|7\.1|7\.2|7\.3)-2026-12-01|v10(?:\.[1-6])?-2026-12-18|v10\.7(?:\.\d+)?-2026-12-(?:19|20|24))'/);
    expect(swSrc).toContain("url.pathname.startsWith('/characters/')");
    expect(swSrc).not.toContain('gachi-baby-v8-2026-11-30');
  });
});
