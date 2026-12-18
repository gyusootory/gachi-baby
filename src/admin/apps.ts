import { NAMING_SUPABASE_KEY, NAMING_SUPABASE_URL } from '../lib/naming/remote';
import eventsData from '../../data/events.json';
import { EVENTS_TABLE, EVENT_LABEL, PAGE_LABEL, SUPABASE_KEY, SUPABASE_URL } from '../lib/analytics';
import {
  BABY_FUNNEL,
  addDays,
  demoRows as babyDemo,
  isAction,
  kstStartIso,
  spanDays,
  weekdayOf,
  type FunnelStep,
  type StatRow,
} from './stats';

/**
 * 가치 통합 관리자 — 앱 3개(가치육아·가치택일·가치작명소)의 차이를 한곳에 모은 설정.
 * 화면 틀·계산은 모두 같고, 여기 적힌 이름표·이용 흐름·요약 숫자·예시 데이터만 앱마다 다르다.
 *
 * 저장소(Supabase 프로젝트)
 *  - gachi-taekil: 가치육아(baby_events) + 가치택일(taekil_events) — 로그인 한 번으로 둘 다 본다
 *  - gachi-naming: 가치작명소(events · hanja_extra · report_done) — 따로 로그인
 * 여기 있는 키는 모두 브라우저용 공개 키(publishable)다. 비밀 키는 절대 넣지 않는다.
 */

export type ProjectId = 'taekil' | 'naming';
export interface Project {
  id: ProjectId;
  name: string;
  url: string;
  key: string;
  /** 로그인 정보를 담는 sessionStorage 이름(탭을 닫으면 로그아웃) */
  ssKey: string;
}
export const PROJECTS: Record<ProjectId, Project> = {
  taekil: { id: 'taekil', name: '가치육아·가치택일 저장소', url: SUPABASE_URL, key: SUPABASE_KEY, ssKey: 'gachi-baby-admin' },
  naming: {
    id: 'naming',
    name: '가치작명소 저장소',
    url: NAMING_SUPABASE_URL,
    key: NAMING_SUPABASE_KEY,
    ssKey: 'gachi-baby-admin-naming',
  },
};

export type AppId = 'baby' | 'taekil' | 'naming';

export interface KpiDef {
  label: string;
  unit: string;
  value: (rows: StatRow[]) => number;
  note: (rows: StatRow[]) => string;
  /** 빨간 테두리로 눈에 띄게(예: 처리할 제보) */
  alert?: (rows: StatRow[]) => boolean;
}

export interface AppDef {
  id: AppId;
  name: string;
  /** 앱 주소(헤더 '앱으로 가기') */
  url: string;
  project: ProjectId;
  table: string;
  sqlFile: string;
  labels: Record<string, string>;
  /** 기능 사용으로 치지 않는 기록(방문·화면 이동·안내 확인 등) */
  passive: string[];
  funnel: FunnelStep[];
  funnelNote: string;
  kpis: KpiDef[];
  /** 최근 이용 기록 한 줄 요약에 쓰는 짧은 이름 */
  short: Record<string, string>;
  /** 빨갛게 보여 줄 기록(의견·제보) */
  hot: string[];
  /** 기록 한 줄의 상세 설명 */
  info: (r: StatRow) => string;
  /** 유입 경로가 사이트 이름만 있는 앱 */
  hostOnly: boolean;
  /** 이 앱의 '본인 기기 빼기' 지원 여부 */
  optOut: boolean;
  demo: (from: string, to: string) => StatRow[];
}

const fmt = (n: number) => n.toLocaleString('ko-KR');
const count = (rows: StatRow[], ev: string | string[]) => {
  const e = Array.isArray(ev) ? ev : [ev];
  return rows.filter((r) => e.includes(r.event)).length;
};
const people = (rows: StatRow[], ev: string) => new Set(rows.filter((r) => r.event === ev).map((r) => r.visitor)).size;
const str = (v: unknown) => (v == null ? '' : String(v));
export const actOf = (app: AppDef) => (e: string) => isAction(e) && !app.passive.includes(e);

/* ------------------------------------------------------------------ */
/* 가치육아                                                             */
/* ------------------------------------------------------------------ */

const TITLE = new Map((eventsData as { id: string; title: string }[]).map((e) => [e.id, e.title]));
export const titleOf = (id: string) => TITLE.get(id) ?? id;

export const MODULE_LABEL: Record<string, string> = {
  'naming:rec': '작명 · 이름 추천',
  'naming:find': '작명 · 한자 찾기',
  'naming:mine': '작명 · 이름 비교',
  'naming:vote': '작명 · 가족 투표 링크',
  'guide:read': '육아 가이드 · 글 읽기',
};
const PURPOSE: Record<string, string> = { birth: '출산', wed: '결혼', move: '이사', contract: '계약', open: '개업' };
/** module_use 기록 → '길일찾기 · 출산' 같은 이름 */
export function moduleKey(meta: Record<string, unknown> | null): string {
  const m = meta ?? {};
  const name = str(m.name);
  if (name === 'lucky_day') return `길일찾기 · ${PURPOSE[str(m.purpose)] ?? (str(m.purpose) || '기타')}`;
  const k = `${name}:${str(m.mode || m.action)}`;
  return MODULE_LABEL[k] ?? k;
}

const BABY: AppDef = {
  id: 'baby',
  name: '가치육아',
  url: '/home',
  project: 'taekil',
  table: EVENTS_TABLE,
  sqlFile: 'supabase/baby_events.sql',
  labels: EVENT_LABEL,
  passive: [],
  funnel: BABY_FUNNEL,
  funnelNote: '방문(세션) 중 다음 단계까지 이어진 비율',
  kpis: [
    { label: '일정 완료 체크', unit: '회', value: (r) => count(r, 'check'), note: (r) => `체크한 사람 ${fmt(people(r, 'check'))}명` },
    { label: '캘린더 등록', unit: '회', value: (r) => count(r, 'calendar_add'), note: (r) => `앱 공유 ${fmt(count(r, 'share_app'))}회` },
    {
      label: '길일·작명·가이드',
      unit: '회',
      value: (r) => count(r, 'module_use'),
      note: (r) => {
        const by = (n: string) => r.filter((x) => x.event === 'module_use' && x.meta?.name === n).length;
        return `길일 ${fmt(by('lucky_day'))} · 작명 ${fmt(by('naming'))} · 가이드 ${fmt(by('guide'))}`;
      },
    },
    { label: '첫 등록 완료', unit: '명', value: (r) => count(r, 'onboard_done'), note: (r) => `아이 추가 ${fmt(count(r, 'child_add'))}회` },
  ],
  short: {
    onboard_done: '첫등록',
    child_add: '아이추가',
    check: '완료',
    uncheck: '완료취소',
    event_open: '일정',
    growth_open: '성장',
    summary_open: '요약',
    calendar_add: '캘린더',
    share_app: '앱공유',
    module_use: '부가기능',
    install: '설치',
  },
  hot: [],
  info: (r) => {
    const m = r.meta ?? {};
    if (r.event === 'visit') return m.new_visitor ? '첫 방문' : '다시 방문';
    if (r.event === 'page') return PAGE_LABEL[str(m.page)] ?? str(m.page);
    if (['check', 'uncheck', 'event_open'].includes(r.event) && m.id) return titleOf(str(m.id));
    if (r.event === 'onboard_done') return m.stage === 'prenatal' ? '임신 중(예정일)' : '출생 후';
    if (r.event === 'summary_open') return ({ closing: '이번 주 마감', money: '받을 돈', missed: '놓친 마감' } as Record<string, string>)[str(m.kind)] ?? str(m.kind);
    if (r.event === 'module_use') return moduleKey(m);
    if (r.event === 'calendar_add') return `${fmt(Number(m.count) || 0)}개 · 알림 ${str(m.alarms) || '없음'}`;
    return '';
  },
  hostOnly: false,
  optOut: true,
  demo: (from, to) => babyDemo(addDays(from, 45), to, [...TITLE.keys()]).filter((r) => r.created_at >= kstStartIso(from)),
};

/* ------------------------------------------------------------------ */
/* 가치택일                                                             */
/* ------------------------------------------------------------------ */

export const TAEKIL_CAT: Record<string, string> = { wed: '결혼', move: '이사', birth: '출산', contract: '계약', open: '개업' };
const TAEKIL: AppDef = {
  id: 'taekil',
  name: '가치택일',
  url: 'https://gachi-taekil.web.app/',
  project: 'taekil',
  table: 'taekil_events',
  sqlFile: '가치택일 저장소의 supabase/taekil.sql',
  labels: {
    visit: '방문',
    cat: '일 종류 고르기',
    search: '좋은 날 찾기(조회)',
    save: '날짜 저장',
    unsave: '저장 취소',
    share: '가족 공유',
    shared_open: '공유 링크로 들어옴',
    share_app: '앱 공유',
    reset: '초기화',
    view_my: '내 일정 보기',
  },
  passive: ['shared_open'],
  funnel: [
    ['길일 조회', ['search']],
    ['날짜 저장', ['save']],
    ['가족 공유', ['share']],
  ],
  funnelNote: '방문(세션) 중 조회 → 저장 → 가족 공유까지 이어진 비율',
  kpis: [
    {
      label: '길일 조회',
      unit: '회',
      value: (r) => count(r, 'search'),
      note: (r) => {
        const v = new Set(r.filter((x) => x.event === 'visit').map((x) => x.visitor)).size;
        return v ? `방문자 1명당 ${(count(r, 'search') / v).toFixed(1)}회` : '—';
      },
    },
    { label: '날짜 저장', unit: '회', value: (r) => count(r, 'save'), note: (r) => `저장한 사람 ${fmt(people(r, 'save'))}명` },
    { label: '가족 공유', unit: '회', value: (r) => count(r, 'share'), note: (r) => `공유 링크로 온 방문 ${fmt(count(r, 'shared_open'))}번` },
    { label: '앱 공유', unit: '회', value: (r) => count(r, 'share_app'), note: (r) => `내 일정 보기 ${fmt(count(r, 'view_my'))}회` },
  ],
  short: { cat: '종류', search: '조회', save: '저장', unsave: '저장취소', share: '가족공유', shared_open: '공유로옴', share_app: '앱공유', reset: '초기화', view_my: '내일정' },
  hot: [],
  info: (r) => {
    const m = r.meta ?? {};
    const cat = TAEKIL_CAT[str(m.cat)] ?? '';
    if (r.event === 'visit') return (m.new_visitor ? '첫 방문' : '다시 방문') + (m.shared ? ' · 공유 링크' : '');
    if (r.event === 'search')
      return [cat, m.days ? `${m.days}일 범위` : '', m.people ? `${m.people}명` : '', m.check ? '생각해 둔 날짜 포함' : '', Number(m.unk) > 0 ? '시각 모름 포함' : '']
        .filter(Boolean)
        .join(' · ');
    if (r.event === 'save' && m.grade) return `${cat} · ${str(m.grade)}`;
    if (r.event === 'view_my') return `저장 ${str(m.n)}개`;
    return cat;
  },
  hostOnly: true,
  optOut: false,
  demo: taekilDemo,
};

/* ------------------------------------------------------------------ */
/* 가치작명소                                                           */
/* ------------------------------------------------------------------ */

export const NAMING_TAB: Record<string, string> = { rec: '이름 추천', find: '한자 찾기', mine: '이름 비교', saved: '저장' };
const NAMING: AppDef = {
  id: 'naming',
  name: '가치작명소',
  url: 'https://gachi-naming.web.app/',
  project: 'naming',
  table: 'events',
  sqlFile: '가치작명소 저장소의 supabase/setup.sql',
  labels: {
    visit: '방문',
    recommend: '이름 추천 받기',
    more: '다음 페이지 보기',
    find: '한자 찾기',
    share_app: '앱 공유',
    share_name: '이름 공유',
    copy_name: '이름 복사',
    detail_open: '상세 감명 열기',
    info_open: '도움말(ⓘ) 열기',
    save_name: '이름 저장',
    mine: '이름 비교',
    rename_go: '개명 후보 보기',
    hanja_report: '없는 한자 제보',
    show_all: '21위 이하 더 보기',
    upd_seen: '새 한자 안내 확인',
    hanja_report_exist: '제보 전 이미 있는 한자 안내',
    notice_more: '공지 펼쳐 보기',
    feedback: '의견 남기기',
    feedback_open: '의견 창 열기',
    tab: '탭 이동',
    install: '홈 화면 설치',
  },
  passive: ['tab', 'upd_seen', 'notice_more', 'info_open', 'feedback_open', 'hanja_report_exist'],
  funnel: [
    ['기능 사용(추천·찾기·비교)', ['recommend', 'find', 'mine']],
    ['이름 저장', ['save_name']],
    ['공유·복사', ['share_app', 'share_name', 'copy_name']],
  ],
  funnelNote: '방문(세션) 중 기능을 써 보고, 저장·공유까지 한 비율',
  kpis: [
    { label: '이름 추천', unit: '회', value: (r) => count(r, 'recommend'), note: (r) => `다음 페이지 ${fmt(count(r, 'more'))}회` },
    { label: '한자 찾기', unit: '회', value: (r) => count(r, 'find'), note: (r) => `상세 감명 ${fmt(count(r, 'detail_open'))}회` },
    {
      label: '이름 비교',
      unit: '회',
      value: (r) => count(r, 'mine'),
      note: (r) => `개명할 이름까지 비교 ${fmt(r.filter((x) => x.event === 'mine' && x.meta?.cand).length)}회`,
    },
    { label: '이름 저장', unit: '회', value: (r) => count(r, 'save_name'), note: (r) => `저장한 사람 ${fmt(people(r, 'save_name'))}명` },
    {
      label: '공유',
      unit: '회',
      value: (r) => count(r, ['share_app', 'share_name']),
      note: (r) => `앱 ${fmt(count(r, 'share_app'))} · 이름 ${fmt(count(r, 'share_name'))}`,
    },
    {
      label: '없는 한자 제보',
      unit: '건',
      value: (r) => count(r, 'hanja_report'),
      note: (r) => (count(r, 'hanja_report') ? '아래 ‘없는 한자 제보’에서 확인' : '아직 없음'),
      alert: (r) => count(r, 'hanja_report') > 0,
    },
  ],
  short: {
    recommend: '추천',
    more: '다음',
    find: '한자찾기',
    mine: '비교',
    save_name: '저장',
    share_name: '이름공유',
    share_app: '앱공유',
    copy_name: '복사',
    detail_open: '감명',
    hanja_report: '제보',
    feedback: '의견',
    rename_go: '개명후보',
  },
  hot: ['feedback', 'hanja_report'],
  info: (r) => {
    const m = r.meta ?? {};
    const msg = str(m.msg);
    if (r.event === 'feedback') return `“${msg.slice(0, 60)}${msg.length > 60 ? '…' : ''}”`;
    if (r.event === 'hanja_report') return `${str(m.eum)} ${str(m.hanja)} ${str(m.hun)}`.trim();
    if (r.event === 'mine') return `지금 이름 ${str(m.score)}점${m.cand ? ' · 개명할 이름 비교' : ''}`;
    if (r.event === 'recommend')
      return [m.gender === 'M' ? '남자' : m.gender === 'F' ? '여자' : '', m.lunar ? '음력' : '', m.has_time ? '시간 입력' : '시간 모름', m.hangyeol ? '항렬자' : '']
        .filter(Boolean)
        .join(' · ');
    if (r.event === 'more' && m.page) return `${str(m.page)}페이지`;
    if (m.name) return `이름: ${str(m.name)}${m.saju ? ' (사주 반영)' : ''}`;
    if (m.tab) return NAMING_TAB[str(m.tab)] ?? str(m.tab);
    if (r.event === 'visit') return m.new_visitor ? '첫 방문' : '다시 방문';
    return '';
  },
  hostOnly: false,
  optOut: false,
  demo: namingDemo,
};

export const APPS: Record<AppId, AppDef> = { baby: BABY, taekil: TAEKIL, naming: NAMING };
export const APP_ORDER: AppId[] = ['baby', 'taekil', 'naming'];

/* ------------------------------------------------------------------ */
/* 예시 데이터 (가치택일·가치작명소) — 원래 관리자 화면의 예시와 같은 모양   */
/* ------------------------------------------------------------------ */

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}
function eachDay(from: string, to: string, fn: (day: string, i: number) => void) {
  const n = spanDays(from, to);
  for (let i = 0; i < n; i++) fn(addDays(from, i), i);
}

function taekilDemo(from: string, to: string): StatRow[] {
  const rnd = rng(7);
  const refs = ['', '', 'search.naver.com', 'm.search.naver.com', 'www.google.com', 'blog.naver.com', 'cafe.naver.com', 'utm:instagram', 'gachi-naming.web.app', 'kakaotalk'];
  const cats = ['wed', 'wed', 'wed', 'move', 'move', 'birth', 'birth', 'contract', 'open'];
  const out: StatRow[] = [];
  const seen = new Set<string>();
  const now = Date.now();
  eachDay(from, to, (d, i) => {
    const n = Math.round(8 + 10 * rnd() + i * 0.12 + (weekdayOf(d) >= 5 ? 5 : 0));
    const start = Date.parse(kstStartIso(d));
    for (let k = 0; k < n; k++) {
      const t = start + (7 + rnd() * 16) * 3600000;
      if (t > now) continue;
      const v = 'v' + Math.floor(rnd() * 700);
      const base = { visitor: v, session: `s${d}-${k}`, device: (rnd() < 0.78 ? 'mobile' : 'desktop') as StatRow['device'], app_mode: (rnd() < 0.1 ? 'app' : 'web') as StatRow['app_mode'], referrer: refs[Math.floor(rnd() * refs.length)] || null };
      let tt = t;
      const push = (event: string, meta: Record<string, unknown> = {}) => out.push({ ...base, created_at: new Date((tt += 20000 + rnd() * 60000)).toISOString(), event, meta });
      const shared = rnd() < 0.06;
      push('visit', { new_visitor: !seen.has(v), shared });
      seen.add(v);
      if (shared) push('shared_open', { cat: 'wed' });
      if (rnd() < 0.72) {
        const c = cats[Math.floor(rnd() * cats.length)];
        if (rnd() < 0.5) push('cat', { cat: c });
        push('search', { cat: c, days: c === 'birth' ? 12 : 92, people: rnd() < 0.55 ? 2 : 1, check: rnd() < 0.2, unk: rnd() < 0.3 ? 1 : 0 });
        if (rnd() < 0.4) push('save', { cat: c, grade: rnd() < 0.5 ? '대길' : '길' });
        if (rnd() < 0.15) push('share', { cat: c, shared: false });
        if (rnd() < 0.05) push('reset', { cat: c });
        if (rnd() < 0.08) push('view_my', { n: 1 + Math.floor(rnd() * 3) });
      }
      if (rnd() < 0.03) push('share_app');
    }
  });
  return out.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
}

function namingDemo(from: string, to: string): StatRow[] {
  const rnd = rng(7);
  const names = ['서윤', '하준', '지안', '도윤', '서아', '이준', '하윤', '시우', '지우', '은우', '수아', '유준'];
  const refs: (string | null)[] = [null, null, null, 'kakaotalk', 'kakaotalk', 'share', 'm.search.naver.com', 'm.search.naver.com', 'search.naver.com', 'm.blog.naver.com', 'cafe.naver.com', 'm.cafe.naver.com', 'in.naver.com', 'kin.naver.com', 'instagram.com', 'www.google.com', 'm.search.daum.net', 'www.threads.net', 'mom-community.example.com'];
  const URLS: Record<string, string[]> = {
    'm.blog.naver.com': ['m.blog.naver.com/sweetmom_diary/223456789012', 'm.blog.naver.com/babyname_lab/223401112233'],
    'cafe.naver.com': ['cafe.naver.com/imsanbu/9876543'],
    'm.cafe.naver.com': ['m.cafe.naver.com/ca-fe/web/cafes/10094499/articles/8765432'],
  };
  const KW = ['가치작명소', '아기이름 한자', '무료한자이름풀이', '무료 이름 사주', '무료아기이름짓기', '아기 이름 추천'];
  const FB = ['쌍둥이 이름도 같이 추천해 주면 좋겠어요', '한자 뜻 풀이가 자세해서 좋아요! 와이프랑 같이 보고 있어요', '돌림자를 두 글자로 넣을 수 있으면 좋겠습니다', '광고 없이 무료라 너무 좋네요 감사합니다'];
  const REP: [string, string, string][] = [['규', '珪', '홀 규'], ['자', '', ''], ['현', '玹', '옥돌 현'], ['총', '聰', '총명할'], ['현', '', '옥돌 현'], ['윤', '昀', '햇빛']];
  const out: StatRow[] = [];
  const seen = new Set<string>();
  const now = Date.now();
  eachDay(from, to, (d) => {
    const n = 8 + Math.floor(rnd() * 22 + (weekdayOf(d) >= 5 ? 10 : 0));
    const start = Date.parse(kstStartIso(d));
    for (let i = 0; i < n; i++) {
      const v = 'v' + Math.floor(rnd() * 260);
      const t0 = start + rnd() * 80000000;
      if (t0 > now) continue;
      const ref = refs[Math.floor(rnd() * refs.length)];
      const base = { visitor: v, session: `${v}-${d}-${i}`, device: (rnd() < 0.78 ? 'mobile' : 'desktop') as StatRow['device'], app_mode: (rnd() < 0.15 ? 'app' : 'web') as StatRow['app_mode'], referrer: ref };
      let t = t0;
      const push = (event: string, meta: Record<string, unknown> = {}) => out.push({ ...base, created_at: new Date((t += 8000 + rnd() * 50000)).toISOString(), event, meta });
      const meta: Record<string, unknown> = { new_visitor: !seen.has(v) };
      if (ref && /search/.test(ref)) meta.ref_kw = KW[Math.floor(rnd() * rnd() * KW.length)];
      if (ref && URLS[ref]) meta.ref_url = URLS[ref][Math.floor(rnd() * URLS[ref].length)];
      if (rnd() < 0.05) {
        base.referrer = 'naver_cafe';
        meta.utm = { source: 'naver_cafe', medium: 'post', content: '맘카페 공지글' };
      }
      push('visit', meta);
      seen.add(v);
      if (rnd() < 0.62) {
        push('recommend', { gender: rnd() < 0.5 ? 'M' : 'F', has_time: rnd() < 0.6, lunar: rnd() < 0.1, hangyeol: rnd() < 0.15 });
        const pg = 1 + Math.floor(rnd() * rnd() * 7);
        for (let k = 2; k <= pg; k++) push('more', { page: k });
      }
      if (rnd() < 0.3) push('tab', { tab: ['find', 'mine', 'saved', 'rec'][Math.floor(rnd() * 4)] });
      if (rnd() < 0.15) {
        push('mine', { score: Math.round(50 + rnd() * 45), cand: rnd() < 0.4 });
        if (rnd() < 0.3) push('rename_go');
      }
      if (rnd() < 0.35) push('find', { name: names[Math.floor(rnd() * rnd() * names.length)], saju: rnd() < 0.3 });
      if (rnd() < 0.2) push('detail_open');
      if (rnd() < 0.18) push('save_name');
      if (rnd() < 0.12) push(rnd() < 0.5 ? 'share_name' : 'share_app');
      if (rnd() < 0.06) push('copy_name');
      if (rnd() < 0.02) push('feedback', { msg: FB[Math.floor(rnd() * FB.length)], tab: rnd() < 0.5 ? 'rec' : 'find' });
      if (rnd() < 0.03) {
        const R = REP[Math.floor(rnd() * REP.length)];
        push('hanja_report', { eum: R[0], hanja: R[1], hun: R[2], where: rnd() < 0.5 ? 'compare' : 'find' });
      }
    }
  });
  return out.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
}
