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
export type DayPurpose = Exclude<Purpose, 'birth'>;
export type Gender = 'M' | 'F';
export type El = '木' | '火' | '土' | '金' | '水';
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
export interface Pillar {
  label: string;
  stem: string;
  branch: string;
  sEl: El;
  bEl: El;
}
/** 엔진이 계산한 사주 — 공유 링크로 받은 사람에게는 pillars·animal이 없다 */
export interface Saju {
  need: El[];
  avoid: El[];
  dB: number;
  yB: number;
  dayMaster: { el: El };
  pillars?: Pillar[];
  animal?: string;
  hourKnown?: boolean;
}
export interface Person {
  name: string;
  gender: Gender;
  lunarYear: number;
  sj: Saju;
}

export interface DayInfo extends Ymd {
  J: number;
  key: string;
  dS: number;
  dB: number;
  gzKo: string;
  sEl: El;
  bEl: El;
  lunar?: { m: number; d: number; leap?: boolean } | null;
  son: string;
  sonEmpty: boolean;
  geonje: string;
  hwangdo: string;
  hdGood: boolean;
  wd: number;
  week: string;
  weekend: boolean;
  holiday?: string | null;
}
export interface DayScore {
  info: DayInfo;
  total: number;
  grade: '대길' | '길' | '보통' | '아쉬움' | '피할 날';
  parts: { k: string; max: number; pt: number; why: string }[];
  warns: string[];
  tags: string[];
  sg: { who: string; nm: string }[];
  hardWhy: string;
  /** 화면에서 붙이는 값: 고른 요일에 맞는 날인지 */
  pass?: boolean;
}
export interface BirthClock {
  text: string;
  safe: string;
  mid: number;
}
export interface BirthCell extends Ymd {
  date: string;
  b: number;
  total: number;
  grade: 'top' | 'rec' | 'mid' | 'care';
  hard: boolean;
  pillars: string[];
  clock: BirthClock;
  info: DayInfo;
  sj: { pillars: Pillar[]; need: El[] };
  raw: Record<El, number>;
  parts: { k: string; ko: string; pt: number; max: number; r?: number }[];
  codes: { c: string; i?: number; el?: El }[];
  top: El[];
}
export interface BirthResult {
  reg: Region;
  cols: number[];
  grid: { info: DayInfo; cells: BirthCell[] }[];
  ranking: BirthCell[];
  avoid: BirthCell[];
  all: BirthCell[];
}
export interface Region {
  id: string;
  ko: string;
}
export type Pref = 'all' | 'am' | 'pm';

interface TaegilApi {
  STEMS: string[];
  BRANCHES: string[];
  BRANCHES_KO: string[];
  ANIMALS: string[];
  ELS: El[];
  EL_KO: Record<El, string>;
  GEONJE_MEAN: Record<string, string>;
  DIR8: string[];
  PURPOSE: Record<DayPurpose, { ko: string; favWhy: string; fav: Set<string> }>;
  person: (p: PersonInput) => Person;
  scan: (purpose: DayPurpose, people: Person[], from: Ymd, to: Ymd, opt?: { dir?: string }) => DayScore[];
  scoreDay: (purpose: DayPurpose, people: Person[], info: DayInfo, opt?: { dir?: string }) => Omit<DayScore, 'info'>;
  dayInfo: (y: number, m: number, d: number) => DayInfo;
  toSolar: (y: number, m: number, d: number, leap?: boolean) => Ymd | null;
  jdn: (y: number, m: number, d: number) => number;
  fromJdn: (j: number) => Ymd;
  holidays: (y: number) => Record<string, string>;
  yearDirs: (y: number, m: number, d: number) => { yearB: number; animal: string; daejang: string; samsal: string };
  dirParts: (dir: string) => string[];
}
interface BirthApi {
  REGIONS: Region[];
  COLS: Record<Pref, number[]>;
  GRADE_KO: Record<BirthCell['grade'], string>;
  region: (id: string) => Region;
  clockOf: (b: number, reg: Region) => { text: string };
  analyze: (parents: Person[], from: Ymd, to: Ymd, pref: Pref, regionId: string) => BirthResult;
  describe: (cell: BirthCell, parents: Person[]) => { line: string; good: string[]; care: string[] };
  tips: (cell: BirthCell) => string[];
  codeText: (code: BirthCell['codes'][number], parents: Person[], cell: BirthCell) => string;
  wa: (name: string) => string;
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
