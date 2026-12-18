/**
 * 아기 작명 — 가치작명소 성명학 엔진(원본 JS)을 앱 안에서 쓰는 얇은 타입 층.
 * 한자 사전은 크기가 커서 작명 화면에 들어갈 때만 따로 내려받는다(별도 청크).
 * 모든 계산은 기기 안에서 하고, 이름·생년월일은 어디로도 보내지 않는다.
 */
import { KEYS } from '../storageKeys';
import { NAMING_SUPABASE_KEY, NAMING_SUPABASE_URL } from './remote';
import engineSrc from './vendor/engine.js?raw';
import lunarSrc from '../lucky-day/vendor/lunar.js?raw';

const host = globalThis as unknown as Record<string, unknown>;
if (!host.Naming) new Function(engineSrc).call(globalThis);
// 음력 생일 → 양력 변환(한국천문연구원 기준 데이터) — 길일찾기와 같은 원본 파일
if (!host.KoreanLunarCalendar) new Function(lunarSrc).call(globalThis);

interface LunarCal {
  setLunarDate(y: number, m: number, d: number, leap: boolean): boolean;
  getSolarCalendar(): { year: number; month: number; day: number };
}
export const KoreanLunarCalendar = (globalThis as unknown as { KoreanLunarCalendar: new () => LunarCal }).KoreanLunarCalendar;

export type El = '木' | '火' | '土' | '金' | '水';
export interface Hanja {
  ch: string;
  eum: string;
  hun: string;
  strokes: number;
  el: El;
  mean: string;
  inm: boolean;
  ext?: boolean;
}
export interface Surname {
  ko: string;
  hanja: string;
  strokes: number[];
  els: El[];
}
export interface Saju {
  input: { y: number; m: number; d: number };
  hourKnown: boolean;
  hourEdge: number | null;
  pillars: { label: string; stem: string; branch: string; ko: string; sEl: El; bEl: El }[];
  animal: string;
  dayMaster: { stem: string; ko: string; el: El };
  count: Record<El, number>;
  raw: Record<El, number>;
  need: El[];
  avoid: El[];
  strong: boolean;
  jieqi: string;
  tzNote: string;
  jieqiDay: boolean;
}
/** 투표 화면처럼 '필요한·많은 기운'만 아는 경우 */
export type SajuLite = Pick<Saju, 'need' | 'avoid'> & Partial<Saju>;
export interface Gyeok {
  key: string;
  age: string;
  num: number;
  grade: 0 | 1 | 2;
  name: string;
  desc: string;
}
export interface Evaluation {
  total: number;
  grade: string;
  parts: { suri: number; yinyang: number; sound: number; sam: number; ja: number };
  gyeok: Gyeok[];
  yy: string[];
  mixed: boolean;
  syl: string[];
  sEls: El[];
  soundRel: string[];
  sam: El[];
  samRel: string[];
  gEls: El[];
  jaNote: string[];
  warn: string[];
}
export type Given = Hanja & { ko: string };
export interface Ranked {
  given: Given[];
  ev: Evaluation;
}

interface NamingApi {
  ELS: El[];
  EL_KO: Record<El, string>;
  GEN: Record<El, El>;
  CHO_NAME: string;
  GRADE_KO: string[];
  decompose: (s: string) => { cho: number; jung: number; jong: number } | null;
  saju: (o: { y: number; m: number; d: number; hour: number | null; minute: number | null; correct?: boolean }) => Saju;
  index: (rows: unknown[]) => void;
  indexExt: (rows: unknown[]) => void;
  candidates: (syl: string, ext?: boolean) => Hanja[];
  byChar: (c: string) => Hanja | undefined;
  evaluate: (sur: Surname, given: Given[], sj: SajuLite | null) => Evaluation;
  rankHanja: (
    sur: Surname,
    syl: string[],
    sj: SajuLite | null,
    fixed: (Hanja | null)[] | null,
    strict: boolean,
    ext?: boolean
  ) => Ranked[];
}
export const Naming = (globalThis as unknown as { Naming: NamingApi }).Naming;

type SurRow = [string, string, number[], El[]];
let surnames: Surname[] | null = null;
let extLoaded = false;

// ---------- 관리자가 추가한 한자(가치작명소 hanja_extra) ----------
/** [한자, 음, 뜻, 획수, 자원오행, 부수, 풀이, 인명용(1)] */
export type HanjaRow = [string, string, string, number, El, number, string, number?];
export interface ExtraRow {
  ch: string;
  eum: string;
  hun: string;
  strokes: number;
  elem: El;
  radical?: number;
  meaning?: string | null;
  notice?: boolean;
  created_at?: string;
}
let coreRows: HanjaRow[] = [];
let extraRows: ExtraRow[] = [];
const EXTRA_CACHE = KEYS.namingExtra;
function readExtraCache(): ExtraRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(EXTRA_CACHE) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
/**
 * 원본 mergeExtra 그대로: 없는 (한자, 음)이면 새 행(인명용 확인됨)을 더하고,
 * 이미 있으면 관리자가 더한 뜻을 '·'로 이어 붙인다(같은 뜻은 두 번 붙이지 않음).
 */
export function mergeExtraInto(rows: HanjaRow[], extra: ExtraRow[]): HanjaRow[] {
  extra.forEach((r) => {
    if (!r || !r.ch || !r.eum) return;
    const h = rows.find((x) => x[0] === r.ch && x[1] === r.eum);
    if (!h) rows.push([r.ch, r.eum, r.hun, +r.strokes, r.elem, +(r.radical ?? 0) || 0, r.meaning || r.hun, 1]);
    else if (r.hun && !h[2].split('·').includes(r.hun)) h[2] = `${h[2]}·${r.hun}`;
  });
  return rows;
}
function mergeExtraRows(extra: ExtraRow[]) {
  if (!extra.length) return;
  extraRows = extra;
  mergeExtraInto(coreRows, extra);
}
export const extraList = () => extraRows;


/** 기본 한자(엄선 575자)·성씨 사전 — 별도 청크로 받아 엔진에 색인 */
export async function loadCore(): Promise<Surname[]> {
  if (surnames) return surnames;
  const mod = await import('./data/core.json');
  const data = (mod.default ?? mod) as unknown as { hanja: unknown[]; surnames: SurRow[] };
  coreRows = data.hanja.slice() as HanjaRow[];
  mergeExtraRows(readExtraCache());
  Naming.index(coreRows);
  surnames = data.surnames.map(([ko, hanja, strokes, els]) => ({ ko, hanja, strokes, els }));
  return surnames;
}

/** 인명용 확장 사전(약 6,800자) — '한자 찾기·이름 비교'에서 엄선 한자에 없는 소리일 때만 받는다 */
export async function loadExt(): Promise<void> {
  if (extLoaded) return;
  const mod = await import('./data/ext.json');
  Naming.indexExt((mod.default ?? mod) as unknown as unknown[]);
  extLoaded = true;
}
export const extReady = () => extLoaded;


/**
 * 관리자가 추가한 한자를 받아 합친다(실서비스 https에서만). 실패하면 조용히 넘어간다.
 * 받은 목록은 이 기기에 캐시해 두고 다음에 인터넷이 없어도 쓴다. 새로 합쳤으면 true.
 */
export async function fetchExtra(): Promise<boolean> {
  if (typeof location === 'undefined' || location.protocol !== 'https:' || /claude|anthropic|localhost/.test(location.hostname)) return false;
  try {
    const r = await fetch(
      `${NAMING_SUPABASE_URL}/rest/v1/hanja_extra?select=ch,eum,hun,strokes,elem,radical,meaning,notice,created_at&order=created_at.asc`,
      { headers: { apikey: NAMING_SUPABASE_KEY } }
    );
    if (!r.ok) return false;
    const rows = (await r.json()) as unknown;
    if (!Array.isArray(rows)) return false;
    try {
      localStorage.setItem(EXTRA_CACHE, JSON.stringify(rows));
    } catch {
      /* 캐시를 못 해도 이번에는 쓴다 */
    }
    mergeExtraRows(rows as ExtraRow[]);
    Naming.index(coreRows);
    return true;
  } catch {
    return false;
  }
}
