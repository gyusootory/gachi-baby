import type { Child, Gender } from '../types';
import { ageInMonths, ageInMonthsDays, correctedBirthDate, isPreterm } from './date';
import { prenatalWeek } from '../data/growthStages';

/**
 * 가치육아 v9 — 시기별 3D 클레이 캐릭터 83종 매핑
 *
 * public/characters 안의 WebP 한 장을 아이의 지금 시기와 성별로 고른다.
 * - 출산 전: 임신 4~42주 → prenatal_{주}w.webp (4주 미만은 4w, 42주 초과는 42w)
 * - 출산 후: girl 이면 girl_, boy·unknown(고르지 않음)이면 boy_ 접두사
 *   0~12개월은 개월 그대로({m}m), 이후는 시기 묶음(15m·18m·21m·24m·3y~7y)
 *
 * 주수는 시기 이야기(growthStages)와 같은 계산(prenatalWeek)을 쓰고,
 * 미숙아 교정연령도 시기 이야기와 같은 기준(24개월 미만)을 따라 화면 글과 그림이 어긋나지 않는다.
 */

/** 캐릭터 파일이 있는 출산 후 시기 — 위에서부터 차례로 덮는다 */
const POSTNATAL_STEPS: { upToMonth: number; stage: string }[] = [
  { upToMonth: 12, stage: '' }, // 0~12개월은 개월 수 그대로 (`${m}m`)
  { upToMonth: 15, stage: '15m' },
  { upToMonth: 18, stage: '18m' },
  { upToMonth: 21, stage: '21m' },
  { upToMonth: 29, stage: '24m' },
  { upToMonth: 47, stage: '3y' },
  { upToMonth: 59, stage: '4y' },
  { upToMonth: 71, stage: '5y' },
  { upToMonth: 83, stage: '6y' },
  { upToMonth: Infinity, stage: '7y' },
];

/** 캐릭터 성별 접두사 — 고르지 않았으면(unknown) 아들 그림을 쓴다 */
export function genderPrefix(gender?: Gender | null): 'boy_' | 'girl_' {
  return gender === 'girl' ? 'girl_' : 'boy_';
}

/** 고른 성별 값 — 저장된 값이 이상하면 '아직 몰라요'로 읽는다 */
export function genderOf(child: { gender?: Gender | null } | null | undefined): Gender {
  const g = child?.gender;
  return g === 'boy' || g === 'girl' ? g : 'unknown';
}

/** 출산 전 주수 → 파일 키 (4 미만 4w, 42 초과 42w) */
export function prenatalCharacterKey(week: number): string {
  const w = !Number.isFinite(week) ? 40 : Math.min(42, Math.max(4, Math.round(week)));
  return `prenatal_${w}w`;
}

/** 출산 후 개월 수 → 시기 (0~12개월은 `5m`처럼 개월 수 그대로) */
export function postnatalCharacterStage(months: number): string {
  const m = Number.isFinite(months) ? Math.max(0, Math.floor(months)) : 0;
  for (const step of POSTNATAL_STEPS) {
    if (m <= step.upToMonth) return step.stage || `${m}m`;
  }
  return '7y';
}

/** 출산 후 개월 수 + 성별 → 파일 키 (`girl_4y`) */
export function postnatalCharacterKey(months: number, gender?: Gender | null): string {
  return `${genderPrefix(gender)}${postnatalCharacterStage(months)}`;
}

/** 아이의 오늘 시기에 맞는 캐릭터 키 — 출산 전이면 주수, 출산 후면 월령·연령 */
export function characterKey(child: Child, todayISO: string): string {
  const dueISO = child.dueDate || child.birthDate;
  if (child.birthDate > todayISO) {
    return prenatalCharacterKey(prenatalWeek(dueISO, todayISO).week);
  }
  const { months } = ageInMonthsDays(child.birthDate, todayISO);
  const corrected = isPreterm(child) && months < 24 ? correctedBirthDate(child) : null;
  const basis = corrected ? ageInMonths(corrected, todayISO) : months;
  return postnatalCharacterKey(basis, genderOf(child));
}

/** 화면에 바로 쓰는 경로 — public/characters 아래 정적 파일 */
export function characterSrc(child: Child, todayISO: string): string {
  return `/characters/${characterKey(child, todayISO)}.webp`;
}

/** 83종 전체 키 — 테스트와 점검 화면이 실제 파일과 대조한다 */
export function allCharacterKeys(): string[] {
  const keys: string[] = [];
  for (let w = 4; w <= 42; w += 1) keys.push(`prenatal_${w}w`);
  for (const gender of ['boy', 'girl'] as const) {
    for (let m = 0; m <= 12; m += 1) keys.push(`${gender}_${m}m`);
    for (const stage of ['15m', '18m', '21m', '24m', '3y', '4y', '5y', '6y', '7y']) {
      keys.push(`${gender}_${stage}`);
    }
  }
  return keys;
}

/** 캐릭터가 몇 가지인지 — 화면 안내·테스트용 */
export const CHARACTER_COUNT = 83;
