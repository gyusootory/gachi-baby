/**
 * 길일찾기 — 가치택일 엔진(원본 JS)을 앱 안에서 바로 쓰는 얇은 타입 층.
 * 네트워크 없이 기기 안에서만 계산한다. 생년월일은 어디로도 보내지 않는다.
 */
import lunarSrc from './vendor/lunar.js?raw';
import engineSrc from './vendor/engine.js?raw';
import birthSrc from './vendor/birth.js?raw';

// 원본 세 파일은 브라우저 전역(window)에 붙는 옛 방식 스크립트다.
// 번들러·테스트 환경마다 모듈 처리 방식이 달라 결과가 어긋나지 않도록, 원문을 그대로 전역에서 한 번 실행한다.
const host = globalThis as unknown as Record<string, unknown>;
if (!host.TaekilBirth) {
  for (const src of [lunarSrc, engineSrc, birthSrc]) new Function(src).call(globalThis);
}

export type Purpose = 'birth' | 'wed' | 'move' | 'open' | 'contract';
export type Gender = 'M' | 'F';
export interface Ymd {
  y: number;
  m: number;
  d: number;
}
export interface PersonInput extends Ymd {
  name: string;
  gender: Gender;
  hour: number | null;
  minute: number;
}
/** 엔진이 돌려주는 사람 정보(사주 포함) — 안쪽 구조는 엔진이 정한다 */
export type Person = PersonInput & { sj: unknown; lunarYear: number };

export interface DayInfo extends Ymd {
  key: string;
  week: string;
  weekend: boolean;
  holiday?: string | null;
  sonEmpty: boolean;
  hwangdo: string;
  geonje: string;
}
export interface DayScore {
  info: DayInfo;
  total: number;
  grade: '대길' | '길' | '보통' | '아쉬움' | '피할 날';
  parts: { k: string; max: number; pt: number; why: string }[];
  warns: string[];
  tags: string[];
  hardWhy: string;
}
export interface BirthCell {
  date: string;
  b: number;
  total: number;
  grade: 'top' | 'rec' | 'mid' | 'care';
  hard: boolean;
  pillars: string[];
  clock: { text: string; safe: string; mid: number };
  info: DayInfo;
}
export interface BirthResult {
  ranking: BirthCell[];
  avoid: BirthCell[];
  all: BirthCell[];
}
export interface Region {
  id: string;
  ko: string;
}

interface TaegilApi {
  PURPOSE: Record<Exclude<Purpose, 'birth'>, { ko: string; favWhy: string }>;
  person: (p: PersonInput) => Person;
  scan: (purpose: Exclude<Purpose, 'birth'>, people: Person[], from: Ymd, to: Ymd, opt?: { dir?: string }) => DayScore[];
  toSolar: (y: number, m: number, d: number, leap?: boolean) => Ymd | null;
}
interface BirthApi {
  REGIONS: Region[];
  GRADE_KO: Record<BirthCell['grade'], string>;
  analyze: (parents: Person[], from: Ymd, to: Ymd, pref: 'all' | 'am' | 'pm', regionId: string) => BirthResult;
  describe: (cell: BirthCell, parents: Person[]) => { line: string; good: string[]; care: string[] };
  tips: (cell: BirthCell) => string[];
}

const g = globalThis as unknown as { Taegil: TaegilApi; TaekilBirth: BirthApi };
export const Taegil = g.Taegil;
export const TaekilBirth = g.TaekilBirth;

export const PURPOSE_TABS: { key: Purpose; label: string }[] = [
  { key: 'birth', label: '출산(제왕절개)' },
  { key: 'wed', label: '결혼' },
  { key: 'move', label: '이사' },
  { key: 'open', label: '개업' },
  { key: 'contract', label: '계약' },
];

export const BIRTH_GRADE_LABEL: Record<BirthCell['grade'], string> = { top: '최상', rec: '추천', mid: '보통', care: '주의' };

/** 가치육아의 거주 지역 → 가치택일 지역(경도 보정용) */
export function regionIdOf(region?: string): string {
  if (!region) return 'seoul';
  if (region.includes('남양주') || region.startsWith('경기')) return 'gyeonggi';
  const map: Record<string, string> = {
    서울: 'seoul', 부산: 'busan', 대구: 'daegu', 인천: 'incheon', 광주: 'gwangju', 대전: 'daejeon',
  };
  const hit = Object.keys(map).find((k) => region.startsWith(k));
  return hit ? map[hit] : 'seoul';
}

export function ymdOf(iso: string): Ymd {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

/** 'YYYY-MM-DD'(양력 또는 음력) → 양력 Ymd. 음력이 없는 날이면 null */
export function solarOf(iso: string, lunar: boolean, leap = false): Ymd | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const v = ymdOf(iso);
  return lunar ? Taegil.toSolar(v.y, v.m, v.d, leap) : v;
}

/** 'HH:MM' → 시·분, 비었으면 모름(null) */
export function timeOf(hhmm: string): { hour: number | null; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : { hour: null, minute: 0 };
}

export function hm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
