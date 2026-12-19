import './admin.css';
import namingSql from '../../supabase/naming.sql?raw';
import { OPT_OUT_KEY } from '../lib/analytics';
import { AuthError, TAB_LABEL, TABS, login, logout, readSession, ensureToken, tabFromLocation, type TabId } from './auth';
import {
  PROBE_LABEL,
  PROBE_TABLES,
  PermissionError,
  TableMissingError,
  addHanjaExtra,
  createNotice,
  deleteHanjaExtra,
  deleteNotice,
  fetchBabyRows,
  fetchHanjaExtra,
  fetchNamingFeedback,
  fetchNamingReports,
  fetchNotices,
  probeTables,
  updateNotice,
  updateReportStatus,
  type ProbeState,
} from './api';
import {
  APPS,
  NAMING_TAB,
  PURPOSE,
  actOf,
  babyDemo,
  demoFeedback,
  demoReports,
  luckyConditions,
  moduleKey,
  moduleView,
  overviewSummary,
  unifiedView,
  featureUsers,
  titleOf,
  type AppDef,
  type ModuleId,
} from './apps';
import {
  addDays,
  change,
  csvText,
  deviceSplit,
  durationText,
  featureUsage,
  funnel,
  hourly,
  inRange,
  kstDay,
  metaUsage,
  pageUsage,
  previousRange,
  referrerGroups,
  sessionGroups,
  spanDays,
  stageSplit,
  summarize,
  timeSeries,
  topChecked,
  weekly,
  type Bucket,
  type StatRow,
  type Unit,
  type UsageItem,
} from './stats';
import { firstHanja, loadNamingData, type ExtraRow, type NamingData } from './naming';
import {
  ERROR_EMPTY,
  errorSignals,
  feedbackList,
  isNew,
  kindLabel,
  reportGroups,
  reportSummary,
  routeLabel,
  srcLabel,
  waitCount,
  type FeedbackRow,
  type ReportGroup,
  type ReportRow,
} from './inbox';
import { DATA_BASIS, MODULE_KO, noticeBody, validateNotice, type NoticeRow } from './ops';

/**
 * 가치 통합 관리자 (/admin) — 로그인 한 번(메인 프로젝트 하나) · 6탭
 *  개요 · 가치육아 · 길일찾기 · 작명 · 인박스(한자 제보·의견·오류 신호) · 공지·운영
 * 모든 분석은 baby_events 하나에서. 길일찾기·작명은 그중 자기 모듈 기록만 같은 틀로 그린다.
 */

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const fmt = (n: number) => n.toLocaleString('ko-KR');
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0) + '%';
const KST = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...o });
const SETUP_NEED = 'naming.sql 설정 필요';

type Metric = 'visitors' | 'visits' | 'newVisitors';
const METRIC_LABEL: Record<Metric, string> = { visitors: '순 방문자', visits: '방문 수', newVisitors: '신규 방문자' };
const UNIT_LABEL: Record<Unit, string> = { day: '일별', week: '주별', month: '월별' };
type LoadState = 'ok' | 'missing' | 'forbidden' | 'error' | null;

const state = {
  tab: 'overview' as TabId,
  demo: false,
  from: '',
  to: '',
  metric: 'visitors' as Metric,
  unit: 'day' as Unit,
  /** 지금 기간 · 바로 앞 기간의 baby_events */
  rows: [] as StatRow[],
  prev: [] as StatRow[],
  reports: [] as ReportRow[],
  reportsState: null as LoadState,
  feedback: [] as FeedbackRow[],
  feedbackState: null as LoadState,
  notices: [] as NoticeRow[],
  noticesState: null as LoadState,
  probe: null as Record<string, ProbeState> | null,
  loaded: false,
  /** 불러오기 순서 번호 — 늦게 온 응답이 새 화면을 덮지 않게 */
  seq: 0,
};
const nm = {
  data: null as NamingData | null,
  extra: [] as ExtraRow[],
  extraState: null as LoadState,
};
const isModule = (t: TabId): t is ModuleId => t === 'baby' || t === 'luckyday' || t === 'naming';
const mod = (): ModuleId => (isModule(state.tab) ? state.tab : 'baby');
const app = (): AppDef => APPS[mod()];
/** 지금 탭의 기록(가치육아는 전체, 길일찾기·작명은 그 기능을 쓴 방문만) — 추이·시간대·기기·최근 기록용 */
const cur = () => moduleView(state.rows, mod());
/** 통합 기준 — 방문은 가치육아 전체, 기능 기록은 이 탭 것만. 순방문자·사용률·이용 흐름용 */
const curU = () => unifiedView(state.rows, mod());
const prevU = () => unifiedView(state.prev, mod());
/** 받침에 맞춰 '을/를' — 작명을 · 길일찾기를 */
const eulReul = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return w + (c >= 0 && c < 11172 && c % 28 ? '을' : '를');
};
const stateOf = (e: unknown): LoadState =>
  e instanceof TableMissingError ? 'missing' : e instanceof PermissionError ? 'forbidden' : 'error';

/* ------------------------------------------------------------------ */
/* 화면 전환 · 테마                                                      */
/* ------------------------------------------------------------------ */

function show(view: 'vSetup' | 'vLogin' | 'vDash') {
  (['vSetup', 'vLogin', 'vDash'] as const).forEach((id) => ($('#' + id).hidden = id !== view));
  $('#logout').hidden = view !== 'vDash' || state.demo;
}

const THEME_KEY = 'gachi-admin-theme';
type Theme = 'system' | 'light' | 'dark';
const THEME_KO: Record<Theme, string> = { system: '시스템', light: '라이트', dark: '다크' };
function readTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}
function applyTheme(t: Theme) {
  if (t === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = t;
  $('#themeBtn').textContent = `테마: ${THEME_KO[t]}`;
  $('#themeBtn2').textContent = `화면 테마: ${THEME_KO[t]} (누르면 바뀌어요)`;
}
function nextTheme() {
  const order: Theme[] = ['system', 'light', 'dark'];
  const t = order[(order.indexOf(readTheme()) + 1) % 3];
  try {
    if (t === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  } catch {
    /* 저장 못 해도 이번 화면은 바뀐다 */
  }
  applyTheme(t);
  if (state.loaded && isModule(state.tab)) renderStats();
}
$('#themeBtn').addEventListener('click', nextTheme);
$('#themeBtn2').addEventListener('click', nextTheme);

function setTab(t: TabId, push = true) {
  state.tab = t;
  $$<HTMLButtonElement>('#tabBar [role="tab"]').forEach((b) => {
    const on = b.dataset.tab === t;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  $$('[data-panel]').forEach((p) => (p.hidden = !(p.dataset.panel ?? '').split(' ').includes(t)));
  if (isModule(t)) {
    $('#pStats').setAttribute('aria-labelledby', `tab-${t}`);
    $$('[data-only]').forEach((el) => (el.hidden = el.dataset.only !== t));
  }
  $('#toolbar').hidden = t === 'ops';
  $('#period').hidden = t === 'ops';
  const a = APPS[mod()];
  const toApp = $<HTMLAnchorElement>('#toApp');
  toApp.href = isModule(t) ? a.url : '/home';
  toApp.textContent = isModule(t) ? `${a.name}로 가기` : '앱으로 가기';
  if (push) {
    try {
      const u = new URL(location.href);
      u.searchParams.set('tab', t);
      u.hash = '';
      history.replaceState(null, '', u.pathname + u.search);
    } catch {
      /* 주소를 못 바꿔도 화면은 바뀐다 */
    }
  }
  $(`#tab-${t}`).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  tabEnd();
  if (state.loaded) renderTab();
  if (t === 'ops' && !state.demo && state.noticesState === null) void loadNotices();
}
$('#tabBar').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
  if (b) setTab(b.dataset.tab as TabId);
});
// 탭바를 끝까지 밀면 오른쪽 흐림 표시를 끈다
function tabEnd() {
  const b = $('#tabBar');
  $('.tabwrap').classList.toggle('end', b.scrollLeft + b.clientWidth >= b.scrollWidth - 4);
}
$('#tabBar').addEventListener('scroll', tabEnd, { passive: true });
window.addEventListener('resize', tabEnd);
$('#tabBar').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const i = TABS.indexOf(state.tab);
  const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
  setTab(n);
  $(`#tab-${n}`).focus();
});
document.addEventListener('click', (e) => {
  const g = (e.target as HTMLElement).closest<HTMLElement>('[data-goto]');
  if (g) setTab(g.dataset.goto as TabId);
});

/* ------------------------------------------------------------------ */
/* 그리기 도구                                                          */
/* ------------------------------------------------------------------ */

function kpi(label: string, value: string, cur: number, prev: number, note: string, alert = false) {
  const c = change(cur, prev);
  const delta =
    c == null
      ? '<span class="delta">지난 기간 기록 없음</span>'
      : `<span class="delta ${c > 0 ? 'up' : c < 0 ? 'down' : ''}">${c > 0 ? '▲' : c < 0 ? '▼' : '–'} ${Math.abs(c)}% <em>지난 기간 대비</em></span>`;
  return `<div class="kpi${alert ? ' alert' : ''}"><span class="k">${esc(label)}</span><b class="num">${value}</b>${delta}<small>${esc(note)}</small></div>`;
}

/** 세로 막대 차트 (한 차트 = 한 지표) — 막대에 마우스를 올리거나 누르면 값이 보인다 */
function barChart(el: HTMLElement, series: { label: string; value: number; tip: string }[], aria: string, every = 0) {
  const W = Math.max(300, Math.round(el.clientWidth || 720));
  const H = 220;
  const L = 36;
  const R = 6;
  const T = 14;
  const B = 26;
  const max = Math.max(...series.map((x) => x.value), 1);
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  let top = Math.max(2, Math.ceil(max / step) * step);
  if (top % 2) top++;
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const bw = (W - L - R) / Math.max(series.length, 1);
  const gap = Math.max(2, bw * 0.28);
  const shown = every || Math.ceil(series.length / 8);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">`;
  [0, top / 2, top].forEach((t) => {
    s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}</text>`;
  });
  series.forEach((p, i) => {
    const x = L + i * bw + gap / 2;
    const w = Math.max(1, bw - gap);
    const yy = y(p.value);
    const h = H - B - yy;
    const r = Math.min(4, w / 2, h);
    const path = h > 0 ? `M${x},${H - B}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + w - r}Q${x + w},${yy} ${x + w},${yy + r}V${H - B}Z` : '';
    s += `<rect class="hit" x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" data-i="${i}"/>`;
    if (path) s += `<path class="bar" d="${path}"/>`;
    if (i % shown === 0) s += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${esc(p.label)}</text>`;
  });
  s += `</svg><div class="tip" hidden></div>`;
  el.innerHTML = s;
  const tip = el.querySelector('.tip') as HTMLElement;
  const svg = el.querySelector('svg') as SVGSVGElement;
  el.querySelectorAll<SVGRectElement>('.hit').forEach((hit) => {
    const on = () => {
      const i = Number(hit.dataset.i);
      const sc = svg.getBoundingClientRect().width / W;
      el.querySelectorAll('.bar').forEach((b) => b.classList.remove('on'));
      hit.nextElementSibling?.classList.add('on');
      tip.textContent = series[i].tip;
      tip.hidden = false;
      tip.style.left = `${(L + (i + 0.5) * bw) * sc}px`;
      tip.style.top = `${y(series[i].value) * sc}px`;
    };
    hit.addEventListener('mouseenter', on);
    hit.addEventListener('click', on);
    hit.addEventListener('mouseleave', () => {
      tip.hidden = true;
      hit.nextElementSibling?.classList.remove('on');
    });
  });
}

/** 가로 막대 목록 */
function hbars(el: HTMLElement, items: { label: string; value: number; text: string }[], max?: number) {
  if (!items.length || items.every((x) => !x.value)) {
    el.innerHTML = '<li class="empty">아직 기록이 없어요</li>';
    return;
  }
  const m = max ?? Math.max(...items.map((x) => x.value), 1);
  el.innerHTML = items
    .map(
      (x) => `<li><span class="lbl" title="${esc(x.label)}">${esc(x.label)}</span>
      <span class="track"><span class="fill" style="width:${((x.value / (m || 1)) * 100).toFixed(1)}%"></span></span>
      <span class="val num">${esc(x.text)}</span></li>`
    )
    .join('');
}
/** 값만 보여 주는 목록(이름 · 값) */
function kv(el: HTMLElement, items: [string, string][]) {
  el.innerHTML = items.length
    ? items.map(([l, v]) => `<li class="kv"><span class="lbl">${esc(l)}</span><span class="val num">${esc(v)}</span></li>`).join('')
    : '<li class="empty">아직 기록이 없어요</li>';
}

const usageBars = (items: UsageItem[]) => items.map((x) => ({ label: x.label, value: x.users, text: `${fmt(x.users)}명 · ${fmt(x.count)}회` }));
const shareBars = (items: [string, number][], total: number) =>
  items.map(([label, n]) => ({ label, value: n, text: `${fmt(n)} · ${pct(n, total)}` }));

/* ------------------------------------------------------------------ */
/* 통계 탭(가치육아 · 길일찾기 · 작명) — 같은 틀                            */
/* ------------------------------------------------------------------ */

function renderTrend() {
  const series = timeSeries(cur(), state.from, state.to, state.unit);
  const m = state.metric;
  const tipOf = (b: Bucket) => `${b.from === b.to ? b.from : `${b.from} ~ ${b.to}`} · ${METRIC_LABEL[m]} ${fmt(b[m])}${m === 'visits' ? '회' : '명'}`;
  const isMod = mod() !== 'baby';
  $('#trendTitle').textContent = `${isMod ? app().name + ' 이용' : '가치육아 전체'} · ${UNIT_LABEL[state.unit]} ${METRIC_LABEL[m]}`;
  $('#trendSub').textContent = isMod
    ? `${eulReul(app().name)} 쓴 방문만 센 추이 (전체 방문자는 '가치육아 전체' 탭)`
    : m === 'visitors'
      ? '그 기간에 한 번 이상 들어온 서로 다른 사람 수 (주·월은 겹치지 않게 셈)'
      : m === 'visits'
        ? '앱을 연 횟수 (같은 사람이 다시 열면 따로 셈)'
        : '처음 들어온 사람 수';
  barChart(
    $('#trendChart'),
    series.map((b) => ({ label: b.label, value: b[m], tip: tipOf(b) })),
    `${UNIT_LABEL[state.unit]} ${METRIC_LABEL[m]} 막대 차트`
  );
  $('#trendTable').innerHTML = `<table><thead><tr><th>기간</th><th class="r">순 방문자</th><th class="r">방문 수</th><th class="r">신규</th></tr></thead><tbody>${series
    .slice()
    .reverse()
    .map(
      (b) =>
        `<tr><td>${b.from === b.to ? b.from : `${b.from} ~ ${b.to}`}</td><td class="r num">${fmt(b.visitors)}</td><td class="r num">${fmt(b.visits)}</td><td class="r num">${fmt(b.newVisitors)}</td></tr>`
    )
    .join('')}</tbody></table>`;
}

function renderRefs() {
  const a = app();
  const groups = referrerGroups(cur(), false);
  const total = groups.reduce((n, g) => n + g.n, 0);
  const el = $('#refs');
  $('#refNote').textContent =
    a.id === 'baby' ? '방문 기준 · 줄을 누르면 검색어·글 주소를 볼 수 있어요' : `${a.name}을 연 방문 기준 · 앱에 들어온 경로 · 줄을 누르면 검색어·글 주소`;
  if (!total) {
    el.innerHTML = '<p class="empty">아직 기록이 없어요</p>';
    return;
  }
  const p = (n: number) => ((n / total) * 100).toFixed(1) + '%';
  el.innerHTML = groups
    .map((g) => {
      const head = `<span class="rl">${esc(g.name)}</span><span class="rn num">${fmt(g.n)}</span><span class="rp num">${p(g.n)}</span>`;
      const only = g.details.length === 1 && g.details[0].dim;
      if (only) return `<div class="rrow"><div class="rsum">${head}<span class="rc"></span></div></div>`;
      const top = g.details.slice(0, 6);
      const rest = g.details.slice(6).reduce((n, d) => n + d.n, 0);
      return `<details class="rrow"><summary class="rsum">${head}<span class="rc" aria-hidden="true"></span></summary><ul class="rdet">${top
        .map(
          (d) =>
            `<li class="${d.dim ? 'dim' : ''}"><span class="rt" title="${esc(d.text)}">${d.href ? `<a href="${esc(d.href)}" target="_blank" rel="noopener noreferrer">${esc(d.text)}</a>` : esc(d.text)}</span><span class="rn num">${fmt(d.n)}</span></li>`
        )
        .join('')}${rest ? `<li class="dim"><span class="rt">기타 ${g.details.length - 6}개</span><span class="rn num">${fmt(rest)}</span></li>` : ''}</ul></details>`;
    })
    .join('');
}

/** 최근 이용 기록: 방문(세션)마다 한 줄 · 펼치면 행동 순서 */
function renderSessions() {
  const a = app();
  const { list, total } = sessionGroups(cur(), a.id === 'luckyday' ? 40 : 100);
  const fStart = KST({ month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const fStep = KST({ hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const label = (e: string) => a.labels[e] ?? e;
  $('#sessNum').textContent = total ? `${fmt(list.length)}개${total > list.length ? ` / 전체 ${fmt(total)}개` : ''}` : '';
  if (!list.length) {
    $('#recent').innerHTML = '<p class="empty">아직 기록이 없어요. 앱에 한 번 들어가 보면 여기에 나타나요.</p>';
    return;
  }
  const act = actOf(a);
  $('#recent').innerHTML = list
    .map((g) => {
      const cnt: Record<string, number> = {};
      g.events.forEach((r) => {
        if (act(r.event)) cnt[r.event] = (cnt[r.event] ?? 0) + 1;
      });
      const entries = Object.entries(cnt);
      const hot = entries.some(([e]) => e === 'client_error');
      const brief = entries.map(([e, n]) => (a.short[e] ?? label(e)) + (n > 1 ? n : '')).join('·') || '둘러보기';
      const chips =
        entries.map(([e, n]) => `<i class="sc${e === 'client_error' ? ' hot' : ''}">${esc(label(e))}${n > 1 ? ' ' + n : ''}</i>`).join('') ||
        '<i class="sc dim">둘러보기만</i>';
      const ref = g.referrer ? ({ kakaotalk: '카카오톡', share: '공유 링크' } as Record<string, string>)[g.referrer] ?? g.referrer : '';
      const dur = durationText(g.start, g.end);
      const dev = g.device === 'mobile' ? '휴대폰' : 'PC';
      return `<details class="sess${hot ? ' hot' : ''}"><summary>
          <span class="s-time num">${esc(fStart.format(new Date(g.start)))}</span>
          <span class="s-ic" title="${dev}">${g.device === 'mobile' ? '📱' : '💻'}</span>
          <span class="s-nv${g.isNew ? ' new' : ''}">${g.isNew ? '첫' : '재'}</span>
          <span class="s-brief">${esc(brief)}</span>
          <span class="s-dur num">${dur}</span></summary>
        <div class="s-detail">
          <p class="s-who">${dev}${g.app === 'app' ? ' · 홈 화면 앱' : ''} · ${g.isNew ? '첫 방문' : `재방문${g.visitsOfVisitor > 1 ? ` (기간 중 ${g.visitsOfVisitor}회)` : ''}`}${ref ? ' · 유입: ' + esc(ref) : ''} · 행동 ${g.events.length}개 · ${dur}</p>
          <div class="s-chips">${chips}</div>
          <ol class="s-steps">${g.events
            .map((r) => `<li><span class="num">${esc(fStep.format(new Date(r.created_at)))}</span><b>${esc(label(r.event))}</b><span>${esc(a.info(r))}</span></li>`)
            .join('')}</ol>
        </div></details>`;
    })
    .join('');
}

function renderStats() {
  const a = app();
  const act = actOf(a);
  const R = cur();
  const P = moduleView(state.prev, mod());
  const U = curU();
  const c = summarize(U, act);
  const p = summarize(prevU(), act);
  const days = spanDays(state.from, state.to);
  $('#period').textContent = `${a.id === 'baby' ? '가치육아 전체' : a.name} · ${state.from} ~ ${state.to} (${days}일) · 비교: 바로 앞 ${days}일`;
  const extra = a.kpis.map((k) => kpi(k.label, `${fmt(k.value(R))}${k.unit}`, k.value(R), k.value(P), k.note(R), k.alert?.(R)));
  if (a.id === 'naming') {
    const groups = currentGroups();
    const w = groups ? waitCount(groups) : 0;
    const note =
      state.reportsState === 'ok' || state.demo ? `대기 ${fmt(w)}건 · 인박스에서 확인` : state.reportsState === 'missing' ? SETUP_NEED : '불러오지 못했어요';
    extra.push(kpi('없는 한자 제보', `${fmt(state.reports.length)}건`, state.reports.length, 0, note, w > 0));
  }
  // 순방문자는 가치육아 전체 하나(모든 탭 같은 값) — 길일찾기·작명 탭은 그 기능 '이용자'를 따로 보여 준다
  const head =
    a.id === 'baby'
      ? [
          kpi('순 방문자', `${fmt(c.visitors)}명`, c.visitors, p.visitors, `가치육아 전체 · 신규 ${fmt(c.newVisitors)} · 재방문 ${fmt(c.returning)}`),
          kpi('방문 수', `${fmt(c.visits)}회`, c.visits, p.visits, `1인당 ${c.perVisitor.toFixed(1)}회 · 화면 이동 ${fmt(c.pageviews)}회`),
          kpi('신규 방문자', `${fmt(c.newVisitors)}명`, c.newVisitors, p.newVisitors, '처음 들어온 사람'),
          kpi('기능 사용률', `${Math.round(c.activeRate * 100)}%`, Math.round(c.activeRate * 1000), Math.round(p.activeRate * 1000), '방문 중 기능을 한 번이라도 쓴 비율'),
        ]
      : (() => {
          const fu = featureUsers(state.rows).groups.find((g) => g.id === a.id)!;
          const fp = featureUsers(state.prev).groups.find((g) => g.id === a.id)!;
          return [
            kpi('순 방문자', `${fmt(c.visitors)}명`, c.visitors, p.visitors, '가치육아 전체(모든 탭 같은 값)'),
            kpi(`${a.name} 이용자`, `${fmt(fu.users)}명`, fu.users, fp.users, `전체 방문자의 ${Math.round(fu.share * 100)}% · ${fmt(fu.uses)}회 사용`),
            kpi('방문 중 사용률', `${Math.round(c.activeRate * 100)}%`, Math.round(c.activeRate * 1000), Math.round(p.activeRate * 1000), `전체 방문 ${fmt(c.visits)}회 중 ${eulReul(a.name)} 쓴 방문`),
          ];
        })();
  $('#kpis').innerHTML = [...head, ...extra].join('');

  renderTrend();
  hbars($('#features'), usageBars(featureUsage(R, a.labels, act)));
  renderRefs();
  const fn = funnel(U, a.funnel, act);
  $('#funnelNote').textContent = a.funnelNote;
  hbars($('#funnel'), shareBars(fn, fn[0][1]), fn[0][1] || 1);
  const vTotal = c.visits || 1;
  hbars($('#devices'), shareBars(deviceSplit(R), vTotal), vTotal);

  const hours = hourly(R);
  barChart($('#hourChart'), hours.map((v, h) => ({ label: `${h}시`, value: v, tip: `${h}시~${h + 1}시 · 방문 ${fmt(v)}회` })), '시간대별 방문 막대 차트', 3);
  const peak = hours.indexOf(Math.max(...hours));
  $('#hourNote').textContent = hours[peak] ? `한국 시간 기준 · 가장 붐비는 시간 ${peak}시~${peak + 1}시` : '한국 시간 기준';
  const WD = ['월', '화', '수', '목', '금', '토', '일'];
  const wk = weekly(R);
  barChart($('#weekChart'), wk.map((v, i) => ({ label: WD[i], value: v, tip: `${WD[i]}요일 · 방문 ${fmt(v)}회` })), '요일별 방문 막대 차트', 1);
  const wpeak = wk.indexOf(Math.max(...wk));
  $('#weekNote').textContent = wk[wpeak] ? `가장 많이 들어오는 요일: ${WD[wpeak]}요일` : '월~일';

  if (a.id === 'baby') renderBaby();
  if (a.id === 'luckyday') renderLucky();
  if (a.id === 'naming') renderNaming();
  renderSessions();
}

function renderBaby() {
  const R = state.rows;
  const fu = featureUsers(R);
  hbars(
    $('#featUsers'),
    [
      ...fu.groups.map((g) => ({ label: g.label, value: g.users, text: `${fmt(g.users)}명 · ${Math.round(g.share * 100)}% · ${fmt(g.uses)}회` })),
      { label: '2개 이상 기능 이용', value: fu.multi, text: `${fmt(fu.multi)}명` },
      { label: '둘러보기만(기능 안 씀)', value: fu.none, text: `${fmt(fu.none)}명` },
    ],
    fu.visitors || 1
  );
  $('#featUsersNote').textContent = `전체 순방문자 ${fmt(fu.visitors)}명 기준 · 한 사람이 여러 기능을 쓰면 각각 셈`;
  hbars($('#pages'), usageBars(pageUsage(R)));
  const mods = new Map<string, { c: number; u: Set<string> }>();
  R.filter((r) => r.event === 'module_use').forEach((r) => {
    const k = moduleKey(r.meta);
    const g = mods.get(k) ?? { c: 0, u: new Set<string>() };
    g.c++;
    g.u.add(r.visitor);
    mods.set(k, g);
  });
  hbars(
    $('#modules'),
    [...mods.entries()].sort((a, b) => b[1].u.size - a[1].u.size || b[1].c - a[1].c).map(([label, g]) => ({ label, value: g.u.size, text: `${fmt(g.u.size)}명 · ${fmt(g.c)}회` }))
  );
  hbars($('#topChecked'), topChecked(R, titleOf).map((x) => ({ label: x.label, value: x.count, text: `${fmt(x.count)}회` })));
  const st = stageSplit(R);
  const stTotal = st[0][1] + st[1][1];
  hbars($('#stages'), shareBars(st, stTotal), stTotal || 1);
}

function renderLucky() {
  const V = cur();
  const S = V.filter((r) => r.event === 'search');
  const byCat = metaUsage(S, 'search', 'purpose', (k) => PURPOSE[k] ?? k);
  hbars(
    $('#byCat'),
    Object.keys(PURPOSE)
      .map((k) => byCat.find((x) => x.key === k) ?? { key: k, label: PURPOSE[k], count: 0, users: 0 })
      .sort((a, b) => b.count - a.count)
      .map((x) => ({ label: x.label, value: x.count, text: `${fmt(x.count)}회 · ${pct(x.count, S.length)}` }))
  );
  $('#catNote').textContent = S.length ? `조회 ${fmt(S.length)}회 기준` : '';
  kv($('#cond'), luckyConditions(V));
}

function renderNaming() {
  const V = cur();
  const tabs = ['rec', 'find', 'mine', 'save'].map((k) => {
    const rs = V.filter((r) => r.event === k);
    return { key: k, label: NAMING_TAB[k], count: rs.length, users: new Set(rs.map((r) => r.visitor)).size };
  });
  hbars($('#tabs'), tabs.map((x) => ({ label: x.label, value: x.users, text: `${fmt(x.users)}명 · ${fmt(x.count)}회` })));
  const groups = currentGroups();
  const fb = state.feedback.length;
  $('#nmInboxText').textContent =
    state.reportsState === 'missing' && !state.demo
      ? `${SETUP_NEED} · 공지·운영 탭의 SQL 안내를 실행하면 제보·의견이 여기에 모여요`
      : `한자 제보 대기 ${fmt(groups ? waitCount(groups) : 0)} · 의견 ${fmt(fb)} → 인박스`;
  renderExtra();
}

/* ------------------------------------------------------------------ */
/* 개요                                                                 */
/* ------------------------------------------------------------------ */

function currentGroups(): ReportGroup[] | null {
  return nm.data ? reportGroups(state.reports, nm.data.db) : null;
}
function renderOverview() {
  const groups = currentGroups();
  const probeOk = state.probe ? Object.values(state.probe).filter((s) => s === 'ok').length : null;
  const cards = overviewSummary({
    rows: state.rows,
    waitGroups: groups ? waitCount(groups) : 0,
    feedback: state.feedback.length,
    errors: errorSignals(state.rows).total,
    probeOk,
  });
  $('#period').textContent = `가치육아 전체 요약 · ${state.from} ~ ${state.to} (${spanDays(state.from, state.to)}일)`;
  $('#ovCards').innerHTML = cards
    .map(
      (c) => `<section class="card ovcard${c.alert ? ' alert' : ''}"><h2>${esc(c.title)}</h2><ul class="ovlist">${c.items
        .map(([k, v]) => `<li><span>${esc(k)}</span><b class="num">${esc(v)}</b></li>`)
        .join('')}</ul><div class="ovlinks">${c.links
        .map((t) => `<button type="button" class="btn ghost small" data-goto="${t}">${esc(TAB_LABEL[t])} 탭 ›</button>`)
        .join('')}</div></section>`
    )
    .join('');
}

/* ------------------------------------------------------------------ */
/* 인박스 — 한자 제보 · 의견 · 오류 신호                                   */
/* ------------------------------------------------------------------ */

function renderBadge() {
  const g = currentGroups();
  const w = g ? waitCount(g) : 0;
  const b = $('#inboxBadge');
  b.hidden = !w;
  b.textContent = String(w);
  b.setAttribute('aria-label', `대기 제보 ${w}건`);
}

function renderReports() {
  const el = $('#reports');
  if (!state.demo && state.reportsState === 'missing') {
    $('#repSummary').textContent = '';
    el.innerHTML = `<p class="setup-note">${SETUP_NEED} · naming_reports 표가 아직 없어요. 공지·운영 탭의 SQL 안내대로 실행해 주세요.</p>`;
    return;
  }
  if (!state.demo && state.reportsState && state.reportsState !== 'ok') {
    el.innerHTML = `<p class="empty">${state.reportsState === 'forbidden' ? '읽을 권한이 없어요. SQL의 관리자 이메일을 확인해 주세요.' : '제보를 불러오지 못했어요.'}</p>`;
    return;
  }
  const groups = currentGroups();
  if (!groups) {
    el.innerHTML = '<p class="empty">한자 목록을 불러오는 중이에요…</p>';
    return;
  }
  const day = KST({ month: 'numeric', day: 'numeric' });
  $('#repSummary').textContent = groups.length ? ' · ' + reportSummary(groups) : '';
  const dis = state.demo ? ' disabled title="예시 데이터 모드에서는 바꾸지 않아요"' : '';
  el.innerHTML = groups.length
    ? `${state.demo ? '<p class="setup-note">예시 데이터 모드에서는 처리 상태를 바꾸지 않아요.</p>' : ''}<table class="rep"><thead><tr><th>상태</th><th>소리</th><th>한자</th><th>뜻(사용자 입력)</th><th class="r">횟수</th><th>어디서</th><th>마지막 제보</th></tr></thead><tbody>${groups
        .map((g) => {
          const ids = esc(g.ids.join(','));
          const st =
            g.state === 'added'
              ? `<span class="st ok">✅ 추가됨 ${esc(g.chars)} · ${esc(g.addedDate.slice(5).replace('-', '.'))}</span>`
              : g.state === 'done'
                ? `<span class="st ok">✔ 처리 완료</span> <button type="button" class="mini" data-status="open" data-ids="${ids}"${dis}>되돌리기</button>`
                : g.state === 'reject'
                  ? `<span class="st no">✕ 처리 불가</span> <button type="button" class="mini" data-status="open" data-ids="${ids}"${dis}>되돌리기</button>`
                  : `<span class="st wait">대기</span> <button type="button" class="mini add" data-add="${esc(g.eum + '|' + g.hanja + '|' + (g.hun[0] ?? ''))}">한자 추가</button> <button type="button" class="mini" data-status="done" data-ids="${ids}"${dis}>처리 완료</button> <button type="button" class="mini no" data-status="impossible" data-ids="${ids}"${dis} title="소리만 있고 한자·뜻이 없어 확인할 수 없는 제보 등">처리 불가</button>`;
          const hunNote =
            (g.state === 'wait' && !g.hanja && !g.hun.length ? '<br><small class="muted">한자·뜻이 없어 어떤 글자인지 알 수 없어요 · 처리 불가 권장</small>' : '') +
            (g.force && g.state === 'wait' ? '<br><small class="muted">같은 뜻 글자가 있다고 안내했지만 다른 글자라고 함</small>' : '');
          return `<tr class="${g.state}"><td>${st}</td><td>${esc(g.eum) || '<span class="muted">모름</span>'}${g.hanja || !g.eum ? '' : `<br><small class="muted">현재 ${nm.data?.db.eumCount[g.eum] ?? 0}자</small>`}</td><td class="h">${
            esc(g.hanja) || '<span class="muted">모름</span>'
          }</td><td>${esc(g.hun.join(', ')) || '—'}${hunNote}</td><td class="r num">${fmt(g.n)}</td><td>${esc(g.where.map(srcLabel).join(', ')) || '—'}</td><td class="num">${esc(
            day.format(new Date(g.last))
          )}${isNew(g.last) ? '<span class="badge-new">NEW</span>' : ''}</td></tr>`;
        })
        .join('')}</tbody></table>`
    : '<p class="empty">이 기간에 들어온 제보가 없어요.</p>';
}

function renderFeedback() {
  const el = $('#fbList');
  if (!state.demo && state.feedbackState === 'missing') {
    $('#fbNum').textContent = '';
    el.innerHTML = `<p class="setup-note">${SETUP_NEED} · naming_feedback 표가 아직 없어요.</p>`;
    return;
  }
  const list = feedbackList(state.feedback);
  const f = KST({ month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  $('#fbNum').textContent = list.length ? `${list.length}건` : '';
  el.innerHTML = list.length
    ? list
        .map(
          (x) => `<div class="fb-item"><div class="fb-meta"><span class="num">${esc(f.format(new Date(x.at)))}</span><span>${esc(x.device)}</span>${
            x.tab ? `<span>${esc(x.tab)} 화면에서</span>` : ''
          }${x.isNew ? '<span class="badge-new">NEW</span>' : ''}</div><p class="fb-msg">${esc(x.msg)}</p></div>`
        )
        .join('')
    : '<p class="empty">이 기간에 들어온 의견이 없어요.</p>';
}

function renderErrors() {
  const v = errorSignals(state.rows);
  $('#errNum').textContent = v.total ? `${v.total}건` : '';
  if (!v.total) {
    $('#errBody').innerHTML = `<p class="empty">${ERROR_EMPTY}</p>`;
    return;
  }
  const f = KST({ month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const tbl = (head: string, rows: [string, number][], lab: (k: string) => string) =>
    `<table class="rep"><thead><tr><th>${head}</th><th class="r">건수</th></tr></thead><tbody>${rows
      .map(([k, n]) => `<tr><td>${esc(lab(k))}</td><td class="r num">${fmt(n)}</td></tr>`)
      .join('')}</tbody></table>`;
  $('#errBody').innerHTML = `<div class="grid2"><div class="tw">${tbl('종류', v.byKind, kindLabel)}</div><div class="tw">${tbl('화면', v.byRoute, routeLabel)}</div></div>
    <h3>최근 기록</h3><div class="tw"><table class="rep"><thead><tr><th>시각</th><th>종류</th><th>화면</th></tr></thead><tbody>${v.recent
      .map((x) => `<tr><td class="num">${esc(f.format(new Date(x.at)))}</td><td>${esc(kindLabel(x.kind))}</td><td>${esc(routeLabel(x.route))}</td></tr>`)
      .join('')}</tbody></table></div>`;
}

function renderInbox() {
  $('#period').textContent = `인박스 · ${state.from} ~ ${state.to} (${spanDays(state.from, state.to)}일)`;
  renderReports();
  renderFeedback();
  renderErrors();
}

/* ------------------------------------------------------------------ */
/* 작명 — 한자 추가 · 앱 공지 (메인 프로젝트 hanja_extra)                   */
/* ------------------------------------------------------------------ */

function renderExtra() {
  const missing = !state.demo && nm.extraState === 'missing';
  $('#addSetup').hidden = !(state.demo || missing || nm.extraState === 'forbidden');
  $('#addSetup').innerHTML = state.demo
    ? '예시 데이터 모드에서는 추가해도 저장되지 않아요. 입력하면 자동으로 채워지는 모습만 미리 볼 수 있어요.'
    : missing
      ? `${SETUP_NEED} · 메인 프로젝트 SQL Editor에서 <code>supabase/naming.sql</code>을 실행하면 한자 추가가 켜져요 (공지·운영 탭에 원문이 있어요).`
      : '저장 권한이 없어요. SQL의 관리자 이메일이 로그인 이메일과 같은지 확인해 주세요';
  $<HTMLButtonElement>('#aSave').disabled = missing;
  $('#hanjaSrc').textContent = nm.data ? `한자 목록: 관리자에 함께 넣은 작명 한자 ${fmt(nm.data.db.rows.length)}자 기준으로 판정해요` : '';
  const base = nm.data?.db.baseKeys;
  const day = (t: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date(t)).slice(5).replace('-', '.');
  $('#extraList').innerHTML = nm.extra.length
    ? `<table class="rep"><thead><tr><th>한자</th><th>소리·뜻</th><th class="r">원획</th><th>오행</th><th>추가한 날</th><th>공지</th><th></th></tr></thead><tbody>${nm.extra
        .map(
          (r) =>
            `<tr><td class="h">${esc(r.ch)}</td><td>${esc(r.hun)} ${esc(r.eum)}${base?.has(r.ch + r.eum) ? ' <small class="muted">(뜻 더하기)</small>' : ''}</td><td class="r num">${esc(
              r.strokes
            )}</td><td>${esc(r.elem)}</td><td class="num">${esc(day(r.created_at))}</td><td>${r.notice ? '✔' : '—'}</td><td><button type="button" class="mini" data-del="${esc(r.id)}">삭제</button></td></tr>`
        )
        .join('')}</tbody></table>`
    : `<p class="empty">${nm.extraState === 'ok' ? '아직 관리자 화면에서 추가한 한자가 없어요.' : '설정 후 여기에 추가한 한자가 쌓여요.'}</p>`;
}

async function loadExtras() {
  nm.data = await loadNamingData();
  if (state.demo) {
    nm.extra = [];
    nm.extraState = null;
    return;
  }
  try {
    nm.extra = await fetchHanjaExtra();
    nm.extraState = 'ok';
    nm.data.db.absorb(nm.extra);
  } catch (e) {
    if (e instanceof AuthError) throw e;
    nm.extra = [];
    nm.extraState = stateOf(e);
  }
}

const inp = (s: string) => $<HTMLInputElement>(s);
function lockAuto(lock: boolean) {
  inp('#aEum').readOnly = lock;
  inp('#aStrokes').readOnly = lock;
  $<HTMLSelectElement>('#aElem').disabled = lock;
  $$('#addForm .autotag').forEach((t) => (t.textContent = lock ? '자동' : '직접 수정'));
  $('#aUnlock').textContent = lock ? '자동값 직접 고치기' : '자동값으로 되돌리기';
  $$('#addForm .field.af').forEach((f) => f.classList.toggle('auto', lock));
  if (lock) fillFromChar(true);
}
function setMsg(t: string, cls: '' | 'ok' | 'bad' = '') {
  $('#aMsg').textContent = t;
  $('#aMsg').className = 'amsg' + (cls ? ' ' + cls : '');
}
function fillFromChar(keepMsg = false) {
  const ch = firstHanja(inp('#aCh').value);
  if (!keepMsg) setMsg('');
  $('#aChHint').textContent = '';
  $('#aEumHint').innerHTML = '';
  const dl = $<HTMLAnchorElement>('#aDict');
  if (ch) {
    dl.href = 'https://hanja.dict.naver.com/#/search?query=' + encodeURIComponent(ch);
    dl.setAttribute('aria-disabled', 'false');
  } else {
    dl.removeAttribute('href');
    dl.setAttribute('aria-disabled', 'true');
  }
  inp('#aEum').value = '';
  inp('#aStrokes').value = '';
  $<HTMLSelectElement>('#aElem').value = '';
  const hun = inp('#aHun');
  const tag = $('#aHunTag');
  const clearAutoHun = () => {
    if (hun.dataset.auto === '1') {
      hun.value = '';
      hun.dataset.auto = '';
      tag.textContent = '직접 입력';
      tag.className = 'need';
    }
  };
  if (!ch || !nm.data) {
    clearAutoHun();
    return;
  }
  const d = nm.data.dict.get(ch);
  if (!d) {
    clearAutoHun();
    $('#aChHint').textContent = '사전에 없는 글자예요 · 소리·획수·오행을 직접 넣어 주세요';
    if (inp('#aEum').readOnly) lockAuto(false);
    return;
  }
  inp('#aStrokes').value = String(d.strokes);
  const el = nm.data.dict.elem(ch, d);
  $<HTMLSelectElement>('#aElem').value = el.elem;
  const want = $('#addForm').dataset.eum || '';
  inp('#aEum').value = d.sounds.includes(want) ? want : d.sounds[0] || '';
  const dh = d.hun[inp('#aEum').value] || '';
  const otherCh = hun.dataset.forCh && hun.dataset.forCh !== ch;
  if (!hun.value || hun.dataset.auto === '1' || (otherCh && (dh || hun.dataset.forCh))) {
    hun.value = dh;
    hun.dataset.auto = dh ? '1' : '';
  }
  hun.dataset.forCh = ch;
  tag.textContent = hun.dataset.auto === '1' ? '사전 추천 · 확인' : '직접 입력';
  tag.className = hun.dataset.auto === '1' ? 'autotag' : 'need';
  $('#aChHint').innerHTML =
    `부수 ${d.radical}번 · 원획 ${d.strokes}획` +
    (el.byStroke ? ' · 오행은 부수로 정하기 어려워 획수 기준' : '') +
    (d.inmyeong ? ' · <b class="inm-ok">✓ 대법원 인명용</b>' : ' · <b class="inm-no">⚠ 인명용 목록에 없음 (출생신고에 못 쓸 수 있어요)</b>');
  if (d.sounds.length > 1)
    $('#aEumHint').innerHTML =
      '소리 고르기:' + d.sounds.map((x) => `<button type="button" class="schip" data-snd="${esc(x)}" aria-pressed="${x === inp('#aEum').value}">${esc(x)}</button>`).join('');
  checkDup();
}
function checkDup() {
  const ch = firstHanja(inp('#aCh').value);
  const eum = inp('#aEum').value.trim();
  const h = ch && nm.data?.db.find(ch, eum || undefined);
  if (!h) return;
  const hun = inp('#aHun').value.trim();
  if (hun && !h[2].split('·').includes(hun) && h[1] === eum) setMsg(`이미 앱에 있어요: ${h[0]} (${h[2]} ${h[1]}) · ‘추가’를 누르면 뜻 ‘${hun}’을 더해요 (공지는 나가지 않아요)`);
  else setMsg(`이미 앱에 있어요: ${h[0]} (${h[2]} ${h[1]}) · 추가하지 않아도 돼요`, 'bad');
}
function resetForm() {
  ($('#addForm') as HTMLFormElement).reset();
  const hun = inp('#aHun');
  hun.dataset.auto = '';
  hun.dataset.forCh = '';
  inp('#aNotice').checked = true;
  $('#aChHint').textContent = '';
  $('#aEumHint').textContent = '';
  $('#addForm').dataset.eum = '';
  if (!inp('#aEum').readOnly) lockAuto(true);
}

inp('#aHun').addEventListener('input', () => {
  setTimeout(checkDup, 0);
  const hun = inp('#aHun');
  hun.dataset.auto = '';
  hun.dataset.forCh = firstHanja(inp('#aCh').value);
  $('#aHunTag').textContent = '직접 입력';
  $('#aHunTag').className = 'need';
});
inp('#aCh').addEventListener('input', () => {
  $('#addForm').dataset.eum = '';
  fillFromChar();
});
$('#aUnlock').addEventListener('click', () => lockAuto(!inp('#aEum').readOnly));
$('#aEumHint').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-snd]');
  if (!b) return;
  $('#addForm').dataset.eum = b.dataset.snd ?? '';
  fillFromChar();
});
inp('#aEum').addEventListener('input', () => {
  setMsg('');
  checkDup();
});
$('#addForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!nm.data) return setMsg('한자 목록을 불러오는 중이에요. 잠시 뒤에 다시 눌러 주세요', 'bad');
  const db = nm.data.db;
  const row = {
    ch: firstHanja(inp('#aCh').value),
    eum: inp('#aEum').value.trim(),
    hun: inp('#aHun').value.trim(),
    strokes: Number(inp('#aStrokes').value),
    elem: $<HTMLSelectElement>('#aElem').value,
    meaning: inp('#aMean').value.trim() || null,
    notice: inp('#aNotice').checked,
    radical: null as number | null,
  };
  const d = row.ch ? nm.data.dict.get(row.ch) : undefined;
  row.radical = d ? d.radical : null;
  if (!row.ch) return setMsg('한자를 넣어 주세요', 'bad');
  if (!/^[가-힣]$/.test(row.eum)) return setMsg('소리(음)는 한글 한 글자로 넣어 주세요', 'bad');
  if (!row.hun) {
    inp('#aHun').focus();
    return setMsg('뜻(훈)을 적어 주세요 (예: 빛날)', 'bad');
  }
  // 이미 있는 한자: 새 뜻이면 '뜻 더하기'(기존 뜻 뒤에 ·로 붙음, 공지 없음) · 같은 뜻이면 추가할 필요 없음
  const same = db.find(row.ch, row.eum);
  if (same) {
    if (same[2].split('·').includes(row.hun)) return setMsg(`이미 앱에 있어요: ${same[0]} (${same[2]} ${same[1]}) · 추가하지 않아도 돼요`, 'bad');
    if (!confirm(`${same[0]}(${same[2]} ${same[1]})에 뜻 ‘${row.hun}’을 더할까요?\n앱에는 ‘${same[2]}·${row.hun} ${same[1]}’로 보이고, 공지는 나가지 않아요.`))
      return setMsg('뜻 더하기를 취소했어요', 'bad');
    Object.assign(row, { strokes: same[3], elem: same[4], radical: same[5] || row.radical, meaning: null, notice: false });
  }
  if (!(row.strokes >= 1 && row.strokes <= 64)) return setMsg('원획을 확인해 주세요', 'bad');
  if (!row.elem) return setMsg('자원오행을 골라 주세요', 'bad');
  if (!same && d && !d.inmyeong && !confirm(`${row.ch}는 대법원 인명용 한자 목록에서 확인되지 않아요.\n출생신고에 못 쓸 수 있는 글자예요. 그래도 추가할까요?`))
    return setMsg('추가를 취소했어요 (인명용 아님)', 'bad');
  if (state.demo) return setMsg('예시 모드라 저장하지 않았어요 (실제 로그인 후에는 바로 추가돼요)', 'ok');
  if (nm.extraState === 'missing') {
    $('#addSetup').hidden = false;
    return setMsg('naming.sql 설정 필요 · 공지·운영 탭의 SQL 안내를 먼저 실행해 주세요', 'bad');
  }
  const btn = $<HTMLButtonElement>('#aSave');
  btn.disabled = true;
  try {
    await addHanjaExtra(row);
    await loadExtras();
    renderAll();
    resetForm();
    setMsg(
      same
        ? `✅ ${row.ch}에 뜻 ‘${row.hun}’을 더했어요! 사용자가 앱을 새로 열면 ‘${same[2]}·${row.hun} ${row.eum}’로 보여요`
        : `✅ ${row.ch}(${row.hun} ${row.eum}) 추가 완료! 사용자가 앱을 새로 열면 목록과 상단 공지에 나타나요`,
      'ok'
    );
  } catch (x) {
    if (x instanceof AuthError) return needLogin();
    const err = x as Error;
    setMsg(
      x instanceof PermissionError || /row-level|permission/i.test(err.message)
        ? '저장 권한이 없어요. SQL의 관리자 이메일이 로그인 이메일과 같은지 확인해 주세요'
        : x instanceof TableMissingError
          ? 'naming.sql 설정 필요 · hanja_extra 표가 아직 없어요'
          : '저장하지 못했어요: ' + err.message,
      'bad'
    );
  } finally {
    btn.disabled = false;
  }
});

// 제보의 '한자 추가' · 처리 완료/불가/되돌리기 · 추가한 한자 삭제
document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  const add = t.closest<HTMLElement>('[data-add]');
  const status = t.closest<HTMLButtonElement>('[data-status]');
  const del = t.closest<HTMLElement>('[data-del]');
  if (add) {
    const [eum, hz, hun] = (add.dataset.add ?? '').split('|');
    setTab('naming');
    resetForm();
    $('#addForm').dataset.eum = eum || '';
    inp('#aHun').dataset.forCh = hz || '';
    inp('#aHun').value = (hun || '').replace(/\s+/g, '').replace(new RegExp(eum + '$'), '');
    inp('#aCh').value = hz || '';
    fillFromChar();
    if (!hz) {
      inp('#aEum').value = eum || '';
      setMsg('제보에 한자가 없어요 · 소리와 뜻으로 맞는 한자를 찾아 넣어 주세요');
    }
    $('#addCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => inp(hz ? '#aHun' : '#aCh').focus({ preventScroll: true }), 350);
  }
  if (status && !status.disabled) {
    if (state.demo) return;
    const ids = (status.dataset.ids ?? '').split(',').map(Number).filter(Number.isFinite);
    const st = status.dataset.status as 'open' | 'done' | 'impossible';
    status.disabled = true;
    try {
      await updateReportStatus(ids, st);
      const now = new Date().toISOString();
      state.reports = state.reports.map((r) => (ids.includes(r.id) ? { ...r, status: st, handled_at: st === 'open' ? null : now } : r));
      renderAll();
    } catch (x) {
      if (x instanceof AuthError) return needLogin();
      alert('처리 상태를 바꾸지 못했어요: ' + (x as Error).message);
      status.disabled = false;
    }
  }
  if (del) {
    const r = nm.extra.find((x) => String(x.id) === del.dataset.del);
    if (!r || !confirm(`${r.ch}(${r.hun} ${r.eum})를 작명 한자 목록에서 뺄까요?`)) return;
    try {
      await deleteHanjaExtra(r.id);
      nm.data = null;
      void load();
    } catch (x) {
      if (x instanceof AuthError) return needLogin();
      alert('삭제하지 못했어요: ' + (x as Error).message);
    }
  }
});

/* ------------------------------------------------------------------ */
/* 공지·운영                                                            */
/* ------------------------------------------------------------------ */

const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)).replace(' ', 'T');
};
const fromLocalInput = (v: string) => (v ? new Date(`${v}:00+09:00`).toISOString() : null);
let editing: number | null = null;

async function loadNotices() {
  if (state.demo) {
    state.notices = [];
    state.noticesState = null;
    renderOps();
    return;
  }
  try {
    state.notices = await fetchNotices();
    state.noticesState = 'ok';
  } catch (e) {
    if (e instanceof AuthError) return needLogin();
    state.notices = [];
    state.noticesState = stateOf(e);
  }
  if (state.tab === 'ops') renderOps();
}

function renderNotices() {
  const missing = !state.demo && state.noticesState === 'missing';
  $('#noticeSetup').hidden = !(state.demo || missing || state.noticesState === 'forbidden');
  $('#noticeSetup').innerHTML = state.demo
    ? '예시 데이터 모드에서는 공지를 저장하지 않아요. 입력 검사만 해 볼 수 있어요.'
    : missing
      ? `${SETUP_NEED} · app_notices 표가 아직 없어요. 아래 SQL 안내의 naming.sql을 실행해 주세요. <button type="button" class="mini" data-copy-sql>SQL 복사</button>`
      : '공지를 읽을 권한이 없어요. SQL의 관리자 이메일을 확인해 주세요.';
  $<HTMLButtonElement>('#nSave').disabled = missing;
  const f = KST({ month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const when = (n: NoticeRow) => (n.starts_at || n.ends_at ? `${n.starts_at ? f.format(new Date(n.starts_at)) : '처음'} ~ ${n.ends_at ? f.format(new Date(n.ends_at)) : '계속'}` : '기간 제한 없음');
  $('#noticeList').innerHTML = state.notices.length
    ? `<table class="rep"><thead><tr><th>제목</th><th>대상</th><th>상태</th><th>기간</th><th>작성</th><th></th></tr></thead><tbody>${state.notices
        .map(
          (n) =>
            `<tr><td><b>${esc(n.title)}</b>${n.body ? `<br><small class="muted">${esc(n.body)}</small>` : ''}</td><td>${(n.modules || [])
              .map((m) => `<span class="chip">${esc(MODULE_KO[m as keyof typeof MODULE_KO] ?? m)}</span>`)
              .join(' ')}</td><td>${n.enabled ? '<span class="st ok">켜짐</span>' : '<span class="st no">꺼짐</span>'}</td><td>${esc(when(n))}</td><td class="num">${esc(
              f.format(new Date(n.created_at))
            )}</td><td><button type="button" class="mini" data-ntoggle="${n.id}">${n.enabled ? '끄기' : '켜기'}</button> <button type="button" class="mini" data-nedit="${n.id}">수정</button> <button type="button" class="mini no" data-ndel="${n.id}">삭제</button></td></tr>`
        )
        .join('')}</tbody></table>`
    : `<p class="empty">${missing ? '설정 후 여기에 공지가 쌓여요.' : '아직 쓴 공지가 없어요.'}</p>`;
}

function renderOps() {
  renderNotices();
  const p = state.probe;
  $('#dbStatus').innerHTML = `<table class="rep"><thead><tr><th>표</th><th>상태</th></tr></thead><tbody>${PROBE_TABLES.map(
    (t) => `<tr><td><code>${t}</code></td><td>${state.demo ? '예시 데이터 모드' : p ? esc(PROBE_LABEL[p[t]]) : '확인 중…'}</td></tr>`
  ).join('')}</tbody></table>`;
  const B = DATA_BASIS;
  $('#basis').textContent = `일정 ${B.events} · 출처 ${B.facts} · 캐릭터 ${B.characters} · 한자 ${fmt(B.hanjaCore)}(+${fmt(B.hanjaExt)}) · 성씨 ${B.surnames} · 버전 ${B.version} · 최근 변경 ${B.updated}`;
  optOutLabel();
}

const readNoticeForm = () => ({
  title: inp('#nTitle').value,
  body: $<HTMLTextAreaElement>('#nBody').value,
  modules: $$<HTMLInputElement>('input[name="nMod"]').filter((x) => x.checked).map((x) => x.value),
  enabled: inp('#nEnabled').checked,
  starts_at: fromLocalInput(inp('#nStart').value),
  ends_at: fromLocalInput(inp('#nEnd').value),
});
const nMsg = (t: string, cls: '' | 'ok' | 'bad' = '') => {
  $('#nMsg').textContent = t;
  $('#nMsg').className = 'amsg' + (cls ? ' ' + cls : '');
};
function resetNoticeForm() {
  ($('#noticeForm') as HTMLFormElement).reset();
  $$<HTMLInputElement>('input[name="nMod"]').forEach((x) => (x.checked = true));
  inp('#nEnabled').checked = true;
  editing = null;
  $('#nCancel').hidden = true;
  $('#nSave').textContent = '공지 저장';
}
$('#nCancel').addEventListener('click', () => {
  resetNoticeForm();
  nMsg('');
});
$('#noticeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = readNoticeForm();
  const err = validateNotice(input);
  if (err) return nMsg(err, 'bad');
  if (state.demo) return nMsg('예시 데이터 모드라 저장하지 않았어요 (입력 검사는 통과했어요)', 'ok');
  const btn = $<HTMLButtonElement>('#nSave');
  btn.disabled = true;
  try {
    if (editing != null) await updateNotice(editing, noticeBody(input));
    else await createNotice(noticeBody(input));
    nMsg(editing != null ? '공지를 고쳤어요' : '공지를 저장했어요 · 사용자가 앱을 새로 열면 보여요', 'ok');
    resetNoticeForm();
    await loadNotices();
  } catch (x) {
    if (x instanceof AuthError) return needLogin();
    nMsg(x instanceof TableMissingError ? `${SETUP_NEED} · app_notices 표가 없어요` : x instanceof PermissionError ? '저장 권한이 없어요' : '저장하지 못했어요: ' + (x as Error).message, 'bad');
  } finally {
    btn.disabled = false;
  }
});
document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-copy-sql]')) {
    try {
      await navigator.clipboard.writeText(namingSql);
      alert('naming.sql 내용을 복사했어요. Supabase SQL Editor에 붙여넣고, admin@example.com을 관리자 이메일로 바꾼 뒤 Run 하세요.');
    } catch {
      alert('복사하지 못했어요. 아래 원문을 직접 선택해 복사해 주세요.');
    }
    return;
  }
  const tog = t.closest<HTMLElement>('[data-ntoggle]');
  const ed = t.closest<HTMLElement>('[data-nedit]');
  const dl = t.closest<HTMLElement>('[data-ndel]');
  const n = state.notices.find((x) => String(x.id) === (tog ?? ed ?? dl)?.dataset[tog ? 'ntoggle' : ed ? 'nedit' : 'ndel']);
  if (!n) return;
  try {
    if (tog) {
      await updateNotice(n.id, { enabled: !n.enabled });
      await loadNotices();
    }
    if (ed) {
      editing = n.id;
      inp('#nTitle').value = n.title;
      $<HTMLTextAreaElement>('#nBody').value = n.body;
      $$<HTMLInputElement>('input[name="nMod"]').forEach((x) => (x.checked = (n.modules || []).includes(x.value)));
      inp('#nEnabled').checked = n.enabled;
      inp('#nStart').value = toLocalInput(n.starts_at);
      inp('#nEnd').value = toLocalInput(n.ends_at);
      $('#nCancel').hidden = false;
      $('#nSave').textContent = '공지 고치기';
      $('#noticeCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (dl && confirm(`‘${n.title}’ 공지를 지울까요?`)) {
      await deleteNotice(n.id);
      await loadNotices();
    }
  } catch (x) {
    if (x instanceof AuthError) return needLogin();
    alert('공지를 바꾸지 못했어요: ' + (x as Error).message);
  }
});

/** SQL 설정 안내 — 로그인 전 화면과 운영 탭이 같은 내용 */
function setupHtml() {
  return `<ol class="steps">
    <li><b>필수 · 작명·공지 표</b>: 메인 Supabase 프로젝트 → <b>SQL Editor</b>에 <code>supabase/naming.sql</code> 전체를 붙여넣고, 안의 <code>admin@example.com</code>을 관리자 이메일로 바꾼 뒤 <b>Run</b> (여러 번 실행해도 안전해요).
      <details class="sql"><summary>naming.sql 원문 보기</summary><pre>${esc(namingSql)}</pre></details>
      <button type="button" class="btn ghost small" data-copy-sql>naming.sql 복사</button></li>
    <li><b>통계 표</b>: 같은 프로젝트에 <code>supabase/baby_events.sql</code>(이미 실행했다면 건너뛰기). 길일찾기·작명 사용 기록도 모두 여기에 쌓여요.</li>
    <li><b>길일찾기</b>: 예전 가치택일 저장소의 <code>taekil.sql</code>은 외부 파일이에요. 통합앱 길일찾기는 <code>baby_events</code>만 써요.</li>
    <li><b>예전 작명 데이터 옮기기(1회)</b>: <code>supabase/legacy_migrate.sql</code> 안내대로 구 프로젝트에서 INSERT 문을 뽑아 메인에서 실행해요.</li>
    <li><b>관리자 계정</b>: 메인 프로젝트 <b>Authentication → Users</b>의 관리자 이메일 계정 하나 · SQL의 이메일과 같아야 읽고 쓸 수 있어요.</li>
  </ol>`;
}

/* ------------------------------------------------------------------ */
/* 불러오기                                                             */
/* ------------------------------------------------------------------ */

const today = () => kstDay(new Date());
function setPreset(days: number) {
  state.to = today();
  state.from = addDays(state.to, -(days - 1));
}

function needLogin() {
  logout();
  state.loaded = false;
  show('vLogin');
}

function renderTab() {
  renderBadge();
  if (state.tab === 'overview') renderOverview();
  else if (isModule(state.tab)) renderStats();
  else if (state.tab === 'inbox') renderInbox();
  else renderOps();
}
const renderAll = renderTab;

async function load() {
  const seq = ++state.seq;
  $('#dashErr').hidden = true;
  $('#updated').textContent = '불러오는 중…';
  const prevR = previousRange(state.from, state.to);
  try {
    let all: StatRow[];
    if (state.demo) {
      all = babyDemo(prevR.from, state.to);
      state.reports = demoReports();
      state.feedback = demoFeedback();
      state.reportsState = state.feedbackState = 'ok';
    } else {
      all = await fetchBabyRows(prevR.from);
      const [rep, fb] = await Promise.allSettled([fetchNamingReports(state.from), fetchNamingFeedback(state.from)]);
      for (const r of [rep, fb]) if (r.status === 'rejected' && r.reason instanceof AuthError) throw r.reason;
      state.reports = rep.status === 'fulfilled' ? rep.value : [];
      state.reportsState = rep.status === 'fulfilled' ? 'ok' : stateOf(rep.reason);
      state.feedback = fb.status === 'fulfilled' ? fb.value : [];
      state.feedbackState = fb.status === 'fulfilled' ? 'ok' : stateOf(fb.reason);
    }
    await loadExtras();
    if (seq !== state.seq) return;
    state.rows = inRange(all, state.from, state.to);
    state.prev = inRange(all, prevR.from, prevR.to);
    state.loaded = true;
    renderTab();
    $('#updated').textContent = `갱신 ${KST({ hour: '2-digit', minute: '2-digit' }).format(new Date())} · 기록 ${fmt(state.rows.length)}건`;
    if (!state.demo && !state.rows.length) {
      $('#dashErr').textContent = '이 기간에 기록이 없어요. 실제 서비스 주소에서 들어온 방문만 쌓이고, 관리자 이메일이 SQL의 이메일과 같아야 보여요.';
      $('#dashErr').hidden = false;
    }
    if (!state.demo) {
      state.probe = await probeTables().catch((e) => {
        if (e instanceof AuthError) throw e;
        return null;
      });
      if (seq === state.seq) renderTab();
      if (state.tab === 'ops' || state.noticesState === null) void loadNotices();
    }
  } catch (e) {
    if (seq !== state.seq) return;
    if (e instanceof AuthError) return needLogin();
    $('#updated').textContent = '';
    $('#dashErr').textContent = (e as Error).message;
    $('#dashErr').hidden = false;
  }
}

function pressed(seg: string, btn: HTMLElement) {
  $$(`${seg} button`).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
}

$$('#rangeSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    pressed('#rangeSeg', b);
    const custom = b.dataset.days === 'custom';
    $('#customRange').hidden = !custom;
    if (custom) {
      inp('#from').value = state.from;
      inp('#to').value = state.to;
      return;
    }
    setPreset(Number(b.dataset.days));
    if (Number(b.dataset.days) >= 90 && state.unit === 'day') setUnit('week');
    void load();
  })
);
$('#apply').addEventListener('click', () => {
  const f = inp('#from').value;
  const t = inp('#to').value;
  if (!f || !t || f > t) {
    $('#dashErr').textContent = '시작일이 종료일보다 늦지 않게 골라 주세요.';
    $('#dashErr').hidden = false;
    return;
  }
  state.from = f;
  state.to = t > today() ? today() : t;
  void load();
});
function setUnit(u: Unit) {
  state.unit = u;
  pressed('#unitSeg', $(`#unitSeg [data-unit="${u}"]`));
}
$$('#unitSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    setUnit(b.dataset.unit as Unit);
    renderTrend();
  })
);
$$('#metricSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    state.metric = b.dataset.metric as Metric;
    pressed('#metricSeg', b);
    renderTrend();
  })
);
$('#reload').addEventListener('click', () => {
  nm.data = null;
  void load();
});

// 지금 탭의 기록을 엑셀에서 열 수 있는 CSV로 (한국 시간)
$('#csv').addEventListener('click', () => {
  const a = app();
  const blob = new Blob([csvText(a.name, cur(), a.labels)], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `gachi-${a.id}-stats-${state.from}_${state.to}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
});

// 관리자 본인 기기는 가치육아 통계에서 빼기 (앱의 analytics.ts 가 이 표시를 보고 보내지 않는다)
function optOutLabel() {
  let off = false;
  try {
    off = localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    /* 저장소가 막힌 브라우저 */
  }
  $('#optOut').textContent = off ? '✓ 이 기기는 가치육아 통계에서 빠져 있어요 (누르면 다시 포함)' : '이 기기(관리자 본인)의 가치육아 방문은 통계에서 빼기';
}
$('#optOut').addEventListener('click', () => {
  try {
    if (localStorage.getItem(OPT_OUT_KEY) === '1') localStorage.removeItem(OPT_OUT_KEY);
    else localStorage.setItem(OPT_OUT_KEY, '1');
  } catch {
    /* 저장소가 막힌 브라우저 */
  }
  optOutLabel();
});

function startDemo() {
  state.demo = true;
  $('#demoBadge').hidden = false;
  show('vDash');
  setTab(state.tab, false);
  void load();
}
$('#demoBtn').addEventListener('click', startDemo);
$('#demoBtn2').addEventListener('click', startDemo);
$('#setupBtn').addEventListener('click', () => show('vSetup'));
$('#toLogin').addEventListener('click', () => show('vLogin'));
$('#logout').addEventListener('click', () => {
  logout();
  state.loaded = false;
  show('vLogin');
});

$('#vLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#loginErr');
  err.hidden = true;
  const btn = $<HTMLButtonElement>('#loginBtn');
  btn.disabled = true;
  btn.textContent = '로그인 중…';
  try {
    await login(inp('#email').value, inp('#pw').value);
    inp('#pw').value = '';
    show('vDash');
    setTab(state.tab, false);
    void load();
  } catch (x) {
    err.textContent = (x as Error).message;
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = '로그인';
  }
});

// 창 크기가 바뀌면 차트 글자 크기가 유지되게 다시 그린다
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (!$('#vDash').hidden && state.loaded && isModule(state.tab)) renderStats();
  }, 200);
});

/* ---------- 시작 ---------- */
$$('.setup-body').forEach((el) => (el.innerHTML = setupHtml()));
applyTheme(readTheme());
setPreset(7);
optOutLabel();
state.tab = tabFromLocation(location);
setTab(state.tab, /[?&]tab=/.test(location.search) || !!location.hash);
if (/[?&]demo\b/.test(location.search)) startDemo();
else if (readSession()) {
  show('vDash');
  ensureToken()
    .then((t) => (t ? load() : needLogin()))
    .catch(() => needLogin());
} else show('vLogin');
