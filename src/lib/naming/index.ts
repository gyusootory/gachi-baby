/**
 * 아기 작명 — 가치작명소 성명학 엔진(원본 JS)을 앱 안에서 쓰는 얇은 타입 층.
 * 한자 사전은 크기가 커서 작명 화면에 들어갈 때만 따로 내려받는다(별도 청크).
 * 모든 계산은 기기 안에서 하고, 이름·생년월일은 어디로도 보내지 않는다.
 */
import engineSrc from './vendor/engine.js?raw';

const host = globalThis as unknown as Record<string, unknown>;
if (!host.Naming) new Function(engineSrc).call(globalThis);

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
  hourKnown: boolean;
  pillars: { label: string; stem: string; branch: string; ko: string; sEl: El; bEl: El }[];
  animal: string;
  dayMaster: { stem: string; ko: string; el: El };
  count: Record<El, number>;
  need: El[];
  avoid: El[];
  strong: boolean;
  jieqiDay: boolean;
}
export interface Gyeok {
  key: string;
  age: string;
  num: number;
  grade: 0 | 1 | 2;
  name?: string;
  desc?: string;
}
export interface Evaluation {
  total: number;
  grade: string;
  parts: { suri: number; yinyang: number; sound: number; sam: number; ja: number };
  gyeok: Gyeok[];
  yy: string[];
  sEls: (El | null)[];
  gEls: El[];
  jaNote: string[];
  warn: string[];
}
export interface Ranked {
  given: (Hanja & { ko: string })[];
  ev: Evaluation;
}

interface NamingApi {
  EL_KO: Record<El, string>;
  GRADE_KO: string[];
  saju: (o: { y: number; m: number; d: number; hour: number | null; minute: number | null; correct?: boolean }) => Saju;
  index: (rows: unknown[]) => void;
  indexExt: (rows: unknown[]) => void;
  candidates: (syl: string, ext?: boolean) => Hanja[];
  rankHanja: (sur: Surname, syl: string[], sj: Saju | null, fixed: null, strict: boolean, ext?: boolean) => Ranked[];
}
export const Naming = (globalThis as unknown as { Naming: NamingApi }).Naming;

type SurRow = [string, string, number[], El[]];
let surnames: Surname[] | null = null;
let extLoaded = false;

/** 기본 한자(엄선 575자)·성씨 사전 — 별도 청크로 받아 엔진에 색인 */
export async function loadCore(): Promise<Surname[]> {
  if (surnames) return surnames;
  const mod = await import('./data/core.json');
  const data = (mod.default ?? mod) as unknown as { hanja: unknown[]; surnames: SurRow[] };
  Naming.index(data.hanja);
  surnames = data.surnames.map(([ko, hanja, strokes, els]) => ({ ko, hanja, strokes, els }));
  return surnames;
}

/** 인명용 확장 사전(약 6,800자) — '이름 풀이'에서 엄선 한자에 없는 소리일 때만 받는다 */
export async function loadExt(): Promise<void> {
  if (extLoaded) return;
  const mod = await import('./data/ext.json');
  Naming.indexExt((mod.default ?? mod) as unknown as unknown[]);
  extLoaded = true;
}
export const extReady = () => extLoaded;
