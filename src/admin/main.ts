import './admin.css';
import eventsData from '../../data/events.json';
import { EVENTS_TABLE, EVENT_LABEL, OPT_OUT_KEY, SUPABASE_KEY, SUPABASE_URL, type TrackEvent } from '../lib/analytics';
import {
  addDays,
  change,
  demoRows,
  deviceSplit,
  featureUsage,
  funnel,
  hourly,
  inRange,
  kstDay,
  kstStartIso,
  pageUsage,
  previousRange,
  referrerGroups,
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

/**
 * 가치육아 관리자 화면 (/admin)
 * 가치작명소·가치택일 관리자와 같은 구조: Supabase 로그인 → baby_events 조회 → 브라우저에서 계산해 그린다.
 */

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const fmt = (n: number) => n.toLocaleString('ko-KR');
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0) + '%';

const TITLE = new Map((eventsData as { id: string; title: string }[]).map((e) => [e.id, e.title]));
const titleOf = (id: string) => TITLE.get(id) ?? id;

type Metric = 'visitors' | 'visits' | 'newVisitors';
const METRIC_LABEL: Record<Metric, string> = { visitors: '순 방문자', visits: '방문 수', newVisitors: '신규 방문자' };
const UNIT_LABEL: Record<Unit, string> = { day: '일별', week: '주별', month: '월별' };

const state = {
  demo: false,
  from: '',
  to: '',
  metric: 'visitors' as Metric,
  unit: 'day' as Unit,
  rows: [] as StatRow[],
  prev: [] as StatRow[],
};

/* ------------------------------------------------------------------ */
/* 로그인 (Supabase Auth · 탭을 닫으면 로그아웃)                          */
/* ------------------------------------------------------------------ */

interface Sess {
  access: string;
  refresh: string;
  exp: number;
}
const SS_KEY = 'gachi-baby-admin';
const ss = {
  get(): Sess | null {
    try {
      return JSON.parse(sessionStorage.getItem(SS_KEY) || 'null') as Sess | null;
    } catch {
      return null;
    }
  },
  set(v: Sess | null) {
    try {
      if (v) sessionStorage.setItem(SS_KEY, JSON.stringify(v));
      else sessionStorage.removeItem(SS_KEY);
    } catch {
      /* 저장이 막혀도 이번 화면에서는 계속 쓴다 */
    }
  },
};

async function auth(grant: 'password' | 'refresh_token', body: Record<string, string>): Promise<Sess> {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(String(j.error_description || j.msg || j.message || '로그인에 실패했어요.'));
  const s = {
    access: String(j.access_token),
    refresh: String(j.refresh_token),
    exp: Date.now() + (Number(j.expires_in) - 60) * 1000,
  };
  ss.set(s);
  return s;
}

async function token(): Promise<string | null> {
  let s = ss.get();
  if (!s) return null;
  if (Date.now() > s.exp) {
    try {
      s = await auth('refresh_token', { refresh_token: s.refresh });
    } catch {
      ss.set(null);
      return null;
    }
  }
  return s.access;
}

/** 기간 기록을 1,000줄씩 나눠 가져온다 */
async function fetchRows(fromDay: string): Promise<StatRow[]> {
  const t = await token();
  if (!t) throw new Error('auth');
  const rows: StatRow[] = [];
  const page = 1000;
  const since = encodeURIComponent(kstStartIso(fromDay));
  for (let from = 0; from < 100000; from += page) {
    const q = `${SUPABASE_URL}/rest/v1/${EVENTS_TABLE}?select=created_at,event,visitor,session,device,app_mode,referrer,meta&created_at=gte.${since}&order=created_at.asc`;
    const r = await fetch(q, {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + t, Range: `${from}-${from + page - 1}`, 'Range-Unit': 'items' },
    });
    if (r.status === 401) throw new Error('auth');
    if (r.status === 404) throw new Error('통계 표(baby_events)가 아직 없어요. supabase/baby_events.sql 을 먼저 실행해 주세요.');
    if (!r.ok) throw new Error(`데이터를 불러오지 못했어요 (${r.status}).`);
    const part = (await r.json()) as StatRow[];
    rows.push(...part);
    if (part.length < page) break;
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* 그리기                                                               */
/* ------------------------------------------------------------------ */

function show(view: 'vSetup' | 'vLogin' | 'vDash') {
  (['vSetup', 'vLogin', 'vDash'] as const).forEach((id) => ($('#' + id).hidden = id !== view));
  $('#logout').hidden = view !== 'vDash' || state.demo;
}

function kpi(label: string, value: string, cur: number, prev: number, note: string) {
  const c = change(cur, prev);
  const delta =
    c == null
      ? '<span class="delta">지난 기간 기록 없음</span>'
      : `<span class="delta ${c > 0 ? 'up' : c < 0 ? 'down' : ''}">${c > 0 ? '▲' : c < 0 ? '▼' : '–'} ${Math.abs(c)}% <em>지난 기간 대비</em></span>`;
  return `<div class="kpi"><span class="k">${label}</span><b class="num">${value}</b>${delta}<small>${note}</small></div>`;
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
  const show = every || Math.ceil(series.length / 8);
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
    const path =
      h > 0
        ? `M${x},${H - B}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + w - r}Q${x + w},${yy} ${x + w},${yy + r}V${H - B}Z`
        : '';
    s += `<rect class="hit" x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" data-i="${i}"/>`;
    if (path) s += `<path class="bar" d="${path}"/>`;
    if (i % show === 0) s += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${esc(p.label)}</text>`;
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
      <span class="track"><span class="fill" style="width:${((x.value / m) * 100).toFixed(1)}%"></span></span>
      <span class="val num">${x.text}</span></li>`
    )
    .join('');
}

const usageBars = (items: UsageItem[]) =>
  items.map((x) => ({ label: x.label, value: x.users, text: `${fmt(x.users)}명 · ${fmt(x.count)}회` }));

function renderTrend() {
  const series = timeSeries(state.rows, state.from, state.to, state.unit);
  const m = state.metric;
  const tipOf = (b: Bucket) =>
    `${b.from === b.to ? b.from : `${b.from} ~ ${b.to}`} · ${METRIC_LABEL[m]} ${fmt(b[m])}${m === 'newVisitors' ? '명' : m === 'visits' ? '회' : '명'}`;
  $('#trendTitle').textContent = `${UNIT_LABEL[state.unit]} ${METRIC_LABEL[m]}`;
  $('#trendSub').textContent =
    m === 'visitors'
      ? '그 기간에 한 번 이상 들어온 서로 다른 사람 수 (주·월은 겹치지 않게 셈)'
      : m === 'visits'
        ? '앱을 연 횟수 (같은 사람이 다시 열면 따로 셈 · 같은 탭 새로고침은 한 번)'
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
  const groups = referrerGroups(state.rows);
  const total = groups.reduce((n, g) => n + g.n, 0);
  const el = $('#refs');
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

function render() {
  const cur = summarize(state.rows);
  const prev = summarize(state.prev);
  const days = spanDays(state.from, state.to);
  $('#period').textContent = `${state.from} ~ ${state.to} (${days}일) · 비교: 바로 앞 ${days}일`;
  $('#kpis').innerHTML = [
    kpi('순 방문자', `${fmt(cur.visitors)}명`, cur.visitors, prev.visitors, `신규 ${fmt(cur.newVisitors)} · 재방문 ${fmt(cur.returning)}`),
    kpi('방문 수', `${fmt(cur.visits)}회`, cur.visits, prev.visits, `1인당 ${cur.perVisitor.toFixed(1)}회 · 화면 이동 ${fmt(cur.pageviews)}회`),
    kpi('신규 방문자', `${fmt(cur.newVisitors)}명`, cur.newVisitors, prev.newVisitors, `처음 들어온 사람`),
    kpi(
      '기능 사용률',
      `${Math.round(cur.activeRate * 100)}%`,
      Math.round(cur.activeRate * 1000),
      Math.round(prev.activeRate * 1000),
      '방문 중 기능을 한 번이라도 쓴 비율'
    ),
  ].join('');

  renderTrend();

  hbars($('#features'), usageBars(featureUsage(state.rows)));
  hbars($('#pages'), usageBars(pageUsage(state.rows)));
  const fn = funnel(state.rows);
  hbars(
    $('#funnel'),
    fn.map(([label, n]) => ({ label, value: n, text: `${fmt(n)} · ${pct(n, fn[0][1])}` })),
    fn[0][1] || 1
  );
  hbars(
    $('#topChecked'),
    topChecked(state.rows, titleOf).map((x) => ({ label: x.label, value: x.count, text: `${fmt(x.count)}회` }))
  );
  const dev = deviceSplit(state.rows);
  const vTotal = cur.visits || 1;
  hbars($('#devices'), dev.map(([label, n]) => ({ label, value: n, text: `${fmt(n)} · ${pct(n, vTotal)}` })), vTotal);
  const st = stageSplit(state.rows);
  const stTotal = st[0][1] + st[1][1];
  hbars($('#stages'), st.map(([label, n]) => ({ label, value: n, text: `${fmt(n)} · ${pct(n, stTotal)}` })), stTotal || 1);

  const hours = hourly(state.rows);
  barChart(
    $('#hourChart'),
    hours.map((v, h) => ({ label: `${h}시`, value: v, tip: `${h}시~${h + 1}시 · 방문 ${fmt(v)}회` })),
    '시간대별 방문 막대 차트',
    3
  );
  const peak = hours.indexOf(Math.max(...hours));
  $('#hourNote').textContent = hours[peak] ? `한국 시간 기준 · 가장 붐비는 시간 ${peak}시~${peak + 1}시` : '한국 시간 기준';
  const WD = ['월', '화', '수', '목', '금', '토', '일'];
  const wk = weekly(state.rows);
  barChart($('#weekChart'), wk.map((v, i) => ({ label: WD[i], value: v, tip: `${WD[i]}요일 · 방문 ${fmt(v)}회` })), '요일별 방문 막대 차트', 1);
  const wpeak = wk.indexOf(Math.max(...wk));
  $('#weekNote').textContent = wk[wpeak] ? `가장 많이 들어오는 요일: ${WD[wpeak]}요일` : '월~일';

  renderRefs();
}

/* ------------------------------------------------------------------ */
/* 불러오기 · 이벤트                                                    */
/* ------------------------------------------------------------------ */

const today = () => kstDay(new Date());
function setPreset(days: number) {
  state.to = today();
  state.from = addDays(state.to, -(days - 1));
}

async function load() {
  $('#dashErr').hidden = true;
  $('#updated').textContent = '불러오는 중…';
  const prevR = previousRange(state.from, state.to);
  try {
    const all = state.demo
      ? demoRows(prevR.from, state.to, [...TITLE.keys()])
      : await fetchRows(prevR.from);
    state.rows = inRange(all, state.from, state.to);
    state.prev = inRange(all, prevR.from, prevR.to);
    render();
    $('#updated').textContent = `갱신 ${new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date())} · 기록 ${fmt(state.rows.length)}건`;
    if (!state.demo && !state.rows.length) {
      $('#dashErr').textContent = '이 기간에 기록이 없어요. 배포 후 실제 주소(gachi-baby.web.app)에서 들어온 방문만 쌓여요.';
      $('#dashErr').hidden = false;
    }
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'auth') {
      ss.set(null);
      show('vLogin');
      return;
    }
    $('#updated').textContent = '';
    $('#dashErr').textContent = msg;
    $('#dashErr').hidden = false;
  }
}

function pressed(seg: string, btn: HTMLElement) {
  document.querySelectorAll(`${seg} button`).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
}

document.querySelectorAll<HTMLButtonElement>('#rangeSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    pressed('#rangeSeg', b);
    const custom = b.dataset.days === 'custom';
    $('#customRange').hidden = !custom;
    if (custom) {
      $<HTMLInputElement>('#from').value = state.from;
      $<HTMLInputElement>('#to').value = state.to;
      return;
    }
    setPreset(Number(b.dataset.days));
    // 90일은 주별, 그보다 짧으면 일별이 보기 좋다
    if (Number(b.dataset.days) >= 90 && state.unit === 'day') setUnit('week');
    void load();
  })
);
$('#apply').addEventListener('click', () => {
  const f = $<HTMLInputElement>('#from').value;
  const t = $<HTMLInputElement>('#to').value;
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
document.querySelectorAll<HTMLButtonElement>('#unitSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    setUnit(b.dataset.unit as Unit);
    renderTrend();
  })
);
document.querySelectorAll<HTMLButtonElement>('#metricSeg button').forEach((b) =>
  b.addEventListener('click', () => {
    state.metric = b.dataset.metric as Metric;
    pressed('#metricSeg', b);
    renderTrend();
  })
);
$('#reload').addEventListener('click', () => void load());

// 지금 기간 기록을 엑셀에서 열 수 있는 CSV로 (한국 시간)
$('#csv').addEventListener('click', () => {
  const q = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const t = (d: string) =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(d));
  const lines = [['시각(한국)', '기록', '기기', '실행 방식', '유입', '방문자ID', '세션', '상세'].map(q).join(',')].concat(
    state.rows.map((r) =>
      [t(r.created_at), EVENT_LABEL[r.event as TrackEvent] ?? r.event, r.device, r.app_mode, r.referrer, r.visitor, r.session, JSON.stringify(r.meta ?? {})]
        .map(q)
        .join(',')
    )
  );
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `gachi-baby-stats-${state.from}_${state.to}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

// 관리자 본인 기기는 통계에서 빼기 (앱의 analytics.ts 가 이 표시를 보고 보내지 않는다)
function optOutLabel() {
  let off = false;
  try {
    off = localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    /* 저장소가 막힌 브라우저 */
  }
  $('#optOut').textContent = off
    ? '✓ 이 기기는 통계에서 빠져 있어요 (누르면 다시 포함)'
    : '이 기기(관리자 본인)의 방문은 통계에서 빼기';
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
  ss.set(null);
  show('vLogin');
});
$('#vLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#loginErr');
  err.hidden = true;
  const email = $<HTMLInputElement>('#email').value.trim();
  const pw = $<HTMLInputElement>('#pw').value;
  if (!email || !pw) {
    err.textContent = '이메일과 비밀번호를 입력해 주세요.';
    err.hidden = false;
    return;
  }
  const btn = $<HTMLButtonElement>('#loginBtn');
  btn.disabled = true;
  btn.textContent = '로그인 중…';
  try {
    await auth('password', { email, password: pw });
    show('vDash');
    void load();
  } catch (x) {
    const m = (x as Error).message;
    err.textContent = /invalid/i.test(m) ? '이메일 또는 비밀번호가 맞지 않아요.' : m;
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
    if (!$('#vDash').hidden && (state.rows.length || state.demo)) render();
  }, 200);
});

/* ---------- 시작 ---------- */
setPreset(7);
optOutLabel();
if (/[?&]demo\b/.test(location.search)) startDemo();
else if (!SUPABASE_URL || !SUPABASE_KEY) show('vSetup');
else if (ss.get()) {
  show('vDash');
  void load();
} else show('vLogin');
