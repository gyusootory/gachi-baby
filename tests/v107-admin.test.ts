import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthError, MAIN_PROJECT, SESSION_KEY, TABS, ensureToken, login, logout, parseTab, readSession, tabFromLocation, type AuthDeps } from '../src/admin/auth';
import {
  PROBE_TABLES,
  TableMissingError,
  configureApi,
  createNotice,
  deleteNotice,
  fetchNotices,
  probeTables,
  reportStatusBody,
  sbFetch,
  updateNotice,
  updateReportStatus,
} from '../src/admin/api';
import {
  APPS,
  MODULE_LABEL,
  actOf,
  PURPOSE,
  babyDemo,
  babySummary,
  luckyConditions,
  luckySummary,
  luckydayDemo,
  moduleKey,
  moduleRows,
  moduleView,
  namingDemo,
  namingSummary,
  overviewSummary,
  featureUsers,
  unifiedView,
} from '../src/admin/apps';
import { ERROR_EMPTY, errorSignals, feedbackList, isNew, reportGroups, waitCount, type FeedbackRow, type ReportRow } from '../src/admin/inbox';
import { DATA_BASIS, noticeBody, validateNotice, type NoticeInput } from '../src/admin/ops';
import { HanjaDb, type HanjaRow } from '../src/admin/naming';
import { csvText, funnel, metaUsage, summarize, type StatRow } from '../src/admin/stats';
import { EVENT_LABEL, SUPABASE_KEY, SUPABASE_URL } from '../src/lib/analytics';
import eventsData from '../data/events.json';
import { loadCore } from '../src/lib/naming';

/**
 * v10.7 — 통합 관리자(/admin) 전수 케이스 (작업 지시서 §7-2 A~D)
 */

const RAW = {
  ...import.meta.glob(['../src/**/*.{ts,tsx,css}', '!../src/admin/vendor/**'], { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob(['../admin.html', '../vite.config.ts', '../data/facts.json'], { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>;
const CHARACTERS = Object.keys(import.meta.glob('../public/characters/*.{png,webp,svg}'));
const rd = (p: string) => {
  const v = RAW['../' + p];
  if (v === undefined) throw new Error('파일 없음: ' + p);
  return v;
};
const walk = (prefix: string) =>
  Object.keys(RAW)
    .map((k) => k.slice(3))
    .filter((k) => k.startsWith(prefix + '/'));
const adminHtml = rd('admin.html');
const mainSrc = rd('src/admin/main.ts');
const appsSrc = rd('src/admin/apps.ts');
const apiSrc = rd('src/admin/api.ts');
const adminCss = rd('src/admin/admin.css');
const ADMIN_FILES = walk('src/admin').filter((p) => !p.startsWith('src/admin/vendor') && /\.(ts|css)$/.test(p));

/* ---------- 가짜 저장소 · fetch ---------- */
function memStorage() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
type Reply = { status: number; body?: unknown } | Error;
function seqFetch(replies: Reply[] | ((url: string, init?: RequestInit) => Reply)) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let i = 0;
  const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    const r = typeof replies === 'function' ? replies(String(url), init) : replies[Math.min(i++, replies.length - 1)];
    if (r instanceof Error) throw r;
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const TOKEN = (access = 'A1', refresh = 'R1', expires_in = 3600) => ({ access_token: access, refresh_token: refresh, expires_in, user: { email: 'admin@example.com' } });
const NOW = 1_900_000_000_000;

const row = (r: Partial<StatRow>): StatRow => ({
  created_at: '2026-12-10T01:00:00Z',
  event: 'visit',
  visitor: 'a',
  session: 'a1',
  device: 'mobile',
  app_mode: 'web',
  referrer: null,
  meta: {},
  ...r,
});
const mod = (session: string, meta: Record<string, unknown>, visitor = 'v-' + session, at = '2026-12-10T01:01:00Z') =>
  row({ event: 'module_use', session, visitor, meta, created_at: at });

/* ================================================================== */
describe('A. 인증 · 세션 하나', () => {
  it('A01 빈 이메일·비밀번호 → 안내 문구 · fetch 호출 0', async () => {
    const { f, calls } = seqFetch([{ status: 200, body: TOKEN() }]);
    const d: AuthDeps = { fetchImpl: f, storage: memStorage(), now: () => NOW };
    await expect(login('', 'pw', d)).rejects.toThrow('이메일과 비밀번호를 입력해 주세요.');
    await expect(login('a@b.c', '', d)).rejects.toThrow('이메일과 비밀번호를 입력해 주세요.');
    expect(calls.length).toBe(0);
  });
  it('A02 틀린 비밀번호(400 invalid_grant) → 안내 문구 · 세션 없음', async () => {
    const st = memStorage();
    const { f } = seqFetch([{ status: 400, body: { error: 'invalid_grant', error_description: 'Invalid login credentials' } }]);
    await expect(login('a@b.c', 'x', { fetchImpl: f, storage: st, now: () => NOW })).rejects.toThrow('이메일 또는 비밀번호가 맞지 않아요.');
    expect(st.m.has(SESSION_KEY)).toBe(false);
  });
  it('A03 성공 → 메인 프로젝트 토큰 주소 1회 · 세션 저장 · 만료 1분 앞당김', async () => {
    const st = memStorage();
    const { f, calls } = seqFetch([{ status: 200, body: TOKEN('A1', 'R1', 3600) }]);
    const s = await login(' admin@example.com ', 'pw', { fetchImpl: f, storage: st, now: () => NOW });
    expect(calls.length).toBe(1);
    expect(calls[0].url).toBe('https://hpwcvfscxeuupkhgzxke.supabase.co/auth/v1/token?grant_type=password');
    expect((calls[0].init?.headers as Record<string, string>).apikey).toBe(SUPABASE_KEY);
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ email: 'admin@example.com', password: 'pw' });
    expect(SESSION_KEY).toBe('gachi-admin-session');
    const saved = JSON.parse(st.m.get(SESSION_KEY)!);
    expect(Object.keys(saved).sort()).toEqual(['access', 'email', 'exp', 'refresh']);
    expect(saved).toEqual(s);
    expect(s.exp).toBe(NOW + (3600 - 60) * 1000);
  });
  it('A04 ensureToken — 세션 없음 null · 만료 전 그대로 · 만료 후 갱신 · 갱신 실패 시 삭제+AuthError', async () => {
    const st = memStorage();
    expect(await ensureToken({ storage: st, now: () => NOW })).toBeNull();
    st.setItem(SESSION_KEY, JSON.stringify({ access: 'A1', refresh: 'R1', exp: NOW + 1000, email: 'x' }));
    const none = seqFetch([{ status: 200, body: TOKEN('A2', 'R2') }]);
    expect(await ensureToken({ fetchImpl: none.f, storage: st, now: () => NOW })).toBe('A1');
    expect(none.calls.length).toBe(0);
    const ref = seqFetch([{ status: 200, body: TOKEN('A2', 'R2') }]);
    expect(await ensureToken({ fetchImpl: ref.f, storage: st, now: () => NOW + 2000 })).toBe('A2');
    expect(ref.calls[0].url).toContain('grant_type=refresh_token');
    expect(JSON.parse(String(ref.calls[0].init?.body))).toEqual({ refresh_token: 'R1' });
    expect(readSession({ storage: st })?.refresh).toBe('R2');
    const bad = seqFetch([{ status: 400, body: { error: 'invalid_grant' } }]);
    await expect(ensureToken({ fetchImpl: bad.f, storage: st, now: () => NOW + 10 ** 10 })).rejects.toBeInstanceOf(AuthError);
    expect(st.m.has(SESSION_KEY)).toBe(false);
  });
  it('A05 로그아웃 → 키 삭제 · API 401 → 세션 삭제', async () => {
    const st = memStorage();
    st.setItem(SESSION_KEY, JSON.stringify({ access: 'A', refresh: 'R', exp: NOW + 10 ** 6, email: 'x' }));
    logout({ storage: st });
    expect(st.m.has(SESSION_KEY)).toBe(false);
    st.setItem(SESSION_KEY, JSON.stringify({ access: 'A', refresh: 'R', exp: NOW + 10 ** 6, email: 'x' }));
    configureApi({ fetchImpl: seqFetch([{ status: 401, body: {} }]).f, storage: st, now: () => NOW });
    await expect(sbFetch('naming_reports?select=*')).rejects.toBeInstanceOf(AuthError);
    expect(st.m.has(SESSION_KEY)).toBe(false);
  });
  it('A06 탭 주소 — ?tab= 6개 · 모르는 값·없음 → 개요 · 옛 해시', () => {
    expect([...TABS]).toEqual(['overview', 'baby', 'luckyday', 'naming', 'inbox', 'ops']);
    for (const t of TABS) expect(parseTab(`?tab=${t}`)).toBe(t);
    expect(parseTab('')).toBe('overview');
    expect(parseTab('?tab=xxx')).toBe('overview');
    expect(tabFromLocation({ search: '', hash: '#taekil' })).toBe('luckyday');
    expect(tabFromLocation({ search: '', hash: '#naming' })).toBe('naming');
    expect(tabFromLocation({ search: '?tab=inbox', hash: '#naming' })).toBe('inbox');
  });
  it('A07 화면 구조 — 탭 6개 · 로그인 하나 · 보안 단서 유지', () => {
    for (const t of TABS) expect(adminHtml).toContain(`data-tab="${t}"`);
    for (const gone of ['appSeg', 'nmLogin', 'nmEmail', 'nmPw', '가치작명소 저장소 로그인']) expect(adminHtml, gone).not.toContain(gone);
    const sessionFiles = ADMIN_FILES.filter((p) => rd(p).includes('gachi-admin-session'));
    expect(sessionFiles).toEqual(['src/admin/auth.ts']);
    for (const src of [adminHtml, ...ADMIN_FILES.map(rd)]) {
      expect(src).not.toMatch(/xwlmclwozhhyoomhmwza|sb_publishable_sdFWAH|service_role|sb_secret_/);
      expect(src).not.toMatch(/[\w.+-]+@gmail\.com/);
    }
    expect(adminHtml).toMatch(/noindex, ?nofollow/);
    expect(adminHtml).toContain('/src/admin/main.ts');
    expect(adminHtml).toMatch(/-v7\.png/);
    expect(rd('vite.config.ts')).toContain("admin: 'admin.html'");
  });
  it('A08 저장소는 메인 프로젝트 하나 — 옛 조회 방식 0건', () => {
    expect(MAIN_PROJECT).toEqual({ url: SUPABASE_URL, key: SUPABASE_KEY });
    expect(appsSrc).not.toMatch(/\bPROJECTS\b/);
    expect(apiSrc).toContain('MAIN_PROJECT.url');
    for (const src of [mainSrc, appsSrc, apiSrc]) expect(src).not.toMatch(/report_done|fetchBabyNamingRows|event=in\.\(hanja_report,feedback\)/);
  });
});

/* ================================================================== */
describe('B. 데이터 원천 · 집계', () => {
  const FIX: StatRow[] = [
    row({ session: 'n1', visitor: 'p1', created_at: '2026-12-10T01:00:00Z' }),
    row({ session: 'n1', visitor: 'p1', event: 'page', meta: { page: '/naming' } }),
    mod('n1', { name: 'naming', mode: 'rec' }, 'p1'),
    mod('n1', { name: 'naming', mode: 'rec' }, 'p1', '2026-12-10T01:02:00Z'),
    mod('n1', { name: 'naming', mode: 'save' }, 'p1'),
    mod('n2', { name: 'naming', mode: 'find' }, 'p2'),
    mod('n2', { name: 'naming', mode: 'mine' }, 'p2'),
    mod('n2', { name: 'naming', mode: 'unsave' }, 'p2'),
    mod('n2', { name: 'naming', mode: 'share' }, 'p2'),
    mod('n2', { name: 'naming', mode: 'copy' }, 'p2'),
    mod('n2', { name: 'naming', mode: 'share_app' }, 'p2'),
    row({ session: 'n2', visitor: 'p2', event: 'client_error', meta: { kind: 'chunk_load', route: '/naming' } }),
    row({ session: 'l1', visitor: 'p3' }),
    mod('l1', { name: 'lucky_day', purpose: 'birth', days: 60, people: 2, check: true }, 'p3'),
    mod('l1', { name: 'lucky_day', purpose: 'wed', days: 90, people: 1, check: false }, 'p3'),
    mod('l1', { name: 'lucky_day', purpose: 'birth', action: 'save' }, 'p3'),
    mod('l1', { name: 'lucky_day', purpose: 'birth', action: 'share' }, 'p3'),
    mod('l2', { name: 'lucky_day', purpose: 'birth', action: 'shared_open' }, 'p4'),
    mod('l2', { name: 'lucky_day', action: 'share_app' }, 'p4'),
    row({ session: 'l2', visitor: 'p4', event: 'page', meta: { page: '/lucky-day' } }),
    row({ session: 'l2', visitor: 'p4', event: 'client_error', meta: { kind: 'api_error', route: '/lucky-day' } }),
    row({ session: 'b1', visitor: 'p5' }),
    row({ session: 'b1', visitor: 'p5', event: 'check', meta: { id: 'x' } }),
    row({ session: 'b1', visitor: 'p5', event: 'page', meta: { page: '/home' } }),
  ];
  it('B01 moduleRows — 작명·길일 행을 정확히 나누고 다른 모듈 행은 뺀다', () => {
    const n = moduleRows(FIX, 'naming');
    expect(n.length).toBe(11); // module_use 9 + page 1 + client_error 1
    expect(n.every((r) => r.meta?.name === 'naming' || r.meta?.page === '/naming' || r.meta?.route === '/naming')).toBe(true);
    const l = moduleRows(FIX, 'luckyday');
    expect(l.length).toBe(8);
    expect(l.some((r) => r.meta?.name === 'naming' || r.session === 'b1')).toBe(false);
    expect(moduleRows(FIX, 'baby')).toBe(FIX);
  });
  it('B02 작명 요약 — 방문자·기능별 횟수', () => {
    const s = namingSummary(moduleView(FIX, 'naming'));
    expect(s).toEqual({ visitors: 2, visits: 2, rec: 2, find: 1, mine: 1, save: 1, unsave: 1, share: 1, copy: 1, shareApp: 1 });
    // 같은 세션의 실제 방문 기록을 쓰고, 없으면 첫 사용 시각으로 한 줄 만든다
    const v = moduleView(FIX, 'naming').filter((r) => r.event === 'visit');
    expect(v.map((r) => r.session).sort()).toEqual(['n1', 'n2']);
  });
  it('B03 길일 요약 — 조회(action 없음)·저장·공유·공유 열기·앱 공유 · 목적별 · 조회 조건', () => {
    const view = moduleView(FIX, 'luckyday');
    expect(luckySummary(view)).toEqual({ visitors: 2, visits: 2, search: 2, save: 1, saveUsers: 1, share: 1, sharedOpen: 1, shareApp: 1 });
    const byCat = metaUsage(view, 'search', 'purpose', (k) => PURPOSE[k] ?? k);
    expect(Object.fromEntries(byCat.map((x) => [x.label, x.count]))).toEqual({ 출산: 1, 결혼: 1 });
    expect(Object.fromEntries(luckyConditions(view))).toEqual({
      '평균 조회 기간': '75일',
      '2명 이상 함께 조회': '50%',
      '생각해 둔 날 포함': '50%',
      '시각 모름 포함': '—',
    });
    expect(luckyConditions([])).toEqual([]);
  });
  it('B04 moduleKey — 라벨 전부 · 모르는 값은 원문 · 투표·가이드 없음', () => {
    for (const [k, label] of Object.entries(PURPOSE)) expect(moduleKey({ name: 'lucky_day', purpose: k })).toBe(`길일찾기 · ${label}`);
    expect(Object.keys(PURPOSE).length).toBe(5);
    expect(moduleKey({ name: 'lucky_day', purpose: 'zzz' })).toBe('길일찾기 · 기타');
    for (const [k, label] of Object.entries(MODULE_LABEL)) {
      const [name, mode] = k.split(':');
      expect(moduleKey({ name, mode })).toBe(label);
    }
    expect(moduleKey({ name: 'naming', mode: 'weird' })).toBe('naming:weird');
    expect(moduleKey({ name: 'naming', mode: 'vote' })).toBe('naming:vote');
    expect(Object.values(MODULE_LABEL).join()).not.toMatch(/투표|가이드/);
  });
  it('B05 개요 숫자 = 각 탭 요약 함수와 같은 값 · 인박스 대기 = 대기 그룹 수', () => {
    const groups = reportGroups(
      [
        { id: 1, created_at: '2026-12-10T00:00:00Z', eum: '규', hanja: '珪', hun: '', src: 'find', forced: false, status: 'open', handled_at: null },
        { id: 2, created_at: '2026-12-10T00:00:00Z', eum: '윤', hanja: '昀', hun: '', src: 'find', forced: false, status: 'open', handled_at: null },
        { id: 3, created_at: '2026-12-10T00:00:00Z', eum: '자', hanja: '', hun: '', src: 'find', forced: false, status: 'done', handled_at: '2026-12-11' },
      ],
      new HanjaDb([], [])
    );
    const cards = overviewSummary({ rows: FIX, waitGroups: waitCount(groups), feedback: 3, errors: errorSignals(FIX).total, probeOk: 5 });
    expect(cards.map((c) => c.title)).toEqual(['가치육아 전체', '기능별 이용자', '인박스']);
    const card = (t: string) => Object.fromEntries(cards.find((c) => c.title === t)!.items);
    const b = babySummary(FIX);
    // 순방문자는 가치육아 전체 하나뿐 — 모듈별 '순 방문자' 카드는 없다
    expect(card('가치육아 전체')['순 방문자']).toBe(`${b.visitors}명`);
    expect(cards.filter((c) => c.items.some(([k]) => k === '순 방문자'))).toHaveLength(1);
    expect(card('기능별 이용자')).toEqual({ '육아 일정': '1명 · 33%', 길일찾기: '2명 · 67%', 작명: '2명 · 67%', '2개 이상 기능 이용': '0명' });
    expect(card('인박스')).toEqual({ '대기 제보': '2종', 의견: '3건', '오류 신호': '2건', 연결: 'OK 5/5' });
    expect(cards.find((c) => c.title === '인박스')?.alert).toBe(true);
    expect(cards.find((c) => c.title === '기능별 이용자')?.links).toEqual(['luckyday', 'naming']);
  });
  it('B05-2 기능별 이용자 — 순방문자 하나 · 공유 링크 열람은 이용 아님 · 여러 기능 · 둘러보기만', () => {
    const rows = [
      row({ session: 's1', visitor: 'A' }),
      row({ session: 's1', visitor: 'A', event: 'check' }),
      mod('s1', { name: 'naming', mode: 'rec' }, 'A'),
      row({ session: 's2', visitor: 'B' }),
      mod('s2', { name: 'lucky_day', purpose: 'birth', action: 'shared_open' }, 'B'), // 결과만 봄
      row({ session: 's3', visitor: 'C' }),
      row({ session: 's3', visitor: 'C', event: 'page', meta: { page: '/timeline' } }), // 둘러보기만
      row({ session: 's4', visitor: 'D' }),
      mod('s4', { name: 'lucky_day', purpose: 'wed' }, 'D'),
      mod('s4', { name: 'naming', mode: 'find' }, 'D'),
      row({ session: 's4', visitor: 'D', event: 'share_app' }), // 앱 공유는 육아 일정 기능 아님
    ];
    const f = featureUsers(rows);
    expect(f.visitors).toBe(4);
    expect(Object.fromEntries(f.groups.map((g) => [g.id, [g.users, g.uses]]))).toEqual({ baby: [1, 1], luckyday: [1, 1], naming: [2, 2] });
    expect(f.groups.find((g) => g.id === 'naming')?.share).toBe(0.5);
    expect(f.multi).toBe(2); // A(육아+작명) · D(길일+작명)
    expect(f.none).toBe(2); // B는 공유 링크로 결과만 봄, C는 화면만 둘러봄 → 둘 다 '기능 안 씀'
  });
  it('B05-3 통합 기준 기록 — 모든 탭의 순방문자가 같고, 사용률은 전체 방문 중 그 기능 비율', () => {
    const vis = (m: 'baby' | 'luckyday' | 'naming') => summarize(unifiedView(FIX, m), actOf(APPS[m]));
    const all = summarize(FIX, actOf(APPS.baby)).visitors;
    expect(vis('baby').visitors).toBe(all);
    expect(vis('luckyday').visitors).toBe(all);
    expect(vis('naming').visitors).toBe(all);
    // 이용 흐름의 첫 단계 '방문'도 전체 기준
    expect(funnel(unifiedView(FIX, 'luckyday'), APPS.luckyday.funnel, actOf(APPS.luckyday))[0]).toEqual(['방문', 3]);
    // 길일 기록만 남기고 작명 기록은 섞이지 않는다
    expect(unifiedView(FIX, 'luckyday').some((r) => ['rec', 'find'].includes(r.event))).toBe(false);
  });
  it('B06 예시 데이터 — 투표·가이드·옛 제보/의견 이벤트 0건, KPI 안내에 가이드 0건', () => {
    const all = [...babyDemo('2026-11-01', '2026-11-30'), ...luckydayDemo('2026-11-01', '2026-11-30'), ...namingDemo('2026-11-01', '2026-11-30')];
    expect(all.length).toBeGreaterThan(100);
    expect(all.filter((r) => ['hanja_report', 'feedback', 'vote', 'guide'].includes(r.event))).toEqual([]);
    // module_use 기록의 이름·모드에 투표·가이드 없음(일정 id 'admin_kinder_guide' 같은 일반 데이터는 제외)
    expect(all.filter((r) => r.event === 'module_use' && /vote|guide/.test(`${r.meta?.name}:${r.meta?.mode ?? r.meta?.action ?? ''}`))).toEqual([]);
    const rows = babyDemo('2026-11-01', '2026-11-30');
    for (const k of APPS.baby.kpis) expect(k.note(rows)).not.toContain('가이드');
  });
  it('B07 CSV — BOM · 한국 시각 · 따옴표 이스케이프', () => {
    const csv = csvText('가치육아', [row({ created_at: '2026-12-10T15:30:00Z', event: 'check', meta: { t: 'a"b,c' } })], EVENT_LABEL);
    expect(csv.startsWith('\ufeff"앱","시각(한국)"')).toBe(true);
    const line = csv.split('\n')[1];
    expect(line).toContain('"2026-12-11 00:30:00"');
    expect(line).toContain('"일정 완료 체크"');
    expect(line).toContain('"{""t"":""a\\""b,c""}"');
    expect(mainSrc).toMatch(/csvText\(/);
  });
});

/* ================================================================== */
describe('C. 인박스', () => {
  const HANJA: HanjaRow[] = [
    ['玹', '현', '옥돌', 9, '金', 96, '옥돌', 1],
    ['賢', '현', '어질', 15, '金', 154, '어질', 1],
  ];
  let nid = 0;
  const rep = (r: Partial<ReportRow>): ReportRow => ({
    id: ++nid, created_at: '2026-12-10T01:00:00Z', eum: '', hanja: '', hun: '', src: 'find', forced: false, status: 'open', handled_at: null, ...r,
  });
  it('C01 reportGroups — 묶기·상태·정렬·원래 있음 숨김', () => {
    const db = new HanjaDb(HANJA, [{ date: '2026-11-14', chars: [['玹', '현', '옥돌']] }]);
    db.absorb([{ id: 1, created_at: '2026-12-01T00:00:00Z', ch: '珪', eum: '규', hun: '홀', strokes: 11, elem: '金', radical: 96, meaning: null, notice: true }]);
    const g = reportGroups(
      [
        rep({ eum: '윤', hanja: '昀', src: 'find', created_at: '2026-12-09T00:00:00Z' }),
        rep({ eum: '윤', hanja: '昀', hun: '햇빛', src: 'mine', created_at: '2026-12-12T00:00:00Z' }),
        rep({ eum: '아', hanja: '娥', created_at: '2026-12-13T00:00:00Z' }),
        rep({ eum: '규', hanja: '珪' }),
        rep({ eum: '현', hun: '옥돌' }),
        rep({ eum: '현', hun: '옥돌', forced: true, hanja: '' , src: 'rec'}),
        rep({ eum: '현', hanja: '賢' }),
        rep({ eum: '자', status: 'done' }),
        rep({ eum: '차', status: 'impossible' }),
      ],
      db
    );
    const by = Object.fromEntries(g.map((x) => [x.key, x]));
    expect(by['윤|昀']).toMatchObject({ n: 2, state: 'wait', hun: ['햇빛'], where: ['find', 'mine'], last: '2026-12-12T00:00:00Z' });
    expect(by['윤|昀'].ids).toHaveLength(2);
    expect(by['규|珪']).toMatchObject({ state: 'added', addedDate: '2026-12-01' });
    expect(by['현|'].force).toBe(true); // 같은 소리|한자 그룹에 force가 하나라도 있으면 대기
    expect(by['현|'].state).toBe('wait');
    expect(by['현|賢']).toBeUndefined(); // 원래 있던 글자
    expect(by['자|'].state).toBe('done');
    expect(by['차|'].state).toBe('reject');
    // 정렬: 대기 먼저 · 건수 내림 · 최근 먼저
    expect(g.map((x) => x.state)).toEqual(['wait', 'wait', 'wait', 'done', 'reject', 'added']);
    expect(g.slice(0, 3).map((x) => x.key)).toEqual(['윤|昀', '현|', '아|娥']);
    // force 없이 뜻이 같은 제보만 있으면 추가된 것으로 본다
    expect(reportGroups([rep({ eum: '현', hun: '옥돌 현' })], db)[0]).toMatchObject({ state: 'added', chars: '玹' });
  });
  it('C02 처리 상태 바꾸기 — 그룹 전체 id · PATCH · 되돌리기는 null', async () => {
    const t = new Date('2026-12-19T00:00:00Z');
    expect(reportStatusBody('done', t)).toEqual({ status: 'done', handled_at: '2026-12-19T00:00:00.000Z' });
    expect(reportStatusBody('impossible', t)).toEqual({ status: 'impossible', handled_at: '2026-12-19T00:00:00.000Z' });
    expect(reportStatusBody('open', t)).toEqual({ status: 'open', handled_at: null });
    const st = memStorage();
    st.setItem(SESSION_KEY, JSON.stringify({ access: 'A', refresh: 'R', exp: NOW + 10 ** 6, email: 'x' }));
    const { f, calls } = seqFetch([{ status: 204 }]);
    configureApi({ fetchImpl: f, storage: st, now: () => NOW });
    await updateReportStatus([3, 7, 9], 'done');
    expect(calls[0].url).toBe(`${SUPABASE_URL}/rest/v1/naming_reports?id=in.(3,7,9)`);
    expect(calls[0].init?.method).toBe('PATCH');
    expect(JSON.parse(String(calls[0].init?.body)).status).toBe('done');
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer A');
    await updateReportStatus([3], 'open');
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ status: 'open', handled_at: null });
  });
  it('C03 의견 목록 — 최신순 · 기기·탭 라벨 · NEW 3일 경계 · 화면에 넣을 때 이스케이프', () => {
    const now = Date.parse('2026-12-19T00:00:00Z');
    const fb = (id: number, created_at: string, tab: string, device: FeedbackRow['device'], msg = '좋아요'): FeedbackRow => ({ id, created_at, msg, tab, device });
    const list = feedbackList(
      [
        fb(1, '2026-12-16T00:00:00Z', 'rec', 'mobile'),
        fb(2, '2026-12-18T00:00:00Z', 'zzz', 'pc', '<img src=x onerror=alert(1)>'),
        fb(3, '2026-12-16T00:00:01Z', '', ''),
      ],
      now
    );
    expect(list.map((x) => x.id)).toEqual([2, 3, 1]);
    expect(list[0]).toMatchObject({ tab: 'zzz', device: 'PC', isNew: true });
    expect(list[2]).toMatchObject({ tab: '이름 추천', device: '휴대폰', isNew: false }); // 정확히 3일 전은 NEW 아님
    expect(list[1]).toMatchObject({ device: '—', isNew: true });
    expect(isNew('2026-12-16T00:00:00Z', now)).toBe(false);
    expect(mainSrc).toContain('esc(x.msg)');
    expect(mainSrc).toMatch(/const esc = /);
  });
  it('C04 오류 신호 — 종류·화면별 건수 · 최신순 · 다른 메타 무시 · 빈 상태 문구', () => {
    const e = errorSignals([
      row({ event: 'client_error', created_at: '2026-12-10T00:00:00Z', meta: { kind: 'chunk_load', route: '/naming', msg: 'secret' } }),
      row({ event: 'client_error', created_at: '2026-12-12T00:00:00Z', meta: { kind: 'chunk_load', route: '/lucky-day' } }),
      row({ event: 'client_error', created_at: '2026-12-11T00:00:00Z', meta: { kind: 'api_error', route: '/naming' } }),
      row({ event: 'check' }),
    ]);
    expect(e.total).toBe(3);
    expect(e.byKind).toEqual([['chunk_load', 2], ['api_error', 1]]);
    expect(e.byRoute).toEqual([['/naming', 2], ['/lucky-day', 1]]);
    expect(e.recent.map((x) => x.at)).toEqual(['2026-12-12T00:00:00Z', '2026-12-11T00:00:00Z', '2026-12-10T00:00:00Z']);
    expect(Object.keys(e.recent[0]).sort()).toEqual(['at', 'kind', 'route']);
    expect(errorSignals([]).total).toBe(0);
    expect(ERROR_EMPTY).toBe('앱 오류 이벤트는 아직 없어요');
  });
  it('C05 표가 없으면(404) 설정 안내 · 예시 모드에서는 쓰기 버튼 비활성', async () => {
    const st = memStorage();
    st.setItem(SESSION_KEY, JSON.stringify({ access: 'A', refresh: 'R', exp: NOW + 10 ** 6, email: 'x' }));
    configureApi({ fetchImpl: seqFetch([{ status: 404, body: {} }]).f, storage: st, now: () => NOW });
    await expect(sbFetch('naming_reports?select=*')).rejects.toBeInstanceOf(TableMissingError);
    expect(mainSrc).toContain("const SETUP_NEED = 'naming.sql 설정 필요'");
    expect(mainSrc).toMatch(/state\.demo \? ' disabled/);
  });
});

/* ================================================================== */
describe('D. 공지 · 운영', () => {
  const base: NoticeInput = { title: '점검 안내', body: '', modules: ['naming'], enabled: true, starts_at: null, ends_at: null };
  it('D01 공지 검증 — 제목·본문 길이 · 대상 · 기간', () => {
    expect(validateNotice({ ...base, title: '' })).toBe('제목을 1~80자로 적어 주세요');
    expect(validateNotice({ ...base, title: 'a'.repeat(81) })).toBe('제목을 1~80자로 적어 주세요');
    expect(validateNotice({ ...base, title: 'a'.repeat(80) })).toBeNull();
    expect(validateNotice({ ...base, body: 'b'.repeat(501) })).toBe('본문은 500자까지예요');
    expect(validateNotice({ ...base, body: 'b'.repeat(500) })).toBeNull();
    expect(validateNotice({ ...base, modules: [] })).toBe('대상 모듈을 하나 이상 골라 주세요');
    expect(validateNotice({ ...base, modules: ['baby', 'luckyday', 'naming'] })).toBeNull();
    expect(validateNotice({ ...base, modules: ['guide'] })).toBe('알 수 없는 대상 모듈이 있어요');
    expect(validateNotice({ ...base, starts_at: '2026-12-20T00:00:00Z', ends_at: '2026-12-19T00:00:00Z' })).toBe('시작이 종료보다 늦을 수 없어요');
    expect(validateNotice({ ...base, starts_at: '2026-12-19T00:00:00Z', ends_at: '2026-12-19T00:00:00Z' })).toBeNull();
    expect(noticeBody({ ...base, title: '  점검  ', modules: ['naming', 'baby'], starts_at: '' })).toEqual({
      title: '점검', body: '', enabled: true, modules: ['baby', 'naming'], starts_at: null, ends_at: null,
    });
  });
  describe('D02 app_notices 읽기·쓰기 경로', () => {
    let calls: { url: string; init?: RequestInit }[];
    beforeEach(() => {
      const st = memStorage();
      st.setItem(SESSION_KEY, JSON.stringify({ access: 'A', refresh: 'R', exp: NOW + 10 ** 6, email: 'x' }));
      const s = seqFetch(() => ({ status: 200, body: [] }));
      calls = s.calls;
      configureApi({ fetchImpl: s.f, storage: st, now: () => NOW });
    });
    it('GET · POST · PATCH ?id=eq. · DELETE ?id=eq.', async () => {
      await fetchNotices();
      const nb = noticeBody(base);
      await createNotice(nb);
      await updateNotice(5, { enabled: false });
      await deleteNotice(5);
      const R = `${SUPABASE_URL}/rest/v1/`;
      expect(calls.map((c) => [c.init?.method ?? 'GET', c.url.replace(R, '')])).toEqual([
        ['GET', 'app_notices?select=*&order=created_at.desc'],
        ['POST', 'app_notices'],
        ['PATCH', 'app_notices?id=eq.5'],
        ['DELETE', 'app_notices?id=eq.5'],
      ]);
      expect(Object.keys(JSON.parse(String(calls[1].init?.body))).sort()).toEqual(['body', 'enabled', 'ends_at', 'modules', 'starts_at', 'title']);
    });
    it('예시 모드는 쓰기 API를 부르지 않는다(정적)', () => {
      expect(mainSrc).toMatch(/if \(state\.demo\)[^\n]*(return|alert|예시)/);
    });
  });
  it('D03 DB 연결 확인 — 표 5개 · 200 정상 · 404 없음 · 403 권한 · 네트워크 오류', async () => {
    expect([...PROBE_TABLES]).toEqual(['baby_events', 'hanja_extra', 'naming_reports', 'naming_feedback', 'app_notices']);
    const st = memStorage();
    st.setItem(SESSION_KEY, JSON.stringify({ access: 'A', refresh: 'R', exp: NOW + 10 ** 6, email: 'x' }));
    const reply = (url: string): Reply => {
      if (url.includes('/hanja_extra')) return { status: 404, body: {} };
      if (url.includes('/naming_feedback')) return { status: 403, body: {} };
      if (url.includes('/app_notices')) return new TypeError('offline');
      return { status: 200, body: [] };
    };
    const { f, calls } = seqFetch(reply);
    configureApi({ fetchImpl: f, storage: st, now: () => NOW });
    expect(await probeTables()).toEqual({ baby_events: 'ok', hanja_extra: 'missing', naming_reports: 'ok', naming_feedback: 'forbidden', app_notices: 'error' });
    expect(calls.every((c) => c.url.includes('?select=id&limit=1'))).toBe(true);
    expect(calls.some((c) => /taekil_events|report_done|\/events\?/.test(c.url))).toBe(false);
  });
  it('D04 설정 안내 — naming.sql 원문 · 복사 버튼 · 세 SQL 파일 안내', () => {
    expect(mainSrc).toContain("import namingSql from '../../supabase/naming.sql?raw'");
    expect(mainSrc).toContain('data-copy-sql');
    for (const f of ['naming.sql', 'baby_events.sql', 'legacy_migrate.sql']) expect(mainSrc, f).toContain(f);
  });
  it('D05 테마 · 본인 기기 빼기 키', () => {
    expect(mainSrc).toContain("const THEME_KEY = 'gachi-admin-theme'");
    expect(mainSrc).toMatch(/t === 'system'\) localStorage\.removeItem\(THEME_KEY\)/);
    expect(mainSrc).toMatch(/OPT_OUT_KEY/);
    expect(rd('src/lib/storageKeys.ts')).toContain("'gachi-baby:no-track'");
  });
  it('D06 디자인 — 옛 색·글꼴 0 · 경기천년제목체 · 한자 사전은 관리자 번들에만', () => {
    expect(adminCss).not.toMatch(/#1d4ed8|#2563eb|#3b82f6|#1e3a8a|#c9a227|Noto Serif|Hahmlet|IBM Plex|DM Mono/i);
    expect(adminCss).toMatch(/@font-face[\s\S]*Gyeonggi Title/);
    const appFiles = walk('src').filter((p) => !p.startsWith('src/admin') && /\.(ts|tsx)$/.test(p));
    expect(appFiles.filter((p) => rd(p).includes('hanja-dict'))).toEqual([]);
  });
  it('D07 데이터 기준 숫자가 실제 데이터와 같다', async () => {
    expect(DATA_BASIS.events).toBe((eventsData as unknown[]).length);
    expect(DATA_BASIS.facts).toBe(Object.keys(JSON.parse(rd('data/facts.json')) as object).length);
    expect(CHARACTERS.length).toBe(DATA_BASIS.characters);
    expect((await loadCore()).length).toBe(DATA_BASIS.surnames);
    expect(DATA_BASIS.version).toBe('v10.7');
  });
});
