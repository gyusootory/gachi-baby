/**
 * 가치육아 익명 이용 통계 (v9.5)
 *
 * - 보내는 것: 기록 이름(방문·기능 사용), 무작위 방문자 ID, 기기 종류(휴대폰/PC),
 *   실행 방식(브라우저/홈 화면 앱), 유입 경로(사이트 이름·검색어·홍보 링크), 일정 ID(예: admin_birth_report)
 * - 보내지 않는 것: 아이 이름·태명, 생년월일·예정일, 성별, 지역, 출생 순위 등 아이·가족을 알 수 있는 정보
 * - 실제 서비스 주소(https)에서만 보낸다. 내 컴퓨터·미리보기 주소·자동화 브라우저·관리자 제외 기기에서는 보내지 않는다.
 *
 * 저장소는 가치택일과 같은 Supabase 프로젝트(gachi-taekil)의 `baby_events` 표 (supabase/baby_events.sql).
 * 공개 키(publishable)는 브라우저에 노출돼도 되는 키이고, 표는 '기록만 가능 · 조회는 관리자만'으로 잠겨 있다.
 */

export const SUPABASE_URL = 'https://hpwcvfscxeuupkhgzxke.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_3BJBqMrDaKsKU5GTT2cVBw_tYfezSkb';
export const EVENTS_TABLE = 'baby_events';

/** 이 기기를 통계에서 뺄 때 쓰는 표시 (관리자 화면의 '이 기기 제외' 버튼) */
export const OPT_OUT_KEY = 'gachi-baby:no-track';
const VISITOR_KEY = 'gachi-baby:vid';
const SESSION_KEY = 'gachi-baby:sid';

/** 앱이 남기는 기록 종류 — 관리자 화면의 이름표도 여기서 가져간다 */
export const EVENT_LABEL = {
  visit: '방문',
  page: '화면 이동',
  onboard_done: '첫 등록 완료',
  child_add: '아이 추가',
  check: '일정 완료 체크',
  uncheck: '완료 취소',
  event_open: '일정 상세 보기',
  growth_open: '시기별 성장 보기',
  child_edit_open: '아이 정보 수정 열기',
  summary_open: '홈 요약 열기',
  calendar_add: '캘린더에 등록',
  share_app: '앱 공유',
  widget_open: '위젯 안내 열기',
  install: '홈 화면 설치',
  module_use: '길일·작명 사용',
  hanja_report: '없는 한자 제보',
  feedback: '의견 남기기',
} as const;
export type TrackEvent = keyof typeof EVENT_LABEL;

/** 화면 주소 → 이름 (화면별 이용 통계) */
export const PAGE_LABEL: Record<string, string> = {
  '/': '첫 등록(온보딩)',
  '/home': '홈',
  '/timeline': '타임라인',
  '/calendar': '캘린더',
  '/settings': '설정',
  '/about': '정보(예전)',
  '/lucky-day': '길일찾기',
  '/naming': '아기 작명',
  '/guide': '육아 가이드(예전)',
};

export type Meta = Record<string, string | number | boolean | Record<string, string>>;

export interface Source {
  /** 사이트 이름(호스트) 또는 홍보 링크 출처·인앱 브라우저 이름. 모르면 '' */
  referrer: string;
  meta: Meta;
}

/** 검색 사이트에서 왔는지 */
const SEARCH_HOST = /(^|\.)search\.|google\.|bing\.|search\.daum|zum\.com|yahoo\.|duckduckgo/;
/** 블로그·카페 글을 가리키는 주소 값만 남긴다 (그 밖의 물음표 뒤 정보는 버림) */
const POST_KEYS = ['blogId', 'logNo', 'clubid', 'articleid', 'articleId', 'cafeId', 'postNo'];
/** 주소를 숨기는 앱 안 브라우저 — 사용자 에이전트로만 알아본다 */
const IN_APP: [RegExp, string][] = [
  [/KAKAOTALK/i, 'kakaotalk'],
  [/NAVER\(inapp/i, 'naver_app'],
  [/Instagram/i, 'instagram_app'],
  [/FBAN|FBAV/i, 'facebook_app'],
  [/\bLine\//i, 'line_app'],
  [/DaumApps/i, 'daum_app'],
  [/BAND\//i, 'band_app'],
];

/**
 * 어디서 들어왔는지 정리한다 (순수 함수 — 테스트 가능).
 * 우선순위: 홍보 링크(utm_*) > 다른 사이트 주소(검색어·글 주소) > 앱 안 브라우저 > 알 수 없음
 */
export function readSource(href: string, referrer: string, ua: string): Source {
  const meta: Meta = {};
  let here: URL;
  try {
    here = new URL(href);
  } catch {
    return { referrer: '', meta };
  }
  const utm: Record<string, string> = {};
  for (const k of ['source', 'medium', 'campaign', 'content']) {
    const v = here.searchParams.get('utm_' + k);
    if (v) utm[k] = v.slice(0, 60);
  }
  if (utm.source) {
    meta.utm = utm;
    return { referrer: utm.source, meta };
  }
  if (referrer) {
    try {
      const r = new URL(referrer);
      if (r.hostname && r.hostname !== here.hostname) {
        const kw = SEARCH_HOST.test(r.hostname)
          ? r.searchParams.get('query') || r.searchParams.get('q') || r.searchParams.get('p')
          : null;
        if (kw) meta.ref_kw = kw.trim().replace(/\s+/g, ' ').slice(0, 40);
        else {
          const keep = POST_KEYS.filter((k) => r.searchParams.get(k))
            .map((k) => `${k}=${r.searchParams.get(k)}`)
            .join('&');
          const path = r.pathname && r.pathname !== '/' ? r.pathname : '';
          if (path || keep) meta.ref_url = (r.hostname + path + (keep ? '?' + keep : '')).slice(0, 200);
        }
        return { referrer: r.hostname.slice(0, 200), meta };
      }
    } catch {
      /* 주소가 이상하면 아래로 */
    }
  }
  const app = IN_APP.find(([re]) => re.test(ua));
  return { referrer: app ? app[1] : '', meta };
}

/** 통계를 보내도 되는 주소인지 — 실제 서비스(https)만, 미리보기(--)·내 컴퓨터·관리자 화면은 제외 */
export function isTrackableUrl(href: string): boolean {
  try {
    const u = new URL(href);
    if (u.protocol !== 'https:') return false;
    if (u.hostname === 'localhost' || /^[\d.]+$/.test(u.hostname)) return false;
    if (u.hostname.includes('--')) return false; // Firebase 미리보기 채널
    if (/claude|anthropic/.test(u.hostname)) return false;
    if (u.pathname.startsWith('/admin')) return false;
    return true;
  } catch {
    return false;
  }
}

function storageGet(store: 'local' | 'session', key: string): string | null {
  try {
    return (store === 'local' ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}
function storageSet(store: 'local' | 'session', key: string, value: string) {
  try {
    (store === 'local' ? localStorage : sessionStorage).setItem(key, value);
  } catch {
    /* 저장이 막혀도 앱은 그대로 */
  }
}
function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

interface Ctx {
  visitor: string;
  session: string;
  device: 'mobile' | 'desktop';
  appMode: 'web' | 'app';
  referrer: string;
}
let ctx: Ctx | null = null;

function enabled(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (navigator.webdriver) return false;
  if (storageGet('local', OPT_OUT_KEY) === '1') return false;
  return isTrackableUrl(location.href);
}

function send(event: TrackEvent, meta: Meta = {}) {
  if (!ctx) return;
  const body = JSON.stringify({
    event,
    visitor: ctx.visitor,
    session: ctx.session,
    device: ctx.device,
    app_mode: ctx.appMode,
    referrer: ctx.referrer || null,
    meta,
  });
  try {
    fetch(`${SUPABASE_URL}/rest/v1/${EVENTS_TABLE}`, {
      method: 'POST',
      keepalive: true,
      body,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    }).catch(() => undefined);
  } catch {
    /* 통계가 실패해도 앱은 그대로 */
  }
}

/** 앱 시작 시 한 번 — 같은 탭에서 새로고침해도 방문은 한 번만 센다 */
export function initAnalytics() {
  if (ctx || !enabled()) return;
  let visitor = storageGet('local', VISITOR_KEY);
  const isNew = !visitor;
  if (!visitor) {
    visitor = randomId();
    storageSet('local', VISITOR_KEY, visitor);
  }
  let session = storageGet('session', SESSION_KEY);
  const newSession = !session;
  if (!session) {
    session = randomId();
    storageSet('session', SESSION_KEY, session);
  }
  const src = readSource(location.href, document.referrer, navigator.userAgent);
  const standalone =
    (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  ctx = {
    visitor,
    session,
    device: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
    appMode: standalone ? 'app' : 'web',
    referrer: src.referrer,
  };
  if (newSession) send('visit', { new_visitor: isNew, ...src.meta });
  window.addEventListener('appinstalled', () => send('install'));
}

/** 기능 사용 한 번 기록 */
export function track(event: TrackEvent, meta?: Meta) {
  send(event, meta);
}

/**
 * 사용자가 직접 보내는 글(없는 한자 제보·의견) — 통계 끄기와 상관없이 보내고, 성공했는지 돌려준다.
 * 이름·생년월일은 담지 않는다. 실서비스(https)가 아니면 보내지 않고 false.
 */
export async function sendMessage(event: 'hanja_report' | 'feedback', meta: Meta): Promise<boolean> {
  if (typeof window === 'undefined' || !isTrackableUrl(location.href)) return false;
  const body = JSON.stringify({
    event,
    visitor: ctx?.visitor ?? storageGet('local', VISITOR_KEY) ?? 'anon',
    session: ctx?.session ?? storageGet('session', SESSION_KEY) ?? 'anon',
    device: ctx?.device ?? (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop'),
    app_mode: ctx?.appMode ?? 'web',
    referrer: null,
    meta,
  });
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${EVENTS_TABLE}`, {
      method: 'POST',
      body,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    });
    return r.ok;
  } catch {
    return false;
  }
}
