import eventsData from '../../data/events.json';
import { EVENT_LABEL, PAGE_LABEL } from '../lib/analytics';
import {
  BABY_FUNNEL,
  addDays,
  demoRows as rawDemo,
  isAction,
  kstStartIso,
  summarize,
  type FunnelStep,
  type StatRow,
  type Summary,
} from './stats';
import type { FeedbackRow, ReportRow } from './inbox';

/**
 * 가치 통합 관리자 — 모듈 3개(가치육아·길일찾기·작명)의 차이를 한곳에 모은 설정.
 * 데이터는 메인 프로젝트의 baby_events 하나. 길일찾기·작명은 그중 자기 모듈 기록만 골라(moduleRows)
 * '가상 기록'으로 바꿔(moduleView) 가치육아와 같은 화면 틀·계산을 그대로 쓴다.
 * 여기 있는 키는 없다 — 주소·공개 키는 analytics.ts 한 곳(auth.ts의 MAIN_PROJECT)만 쓴다.
 */

export type ModuleId = 'baby' | 'luckyday' | 'naming';

export interface KpiDef {
  label: string;
  unit: string;
  value: (rows: StatRow[]) => number;
  note: (rows: StatRow[]) => string;
  /** 빨간 테두리로 눈에 띄게 */
  alert?: (rows: StatRow[]) => boolean;
}

export interface AppDef {
  id: ModuleId;
  name: string;
  /** 앱 주소(헤더 '앱으로 가기') */
  url: string;
  labels: Record<string, string>;
  /** 기능 사용으로 치지 않는 기록(방문·화면 이동·오류 신호 등) */
  passive: string[];
  funnel: FunnelStep[];
  funnelNote: string;
  kpis: KpiDef[];
  /** 최근 이용 기록 한 줄 요약에 쓰는 짧은 이름 */
  short: Record<string, string>;
  /** 기록 한 줄의 상세 설명 */
  info: (r: StatRow) => string;
  /** 이 모듈의 '본인 기기 빼기' 안내 */
  optOut: boolean;
}

const fmt = (n: number) => n.toLocaleString('ko-KR');
const count = (rows: StatRow[], ev: string | string[]) => {
  const e = Array.isArray(ev) ? ev : [ev];
  return rows.filter((r) => e.includes(r.event)).length;
};
const people = (rows: StatRow[], ev: string | string[]) => {
  const e = Array.isArray(ev) ? ev : [ev];
  return new Set(rows.filter((r) => e.includes(r.event)).map((r) => r.visitor)).size;
};
const str = (v: unknown) => (v == null ? '' : String(v));
export const actOf = (app: AppDef) => (e: string) => isAction(e) && !app.passive.includes(e);

/* ------------------------------------------------------------------ */
/* 라벨                                                                 */
/* ------------------------------------------------------------------ */

const TITLE = new Map((eventsData as { id: string; title: string }[]).map((e) => [e.id, e.title]));
export const titleOf = (id: string) => TITLE.get(id) ?? id;

export const PURPOSE: Record<string, string> = { birth: '출산', wed: '결혼', move: '이사', open: '개업', contract: '계약' };
export const MODULE_LABEL: Record<string, string> = {
  'naming:rec': '작명 · 이름 추천',
  'naming:find': '작명 · 한자 찾기',
  'naming:mine': '작명 · 이름 비교',
  'naming:save': '작명 · 이름 저장',
  'naming:unsave': '작명 · 저장 해제',
  'naming:share': '작명 · 이름 공유',
  'naming:copy': '작명 · 이름 복사',
  'naming:share_app': '작명 · 앱 공유',
};
/** module_use 기록 → '길일찾기 · 출산' · '작명 · 이름 추천' 같은 이름 (모르는 값은 원문 키) */
export function moduleKey(meta: Record<string, unknown> | null): string {
  const m = meta ?? {};
  const name = str(m.name);
  if (name === 'lucky_day') return `길일찾기 · ${PURPOSE[str(m.purpose)] ?? '기타'}`;
  const k = `${name}:${str(m.mode || m.action)}`;
  return MODULE_LABEL[k] ?? k;
}

/* ------------------------------------------------------------------ */
/* 모듈 행 고르기 · 가상 기록                                             */
/* ------------------------------------------------------------------ */

const MOD_NAME: Record<Exclude<ModuleId, 'baby'>, { name: string; page: string }> = {
  luckyday: { name: 'lucky_day', page: '/lucky-day' },
  naming: { name: 'naming', page: '/naming' },
};
/** 그 모듈의 baby_events 행 — module_use(이름) · page(화면) · client_error(화면). baby는 전체 */
export function moduleRows(rows: StatRow[], mod: ModuleId): StatRow[] {
  if (mod === 'baby') return rows;
  const { name, page } = MOD_NAME[mod];
  return rows.filter(
    (r) =>
      (r.event === 'module_use' && r.meta?.name === name) ||
      (r.event === 'page' && r.meta?.page === page) ||
      (r.event === 'client_error' && r.meta?.route === page)
  );
}

/** module_use 한 줄 → 모듈 화면에서 쓰는 기록 이름 */
export function moduleEvent(r: StatRow): string {
  if (r.event !== 'module_use') return r.event;
  const m = r.meta ?? {};
  if (m.name === 'lucky_day') return m.action ? str(m.action) : 'search';
  if (m.name === 'naming') return str(m.mode || m.action) || 'use';
  return 'module_use';
}

/**
 * 모듈 화면용 가상 기록 — 모듈을 쓴 세션마다 방문(visit) 한 줄(앱의 실제 방문 기록이 있으면 그대로, 없으면 첫 사용 시각으로)
 * + 모듈 기록(module_use → search/save/rec … 로 이름을 바꿈). 같은 함수가 모듈 탭·개요 숫자를 함께 만든다.
 */
export function moduleView(rows: StatRow[], mod: ModuleId): StatRow[] {
  if (mod === 'baby') return rows;
  const mine = moduleRows(rows, mod);
  const sessions = new Set(mine.map((r) => r.session));
  const visit = new Map<string | null, StatRow>();
  rows.forEach((r) => {
    if (r.event === 'visit' && sessions.has(r.session) && !visit.has(r.session)) visit.set(r.session, r);
  });
  const out: StatRow[] = mine.map((r) => ({ ...r, event: moduleEvent(r) }));
  for (const s of sessions) {
    if (visit.has(s)) out.push(visit.get(s)!);
    else {
      const first = mine.find((r) => r.session === s)!;
      out.push({ ...first, event: 'visit', meta: { new_visitor: false } });
    }
  }
  return out.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.event === 'visit' ? -1 : 1));
}

/**
 * 통합 기준 기록 — 방문은 가치육아 전체(모든 탭이 같은 순방문자), 기능 기록은 이 모듈 것만.
 * 이 기록으로 summarize하면 visitors = 전체 순방문자, activeRate = 전체 방문 중 이 기능을 쓴 비율.
 */
export function unifiedView(rows: StatRow[], mod: ModuleId): StatRow[] {
  if (mod === 'baby') return rows;
  const out = rows.filter((r) => r.event === 'visit').concat(moduleRows(rows, mod).map((r) => ({ ...r, event: moduleEvent(r) })));
  return out.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.event === 'visit' ? -1 : 1));
}

/* ------------------------------------------------------------------ */
/* 기능별 이용자 — 순방문자는 하나, 기능마다 '써 본 사람'을 따로 센다       */
/* ------------------------------------------------------------------ */

/** 육아 일정 기능으로 치는 기록(아이 등록·앱 공유·설치·화면 이동은 기능 사용이 아님) */
const BABY_FEATURE = new Set(['check', 'uncheck', 'event_open', 'growth_open', 'summary_open', 'calendar_add', 'child_edit_open', 'widget_open']);
export const FEATURE_GROUPS: { id: ModuleId; label: string; match: (r: StatRow) => boolean }[] = [
  { id: 'baby', label: '육아 일정', match: (r) => BABY_FEATURE.has(r.event) },
  { id: 'naming', label: '작명', match: (r) => r.event === 'module_use' && r.meta?.name === 'naming' },
  // 공유 링크로 결과만 본 것은 이용으로 치지 않는다
  { id: 'luckyday', label: '길일찾기', match: (r) => r.event === 'module_use' && r.meta?.name === 'lucky_day' && r.meta?.action !== 'shared_open' },
];
export interface FeatureUser {
  id: ModuleId;
  label: string;
  /** 이 기능을 한 번이라도 쓴 사람 */
  users: number;
  /** 기능을 쓴 횟수 */
  uses: number;
  /** 전체 순방문자 중 비율(0~1) */
  share: number;
}
export interface FeatureUsers {
  /** 가치육아 전체 순방문자(모든 탭 같은 값) */
  visitors: number;
  groups: FeatureUser[];
  /** 기능 2개 이상을 쓴 사람 */
  multi: number;
  /** 들어왔지만 어떤 기능도 안 쓴 사람 */
  none: number;
}
export function featureUsers(rows: StatRow[]): FeatureUsers {
  const visitorSet = new Set(rows.filter((r) => r.event === 'visit').map((r) => r.visitor));
  const visitors = visitorSet.size;
  const per = new Map<string, Set<ModuleId>>();
  const groups = FEATURE_GROUPS.map((g) => {
    const hit = rows.filter(g.match);
    const u = new Set(hit.map((r) => r.visitor));
    u.forEach((v) => per.set(v, (per.get(v) ?? new Set<ModuleId>()).add(g.id)));
    return { id: g.id, label: g.label, users: u.size, uses: hit.length, share: visitors ? u.size / visitors : 0 };
  });
  const multi = [...per.values()].filter((s) => s.size >= 2).length;
  const none = [...visitorSet].filter((v) => !per.has(v)).length;
  return { visitors, groups, multi, none };
}

/* ------------------------------------------------------------------ */
/* 요약 숫자 — 탭 KPI와 개요 카드가 같은 함수를 쓴다                        */
/* ------------------------------------------------------------------ */

export interface LuckySummary {
  visitors: number;
  visits: number;
  search: number;
  save: number;
  saveUsers: number;
  share: number;
  sharedOpen: number;
  shareApp: number;
}
export function luckySummary(view: StatRow[]): LuckySummary {
  const s = summarize(view, actOf(LUCKYDAY));
  return {
    visitors: s.visitors,
    visits: s.visits,
    search: count(view, 'search'),
    save: count(view, 'save'),
    saveUsers: people(view, 'save'),
    share: count(view, 'share'),
    sharedOpen: count(view, 'shared_open'),
    shareApp: count(view, 'share_app'),
  };
}
export interface NamingSummary {
  visitors: number;
  visits: number;
  rec: number;
  find: number;
  mine: number;
  save: number;
  unsave: number;
  share: number;
  copy: number;
  shareApp: number;
}
export function namingSummary(view: StatRow[]): NamingSummary {
  const s = summarize(view, actOf(NAMING));
  return {
    visitors: s.visitors,
    visits: s.visits,
    rec: count(view, 'rec'),
    find: count(view, 'find'),
    mine: count(view, 'mine'),
    save: count(view, 'save'),
    unsave: count(view, 'unsave'),
    share: count(view, 'share'),
    copy: count(view, 'copy'),
    shareApp: count(view, 'share_app'),
  };
}
export interface BabySummary extends Summary {
  checks: number;
}
export function babySummary(rows: StatRow[]): BabySummary {
  return { ...summarize(rows, actOf(BABY)), checks: count(rows, 'check') };
}

export interface OverviewInput {
  rows: StatRow[];
  waitGroups: number;
  feedback: number;
  errors: number;
  probeOk: number | null;
}
export interface OverviewCard {
  title: string;
  items: [string, string][];
  /** 카드 아래 '자세히' 버튼으로 갈 탭 */
  links: (ModuleId | 'inbox')[];
  alert?: boolean;
  wide?: boolean;
}
const pctText = (x: number) => `${Math.round(x * 100)}%`;
/** 개요 카드 3개 — 전체(순방문자 하나) · 기능별 이용자 · 인박스. 각 탭과 같은 함수로 계산해 숫자가 반드시 같다 */
export function overviewSummary(o: OverviewInput): OverviewCard[] {
  const b = babySummary(o.rows);
  const f = featureUsers(o.rows);
  return [
    {
      title: '가치육아 전체',
      links: ['baby'],
      items: [
        ['순 방문자', `${fmt(b.visitors)}명`],
        ['방문 수', `${fmt(b.visits)}회`],
        ['신규 방문자', `${fmt(b.newVisitors)}명`],
        ['기능 사용률', pctText(b.activeRate)],
      ],
    },
    {
      title: '기능별 이용자',
      links: ['naming', 'luckyday'],
      items: [
        ...f.groups.map((g): [string, string] => [g.label, `${fmt(g.users)}명 · ${pctText(g.share)}`]),
        ['2개 이상 기능 이용', `${fmt(f.multi)}명`],
      ],
    },
    {
      title: '인박스',
      links: ['inbox'],
      alert: o.waitGroups > 0,
      items: [
        ['대기 제보', `${fmt(o.waitGroups)}종`],
        ['의견', `${fmt(o.feedback)}건`],
        ['오류 신호', `${fmt(o.errors)}건`],
        ['연결', o.probeOk == null ? '—' : `OK ${o.probeOk}/5`],
      ],
    },
  ];
}

/* ------------------------------------------------------------------ */
/* 모듈 정의                                                            */
/* ------------------------------------------------------------------ */

const BABY: AppDef = {
  id: 'baby',
  name: '가치육아',
  url: '/home',
  labels: EVENT_LABEL,
  passive: ['client_error'],
  funnel: BABY_FUNNEL,
  funnelNote: '방문(세션) 중 다음 단계까지 이어진 비율',
  kpis: [
    { label: '일정 완료 체크', unit: '회', value: (r) => count(r, 'check'), note: (r) => `체크한 사람 ${fmt(people(r, 'check'))}명` },
    { label: '캘린더 등록', unit: '회', value: (r) => count(r, 'calendar_add'), note: (r) => `앱 공유 ${fmt(count(r, 'share_app'))}회` },
    {
      label: '길일·작명',
      unit: '회',
      value: (r) => count(r, 'module_use'),
      note: (r) => {
        const by = (n: string) => r.filter((x) => x.event === 'module_use' && x.meta?.name === n).length;
        return `길일 ${fmt(by('lucky_day'))} · 작명 ${fmt(by('naming'))}`;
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
    module_use: '길일·작명',
    install: '설치',
    client_error: '오류',
  },
  info: (r) => {
    const m = r.meta ?? {};
    if (r.event === 'visit') return m.new_visitor ? '첫 방문' : '다시 방문';
    if (r.event === 'page') return PAGE_LABEL[str(m.page)] ?? str(m.page);
    if (['check', 'uncheck', 'event_open'].includes(r.event) && m.id) return titleOf(str(m.id));
    if (r.event === 'onboard_done') return m.stage === 'prenatal' ? '임신 중(예정일)' : '출생 후';
    if (r.event === 'summary_open') return ({ closing: '이번 주 마감', money: '받을 돈', missed: '놓친 마감' } as Record<string, string>)[str(m.kind)] ?? str(m.kind);
    if (r.event === 'module_use') return moduleKey(m);
    if (r.event === 'calendar_add') return `${fmt(Number(m.count) || 0)}개 · 알림 ${str(m.alarms) || '없음'}`;
    if (r.event === 'client_error') return `${str(m.kind)} · ${PAGE_LABEL[str(m.route)] ?? str(m.route)}`;
    return '';
  },
  optOut: true,
};

const LUCKYDAY: AppDef = {
  id: 'luckyday',
  name: '길일찾기',
  url: '/lucky-day',
  labels: {
    visit: '방문',
    page: '길일찾기 화면',
    search: '길일 조회',
    save: '날짜 저장',
    share: '가족 공유',
    shared_open: '공유 링크로 들어옴',
    share_app: '앱 공유',
    client_error: '오류 신호',
  },
  passive: ['shared_open', 'client_error'],
  funnel: [
    ['길일 조회', ['search']],
    ['날짜 저장', ['save']],
    ['가족 공유', ['share']],
  ],
  funnelNote: '가치육아 전체 방문(세션) 중 길일 조회 → 저장 → 가족 공유까지 이어진 비율',
  kpis: [
    {
      label: '길일 조회',
      unit: '회',
      value: (r) => count(r, 'search'),
      note: (r) => {
        const v = people(r, 'visit');
        return v ? `방문자 1명당 ${(count(r, 'search') / v).toFixed(1)}회` : '—';
      },
    },
    { label: '날짜 저장', unit: '회', value: (r) => count(r, 'save'), note: (r) => `저장한 사람 ${fmt(people(r, 'save'))}명` },
    { label: '가족 공유', unit: '회', value: (r) => count(r, 'share'), note: (r) => `공유 링크로 들어옴 ${fmt(count(r, 'shared_open'))}번` },
    { label: '앱 공유', unit: '회', value: (r) => count(r, 'share_app'), note: () => '길일찾기 화면에서 앱을 공유한 횟수' },
  ],
  short: { search: '조회', save: '저장', share: '가족공유', shared_open: '공유로옴', share_app: '앱공유', client_error: '오류' },
  info: (r) => {
    const m = r.meta ?? {};
    const cat = PURPOSE[str(m.purpose)] ?? '';
    if (r.event === 'visit') return m.new_visitor ? '첫 방문' : '다시 방문';
    if (r.event === 'page') return '길일찾기';
    if (r.event === 'search')
      return [cat, m.days ? `${m.days}일 범위` : '', m.people ? `${m.people}명` : '', m.check ? '생각해 둔 날짜 포함' : '', Number(m.unk) > 0 ? '시각 모름 포함' : '']
        .filter(Boolean)
        .join(' · ');
    if (r.event === 'client_error') return str(m.kind);
    return cat;
  },
  optOut: false,
};

const NAMING: AppDef = {
  id: 'naming',
  name: '작명',
  url: '/naming',
  labels: {
    visit: '방문',
    page: '작명 화면',
    rec: '이름 추천',
    find: '한자 찾기',
    mine: '이름 비교',
    save: '이름 저장',
    unsave: '저장 해제',
    share: '이름 공유',
    copy: '이름 복사',
    share_app: '앱 공유',
    client_error: '오류 신호',
  },
  passive: ['client_error'],
  funnel: [
    ['기능 사용(추천·찾기·비교)', ['rec', 'find', 'mine']],
    ['이름 저장', ['save']],
    ['공유·복사', ['share', 'copy', 'share_app']],
  ],
  funnelNote: '가치육아 전체 방문(세션) 중 작명 기능을 써 보고, 저장·공유까지 한 비율',
  kpis: [
    { label: '이름 추천', unit: '회', value: (r) => count(r, 'rec'), note: (r) => `쓴 사람 ${fmt(people(r, 'rec'))}명` },
    { label: '한자 찾기', unit: '회', value: (r) => count(r, 'find'), note: (r) => `쓴 사람 ${fmt(people(r, 'find'))}명` },
    { label: '이름 비교', unit: '회', value: (r) => count(r, 'mine'), note: (r) => `쓴 사람 ${fmt(people(r, 'mine'))}명` },
    { label: '이름 저장', unit: '회', value: (r) => count(r, 'save'), note: (r) => `저장 해제 ${fmt(count(r, 'unsave'))}회` },
    {
      label: '공유',
      unit: '회',
      value: (r) => count(r, ['share', 'copy', 'share_app']),
      note: (r) => `공유 ${fmt(count(r, ['share', 'share_app']))} · 복사 ${fmt(count(r, 'copy'))}`,
    },
  ],
  short: { rec: '추천', find: '한자찾기', mine: '비교', save: '저장', unsave: '저장해제', share: '이름공유', copy: '복사', share_app: '앱공유', client_error: '오류' },
  info: (r) => {
    const m = r.meta ?? {};
    if (r.event === 'visit') return m.new_visitor ? '첫 방문' : '다시 방문';
    if (r.event === 'page') return '작명';
    if (r.event === 'client_error') return str(m.kind);
    return '';
  },
  optOut: false,
};

export const APPS: Record<ModuleId, AppDef> = { baby: BABY, luckyday: LUCKYDAY, naming: NAMING };
export const MODULE_ORDER: ModuleId[] = ['baby', 'naming', 'luckyday'];

/** 작명 탭 '탭별 이용' — rec·find·mine·save 사용자 수/횟수 */
export const NAMING_TAB: Record<string, string> = { rec: '이름 추천', find: '한자 찾기', mine: '이름 비교', save: '저장' };

/** 길일찾기 '조회 조건' — 값이 없는 항목은 '—' (거짓 0 금지) */
export function luckyConditions(view: StatRow[]): [string, string][] {
  const S = view.filter((r) => r.event === 'search');
  if (!S.length) return [];
  const pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0) + '%';
  const has = (k: string) => S.filter((r) => r.meta?.[k] != null);
  const days = has('days');
  const ppl = has('people');
  const chk = has('check');
  const unk = has('unk');
  return [
    ['평균 조회 기간', days.length ? `${Math.round(days.reduce((n, r) => n + (Number(r.meta?.days) || 0), 0) / days.length)}일` : '—'],
    ['2명 이상 함께 조회', ppl.length ? pct(ppl.filter((r) => Number(r.meta?.people) >= 2).length, ppl.length) : '—'],
    ['생각해 둔 날 포함', chk.length ? pct(chk.filter((r) => r.meta?.check === true).length, chk.length) : '—'],
    ['시각 모름 포함', unk.length ? pct(unk.filter((r) => Number(r.meta?.unk) > 0).length, unk.length) : '—'],
  ];
}

/* ------------------------------------------------------------------ */
/* 예시 데이터 — 로그인 없이 화면 미리보기                                 */
/* ------------------------------------------------------------------ */

/** 가치육아 예시 baby_events — 길일찾기·작명 기록도 함께 들어 있다(탭마다 같은 원천을 나눠 본다) */
export const babyDemo = (from: string, to: string): StatRow[] =>
  rawDemo(addDays(from, 45), to, [...TITLE.keys()]).filter((r) => r.created_at >= kstStartIso(from));
export const luckydayDemo = (from: string, to: string) => moduleRows(babyDemo(from, to), 'luckyday');
export const namingDemo = (from: string, to: string) => moduleRows(babyDemo(from, to), 'naming');

/** 예시 제보 — 인박스 미리보기 */
export function demoReports(now = Date.now()): ReportRow[] {
  const at = (h: number) => new Date(now - h * 3600000).toISOString();
  const R: [string, string, string, string, boolean, ReportRow['status']][] = [
    ['규', '珪', '홀 규', 'find', false, 'open'],
    ['규', '珪', '', 'compare', false, 'open'],
    ['자', '', '', 'find', false, 'open'],
    ['현', '玹', '옥돌 현', 'find', false, 'open'],
    ['총', '聰', '총명할', 'compare', false, 'done'],
    ['윤', '', '햇빛', 'find', true, 'open'],
    ['솔', '', '', 'find', false, 'impossible'],
  ];
  return R.map(([eum, hanja, hun, src, forced, status], i) => ({
    id: i + 1,
    created_at: at(5 + i * 17),
    eum,
    hanja,
    hun,
    src,
    forced,
    status,
    handled_at: status === 'open' ? null : at(2),
  }));
}
export function demoFeedback(now = Date.now()): FeedbackRow[] {
  const msgs: [string, string, FeedbackRow['device']][] = [
    ['쌍둥이 이름도 같이 추천해 주면 좋겠어요', 'rec', 'mobile'],
    ['한자 뜻 풀이가 자세해서 좋아요! 와이프랑 같이 보고 있어요', 'find', 'mobile'],
    ['돌림자를 두 글자로 넣을 수 있으면 좋겠습니다', 'rec', 'pc'],
  ];
  return msgs.map(([msg, tab, device], i) => ({ id: i + 1, created_at: new Date(now - (8 + i * 40) * 3600000).toISOString(), msg, tab, device }));
}
