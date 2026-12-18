import './admin.css';
import { OPT_OUT_KEY } from '../lib/analytics';
import { APPS, APP_ORDER, NAMING_TAB, PROJECTS, TAEKIL_CAT, actOf, moduleKey, titleOf, type AppDef, type AppId, type Project, type ProjectId } from './apps';
import {
  addDays,
  change,
  deviceSplit,
  durationText,
  featureUsage,
  funnel,
  hourly,
  inRange,
  kstDay,
  kstStartIso,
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
import { firstHanja, loadNamingData, reportGroups, type ExtraRow, type NamingData } from './naming';

/**
 * 가치 통합 관리자 (/admin) — 가치육아 · 가치택일 · 가치작명소를 한 화면에서.
 * 세 앱 모두 같은 틀(요약 숫자 → 추이 → 기능·유입·흐름 → 시간대·요일 → 앱별 카드 → 최근 이용 기록 → CSV)로 그린다.
 * 가치작명소는 저장소가 달라 로그인을 따로 들고, 한자 추가·제보 처리·의견도 여기서 한다.
 */

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const fmt = (n: number) => n.toLocaleString('ko-KR');
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0) + '%';
const KST = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...o });

type Metric = 'visitors' | 'visits' | 'newVisitors';
const METRIC_LABEL: Record<Metric, string> = { visitors: '순 방문자', visits: '방문 수', newVisitors: '신규 방문자' };
const UNIT_LABEL: Record<Unit, string> = { day: '일별', week: '주별', month: '월별' };

const state = {
  app: 'baby' as AppId,
  demo: false,
  from: '',
  to: '',
  metric: 'visitors' as Metric,
  unit: 'day' as Unit,
  rows: [] as StatRow[],
  prev: [] as StatRow[],
  /** 불러오기 순서 번호 — 앱을 빨리 바꿔도 늦게 온 응답이 화면을 덮지 않게 */
  seq: 0,
};
const nm = {
  data: null as NamingData | null,
  extra: [] as ExtraRow[],
  /** hanja_extra 표가 있으면 true, 없거나 권한이 없으면 false, 아직 모르면 null */
  extraOk: null as boolean | null,
  /** report_done 표의 처리 완료 목록 (표가 없으면 null → 이 브라우저에만 보관) */
  serverDone: null as Set<string> | null,
};
const app = (): AppDef => APPS[state.app];

/* ------------------------------------------------------------------ */
/* 로그인 (Supabase Auth · 저장소마다 따로 · 탭을 닫으면 로그아웃)          */
/* ------------------------------------------------------------------ */

interface Sess {
  access: string;
  refresh: string;
  exp: number;
}
const ss = {
  get(p: Project): Sess | null {
    try {
      return JSON.parse(sessionStorage.getItem(p.ssKey) || 'null') as Sess | null;
    } catch {
      return null;
    }
  },
  set(p: Project, v: Sess | null) {
    try {
      if (v) sessionStorage.setItem(p.ssKey, JSON.stringify(v));
      else sessionStorage.removeItem(p.ssKey);
    } catch {
      /* 저장이 막혀도 이번 화면에서는 계속 쓴다 */
    }
  },
};

async function auth(p: Project, grant: 'password' | 'refresh_token', body: Record<string, string>): Promise<Sess> {
  const r = await fetch(`${p.url}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: p.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(String(j.error_description || j.msg || j.message || '로그인에 실패했어요.'));
  const s = { access: String(j.access_token), refresh: String(j.refresh_token), exp: Date.now() + (Number(j.expires_in) - 60) * 1000 };
  ss.set(p, s);
  return s;
}

async function token(p: Project): Promise<string | null> {
  let s = ss.get(p);
  if (!s) return null;
  if (Date.now() > s.exp) {
    try {
      s = await auth(p, 'refresh_token', { refresh_token: s.refresh });
    } catch {
      ss.set(p, null);
      return null;
    }
  }
  return s.access;
}

class AuthError extends Error {
  constructor(public project: ProjectId) {
    super('auth');
  }
}

/** 기간 기록을 1,000줄씩 나눠 가져온다 */
async function fetchRows(a: AppDef, fromDay: string): Promise<StatRow[]> {
  const p = PROJECTS[a.project];
  const t = await token(p);
  if (!t) throw new AuthError(p.id);
  const rows: StatRow[] = [];
  const page = 1000;
  const since = encodeURIComponent(kstStartIso(fromDay));
  for (let from = 0; from < 100000; from += page) {
    const q = `${p.url}/rest/v1/${a.table}?select=created_at,event,visitor,session,device,app_mode,referrer,meta&created_at=gte.${since}&order=created_at.asc`;
    const r = await fetch(q, { headers: { apikey: p.key, Authorization: 'Bearer ' + t, Range: `${from}-${from + page - 1}`, 'Range-Unit': 'items' } });
    if (r.status === 401) throw new AuthError(p.id);
    if (r.status === 404) throw new Error(`${a.name} 통계 표(${a.table})가 아직 없어요. ${a.sqlFile}를 먼저 실행해 주세요.`);
    if (!r.ok) throw new Error(`${a.name} 데이터를 불러오지 못했어요 (${r.status}).`);
    const part = (await r.json()) as StatRow[];
    rows.push(...part);
    if (part.length < page) break;
  }
  return rows;
}

/**
 * 가치육아 안의 '아기 작명'에서 보낸 없는 한자 제보·의견은 baby_events(가치택일 저장소)에 쌓인다.
 * 가치작명소 화면에서 함께 보이도록 그 두 종류만 더 읽어 온다. 로그인 전이면 조용히 건너뛴다.
 */
async function fetchBabyNamingRows(fromDay: string): Promise<StatRow[]> {
  const p = PROJECTS[APPS.baby.project];
  const t = await token(p).catch(() => null);
  if (!t) return [];
  const since = encodeURIComponent(kstStartIso(fromDay));
  const q = `${p.url}/rest/v1/${APPS.baby.table}?select=created_at,event,visitor,session,device,app_mode,referrer,meta&event=in.(hanja_report,feedback)&created_at=gte.${since}&order=created_at.asc&limit=5000`;
  try {
    const r = await fetch(q, { headers: { apikey: p.key, Authorization: 'Bearer ' + t } });
    if (!r.ok) return [];
    const rows = (await r.json()) as StatRow[];
    return rows.map((x) => ({ ...x, meta: { ...(x.meta ?? {}), via: 'baby' } }));
  } catch {
    return [];
  }
}

/** 가치작명소 저장소의 관리용 표(hanja_extra · report_done) 읽고 쓰기 */
async function api<T = unknown>(path: string, opt: RequestInit = {}): Promise<T | null> {
  const p = PROJECTS.naming;
  const t = await token(p);
  if (!t) throw new AuthError('naming');
  const r = await fetch(`${p.url}/rest/v1/${path}`, {
    ...opt,
    headers: { apikey: p.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(opt.headers as Record<string, string> | undefined) },
  });
  if (r.status === 401) throw new AuthError('naming');
  const j = r.status === 204 ? null : ((await r.json().catch(() => null)) as Record<string, unknown> | null);
  if (!r.ok) {
    const e = new Error(String((j && (j.message || j.hint)) || '오류 ' + r.status)) as Error & { status?: number };
    e.status = r.status;
    throw e;
  }
  return j as T | null;
}

/* ------------------------------------------------------------------ */
/* 그리기 도구                                                          */
/* ------------------------------------------------------------------ */

function show(view: 'vSetup' | 'vLogin' | 'vDash') {
  (['vSetup', 'vLogin', 'vDash'] as const).forEach((id) => ($('#' + id).hidden = id !== view));
  $('#logout').hidden = view !== 'vDash' || state.demo;
}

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
/* 공통 화면                                                            */
/* ------------------------------------------------------------------ */

function renderTrend() {
  const series = timeSeries(state.rows, state.from, state.to, state.unit);
  const m = state.metric;
  const tipOf = (b: Bucket) => `${b.from === b.to ? b.from : `${b.from} ~ ${b.to}`} · ${METRIC_LABEL[m]} ${fmt(b[m])}${m === 'visits' ? '회' : '명'}`;
  $('#trendTitle').textContent = `${app().name} · ${UNIT_LABEL[state.unit]} ${METRIC_LABEL[m]}`;
  $('#trendSub').textContent =
    m === 'visitors'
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
  const groups = referrerGroups(state.rows, a.hostOnly);
  const total = groups.reduce((n, g) => n + g.n, 0);
  const el = $('#refs');
  $('#refNote').textContent = a.hostOnly
    ? '방문 기준 · 가치택일은 들어온 사이트 이름과 홍보 링크만 기록해요'
    : '방문 기준 · 줄을 누르면 검색어·글 주소를 볼 수 있어요';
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
  const { list, total } = sessionGroups(state.rows, 100);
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
      const hot = entries.some(([e]) => a.hot.includes(e));
      const brief = entries.map(([e, n]) => (a.short[e] ?? label(e)) + (n > 1 ? n : '')).join('·') || '둘러보기';
      const chips =
        entries.map(([e, n]) => `<i class="sc${a.hot.includes(e) ? ' hot' : ''}">${esc(label(e))}${n > 1 ? ' ' + n : ''}</i>`).join('') ||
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

function render() {
  const a = app();
  const act = actOf(a);
  const cur = summarize(state.rows, act);
  const prev = summarize(state.prev, act);
  const days = spanDays(state.from, state.to);
  $('#period').textContent = `${a.name} · ${state.from} ~ ${state.to} (${days}일) · 비교: 바로 앞 ${days}일`;
  $('#kpis').innerHTML = [
    kpi('순 방문자', `${fmt(cur.visitors)}명`, cur.visitors, prev.visitors, `신규 ${fmt(cur.newVisitors)} · 재방문 ${fmt(cur.returning)}`),
    kpi('방문 수', `${fmt(cur.visits)}회`, cur.visits, prev.visits, `1인당 ${cur.perVisitor.toFixed(1)}회${a.id === 'baby' ? ` · 화면 이동 ${fmt(cur.pageviews)}회` : ''}`),
    kpi('신규 방문자', `${fmt(cur.newVisitors)}명`, cur.newVisitors, prev.newVisitors, '처음 들어온 사람'),
    kpi('기능 사용률', `${Math.round(cur.activeRate * 100)}%`, Math.round(cur.activeRate * 1000), Math.round(prev.activeRate * 1000), '방문 중 기능을 한 번이라도 쓴 비율'),
    ...a.kpis.map((k) => kpi(k.label, `${fmt(k.value(state.rows))}${k.unit}`, k.value(state.rows), k.value(state.prev), k.note(state.rows), k.alert?.(state.rows))),
  ].join('');

  renderTrend();
  hbars($('#features'), usageBars(featureUsage(state.rows, a.labels, act)));
  renderRefs();
  const fn = funnel(state.rows, a.funnel, act);
  $('#funnelNote').textContent = a.funnelNote;
  hbars($('#funnel'), shareBars(fn, fn[0][1]), fn[0][1] || 1);
  const vTotal = cur.visits || 1;
  hbars($('#devices'), shareBars(deviceSplit(state.rows), vTotal), vTotal);

  const hours = hourly(state.rows);
  barChart($('#hourChart'), hours.map((v, h) => ({ label: `${h}시`, value: v, tip: `${h}시~${h + 1}시 · 방문 ${fmt(v)}회` })), '시간대별 방문 막대 차트', 3);
  const peak = hours.indexOf(Math.max(...hours));
  $('#hourNote').textContent = hours[peak] ? `한국 시간 기준 · 가장 붐비는 시간 ${peak}시~${peak + 1}시` : '한국 시간 기준';
  const WD = ['월', '화', '수', '목', '금', '토', '일'];
  const wk = weekly(state.rows);
  barChart($('#weekChart'), wk.map((v, i) => ({ label: WD[i], value: v, tip: `${WD[i]}요일 · 방문 ${fmt(v)}회` })), '요일별 방문 막대 차트', 1);
  const wpeak = wk.indexOf(Math.max(...wk));
  $('#weekNote').textContent = wk[wpeak] ? `가장 많이 들어오는 요일: ${WD[wpeak]}요일` : '월~일';

  if (a.id === 'baby') renderBaby();
  if (a.id === 'taekil') renderTaekil();
  if (a.id === 'naming') renderNaming();
  renderSessions();
}

/* ------------------------------------------------------------------ */
/* 앱별 카드                                                            */
/* ------------------------------------------------------------------ */

function renderBaby() {
  const R = state.rows;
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

function renderTaekil() {
  const S = state.rows.filter((r) => r.event === 'search');
  const byCat = metaUsage(S, 'search', 'cat', (k) => TAEKIL_CAT[k] ?? k);
  hbars(
    $('#byCat'),
    Object.keys(TAEKIL_CAT)
      .map((k) => byCat.find((x) => x.key === k) ?? { key: k, label: TAEKIL_CAT[k], count: 0, users: 0 })
      .sort((a, b) => b.count - a.count)
      .map((x) => ({ label: x.label, value: x.count, text: `${fmt(x.count)}회 · ${pct(x.count, S.length)}` }))
  );
  const chk = S.filter((r) => r.meta?.check).length;
  $('#catNote').textContent = S.length ? `조회 중 ‘생각해 둔 날짜’를 함께 넣은 비율 ${pct(chk, S.length)}` : '';
  const avgDays = S.length ? Math.round(S.reduce((n, r) => n + (Number(r.meta?.days) || 0), 0) / S.length) : 0;
  kv(
    $('#cond'),
    S.length
      ? [
          ['평균 조회 기간', `${avgDays}일`],
          ['2명 이상 함께 조회', pct(S.filter((r) => Number(r.meta?.people) > 1).length, S.length)],
          ['시각 모름 포함', pct(S.filter((r) => Number(r.meta?.unk) > 0).length, S.length)],
          ['초기화 버튼 사용', `${fmt(state.rows.filter((r) => r.event === 'reset').length)}번`],
          ['일 종류 탭 이동', `${fmt(state.rows.filter((r) => r.event === 'cat').length)}번`],
        ]
      : []
  );
}

function renderNaming() {
  const R = state.rows;
  const count = (e: string) => R.filter((r) => r.event === e).length;
  // 탭별 이용
  const tabs = metaUsage(R, 'tab', 'tab', (k) => NAMING_TAB[k] ?? k);
  hbars($('#tabs'), tabs.map((x) => ({ label: x.label, value: x.count, text: `${fmt(x.count)}회 · ${fmt(x.users)}명` })));
  // 추천 페이지 깊이
  const recS = new Set(R.filter((r) => r.event === 'recommend').map((r) => r.session));
  const deep: Record<string, number> = {};
  R.filter((r) => r.event === 'more' && r.meta?.page).forEach((r) => {
    const k = String(r.session);
    deep[k] = Math.max(deep[k] ?? 1, Number(r.meta?.page));
  });
  const bk: Record<string, number> = { '1페이지만': 0, '2페이지': 0, '3페이지': 0, '4~5페이지': 0, '6페이지 이상': 0 };
  recS.forEach((sid) => {
    const d = deep[String(sid)] ?? 1;
    bk[d === 1 ? '1페이지만' : d === 2 ? '2페이지' : d === 3 ? '3페이지' : d <= 5 ? '4~5페이지' : '6페이지 이상']++;
  });
  hbars($('#depth'), shareBars(Object.entries(bk).filter((x) => x[1]), recS.size), recS.size || 1);
  // 이름 비교
  const mines = R.filter((r) => r.event === 'mine');
  const sc = mines.map((r) => r.meta?.score).filter((v): v is number => typeof v === 'number');
  const avg = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : 0;
  $('#mineStat').innerHTML = `<div><b class="num">${fmt(mines.length)}</b><span>이름 비교</span></div><div><b class="num">${sc.length ? Math.round(avg) : '—'}</b><span>지금 이름 평균 점수</span></div><div><b class="num">${pct(count('rename_go'), mines.length)}</b><span>개명 후보 보기로 이어짐</span></div>`;
  const sb: Record<string, number> = { '90점 이상': 0, '80~89점': 0, '70~79점': 0, '60~69점': 0, '60점 미만': 0 };
  sc.forEach((v) => sb[v >= 90 ? '90점 이상' : v >= 80 ? '80~89점' : v >= 70 ? '70~79점' : v >= 60 ? '60~69점' : '60점 미만']++);
  hbars($('#mineDist'), shareBars(Object.entries(sb).filter((x) => x[1]), sc.length), sc.length || 1);
  // 많이 찾아본 이름
  const names = metaUsage(R, 'find', 'name').sort((a, b) => b.count - a.count).slice(0, 10);
  hbars($('#topNames'), names.map((x) => ({ label: x.label, value: x.count, text: `${fmt(x.count)}회` })));
  renderFeedback();
  renderReports();
  renderExtra();
}

/* ------------------------------------------------------------------ */
/* 가치작명소 관리: 의견 · 제보 · 한자 추가                               */
/* ------------------------------------------------------------------ */

const DONE_KEY = 'gachi-baby-admin:naming-done';
const localDone = () => {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(DONE_KEY) || '[]') as string[]);
  } catch {
    return new Set<string>();
  }
};
const localDoneSet = (s: Set<string>) => {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify([...s]));
  } catch {
    /* 저장소가 막힌 브라우저 */
  }
};
const doneGet = () => new Set([...localDone(), ...(nm.serverDone ?? [])]);

function renderFeedback() {
  const fbs = state.rows.filter((r) => r.event === 'feedback' && r.meta?.msg).reverse();
  const recent3 = Date.now() - 3 * 86400000;
  const f = KST({ month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  $('#fbNum').textContent = fbs.length ? `${fbs.length}건` : '';
  $('#fbList').innerHTML = fbs.length
    ? fbs
        .map(
          (r) => `<div class="fb-item"><div class="fb-meta"><span class="num">${esc(f.format(new Date(r.created_at)))}</span><span>${r.device === 'mobile' ? '휴대폰' : 'PC'}</span>${
            r.meta?.tab ? `<span>${esc(NAMING_TAB[String(r.meta.tab)] ?? r.meta.tab)} 화면에서</span>` : ''
          }${r.meta?.via === 'baby' ? '<span>가치육아 앱</span>' : ''}${Date.parse(r.created_at) > recent3 ? '<span class="badge-new">NEW</span>' : ''}</div><p class="fb-msg">${esc(r.meta?.msg)}</p></div>`
        )
        .join('')
    : '<p class="empty">이 기간에 들어온 의견이 없어요.</p>';
}

function renderReports() {
  const el = $('#reports');
  if (!nm.data) {
    el.innerHTML = '<p class="empty">한자 목록을 불러오는 중이에요…</p>';
    return;
  }
  const groups = reportGroups(state.rows, nm.data.db, doneGet());
  const W: Record<string, string> = { find: '한자 찾기', compare: '이름 비교' };
  const recent3 = Date.now() - 3 * 86400000;
  const day = KST({ month: 'numeric', day: 'numeric' });
  const n = (s: string) => groups.filter((g) => g.state === s).length;
  $('#repSummary').textContent = groups.length ? ` · 대기 ${n('wait')}종 · 추가됨 ${n('added')}종 · 처리 완료 ${n('done')}종 · 처리 불가 ${n('reject')}종` : '';
  // 요약 숫자의 '없는 한자 제보'는 대기 종류 수로 알려 준다
  const k = $$('.kpi').find((x) => x.querySelector('.k')?.textContent === '없는 한자 제보');
  if (k && groups.length) {
    k.classList.toggle('alert', n('wait') > 0);
    const small = k.querySelector('small');
    if (small) small.textContent = `대기 ${n('wait')}종 · 아래에서 확인`;
  }
  el.innerHTML = groups.length
    ? `<table class="rep"><thead><tr><th>상태</th><th>소리</th><th>한자</th><th>뜻(사용자 입력)</th><th class="r">횟수</th><th>어디서</th><th>마지막 제보</th></tr></thead><tbody>${groups
        .map((g) => {
          const k2 = g.eum + '|' + g.hanja;
          const st =
            g.state === 'added'
              ? `<span class="st ok">✅ 추가됨 ${esc(g.chars)} · ${esc(g.addedDate.slice(5).replace('-', '.'))}</span>`
              : g.state === 'done'
                ? `<span class="st ok">✔ 처리 완료</span> <button type="button" class="mini" data-undone="${esc(k2)}">되돌리기</button>`
                : g.state === 'reject'
                  ? `<span class="st no">✕ 처리 불가</span> <button type="button" class="mini" data-undone="${esc('x:' + k2)}">되돌리기</button>`
                  : `<span class="st wait">대기</span> <button type="button" class="mini add" data-add="${esc(g.eum + '|' + g.hanja + '|' + (g.hun[0] ?? ''))}">한자 추가</button> <button type="button" class="mini" data-done="${esc(k2)}">처리 완료</button> <button type="button" class="mini no" data-done="${esc('x:' + k2)}" title="소리만 있고 한자·뜻이 없어 확인할 수 없는 제보 등">처리 불가</button>`;
          const hunNote =
            (g.state === 'wait' && !g.hanja && !g.hun.length ? '<br><small class="muted">한자·뜻이 없어 어떤 글자인지 알 수 없어요 · 처리 불가 권장</small>' : '') +
            (g.force && g.state === 'wait' ? '<br><small class="muted">같은 뜻 글자가 있다고 안내했지만 다른 글자라고 함</small>' : '');
          return `<tr class="${g.state}"><td>${st}</td><td>${esc(g.eum)}${g.hanja ? '' : `<br><small class="muted">현재 ${nm.data?.db.eumCount[g.eum] ?? 0}자</small>`}</td><td class="h">${
            esc(g.hanja) || '<span class="muted">모름</span>'
          }</td><td>${esc(g.hun.join(', ')) || '—'}${hunNote}</td><td class="r num">${fmt(g.n)}</td><td>${esc(g.where.map((w) => W[w] ?? w).join(', ')) || '—'}</td><td class="num">${esc(
            day.format(new Date(g.last))
          )}${Date.parse(g.last) > recent3 ? '<span class="badge-new">NEW</span>' : ''}</td></tr>`;
        })
        .join('')}</tbody></table>`
    : '<p class="empty">이 기간에 들어온 제보가 없어요.</p>';
}

const SETUP_MSG =
  '처음 한 번만 설정이 필요해요: 가치작명소 Supabase → <b>SQL Editor</b>에 가치작명소 저장소의 <code>supabase/hanja_admin.sql</code> 내용을 붙여넣고, 안의 <code>admin@example.com</code>을 관리자 이메일로 바꾼 뒤 <b>Run</b>을 눌러 주세요.';

function renderExtra() {
  $('#addSetup').hidden = nm.extraOk !== false;
  $('#addSetup').innerHTML = state.demo ? '예시 데이터 모드에서는 추가해도 저장되지 않아요. 입력하면 자동으로 채워지는 모습만 미리 볼 수 있어요.' : SETUP_MSG;
  $('#hanjaSrc').textContent = nm.data
    ? nm.data.source === 'live'
      ? `한자 목록: 가치작명소 최신본 ${fmt(nm.data.db.rows.length)}자 기준으로 판정해요`
      : `한자 목록: 가치작명소 최신본을 읽지 못해 관리자에 함께 넣은 사본(${fmt(nm.data.db.rows.length)}자)으로 판정해요`
    : '';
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
    : `<p class="empty">${nm.extraOk ? '아직 관리자 화면에서 추가한 한자가 없어요.' : '설정 후 여기에 추가한 한자가 쌓여요.'}</p>`;
}

async function loadNamingExtras() {
  nm.data = await loadNamingData();
  if (state.demo) {
    nm.extraOk = false;
    return;
  }
  try {
    nm.extra = (await api<ExtraRow[]>('hanja_extra?select=*&order=created_at.desc')) ?? [];
    nm.extraOk = true;
    nm.data.db.absorb(nm.extra);
  } catch (e) {
    if (e instanceof AuthError) throw e;
    nm.extraOk = false;
  }
  try {
    const rows = (await api<{ key: string }[]>('report_done?select=key')) ?? [];
    nm.serverDone = new Set(rows.map((r) => r.key));
  } catch (e) {
    if (e instanceof AuthError) throw e;
    nm.serverDone = null;
  }
}

/* ---------- 한자 추가 폼 (가치작명소 관리자와 같은 규칙) ---------- */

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
  if (nm.extraOk === false) {
    $('#addSetup').hidden = false;
    return setMsg('먼저 위 안내대로 설정을 한 번 해 주세요', 'bad');
  }
  const btn = $<HTMLButtonElement>('#aSave');
  btn.disabled = true;
  try {
    await api('hanja_extra', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } });
    await loadNamingExtras();
    render();
    resetForm();
    setMsg(
      same
        ? `✅ ${row.ch}에 뜻 ‘${row.hun}’을 더했어요! 사용자가 앱을 새로 열면 ‘${same[2]}·${row.hun} ${row.eum}’로 보여요`
        : `✅ ${row.ch}(${row.hun} ${row.eum}) 추가 완료! 사용자가 앱을 새로 열면 목록과 상단 공지에 나타나요`,
      'ok'
    );
  } catch (x) {
    if (x instanceof AuthError) return needLogin('naming');
    const err = x as Error & { status?: number };
    setMsg(err.status === 403 || /row-level|permission/i.test(err.message) ? '저장 권한이 없어요. SQL의 관리자 이메일이 로그인 이메일과 같은지 확인해 주세요' : '저장하지 못했어요: ' + err.message, 'bad');
  } finally {
    btn.disabled = false;
  }
});

// 제보의 '한자 추가' · '처리 완료/불가' · 되돌리기 · 추가한 한자 삭제
document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  const add = t.closest<HTMLElement>('[data-add]');
  const done = t.closest<HTMLElement>('[data-done]');
  const undone = t.closest<HTMLElement>('[data-undone]');
  const del = t.closest<HTMLElement>('[data-del]');
  if (add) {
    const [eum, hz, hun] = (add.dataset.add ?? '').split('|');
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
  if (done || undone) {
    const key = (done ? done.dataset.done : undone?.dataset.undone) ?? '';
    const loc = localDone();
    const server = nm.serverDone && !state.demo;
    if (done) {
      if (server) {
        nm.serverDone?.add(key);
        api('report_done', { method: 'POST', body: JSON.stringify({ key }), headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } }).catch(() => {});
      } else loc.add(key);
    } else {
      loc.delete(key);
      if (server) {
        nm.serverDone?.delete(key);
        api('report_done?key=eq.' + encodeURIComponent(key), { method: 'DELETE' }).catch(() => {});
      }
    }
    localDoneSet(loc);
    renderReports();
  }
  if (del) {
    const r = nm.extra.find((x) => String(x.id) === del.dataset.del);
    if (!r || !confirm(`${r.ch}(${r.hun} ${r.eum})를 가치작명소에서 뺄까요?`)) return;
    try {
      await api('hanja_extra?id=eq.' + r.id, { method: 'DELETE' });
      nm.data = null;
      void load();
    } catch (x) {
      alert('삭제하지 못했어요: ' + (x as Error).message);
    }
  }
});

/* ------------------------------------------------------------------ */
/* 불러오기 · 앱 바꾸기                                                  */
/* ------------------------------------------------------------------ */

const today = () => kstDay(new Date());
function setPreset(days: number) {
  state.to = today();
  state.from = addDays(state.to, -(days - 1));
}

/** 이 저장소의 로그인이 필요할 때 */
function needLogin(p: ProjectId) {
  ss.set(PROJECTS[p], null);
  if (p === 'taekil') {
    show('vLogin');
    return;
  }
  $('#dashBody').hidden = true;
  $('#nmLogin').hidden = false;
  $('#updated').textContent = '';
  const main = $<HTMLInputElement>('#email').value;
  if (main && !inp('#nmEmail').value) inp('#nmEmail').value = main;
}

function applyApp() {
  const a = app();
  $$('#appSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.app === a.id)));
  $$('[data-only]').forEach((el) => (el.hidden = el.dataset.only !== a.id));
  const toApp = $<HTMLAnchorElement>('#toApp');
  toApp.href = a.url;
  toApp.textContent = `${a.name}로 가기`;
  if (a.url.startsWith('http')) {
    toApp.target = '_blank';
    toApp.rel = 'noopener';
  } else toApp.removeAttribute('target');
  $('#optOut').hidden = !a.optOut;
}

async function load() {
  const seq = ++state.seq;
  const a = app();
  applyApp();
  $('#dashErr').hidden = true;
  $('#nmLogin').hidden = true;
  $('#dashBody').hidden = false;
  $('#updated').textContent = '불러오는 중…';
  const prevR = previousRange(state.from, state.to);
  try {
    const all = state.demo ? a.demo(prevR.from, state.to) : await fetchRows(a, prevR.from);
    if (a.id === 'naming' && !state.demo) {
      const extra = await fetchBabyNamingRows(prevR.from);
      if (extra.length) all.push(...extra), all.sort((x, y) => (x.created_at < y.created_at ? -1 : 1));
    }
    if (a.id === 'naming') await loadNamingExtras();
    if (seq !== state.seq) return;
    state.rows = inRange(all, state.from, state.to);
    state.prev = inRange(all, prevR.from, prevR.to);
    render();
    $('#updated').textContent = `갱신 ${KST({ hour: '2-digit', minute: '2-digit' }).format(new Date())} · 기록 ${fmt(state.rows.length)}건`;
    if (!state.demo && !state.rows.length) {
      $('#dashErr').textContent = `이 기간에 ${a.name} 기록이 없어요. 실제 서비스 주소에서 들어온 방문만 쌓이고, 관리자 이메일이 SQL의 이메일과 같아야 보여요.`;
      $('#dashErr').hidden = false;
    }
  } catch (e) {
    if (seq !== state.seq) return;
    if (e instanceof AuthError) return needLogin(e.project);
    $('#updated').textContent = '';
    $('#dashErr').textContent = (e as Error).message;
    $('#dashErr').hidden = false;
  }
}

function pressed(seg: string, btn: HTMLElement) {
  $$(`${seg} button`).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
}

function setApp(id: AppId) {
  if (!APP_ORDER.includes(id)) return;
  state.app = id;
  try {
    history.replaceState(null, '', `${location.pathname}${location.search}#${id}`);
  } catch {
    /* 주소를 못 바꿔도 화면은 바뀐다 */
  }
  void load();
}
$$('#appSeg button').forEach((b) => b.addEventListener('click', () => setApp(b.dataset.app as AppId)));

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
  if (state.app === 'naming') nm.data = null;
  void load();
});

// 지금 기간 기록을 엑셀에서 열 수 있는 CSV로 (한국 시간)
$('#csv').addEventListener('click', () => {
  const a = app();
  const q = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const t = (d: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(d));
  const lines = [['앱', '시각(한국)', '기록', '기기', '실행 방식', '유입', '방문자ID', '세션', '상세'].map(q).join(',')].concat(
    state.rows.map((r) => [a.name, t(r.created_at), a.labels[r.event] ?? r.event, r.device, r.app_mode, r.referrer, r.visitor, r.session, JSON.stringify(r.meta ?? {})].map(q).join(','))
  );
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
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
  void load();
}
$('#demoBtn').addEventListener('click', startDemo);
$('#demoBtn2').addEventListener('click', startDemo);
$('#setupBtn').addEventListener('click', () => show('vSetup'));
$('#toLogin').addEventListener('click', () => show('vLogin'));
$('#logout').addEventListener('click', () => {
  ss.set(PROJECTS.taekil, null);
  ss.set(PROJECTS.naming, null);
  show('vLogin');
});

const loginErr = (m: string) => (/invalid/i.test(m) ? '이메일 또는 비밀번호가 맞지 않아요.' : m);
$('#vLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#loginErr');
  err.hidden = true;
  const email = inp('#email').value.trim();
  const pw = inp('#pw').value;
  if (!email || !pw) {
    err.textContent = '이메일과 비밀번호를 입력해 주세요.';
    err.hidden = false;
    return;
  }
  const btn = $<HTMLButtonElement>('#loginBtn');
  btn.disabled = true;
  btn.textContent = '로그인 중…';
  try {
    // 두 저장소에 함께 — 가치작명소가 실패해도(비밀번호가 다르면) 가치육아·가치택일은 들어간다
    const [main] = await Promise.allSettled([
      auth(PROJECTS.taekil, 'password', { email, password: pw }),
      auth(PROJECTS.naming, 'password', { email, password: pw }),
    ]);
    if (main.status === 'rejected') throw main.reason;
    inp('#nmEmail').value = email;
    show('vDash');
    void load();
  } catch (x) {
    err.textContent = loginErr((x as Error).message);
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = '로그인';
  }
});
$('#nmLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#nmLoginErr');
  err.hidden = true;
  const email = inp('#nmEmail').value.trim();
  const pw = inp('#nmPw').value;
  if (!email || !pw) {
    err.textContent = '이메일과 비밀번호를 입력해 주세요.';
    err.hidden = false;
    return;
  }
  const btn = $<HTMLButtonElement>('#nmLoginBtn');
  btn.disabled = true;
  try {
    await auth(PROJECTS.naming, 'password', { email, password: pw });
    inp('#nmPw').value = '';
    void load();
  } catch (x) {
    err.textContent = loginErr((x as Error).message);
    err.hidden = false;
  } finally {
    btn.disabled = false;
  }
});

// 창 크기가 바뀌면 차트 글자 크기가 유지되게 다시 그린다
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (!$('#vDash').hidden && !$('#dashBody').hidden && (state.rows.length || state.demo)) render();
  }, 200);
});

/* ---------- 시작 ---------- */
setPreset(7);
optOutLabel();
const fromHash = location.hash.slice(1) as AppId;
if (APP_ORDER.includes(fromHash)) state.app = fromHash;
applyApp();
if (/[?&]demo\b/.test(location.search)) startDemo();
else if (!PROJECTS.taekil.url || !PROJECTS.taekil.key) show('vSetup');
else if (ss.get(PROJECTS.taekil)) {
  show('vDash');
  void load();
} else show('vLogin');
