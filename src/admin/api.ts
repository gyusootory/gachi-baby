/**
 * 통합 관리자 데이터 접근 — 모든 요청은 메인 프로젝트(MAIN_PROJECT) 하나로만 간다.
 * 401 → 세션 삭제 + AuthError · 403 → PermissionError · 404 → TableMissingError(표 이름)
 */
import { AuthError, MAIN_PROJECT, clearSession, ensureToken, type AuthDeps } from './auth';
import { kstStartIso, type StatRow } from './stats';
import type { ExtraRow } from './naming';
import type { FeedbackRow, ReportRow } from './inbox';
import type { NoticeRow } from './ops';

export class PermissionError extends Error {
  constructor(public table: string) {
    super(`${table}: 권한이 없어요. SQL의 관리자 이메일이 로그인 이메일과 같은지 확인해 주세요`);
    this.name = 'PermissionError';
  }
}
export class TableMissingError extends Error {
  constructor(public table: string) {
    super(`${table} 표가 아직 없어요. supabase/naming.sql 설정이 필요해요`);
    this.name = 'TableMissingError';
  }
}

let deps: AuthDeps = {};
/** 테스트용 — fetch·저장소·시계 바꿔 끼우기 */
export function configureApi(d: AuthDeps) {
  deps = d;
}
const fx = () => deps.fetchImpl ?? fetch;
const tableOf = (path: string) => path.split(/[?/]/)[0];

export async function sbFetch<T = unknown>(path: string, opt: RequestInit = {}): Promise<T | null> {
  const t = await ensureToken(deps);
  if (!t) throw new AuthError();
  let r: Response;
  try {
    r = await fx()(`${MAIN_PROJECT.url}/rest/v1/${path}`, {
      ...opt,
      headers: {
        apikey: MAIN_PROJECT.key,
        Authorization: 'Bearer ' + t,
        'Content-Type': 'application/json',
        ...(opt.headers as Record<string, string> | undefined),
      },
    });
  } catch {
    throw new Error('인터넷 연결을 확인해 주세요 (서버에 닿지 못했어요).');
  }
  if (r.status === 401) {
    clearSession(deps);
    throw new AuthError();
  }
  if (r.status === 403) throw new PermissionError(tableOf(path));
  if (r.status === 404) throw new TableMissingError(tableOf(path));
  const text = r.status === 204 ? '' : await r.text().catch(() => '');
  const j = text ? (JSON.parse(text) as unknown) : null;
  if (!r.ok) {
    const m = j && typeof j === 'object' ? String((j as Record<string, unknown>).message || (j as Record<string, unknown>).hint || '') : '';
    throw new Error(m || `오류 ${r.status}`);
  }
  return j as T | null;
}

const since = (iso: string) => encodeURIComponent(iso);

/** 가치육아 통계(baby_events) — 1,000줄씩 나눠 가져온다 */
export async function fetchBabyRows(fromDay: string): Promise<StatRow[]> {
  const t = await ensureToken(deps);
  if (!t) throw new AuthError();
  const rows: StatRow[] = [];
  const page = 1000;
  for (let from = 0; from < 200000; from += page) {
    const q = `baby_events?select=created_at,event,visitor,session,device,app_mode,referrer,meta&created_at=gte.${since(kstStartIso(fromDay))}&order=created_at.asc`;
    const part = (await sbFetch<StatRow[]>(q, { headers: { Range: `${from}-${from + page - 1}`, 'Range-Unit': 'items' } })) ?? [];
    rows.push(...part);
    if (part.length < page) break;
  }
  return rows;
}

/* ---------- 한자 추가(hanja_extra) ---------- */
export const fetchHanjaExtra = async () => (await sbFetch<ExtraRow[]>('hanja_extra?select=*&order=created_at.desc')) ?? [];
export const addHanjaExtra = (row: Omit<ExtraRow, 'id' | 'created_at'>) =>
  sbFetch('hanja_extra', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } });
export const deleteHanjaExtra = (id: number) => sbFetch(`hanja_extra?id=eq.${encodeURIComponent(String(id))}`, { method: 'DELETE' });

/* ---------- 인박스 ---------- */
export const fetchNamingReports = async (fromDay: string) =>
  (await sbFetch<ReportRow[]>(`naming_reports?select=*&created_at=gte.${since(kstStartIso(fromDay))}&order=created_at.desc`)) ?? [];
export const fetchNamingFeedback = async (fromDay: string) =>
  (await sbFetch<FeedbackRow[]>(`naming_feedback?select=*&created_at=gte.${since(kstStartIso(fromDay))}&order=created_at.desc`)) ?? [];
/** 제보 처리 상태 바꾸기 — 그룹 안 모든 행 id */
export function reportStatusBody(status: 'open' | 'done' | 'impossible', now = new Date()) {
  return { status, handled_at: status === 'open' ? null : now.toISOString() };
}
export const updateReportStatus = (ids: number[], status: 'open' | 'done' | 'impossible') =>
  sbFetch(`naming_reports?id=in.(${ids.map((i) => Number(i)).filter(Number.isFinite).join(',')})`, {
    method: 'PATCH',
    body: JSON.stringify(reportStatusBody(status)),
    headers: { Prefer: 'return=minimal' },
  });

/* ---------- 공지(app_notices) ---------- */
export const fetchNotices = async () => (await sbFetch<NoticeRow[]>('app_notices?select=*&order=created_at.desc')) ?? [];
export const createNotice = (row: Omit<NoticeRow, 'id' | 'created_at'>) =>
  sbFetch('app_notices', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } });
export const updateNotice = (id: number, patch: Partial<NoticeRow>) =>
  sbFetch(`app_notices?id=eq.${Number(id)}`, { method: 'PATCH', body: JSON.stringify(patch), headers: { Prefer: 'return=minimal' } });
export const deleteNotice = (id: number) => sbFetch(`app_notices?id=eq.${Number(id)}`, { method: 'DELETE' });

/* ---------- DB 연결 상태 ---------- */
export const PROBE_TABLES = ['baby_events', 'hanja_extra', 'naming_reports', 'naming_feedback', 'app_notices'] as const;
export type ProbeState = 'ok' | 'missing' | 'forbidden' | 'error';
export const PROBE_LABEL: Record<ProbeState, string> = {
  ok: '정상',
  missing: '없음(naming.sql 실행 필요)',
  forbidden: '권한 없음',
  error: '오류',
};
export async function probeTables(): Promise<Record<string, ProbeState>> {
  const out: Record<string, ProbeState> = {};
  await Promise.all(
    PROBE_TABLES.map(async (t) => {
      try {
        await sbFetch(`${t}?select=id&limit=1`);
        out[t] = 'ok';
      } catch (e) {
        if (e instanceof AuthError) throw e;
        out[t] = e instanceof TableMissingError ? 'missing' : e instanceof PermissionError ? 'forbidden' : 'error';
      }
    })
  );
  return out;
}
