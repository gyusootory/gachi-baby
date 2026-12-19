import { EVENT_LABEL, PAGE_LABEL, type TrackEvent } from '../lib/analytics';

/**
 * 관리자 통계 계산 (순수 함수 — 화면 없이 테스트한다)
 * 날짜는 모두 한국 시간(Asia/Seoul) 기준 'YYYY-MM-DD' 문자열로 다룬다.
 */

export interface StatRow {
  created_at: string;
  event: string;
  visitor: string;
  session: string | null;
  device: 'mobile' | 'desktop' | null;
  app_mode: 'web' | 'app' | null;
  referrer: string | null;
  meta: Record<string, unknown> | null;
}

const KST_DAY = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
const KST_HOUR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hourCycle: 'h23' });

/** 한국 시간 날짜 'YYYY-MM-DD' */
export const kstDay = (t: string | Date): string => KST_DAY.format(new Date(t));
/** 한국 시간 0~23시 */
export const kstHour = (t: string | Date): number => Number(KST_HOUR.format(new Date(t)));

/** 'YYYY-MM-DD' 에 n일 더하기 (시간대 영향 없이 날짜만 계산) */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** 두 날짜 사이 일수 (같은 날이면 1) */
export function spanDays(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
}
/** 요일 0=월 … 6=일 */
export function weekdayOf(day: string): number {
  return (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;
}
/** 한국 시간 그날 0시를 UTC ISO 문자열로 (서버 조회용) */
export const kstStartIso = (day: string): string => new Date(`${day}T00:00:00+09:00`).toISOString();

/** 기간 [from, to] 안의 기록만 (한국 날짜 기준) */
export function inRange(rows: StatRow[], from: string, to: string): StatRow[] {
  return rows.filter((r) => {
    const d = kstDay(r.created_at);
    return d >= from && d <= to;
  });
}

/** 같은 길이의 바로 앞 기간 — '지난 기간 대비' 비교용 */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const n = spanDays(from, to);
  return { from: addDays(from, -n), to: addDays(from, -1) };
}

const visitsOf = (rows: StatRow[]) => rows.filter((r) => r.event === 'visit');
const uniq = <T,>(a: T[]) => new Set(a).size;

export interface Summary {
  /** 순 방문자(서로 다른 사람) */
  visitors: number;
  /** 방문 수(세션) */
  visits: number;
  /** 처음 온 사람 */
  newVisitors: number;
  /** 다시 온 사람 */
  returning: number;
  /** 1인당 방문 */
  perVisitor: number;
  /** 화면 이동 수 */
  pageviews: number;
  /** 방문 중 기능을 한 번이라도 쓴 비율(0~1) */
  activeRate: number;
}

/** 화면 이동·방문을 뺀 '기능 사용' 기록인지 */
export const isAction = (e: string) => e !== 'visit' && e !== 'page';

export function summarize(rows: StatRow[], act: (e: string) => boolean = isAction): Summary {
  const visits = visitsOf(rows);
  const visitors = uniq(visits.map((r) => r.visitor));
  const newSet = new Set(visits.filter((r) => r.meta?.new_visitor === true).map((r) => r.visitor));
  const sessions = new Set(visits.map((r) => r.session));
  const active = new Set(rows.filter((r) => act(r.event) && sessions.has(r.session)).map((r) => r.session));
  return {
    visitors,
    visits: sessions.size,
    newVisitors: newSet.size,
    returning: visitors - newSet.size,
    perVisitor: visitors ? sessions.size / visitors : 0,
    pageviews: rows.filter((r) => r.event === 'page').length,
    activeRate: sessions.size ? active.size / sessions.size : 0,
  };
}

/** 지난 기간 대비 증감률(%) — 지난 기간이 0이면 비교하지 않는다 */
export function change(cur: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

export type Unit = 'day' | 'week' | 'month';

/** 날짜가 속한 묶음 — 주는 월요일 시작 */
export function bucketOf(day: string, unit: Unit): string {
  if (unit === 'day') return day;
  if (unit === 'month') return day.slice(0, 7);
  return addDays(day, -weekdayOf(day));
}
export function bucketLabel(key: string, unit: Unit): string {
  if (unit === 'month') return `${Number(key.slice(5, 7))}월`;
  const [, m, d] = key.split('-').map(Number);
  return unit === 'week' ? `${m}.${d}~` : `${m}.${d}`;
}

export interface Bucket {
  key: string;
  label: string;
  /** 묶음 안 첫날·마지막날(기간 경계로 잘림) */
  from: string;
  to: string;
  visitors: number;
  visits: number;
  newVisitors: number;
}

/** 일별·주별·월별 방문 추이 (빈 날도 0으로 채운다). 주·월의 순 방문자는 그 묶음 안에서 겹치지 않게 센다. */
export function timeSeries(rows: StatRow[], from: string, to: string, unit: Unit): Bucket[] {
  const map = new Map<string, { from: string; to: string; v: Set<string>; s: Set<string>; n: Set<string> }>();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const k = bucketOf(d, unit);
    const b = map.get(k);
    if (b) b.to = d;
    else map.set(k, { from: d, to: d, v: new Set(), s: new Set(), n: new Set() });
  }
  for (const r of visitsOf(rows)) {
    const b = map.get(bucketOf(kstDay(r.created_at), unit));
    if (!b) continue;
    b.v.add(r.visitor);
    b.s.add(r.session ?? r.visitor + r.created_at);
    if (r.meta?.new_visitor === true) b.n.add(r.visitor);
  }
  return [...map.entries()].map(([key, b]) => ({
    key,
    label: bucketLabel(key, unit),
    from: b.from,
    to: b.to,
    visitors: b.v.size,
    visits: b.s.size,
    newVisitors: b.n.size,
  }));
}

/** 시간대별 방문 (0~23시) */
export function hourly(rows: StatRow[]): number[] {
  const h = Array<number>(24).fill(0);
  visitsOf(rows).forEach((r) => h[kstHour(r.created_at)]++);
  return h;
}
/** 요일별 방문 (월~일) */
export function weekly(rows: StatRow[]): number[] {
  const w = Array<number>(7).fill(0);
  visitsOf(rows).forEach((r) => w[weekdayOf(kstDay(r.created_at))]++);
  return w;
}

export interface UsageItem {
  key: string;
  label: string;
  /** 누른 횟수 */
  count: number;
  /** 쓴 사람 수 */
  users: number;
}

const usage = (rows: StatRow[], keyOf: (r: StatRow) => string | null, labelOf: (k: string) => string) => {
  const m = new Map<string, { c: number; u: Set<string> }>();
  rows.forEach((r) => {
    const k = keyOf(r);
    if (k == null) return;
    const g = m.get(k) ?? { c: 0, u: new Set<string>() };
    g.c++;
    g.u.add(r.visitor);
    m.set(k, g);
  });
  return [...m.entries()]
    .map(([key, g]) => ({ key, label: labelOf(key), count: g.c, users: g.u.size }))
    .sort((a, b) => b.users - a.users || b.count - a.count);
};

/** 주 사용 기능 — 쓴 사람 수가 많은 순 (앱마다 이름표·기능 판정이 다르면 넘겨 준다) */
export function featureUsage(
  rows: StatRow[],
  labels: Record<string, string> = EVENT_LABEL,
  act: (e: string) => boolean = isAction
): UsageItem[] {
  return usage(
    rows,
    (r) => (act(r.event) ? r.event : null),
    (k) => labels[k as TrackEvent] ?? k
  );
}

/** meta 값 하나로 묶어 센다 (예: 가치택일 일의 종류, 가치작명소 탭) */
export function metaUsage(
  rows: StatRow[],
  event: string | string[],
  key: string,
  labelOf: (k: string) => string = (k) => k
): UsageItem[] {
  const evs = Array.isArray(event) ? event : [event];
  return usage(
    rows,
    (r) => {
      const v = r.meta?.[key];
      return evs.includes(r.event) && (typeof v === 'string' || typeof v === 'number') ? String(v) : null;
    },
    labelOf
  );
}

/** 화면별 이용 */
export function pageUsage(rows: StatRow[]): UsageItem[] {
  return usage(
    rows,
    (r) => (r.event === 'page' && typeof r.meta?.page === 'string' ? r.meta.page : null),
    (k) => PAGE_LABEL[k] ?? k
  );
}

/** 가장 많이 완료한 일정 (완료 체크 − 완료 취소, 많은 순) */
export function topChecked(rows: StatRow[], titleOf: (id: string) => string, limit = 10): UsageItem[] {
  const m = new Map<string, number>();
  rows.forEach((r) => {
    const id = r.meta?.id;
    if (typeof id !== 'string') return;
    if (r.event === 'check') m.set(id, (m.get(id) ?? 0) + 1);
    if (r.event === 'uncheck') m.set(id, (m.get(id) ?? 0) - 1);
  });
  return [...m.entries()]
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, n]) => ({ key, label: titleOf(key), count: n, users: n }));
}

/** 이용 흐름 단계: [이름, 이 단계로 치는 기록들] — null 이면 '기능 사용' */
export type FunnelStep = [string, string[] | null];
export const BABY_FUNNEL: FunnelStep[] = [
  ['기능 사용', null],
  ['일정 완료 체크', ['check']],
  ['캘린더 등록·공유', ['calendar_add', 'share_app']],
];

/** 이용 흐름 — 방문한 세션 중 단계별로 이어진 세션 수 */
export function funnel(
  rows: StatRow[],
  steps: FunnelStep[] = BABY_FUNNEL,
  act: (e: string) => boolean = isAction
): [string, number][] {
  const sessions = new Set(visitsOf(rows).map((r) => r.session));
  const reached = (ok: (e: string) => boolean) =>
    new Set(rows.filter((r) => ok(r.event) && sessions.has(r.session)).map((r) => r.session)).size;
  return [
    ['방문', sessions.size],
    ...steps.map(([label, ev]): [string, number] => [label, reached(ev ? (e) => ev.includes(e) : act)]),
  ];
}

/* ------------------------------------------------------------------ */
/* 최근 이용 기록 — 한 번의 방문(세션)을 한 줄로                          */
/* ------------------------------------------------------------------ */

export interface SessionGroup {
  key: string;
  visitor: string;
  device: StatRow['device'];
  app: StatRow['app_mode'];
  referrer: string | null;
  isNew: boolean;
  start: string;
  end: string;
  /** 시간 순서대로 */
  events: StatRow[];
  /** 기간 안에서 이 사람이 방문한 횟수 */
  visitsOfVisitor: number;
}

/** 세션별로 묶어 최근 끝난 순서로 (최대 limit개) — total 은 전체 세션 수 */
export function sessionGroups(rows: StatRow[], limit = 100): { list: SessionGroup[]; total: number } {
  const map = new Map<string, SessionGroup>();
  for (const r of rows) {
    const k = r.session || `${r.visitor}|${kstDay(r.created_at)}`;
    let g = map.get(k);
    if (!g) {
      g = { key: k, visitor: r.visitor, device: r.device, app: r.app_mode, referrer: r.referrer, isNew: false, start: r.created_at, end: r.created_at, events: [], visitsOfVisitor: 0 };
      map.set(k, g);
    }
    g.events.push(r);
    if (r.event === 'visit' && r.meta?.new_visitor === true) g.isNew = true;
  }
  const per = new Map<string, number>();
  for (const g of map.values()) {
    g.events.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    g.start = g.events[0].created_at;
    g.end = g.events[g.events.length - 1].created_at;
    per.set(g.visitor, (per.get(g.visitor) ?? 0) + 1);
  }
  const list = [...map.values()]
    .map((g) => ({ ...g, visitsOfVisitor: per.get(g.visitor) ?? 1 }))
    .sort((a, b) => (a.end < b.end ? 1 : -1))
    .slice(0, limit);
  return { list, total: map.size };
}

/** 머문 시간 글자 */
export function durationText(start: string, end: string): string {
  const sec = Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 1000));
  if (sec < 60) return `${sec}초`;
  if (sec < 3600) return `${Math.floor(sec / 60)}분 ${sec % 60}초`;
  return `${Math.floor(sec / 3600)}시간 ${Math.floor((sec % 3600) / 60)}분`;
}

/** 첫 등록할 때 임신 중이었는지·출생 후였는지 */
export function stageSplit(rows: StatRow[]): [string, number][] {
  const done = rows.filter((r) => r.event === 'onboard_done');
  const pre = done.filter((r) => r.meta?.stage === 'prenatal').length;
  return [
    ['임신 중(출생 예정일)', pre],
    ['출생 후(생년월일)', done.length - pre],
  ];
}

/** 기기·실행 방식 (방문 기준) */
export function deviceSplit(rows: StatRow[]): [string, number][] {
  const v = visitsOf(rows);
  return [
    ['휴대폰', v.filter((r) => r.device === 'mobile').length],
    ['PC', v.filter((r) => r.device !== 'mobile').length],
    ['홈 화면 앱으로 실행', v.filter((r) => r.app_mode === 'app').length],
    ['브라우저로 실행', v.filter((r) => r.app_mode !== 'app').length],
  ];
}

/* ------------------------------------------------------------------ */
/* 유입 경로 — 네이버 블로그 통계처럼 '경로 → 검색어·글 주소'             */
/* ------------------------------------------------------------------ */

const REF_CAT: Record<string, string> = {
  'm.search.naver.com': '네이버 통합검색_모바일',
  'search.naver.com': '네이버 통합검색_PC',
  'm.blog.naver.com': '네이버 블로그_모바일',
  'blog.naver.com': '네이버 블로그_PC',
  'm.cafe.naver.com': '네이버 카페_모바일',
  'cafe.naver.com': '네이버 카페_PC',
  'in.naver.com': '네이버 인플루언서',
  'kin.naver.com': '네이버 지식iN',
  'm.kin.naver.com': '네이버 지식iN',
  'm.naver.com': '네이버 메인_모바일',
  'www.naver.com': '네이버 메인_PC',
  'm.search.daum.net': '다음 검색_모바일',
  'search.daum.net': '다음 검색_PC',
  'm.daum.net': '다음 메인_모바일',
  'www.daum.net': '다음 메인_PC',
  'cafe.daum.net': '다음 카페',
  'm.cafe.daum.net': '다음 카페',
  'www.google.com': '구글 검색',
  'www.google.co.kr': '구글 검색',
  'www.bing.com': '빙 검색',
  'search.zum.com': '줌 검색',
  'instagram.com': '인스타그램',
  'www.instagram.com': '인스타그램',
  'l.instagram.com': '인스타그램',
  'm.facebook.com': '페이스북',
  'l.facebook.com': '페이스북',
  'www.facebook.com': '페이스북',
  'www.youtube.com': '유튜브',
  'm.youtube.com': '유튜브',
  'www.threads.net': '스레드',
  'www.threads.com': '스레드',
  't.co': 'X(트위터)',
  'story.kakao.com': '카카오스토리',
  'pf.kakao.com': '카카오 채널',
  'gachi-naming.web.app': '가치작명소',
  kakaotalk: '카카오톡',
  naver_app: '네이버 앱',
  instagram_app: '인스타그램',
  facebook_app: '페이스북',
  line_app: '라인',
  daum_app: '다음 앱',
  band_app: '밴드',
};

/** 홍보 링크(utm_source) 이름 */
const UTM_NAME: Record<string, string> = {
  naver_cafe: '네이버 카페',
  naver_blog: '네이버 블로그',
  instagram: '인스타그램',
  kakao_open: '카톡 오픈채팅',
  kakao_channel: '카카오 채널',
  youtube: '유튜브',
  threads: '스레드',
  etc_link: '기타',
};

export function refCategory(r: StatRow): string {
  const m = r.meta ?? {};
  const utm = m.utm as Record<string, string> | undefined;
  const h = r.referrer ?? '';
  if ((utm?.source && utm.source !== 'share') || h.startsWith('utm:')) return '📌 홍보 링크';
  if (!h) return '직접 방문·알 수 없음';
  if (h === 'share') return '앱에서 보낸 공유 링크';
  if (REF_CAT[h]) return REF_CAT[h];
  if (/naver/.test(h)) return '네이버 기타';
  if (/daum/.test(h)) return '다음 기타';
  if (/google\./.test(h)) return '구글 검색';
  if (/kakao/.test(h)) return '카카오 기타';
  return '기타 사이트';
}

export interface RefDetail {
  key: string;
  text: string;
  href?: string;
  dim?: boolean;
  n: number;
}
export interface RefGroup {
  name: string;
  n: number;
  details: RefDetail[];
}

function refDetail(r: StatRow, hostOnly = false): Omit<RefDetail, 'n'> {
  const m = r.meta ?? {};
  const utm = m.utm as Record<string, string> | undefined;
  const h = r.referrer ?? '';
  if (h.startsWith('utm:')) {
    const src = h.slice(4);
    return { key: 'u:' + src, text: UTM_NAME[src] ?? src };
  }
  if (utm?.source && utm.source !== 'share') {
    const sub = utm.content || utm.campaign || '';
    return { key: `u:${utm.source}|${sub}`, text: `${UTM_NAME[utm.source] ?? utm.source}${sub ? ' · ' + sub : ''}` };
  }
  if (typeof m.ref_kw === 'string') return { key: 'k:' + m.ref_kw, text: `🔍 ${m.ref_kw}` };
  if (typeof m.ref_url === 'string') return { key: m.ref_url, text: m.ref_url, href: 'https://' + m.ref_url };
  if (h && !REF_CAT[h] && h !== 'share') return { key: h, text: h, href: 'https://' + h };
  if (hostOnly) return { key: '~host', text: '이 앱은 사이트 이름만 기록해요 (검색어·글 주소 없음)', dim: true };
  // 가치작명소는 2026-11-18 22:44(한국 시간)부터 검색어·글 주소를 남겼다
  if (r.created_at < '2026-11-18T13:44:00Z') return { key: '~old', text: '주소 기록 시작 전 방문 (11/18 22:44 이전)', dim: true };
  return { key: '~none', text: '주소가 넘어오지 않음 (앱·브라우저가 숨김)', dim: true };
}

/** 유입 경로를 방문 수 많은 순으로 묶는다 */
export function referrerGroups(rows: StatRow[], hostOnly = false): RefGroup[] {
  const groups = new Map<string, { n: number; d: Map<string, RefDetail> }>();
  for (const r of visitsOf(rows)) {
    const name = refCategory(r);
    const g = groups.get(name) ?? { n: 0, d: new Map<string, RefDetail>() };
    g.n++;
    const x = refDetail(r, hostOnly);
    const d = g.d.get(x.key) ?? { ...x, n: 0 };
    d.n++;
    g.d.set(x.key, d);
    groups.set(name, g);
  }
  return [...groups.entries()]
    .map(([name, g]) => ({ name, n: g.n, details: [...g.d.values()].sort((a, b) => b.n - a.n) }))
    .sort((a, b) => b.n - a.n);
}

/* ------------------------------------------------------------------ */
/* 예시 데이터 — 저장소 연결 전에 화면을 미리 보기 위한 가짜 기록          */
/* ------------------------------------------------------------------ */

export function demoRows(from: string, to: string, eventIds: string[]): StatRow[] {
  let seed = 11;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const refs: (string | null)[] = [
    null, null, null, 'kakaotalk', 'kakaotalk', 'kakaotalk', 'm.search.naver.com', 'm.search.naver.com',
    'search.naver.com', 'm.blog.naver.com', 'm.cafe.naver.com', 'cafe.naver.com', 'instagram_app',
    'www.google.com', 'naver_app',
  ];
  const KW = ['가치육아', '출산 지원금 신청', '아기 예방접종 일정', '첫만남이용권 기한', '부모급여 신청', '육아 일정 앱'];
  const URLS: Record<string, string[]> = {
    'm.blog.naver.com': ['m.blog.naver.com/momlog_2026/223601234567', 'm.blog.naver.com/babyday/223598765432'],
    'm.cafe.naver.com': ['m.cafe.naver.com/ca-fe/web/cafes/10094499/articles/9012345'],
    'cafe.naver.com': ['cafe.naver.com/imsanbu/9988776'],
  };
  const pages = ['/home', '/home', '/home', '/timeline', '/timeline', '/calendar', '/settings', '/lucky-day', '/naming', '/naming'];
  const visitors = Array.from({ length: 320 }, (_, i) => 'v' + i);
  const seen = new Set<string>();
  const out: StatRow[] = [];
  const now = Date.now();
  let dayIndex = 0;
  for (let d = addDays(from, -45); d <= to; d = addDays(d, 1), dayIndex++) {
    // 날이 갈수록 새 방문자가 조금씩 늘어나게 — 고를 수 있는 사람 수를 날마다 늘린다
    const pool = Math.min(visitors.length, 40 + dayIndex * 3);
    const dayStart = Date.parse(kstStartIso(d));
    const growth = Math.max(0.35, 1 - spanDays(d, to) / 160);
    const n = Math.round((10 + rnd() * 18 + (weekdayOf(d) >= 5 ? 8 : 0)) * growth * 2);
    for (let i = 0; i < n; i++) {
      const v = visitors[Math.floor(Math.sqrt(rnd()) * pool)];
      const hour = [7, 9, 10, 11, 13, 14, 15, 16, 20, 21, 22, 22, 23, 23, 0, 1, 5][Math.floor(rnd() * 17)];
      const t0 = dayStart + hour * 3600000 + rnd() * 3500000;
      if (t0 > now) continue;
      const s = `${v}-${d}-${i}`;
      const ref = pick(refs);
      const base = {
        visitor: v,
        session: s,
        device: (rnd() < 0.84 ? 'mobile' : 'desktop') as StatRow['device'],
        app_mode: (rnd() < 0.22 ? 'app' : 'web') as StatRow['app_mode'],
        referrer: ref,
      };
      let t = t0;
      const push = (event: string, meta: Record<string, unknown> = {}) => {
        t += 4000 + rnd() * 40000;
        out.push({ ...base, created_at: new Date(t).toISOString(), event, meta });
      };
      const isNew = !seen.has(v);
      seen.add(v);
      const meta: Record<string, unknown> = { new_visitor: isNew };
      if (ref && /search/.test(ref)) meta.ref_kw = pick(KW);
      if (ref && URLS[ref]) meta.ref_url = pick(URLS[ref]);
      if (rnd() < 0.05) {
        base.referrer = 'naver_cafe';
        meta.utm = { source: 'naver_cafe', medium: 'post', content: '맘카페 공지글' };
      }
      push('visit', meta);
      if (isNew) {
        push('page', { page: '/' });
        if (rnd() < 0.8) push('onboard_done', { stage: rnd() < 0.42 ? 'prenatal' : 'born' });
        else continue;
      }
      push('page', { page: '/home' });
      const steps = 1 + Math.floor(rnd() * 5);
      for (let k = 0; k < steps; k++) {
        const x = rnd();
        if (x < 0.3) push('check', { id: pick(eventIds.slice(0, 24)) });
        else if (x < 0.45) push('event_open', { id: pick(eventIds) });
        else if (x < 0.55) push('growth_open');
        else if (x < 0.63) push('summary_open', { kind: pick(['closing', 'money', 'missed']) });
        else if (x < 0.68) push('calendar_add', { count: 86, alarms: 'D-7,D-1' });
        else if (x < 0.72) push('share_app', { result: 'shared' });
        else if (x < 0.75) push('child_edit_open');
        else if (x < 0.77) push('uncheck', { id: pick(eventIds.slice(0, 24)) });
        else if (x < 0.8) {
          // 길일찾기: 화면 → 조회 → (저장 · 가족 공유)
          const purpose = pick(['birth', 'birth', 'wed', 'move', 'open', 'contract']);
          push('page', { page: '/lucky-day' });
          if (rnd() < 0.06) push('module_use', { name: 'lucky_day', purpose, action: 'shared_open' });
          push('module_use', { name: 'lucky_day', purpose, days: purpose === 'birth' ? 12 : 92, people: rnd() < 0.5 ? 2 : 1, check: rnd() < 0.2 });
          if (rnd() < 0.4) push('module_use', { name: 'lucky_day', purpose, action: 'save' });
          if (rnd() < 0.15) push('module_use', { name: 'lucky_day', purpose, action: 'share' });
        } else if (x < 0.88) {
          // 작명: 화면 → 추천·찾기·비교 → (저장 · 공유·복사)
          push('page', { page: '/naming' });
          push('module_use', { name: 'naming', mode: pick(['rec', 'rec', 'rec', 'find', 'find', 'mine']) });
          if (rnd() < 0.35) push('module_use', { name: 'naming', mode: 'save' });
          if (rnd() < 0.06) push('module_use', { name: 'naming', mode: 'unsave' });
          if (rnd() < 0.15) push('module_use', { name: 'naming', mode: pick(['share', 'share', 'copy']) });
          if (rnd() < 0.03) push('module_use', { name: 'naming', mode: 'share_app' });
        } else if (x < 0.885) push('client_error', { kind: pick(['chunk_load', 'unhandled']), route: pick(['/naming', '/lucky-day', '/home']) });
        else push('page', { page: pick(pages) });
      }
      if (rnd() < 0.02) push('child_add');
      if (rnd() < 0.01) push('widget_open');
      if (rnd() < 0.015) push('install');
    }
  }
  return out.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
}

/** CSV(엑셀용) — BOM · 한국 시각 · 쉼표/따옴표 이스케이프 */
export function csvText(appName: string, rows: StatRow[], labels: Record<string, string>): string {
  const q = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const t = (d: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(d));
  const lines = [['앱', '시각(한국)', '기록', '기기', '실행 방식', '유입', '방문자ID', '세션', '상세'].map(q).join(',')].concat(
    rows.map((r) => [appName, t(r.created_at), labels[r.event] ?? r.event, r.device, r.app_mode, r.referrer, r.visitor, r.session, JSON.stringify(r.meta ?? {})].map(q).join(','))
  );
  return '\ufeff' + lines.join('\n');
}
