/**
 * 오류 신호 — 앱이 깨졌는지 알 수 있게 '종류·화면'만 익명 통계(baby_events · client_error)로 남긴다.
 * 오류 메시지·스택·주소 쿼리·입력값·이름·생년월일은 절대 보내지 않는다. 같은 종류|화면은 10분에 한 번만.
 */
import { PAGE_LABEL, track } from './analytics';

export type ErrorKind = 'chunk_load' | 'unhandled' | 'api_error';
const GAP = 10 * 60 * 1000;
const last = new Map<string, number>();

/** 화면 주소 → 기록용 화면 이름(알려진 주소만, 나머지는 other) */
export function errorRoute(pathname: string): string {
  let p = String(pathname || '/').split(/[?#]/)[0] || '/';
  if (p.length > 1) p = p.replace(/\/+$/, '') || '/';
  return PAGE_LABEL[p] ? p : 'other';
}
/** 메시지에서 '청크(나눠 받은 코드) 못 받음'인지 */
export function isChunkError(msg: unknown): boolean {
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(String(msg || ''));
}
/** 보낼지 판단 + 보낼 meta — 같은 kind|route는 10분에 1회 */
export function signalMeta(kind: ErrorKind, pathname: string, now = Date.now()): { kind: ErrorKind; route: string } | null {
  const route = errorRoute(pathname);
  const key = `${kind}|${route}`;
  const t = last.get(key);
  if (t !== undefined && now - t < GAP) return null;
  last.set(key, now);
  return { kind, route };
}
export function reportError(kind: ErrorKind) {
  if (typeof location === 'undefined') return;
  const m = signalMeta(kind, location.pathname);
  if (m) track('client_error', m);
}

let installed = false;
/** 앱 시작 시 한 번 — initAnalytics() 뒤에 부른다(통계가 꺼져 있으면 track이 알아서 안 보낸다) */
export function installErrorSignals() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (e) => reportError(isChunkError((e as ErrorEvent).message) ? 'chunk_load' : 'unhandled'));
  window.addEventListener('unhandledrejection', (e) => {
    const r = (e as PromiseRejectionEvent).reason as { message?: unknown } | undefined;
    reportError(isChunkError(r?.message ?? r) ? 'chunk_load' : 'unhandled');
  });
  window.addEventListener('vite:preloadError', () => reportError('chunk_load'));
}
