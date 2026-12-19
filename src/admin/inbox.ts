/**
 * 인박스 — 없는 한자 제보(naming_reports) · 사용자 의견(naming_feedback) · 오류 신호(baby_events client_error).
 * 계산은 여기 한 벌만 두고 인박스 탭·개요 숫자·작명 탭 요약이 같이 쓴다(화면 없이 테스트).
 */
import type { HanjaDb } from './naming';
import { PAGE_LABEL } from '../lib/analytics';
import type { StatRow } from './stats';

export interface ReportRow {
  id: number;
  created_at: string;
  eum: string;
  hanja: string;
  hun: string;
  src: string;
  forced: boolean;
  status: 'open' | 'done' | 'impossible';
  handled_at: string | null;
}
export interface FeedbackRow {
  id: number;
  created_at: string;
  msg: string;
  tab: string;
  device: '' | 'mobile' | 'pc';
}

export type ReportState = 'wait' | 'done' | 'reject' | 'added' | 'had';
export interface ReportGroup {
  key: string;
  eum: string;
  hanja: string;
  hun: string[];
  where: string[];
  n: number;
  last: string;
  force: boolean;
  /** 이 그룹에 속한 제보 행 id 전부(처리 상태를 한꺼번에 바꿀 때) */
  ids: number[];
  state: ReportState;
  /** 추가됨·원래 있음일 때 해당 한자 */
  chars: string;
  addedDate: string;
}

/**
 * 제보를 '소리|한자'로 묶어 상태를 정한다.
 *  - 한자가 모두 앱에 있으면 추가됨(추가 기록이 있을 때) / 원래 있음(목록에서 뺀다)
 *  - 소리+뜻만 적은 제보는 같은 소리·같은 뜻 한자가 있으면 추가된 것으로 본다('다른 글자예요'로 보낸 제보 제외)
 *  - 관리자가 고른 처리 완료(status done) · 처리 불가(status impossible) — 아니면 대기
 */
export function reportGroups(rows: ReportRow[], db: HanjaDb): ReportGroup[] {
  type G = Omit<ReportGroup, 'state' | 'chars' | 'addedDate' | 'hun' | 'where'> & { hun: Set<string>; where: Set<string>; done: boolean; impossible: boolean };
  const map = new Map<string, G>();
  for (const r of rows) {
    const eum = String(r.eum ?? '');
    const hanja = String(r.hanja ?? '');
    const key = (eum || '?') + '|' + hanja;
    const g: G = map.get(key) ?? { key, eum, hanja, hun: new Set(), where: new Set(), n: 0, last: r.created_at, force: false, ids: [], done: false, impossible: false };
    g.n++;
    g.ids.push(r.id);
    if (r.forced) g.force = true;
    if (r.hun) g.hun.add(String(r.hun));
    if (r.src) g.where.add(String(r.src));
    if (r.status === 'done') g.done = true;
    if (r.status === 'impossible') g.impossible = true;
    if (r.created_at > g.last) g.last = r.created_at;
    map.set(key, g);
  }
  const ORDER: Record<ReportState, number> = { wait: 0, done: 1, reject: 1.5, added: 2, had: 3 };
  const out: ReportGroup[] = [];
  for (const g of map.values()) {
    const okOf = (cs: string): Pick<ReportGroup, 'state' | 'chars' | 'addedDate'> => {
      const add = [...cs].filter((c) => db.addedAt[c]);
      return add.length ? { state: 'added', chars: cs, addedDate: db.addedAt[add[0]] } : { state: 'had', chars: cs, addedDate: '' };
    };
    let st: Pick<ReportGroup, 'state' | 'chars' | 'addedDate'> | null = null;
    if (g.hanja && [...g.hanja].every((c) => db.set.has(c))) st = okOf(g.hanja);
    else if (!g.hanja && g.eum && g.hun.size && !g.force) {
      const found = [...g.hun].map((w) => db.findByHun(g.eum, w));
      if (found.every(Boolean)) st = okOf([...new Set(found)].join(''));
    }
    if (!st) st = g.done ? { state: 'done', chars: '', addedDate: '' } : g.impossible ? { state: 'reject', chars: '', addedDate: '' } : { state: 'wait', chars: '', addedDate: '' };
    const { done: _d, impossible: _i, ...rest } = g;
    void _d;
    void _i;
    out.push({ ...rest, hun: [...g.hun], where: [...g.where], ...st });
  }
  return out
    .filter((g) => g.state !== 'had')
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.n - a.n || (b.last > a.last ? 1 : -1));
}
export const waitCount = (groups: ReportGroup[]) => groups.filter((g) => g.state === 'wait').length;
export function reportSummary(groups: ReportGroup[]): string {
  const n = (s: ReportState) => groups.filter((g) => g.state === s).length;
  return `대기 ${n('wait')}종 · 추가됨 ${n('added')}종 · 처리 완료 ${n('done')}종 · 처리 불가 ${n('reject')}종`;
}

/** 제보한 곳(src) 이름 */
export const SRC_LABEL: Record<string, string> = { find: '한자 찾기', compare: '이름 비교', mine: '이름 비교', rec: '이름 추천', saved: '저장' };
export const srcLabel = (s: string) => SRC_LABEL[s] ?? s;
/** 의견을 보낸 탭 이름 */
export const TAB_KO: Record<string, string> = { rec: '이름 추천', find: '한자 찾기', mine: '이름 비교', saved: '저장' };
export const tabLabel = (t: string) => TAB_KO[t] ?? t;
export const deviceLabel = (d: string) => (d === 'mobile' ? '휴대폰' : d === 'pc' ? 'PC' : '—');
/** 3일 이내면 NEW (정확히 3일 전은 아님) */
export const isNew = (iso: string, now = Date.now()) => now - Date.parse(iso) < 3 * 86400000;

export interface FeedbackItem {
  id: number;
  at: string;
  msg: string;
  tab: string;
  device: string;
  isNew: boolean;
}
/** 의견 목록 — 최신순, 라벨 붙임(글은 화면에서 반드시 이스케이프) */
export function feedbackList(rows: FeedbackRow[], now = Date.now()): FeedbackItem[] {
  return rows
    .slice()
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .map((r) => ({ id: r.id, at: r.created_at, msg: String(r.msg ?? ''), tab: r.tab ? tabLabel(r.tab) : '', device: deviceLabel(r.device), isNew: isNew(r.created_at, now) }));
}

export const KIND_LABEL: Record<string, string> = { chunk_load: '화면 코드 못 받음', api_error: '서버 요청 실패', unhandled: '처리 안 된 오류' };
export interface ErrorSignalView {
  total: number;
  byKind: [string, number][];
  byRoute: [string, number][];
  recent: { at: string; kind: string; route: string }[];
}
/** 오류 신호 — kind·route만 본다(다른 meta는 무시) */
export function errorSignals(rows: StatRow[], limit = 30): ErrorSignalView {
  const list = rows
    .filter((r) => r.event === 'client_error')
    .map((r) => ({ at: r.created_at, kind: String(r.meta?.kind ?? 'unhandled'), route: String(r.meta?.route ?? 'other') }))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const tally = (k: 'kind' | 'route') => {
    const m = new Map<string, number>();
    list.forEach((x) => m.set(x[k], (m.get(x[k]) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  return { total: list.length, byKind: tally('kind'), byRoute: tally('route'), recent: list.slice(0, limit) };
}
export const kindLabel = (k: string) => KIND_LABEL[k] ?? k;
export const routeLabel = (r: string) => (r === 'other' ? '그 밖의 화면' : (PAGE_LABEL[r] ?? r));
export const ERROR_EMPTY = '앱 오류 이벤트는 아직 없어요';
