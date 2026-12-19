/**
 * 통합 관리자 로그인 — Supabase 프로젝트 하나(메인), 세션 하나(sessionStorage · 탭을 닫으면 로그아웃).
 * fetch·저장소·시계를 바꿔 끼울 수 있게 만들어 화면 없이 테스트한다.
 */
import { SUPABASE_KEY, SUPABASE_URL } from '../lib/analytics';

export const MAIN_PROJECT = { url: SUPABASE_URL, key: SUPABASE_KEY } as const;
export const SESSION_KEY = 'gachi-admin-session';

export interface AdminSession {
  access: string;
  refresh: string;
  exp: number;
  email: string;
}
export interface AuthDeps {
  fetchImpl?: typeof fetch;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  now?: () => number;
}
export class AuthError extends Error {
  constructor(msg = 'auth') {
    super(msg);
    this.name = 'AuthError';
  }
}

const st = (d?: AuthDeps) => d?.storage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : undefined);
const fx = (d?: AuthDeps) => d?.fetchImpl ?? fetch;
const nowOf = (d?: AuthDeps) => (d?.now ?? Date.now)();

export function readSession(d?: AuthDeps): AdminSession | null {
  try {
    const v = JSON.parse(st(d)?.getItem(SESSION_KEY) || 'null') as AdminSession | null;
    return v && v.access && v.refresh ? v : null;
  } catch {
    return null;
  }
}
function saveSession(s: AdminSession | null, d?: AuthDeps) {
  try {
    if (s) st(d)?.setItem(SESSION_KEY, JSON.stringify(s));
    else st(d)?.removeItem(SESSION_KEY);
  } catch {
    /* 저장이 막혀도 이번 화면에서는 계속 쓴다 */
  }
}
export const clearSession = (d?: AuthDeps) => saveSession(null, d);

async function token(grant: 'password' | 'refresh_token', body: Record<string, string>, email: string, d?: AuthDeps): Promise<AdminSession> {
  const r = await fx(d)(`${MAIN_PROJECT.url}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: MAIN_PROJECT.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) {
    const m = String(j.error_description || j.msg || j.message || j.error || '');
    throw new Error(r.status === 400 || /invalid/i.test(m) ? '이메일 또는 비밀번호가 맞지 않아요.' : m || '로그인에 실패했어요.');
  }
  const s: AdminSession = {
    access: String(j.access_token),
    refresh: String(j.refresh_token),
    exp: nowOf(d) + (Number(j.expires_in) - 60) * 1000,
    email: String((j.user as { email?: string } | undefined)?.email || email),
  };
  saveSession(s, d);
  return s;
}

/** 로그인 — 성공하면 세션을 저장한다. 실패하면 사람이 읽을 문구로 throw */
export async function login(email: string, pw: string, d?: AuthDeps): Promise<AdminSession> {
  const e = String(email || '').trim();
  if (!e || !pw) throw new Error('이메일과 비밀번호를 입력해 주세요.');
  return token('password', { email: e, password: pw }, e, d);
}

/** 쓸 수 있는 access 토큰 — 없으면 null, 만료면 갱신, 갱신 실패면 세션 삭제 후 AuthError */
export async function ensureToken(d?: AuthDeps): Promise<string | null> {
  const s = readSession(d);
  if (!s) return null;
  if (nowOf(d) <= s.exp) return s.access;
  try {
    return (await token('refresh_token', { refresh_token: s.refresh }, s.email, d)).access;
  } catch {
    clearSession(d);
    throw new AuthError('세션이 끝났어요. 다시 로그인해 주세요.');
  }
}

export function logout(d?: AuthDeps) {
  clearSession(d);
}

/* ---------- 탭 ---------- */
export const TABS = ['overview', 'baby', 'luckyday', 'naming', 'inbox', 'ops'] as const;
export type TabId = (typeof TABS)[number];
export const TAB_LABEL: Record<TabId, string> = {
  overview: '개요',
  baby: '가치육아 전체',
  luckyday: '길일찾기',
  naming: '작명',
  inbox: '인박스',
  ops: '공지·운영',
};
const HASH_ALIAS: Record<string, TabId> = { baby: 'baby', taekil: 'luckyday', luckyday: 'luckyday', naming: 'naming' };

/** ?tab= 값 — 6개 중 하나면 그 값, 아니면 overview */
export function parseTab(search: string): TabId {
  const v = new URLSearchParams(search || '').get('tab') || '';
  return (TABS as readonly string[]).includes(v) ? (v as TabId) : 'overview';
}
/** 주소 전체에서 탭 — ?tab= 우선, 없으면 옛 해시(#baby·#taekil·#naming) */
export function tabFromLocation(loc: { search: string; hash: string }): TabId {
  if (new URLSearchParams(loc.search || '').get('tab')) return parseTab(loc.search);
  return HASH_ALIAS[(loc.hash || '').replace(/^#/, '')] ?? 'overview';
}
