/**
 * 공통 공지(app_notices) — 관리자가 운영 탭에서 쓴 짧은 공지를 앱 위에 한 줄로 보여 준다.
 * 실서비스(https)에서만 한 번 읽고 메모리에 둔다. 실패·표 없음 → 아무것도 안 보인다. 통계는 보내지 않는다.
 */
import { SUPABASE_KEY, SUPABASE_URL } from './analytics';
import { realService } from './naming/supabase';

export type NoticeModule = 'baby' | 'naming' | 'luckyday';
export interface AppNotice {
  id: number;
  title: string;
  body: string;
  modules: NoticeModule[];
  /** 서버는 켜진 공지만 주지만, 혹시 섞여 와도 꺼진 공지는 숨긴다 */
  enabled?: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

/** 화면 주소 → 공지 대상 모듈 */
export function moduleOf(pathname: string): NoticeModule | null {
  if (pathname.startsWith('/naming')) return 'naming';
  if (pathname.startsWith('/lucky-day')) return 'luckyday';
  if (['/home', '/timeline', '/calendar', '/settings'].some((p) => pathname.startsWith(p))) return 'baby';
  return null;
}

/** 지금 이 화면에 보여 줄 공지(최신 1개) */
export function pickNotice(list: AppNotice[], pathname: string, now = Date.now(), hidden: number[] = []): AppNotice | null {
  const mod = moduleOf(pathname);
  if (!mod) return null;
  return (
    list.find((n) => {
      if (hidden.includes(n.id) || n.enabled === false) return false;
      if (!Array.isArray(n.modules) || !n.modules.includes(mod)) return false;
      if (n.starts_at && Date.parse(n.starts_at) > now) return false;
      if (n.ends_at && Date.parse(n.ends_at) < now) return false;
      return true;
    }) ?? null
  );
}

let cache: Promise<AppNotice[]> | null = null;
/** 세션당 한 번만 읽는다 */
export function loadNotices(fetchImpl: typeof fetch | undefined = typeof fetch === 'function' ? fetch : undefined): Promise<AppNotice[]> {
  if (cache) return cache;
  cache = (async () => {
    if (!realService() || !fetchImpl) return [];
    try {
      const r = await fetchImpl(
        `${SUPABASE_URL}/rest/v1/app_notices?select=id,title,body,modules,starts_at,ends_at,created_at&enabled=eq.true&order=created_at.desc`,
        { headers: { apikey: SUPABASE_KEY } }
      );
      if (!r.ok) return [];
      const rows = (await r.json()) as unknown;
      return Array.isArray(rows) ? (rows as AppNotice[]) : [];
    } catch {
      return [];
    }
  })();
  return cache;
}
