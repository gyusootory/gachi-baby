import { describe, expect, it, vi } from 'vitest';
import { EVENT_LABEL, SUPABASE_KEY, SUPABASE_URL } from '../src/lib/analytics';
import { deviceKind, fetchHanjaExtra, postNamingFeedback, postNamingReport, realService } from '../src/lib/naming/supabase';
import { REPORT_NEED, findExisting, validateReport, type HanjaLike } from '../src/lib/naming/reportInput';
import { addHintOff, parseHintOff, prefillGender, saveHintMode } from '../src/lib/naming/recUi';
import { ROUTE_META, applyRouteMeta, routeMeta } from '../src/lib/meta';
import { errorRoute, isChunkError, signalMeta } from '../src/lib/errorSignals';
import { moduleOf, pickNotice, type AppNotice } from '../src/lib/notices';
import { APP_DATA_PREFIXES, KEYS } from '../src/lib/storageKeys';
import * as logic from '../src/lib/naming/logic';
import { babyDemo } from '../src/admin/apps';

/**
 * v10.7 — 앱·데이터·P1 전수 케이스 (작업 지시서 §7-1 A~E)
 */

/** 저장소 파일 원문 — Vite의 import.meta.glob(?raw)로 한 번에 읽는다(테스트 환경에 Node 타입 없이) */
const RAW = {
  ...import.meta.glob(['../src/**/*.{ts,tsx,css,json}', '!../src/admin/vendor/**'], { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob(['../public/**/*.{html,js,css,json,xml,txt,webmanifest}'], { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob(['../supabase/*.sql', '../admin.html', '../index.html', '../firebase.json'], { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>;
const rd = (p: string) => {
  const v = RAW['../' + p];
  if (v === undefined) throw new Error('파일 없음: ' + p);
  return v;
};
const exists = (p: string) => ('../' + p) in RAW;
const list = (prefix: string) =>
  Object.keys(RAW)
    .map((k) => k.slice(3))
    .filter((k) => k.startsWith(prefix));
const SRC_FILES = list('src/');
const PUBLIC_TEXT = list('public/');
const SCAN = [...SRC_FILES, 'admin.html', 'index.html'];
const grepFiles = (files: string[], re: RegExp) => files.filter((f) => re.test(rd(f)));

const OLD_REF = 'xwlmclwozhhyoomhmwza';
const OLD_KEY = /sb_publishable_sdFWAH/;

/** 가짜 fetch — 부른 주소·옵션을 기록하고 정해 둔 응답을 돌려준다 */
function mockFetch(res: { status?: number; body?: unknown } | Error) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    if (res instanceof Error) throw res;
    const status = res.status ?? 200;
    return new Response(res.body === undefined ? null : JSON.stringify(res.body), { status });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const HTTPS = { protocol: 'https:', hostname: 'gachi-baby.web.app' };
const HTTP = { protocol: 'http:', hostname: 'gachi-baby.web.app' };

/* ================================================================== */
describe('A. DB 단일화 — Supabase 프로젝트 하나', () => {
  it('A01 옛 작명 저장소 연결 파일(remote.ts)이 없다', () => {
    expect(exists('src/lib/naming/remote.ts')).toBe(false);
    expect(exists('src/lib/naming/supabase.ts')).toBe(true);
  });
  it('A02 src·admin.html·index.html·public에 옛 프로젝트 주소·키 0건', () => {
    expect(grepFiles([...SCAN, ...PUBLIC_TEXT], new RegExp(OLD_REF))).toEqual([]);
    expect(grepFiles([...SCAN, ...PUBLIC_TEXT], OLD_KEY)).toEqual([]);
  });
  it('A03 supabase.co 주소는 analytics.ts 한 곳 · 메인 프로젝트 · 비밀 키 0건', () => {
    expect(grepFiles(SRC_FILES, /supabase\.co/)).toEqual(['src/lib/analytics.ts']);
    expect(SUPABASE_URL).toBe('https://hpwcvfscxeuupkhgzxke.supabase.co');
    expect(SUPABASE_KEY.startsWith('sb_publishable_')).toBe(true);
    expect(grepFiles([...SCAN, ...PUBLIC_TEXT], /service_role|sb_secret_/)).toEqual([]);
  });
  it('A04 naming.sql — 표 4개 · 보안 규칙 · 관리자 이메일은 자리표시자', () => {
    const sql = rd('supabase/naming.sql');
    for (const t of ['hanja_extra', 'naming_reports', 'naming_feedback', 'app_notices'])
      expect(sql, t).toContain(`create table if not exists public.${t}`);
    expect(sql.match(/enable row level security/g)?.length).toBe(4);
    expect(sql).toMatch(/naming_reports anon insert[\s\S]*?with check \(status = 'open' and handled_at is null\)/);
    expect(sql).toContain('naming_feedback anon insert');
    expect(sql).toContain('hanja_extra public read');
    expect(sql).toContain('app_notices public read');
    expect(sql).toMatch(/\bgrant\b/);
    expect(sql).toContain('radical smallint');
    expect(sql).not.toMatch(/create table[^;]*report_done/);
    // 공개 저장소라 실제 관리자 이메일 대신 자리표시자 — SQL Editor에서 바꿔 실행
    expect(sql).toContain('admin@example.com');
    expect(sql).not.toMatch(/@gmail\.com/);
  });
  it('A05 legacy_migrate.sql — 추가 한자 · 처리 기록 이관 쿼리 · 확인 쿼리 · 키 없음', () => {
    const sql = rd('supabase/legacy_migrate.sql');
    expect(sql).toMatch(/insert into public\.hanja_extra/i);
    expect(sql).toContain('report_done');
    expect(sql).toMatch(/naming_reports/);
    expect(sql).toMatch(/done|impossible/);
    expect(sql).toMatch(/확인/);
    expect(sql).not.toMatch(/sb_publishable_|sb_secret_|service_role|@gmail\.com/);
  });
  it('A06 realService — https 실서비스만 true', () => {
    expect(realService(HTTPS)).toBe(true);
    expect(realService(HTTP)).toBe(false);
    expect(realService({ protocol: 'https:', hostname: 'localhost' })).toBe(false);
    expect(realService({ protocol: 'https:', hostname: 'abc.claude.ai' })).toBe(false);
    expect(realService({ protocol: 'https:', hostname: 'x.anthropic.com' })).toBe(false);
    expect(realService(undefined)).toBe(false);
  });
  it('A07 fetchHanjaExtra — 메인 프로젝트 · 공개 키 · 오래된 순', async () => {
    const rows = [{ ch: '珪', eum: '규', hun: '홀', strokes: 11, elem: '金', radical: 96, meaning: null, notice: true, created_at: '2026-12-01' }];
    const { f, calls } = mockFetch({ body: rows });
    expect(await fetchHanjaExtra({ fetchImpl: f, loc: HTTPS })).toEqual(rows);
    const u = new URL(calls[0].url);
    expect(u.host).toBe('hpwcvfscxeuupkhgzxke.supabase.co');
    expect(u.pathname).toBe('/rest/v1/hanja_extra');
    expect(u.searchParams.get('order')).toBe('created_at.asc');
    expect((calls[0].init?.headers as Record<string, string>).apikey).toBe(SUPABASE_KEY);
  });
  it('A08 fetchHanjaExtra — 비배열·404·500·네트워크 오류 → null, 비https → 호출 0', async () => {
    expect(await fetchHanjaExtra({ fetchImpl: mockFetch({ body: { a: 1 } }).f, loc: HTTPS })).toBeNull();
    expect(await fetchHanjaExtra({ fetchImpl: mockFetch({ status: 404, body: {} }).f, loc: HTTPS })).toBeNull();
    expect(await fetchHanjaExtra({ fetchImpl: mockFetch({ status: 500, body: {} }).f, loc: HTTPS })).toBeNull();
    expect(await fetchHanjaExtra({ fetchImpl: mockFetch(new TypeError('offline')).f, loc: HTTPS })).toBeNull();
    const m = mockFetch({ body: [] });
    expect(await fetchHanjaExtra({ fetchImpl: m.f, loc: HTTP })).toBeNull();
    expect(m.calls.length).toBe(0);
  });
  it('A09 postNamingReport — 본문 키 5개뿐 · 성공 true · 실패 false · 비https 호출 0', async () => {
    const ok = mockFetch({ status: 201 });
    expect(await postNamingReport({ eum: '가', hanja: '䪼', hun: '뜻', src: 'find', forced: true }, { fetchImpl: ok.f, loc: HTTPS })).toBe(true);
    const c = ok.calls[0];
    expect(new URL(c.url).pathname).toBe('/rest/v1/naming_reports');
    expect(c.init?.method).toBe('POST');
    const body = JSON.parse(String(c.init?.body));
    expect(Object.keys(body)).toEqual(['eum', 'hanja', 'hun', 'src', 'forced']);
    expect(body).toEqual({ eum: '가', hanja: '䪼', hun: '뜻', src: 'find', forced: true });
    expect(await postNamingReport({ eum: '가', hanja: '', hun: '', src: 'find' }, { fetchImpl: mockFetch({ status: 500 }).f, loc: HTTPS })).toBe(false);
    expect(await postNamingReport({ eum: '가', hanja: '', hun: '', src: 'find' }, { fetchImpl: mockFetch(new TypeError('x')).f, loc: HTTPS })).toBe(false);
    const no = mockFetch({ status: 201 });
    expect(await postNamingReport({ eum: '가', hanja: '', hun: '', src: 'find' }, { fetchImpl: no.f, loc: HTTP })).toBe(false);
    expect(no.calls.length).toBe(0);
  });
  it('A10 postNamingFeedback — 본문 키 3개 · 600자 → 500자 · 기기 mobile|pc', async () => {
    const ok = mockFetch({ status: 201 });
    expect(await postNamingFeedback({ msg: 'ㄱ'.repeat(600), tab: 'rec', device: 'mobile' }, { fetchImpl: ok.f, loc: HTTPS })).toBe(true);
    const body = JSON.parse(String(ok.calls[0].init?.body));
    expect(Object.keys(body)).toEqual(['msg', 'tab', 'device']);
    expect(body.msg.length).toBe(500);
    expect(body.device).toBe('mobile');
    expect(new URL(ok.calls[0].url).pathname).toBe('/rest/v1/naming_feedback');
    const pc = mockFetch({ status: 201 });
    await postNamingFeedback({ msg: '좋아요', tab: 'find', device: 'pc' }, { fetchImpl: pc.f, loc: HTTPS });
    expect(JSON.parse(String(pc.calls[0].init?.body)).device).toBe('pc');
    expect(await postNamingFeedback({ msg: '좋아요', tab: 'find', device: 'pc' }, { fetchImpl: mockFetch({ status: 500 }).f, loc: HTTPS })).toBe(false);
  });
  it('A11 앱은 추가 한자를 메인 DB에서 읽고, 옛 메시지 이벤트는 없다', () => {
    const idx = rd('src/lib/naming/index.ts');
    expect(idx).toContain('fetchHanjaExtra');
    expect(idx).not.toMatch(/from '\.\/remote'/);
    expect(grepFiles(SRC_FILES, /sendMessage/)).toEqual([]);
    expect('hanja_report' in EVENT_LABEL).toBe(false);
    expect('feedback' in EVENT_LABEL).toBe(false);
    expect(EVENT_LABEL.client_error).toBe('오류 신호');
  });
});

/* ================================================================== */
describe('B. 가족 투표 완전 제거', () => {
  const BANNED = [
    'voteLink', 'VOTE_BASE', '가족 투표', '투표 링크', '투표 후보', '내가 만든 투표', 'nm-votebar', 'nm-mypolls', 'nm-pick',
    'naming-polls', 'naming-voted-', 'makeVote', 'addPoll', '?vote=',
  ];
  it('B01 src(vendor 제외)·admin.html·index.html에 금지 문자열 0건', () => {
    for (const w of BANNED) expect(grepFiles(SCAN, new RegExp(w.replace(/[?.]/g, '\\$&'))), w).toEqual([]);
    expect(grepFiles(SCAN, /\bPoll\b|\bpolls\b/)).toEqual([]);
  });
  it('B02 작명 기능 안에서 옛 작명 사이트로 가는 주소 0건', () => {
    const naming = SRC_FILES.filter((f) => /naming/i.test(f) && !f.startsWith('src/admin'));
    expect(grepFiles(naming, /gachi-naming\.web\.app/)).toEqual([]);
  });
  it('B03 logic export · 저장 키 · 접두사', () => {
    expect('voteLink' in logic).toBe(false);
    expect('VOTE_BASE' in logic).toBe(false);
    expect('namingPolls' in KEYS).toBe(false);
    expect([...APP_DATA_PREFIXES]).toEqual(['gachi-baby:prep:']);
    expect(KEYS.namingSaveHintOff).toBe('gachi-baby:naming-savehint-off');
  });
  it('B04 저장 훅은 saved/toggle/remove/has만 돌려준다', () => {
    const s = rd('src/components/naming/saved.ts');
    expect(s).not.toMatch(/POLL_KEY|addPoll|polls/);
    expect(s).toMatch(/return \{ saved, toggle, remove, has: /);
  });
  it('B05 저장 탭 · 추천 탭 문구', () => {
    const st = rd('src/components/naming/SavedTab.tsx');
    for (const w of ['공유', '이름 복사', '삭제']) expect(st, w).toContain(w);
    expect(st).not.toMatch(/nm-pick|vote/);
    const rec = rd('src/components/naming/RecTab.tsx');
    expect(rec).toContain('저장한 이름 보기 ›');
    expect(rec).not.toContain('가족 투표');
  });
  it('B06 작명 안내 FAQ — 저장까지 무료 · 투표 문항 없음 · 문항 3개', () => {
    const g = rd('src/components/naming/NamingGuide.tsx');
    expect(g).toMatch(/정말 무료인가요\?[\s\S]*?저장까지/);
    expect(g).not.toContain('투표');
    expect(g).not.toContain('가족 투표는 어떻게 하나요?');
    expect(g.match(/className="hq"/g)?.length).toBe(3);
  });
});

/* ================================================================== */
describe('C. 없는 한자 제보 · 의견', () => {
  const extras = rd('src/components/naming/NamingExtras.tsx');
  it('C01 제보·의견은 전용 표로 — 옛 검증 문구 없음 · 실패 문구 있음', () => {
    expect(extras).not.toContain('sendMessage');
    expect(extras).toContain('postNamingReport');
    expect(extras).toContain('postNamingFeedback');
    expect(extras).not.toContain('한글 음을 한 글자로 적어 주세요');
    expect(extras).not.toContain('한자나 뜻 중 하나는 적어 주세요');
    expect(rd('src/lib/naming/reportInput.ts')).toContain('소리(음)나 한자 중 하나는 입력해 주세요');
    expect(extras).toContain('제보를 보내지 못했어요');
    expect(REPORT_NEED).toBe('소리(음)나 한자 중 하나는 입력해 주세요');
  });
  it('C02 ① 음만 → 통과', () => {
    expect(validateReport('가', '', '')).toEqual({ ok: true, value: { eum: '가', hanja: '', hun: '' } });
  });
  it('C03 ② 한자만(음 빈칸) → 통과 — v10.6 버그 수정', () => {
    expect(validateReport('', '䪼', '')).toEqual({ ok: true, value: { eum: '', hanja: '䪼', hun: '' } });
  });
  it('C04 ③ 음+한자 → 통과', () => {
    expect(validateReport('가', '䪼', '').ok).toBe(true);
  });
  it('C05 ④ 둘 다 빈칸 → 오류', () => {
    const r = validateReport('', '', '뜻만');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toBe(REPORT_NEED);
  });
  it('C06 ⑤ 한글이 아닌 음 + 한자 빈칸 → 오류', () => {
    const r = validateReport('ab', '', '');
    expect(r.ok).toBe(false);
    expect(r.value.eum).toBe('');
  });
  it('C07 ⑥ 음+한자칸에 영문 → 한자는 빈 값으로 정리, 음이 있으니 통과', () => {
    expect(validateReport('가', 'abc', '')).toEqual({ ok: true, value: { eum: '가', hanja: '', hun: '' } });
    expect(validateReport('가', 'a䪼b珪玹', '').value.hanja).toBe('䪼珪');
  });
  it('C08 ⑦ 뜻 20자 → 12자, 앞뒤 공백 정리', () => {
    expect(validateReport('가', '', '  ' + '가'.repeat(20)).value.hun).toBe('가'.repeat(12));
    expect(validateReport(' 가 ', '', '').value.eum).toBe('가');
  });
  it('C09 ⑧ force(그래도 제보하기) 값은 그대로 전송', async () => {
    const m = mockFetch({ status: 201 });
    await postNamingReport({ eum: '현', hanja: '', hun: '옥돌', src: 'find', forced: true }, { fetchImpl: m.f, loc: HTTPS });
    expect(JSON.parse(String(m.calls[0].init?.body)).forced).toBe(true);
    const n = mockFetch({ status: 201 });
    await postNamingReport({ eum: '현', hanja: '', hun: '', src: 'find' }, { fetchImpl: n.f, loc: HTTPS });
    expect(JSON.parse(String(n.calls[0].init?.body)).forced).toBe(false);
  });
  describe('C10 이미 있는 한자 판정', () => {
    const H: HanjaLike[] = [
      { ch: '玹', eum: '현', hun: '옥돌', strokes: 9 },
      { ch: '賢', eum: '현', hun: '어질', strokes: 15 },
    ];
    const byChar = (c: string) => H.find((h) => h.ch === c);
    const cand = (e: string) => H.filter((h) => h.eum === e);
    it('한자를 적었고 앱에 있음 → 목록, 그래도 제보 버튼 없음', () => {
      const r = findExisting({ eum: '현', hanja: '玹', hun: '' }, byChar, cand);
      expect(r.found.map((h) => h.ch)).toEqual(['玹']);
      expect(r.canForce).toBe(false);
    });
    it('한자 없이 음+뜻이 같은 한자 → 목록 + 그래도 제보하기', () => {
      for (const hun of ['옥돌', '옥돌 현', '옥 돌']) {
        const r = findExisting({ eum: '현', hanja: '', hun }, byChar, cand);
        expect(r.found.map((h) => h.ch), hun).toEqual(['玹']);
        expect(r.canForce).toBe(true);
      }
      expect(extras).toContain('찾는 글자가 아니에요 · 그래도 제보하기');
    });
    it('없음 → 바로 제출(목록 비어 있음)', () => {
      expect(findExisting({ eum: '현', hanja: '', hun: '검을' }, byChar, cand).found).toEqual([]);
      expect(findExisting({ eum: '현', hanja: '䪼', hun: '' }, byChar, cand).found).toEqual([]);
      expect(findExisting({ eum: '현', hanja: '', hun: '' }, byChar, cand).found).toEqual([]);
    });
  });
  it('C11 의견 기기 판정 — 터치·모바일 UA → mobile, 데스크톱 → pc', () => {
    expect(deviceKind(true, 'Mozilla/5.0 (Windows NT 10.0)')).toBe('mobile');
    expect(deviceKind(false, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('mobile');
    expect(deviceKind(false, 'Mozilla/5.0 (Linux; Android 14) Mobile')).toBe('mobile');
    expect(deviceKind(false, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)')).toBe('pc');
  });
  it('C12 EVENT_LABEL 키 목록 정확히', () => {
    expect(Object.keys(EVENT_LABEL).sort()).toEqual(
      [
        'visit', 'page', 'onboard_done', 'child_add', 'check', 'uncheck', 'event_open', 'growth_open', 'child_edit_open',
        'summary_open', 'calendar_add', 'share_app', 'event_share', 'widget_open', 'install', 'module_use', 'client_error',
      ].sort()
    );
  });
});

/* ================================================================== */
describe('D. P1 — 캐시 · 추천 탭 · 성별 · 가이드 잔재 · SEO · SW', () => {
  it('D01 firebase.json — /naming·/lucky-day 캐시 금지, /admin noindex·no-store 유지', () => {
    const fb = JSON.parse(rd('firebase.json')) as { hosting: { headers: { source: string; headers: { key: string; value: string }[] }[] } };
    const hdr = (src: string, key: string) => fb.hosting.headers.find((h) => h.source === src)?.headers.find((x) => x.key === key)?.value;
    for (const s of ['/naming', '/lucky-day']) expect(hdr(s, 'Cache-Control'), s).toBe('no-cache, no-store, must-revalidate');
    for (const s of ['/admin', '/admin.html']) {
      expect(hdr(s, 'Cache-Control'), s).toMatch(/no-store/);
      expect(hdr(s, 'X-Robots-Tag'), s).toMatch(/noindex/);
    }
  });
  it('D02 추천 탭 — 초기화 버튼 · 토스트 · 저장한 이름 보기', () => {
    const rec = rd('src/components/naming/RecTab.tsx');
    expect(rec).toContain('초기화');
    expect(rec).toContain('입력값을 초기화했어요');
    expect(rec).toContain('저장한 이름 보기 ›');
    expect(rec).toContain('KEYS.namingSaveHintOff');
  });
  it('D03 saveHint 모드 — 저장 개수와 닫은 모드가 서로 독립', () => {
    expect(saveHintMode(0, null)).toBe('save');
    expect(saveHintMode(0, 'save')).toBeNull();
    expect(saveHintMode(2, null)).toBe('saved');
    expect(saveHintMode(2, 'saved')).toBeNull();
    expect(saveHintMode(2, 'save')).toBe('saved'); // 저장 전 안내를 닫았어도 저장 후 안내는 보인다
    // 0개에서 닫고 → 2개로 바뀌면 다른 모드라 다시 보인다
    const off = addHintOff(null, 'save');
    expect(saveHintMode(0, off)).toBeNull();
    expect(saveHintMode(2, off)).toBe('saved');
    expect(parseHintOff(addHintOff(off, 'saved')).sort()).toEqual(['save', 'saved']);
    expect(parseHintOff('junk, saved')).toEqual(['saved']);
  });
  it('D04 상세 감명 보기/접기 라벨 전환', () => {
    const nc = rd('src/components/naming/NameCard.tsx');
    expect(nc).toContain('상세 감명 보기');
    expect(nc).toContain('상세 감명 접기');
    expect(nc).toMatch(/onToggle/);
  });
  it('D05 성별 프리필 — 아직 몰라요는 무관(U)', () => {
    expect(prefillGender('girl')).toBe('F');
    expect(prefillGender('boy')).toBe('M');
    expect(prefillGender('unknown')).toBe('U');
    expect(prefillGender(undefined)).toBe('U');
    expect(prefillGender(null)).toBe('U');
    expect(rd('src/pages/Naming.tsx')).toMatch(/prefillGender\(child\?\.gender\)/);
  });
  it('D06 가이드 잔재 0건 · 데모 기록에 가이드·투표 없음', () => {
    expect(grepFiles(SCAN, /guide-cache|naming-voted-|'\/guide'|guide:read|길일·작명·가이드|육아 가이드 · 글 읽기/)).toEqual([]);
    const stats = rd('src/admin/stats.ts');
    expect(stats).not.toMatch(/name: 'guide'|mode: 'vote'|'vote'/);
    const demo = babyDemo('2026-11-01', '2026-11-30').filter((r) => r.event === 'module_use');
    expect(demo.length).toBeGreaterThan(0);
    expect(demo.some((r) => /guide|vote/.test(JSON.stringify(r.meta)))).toBe(false);
  });
  it('D07 routeMeta — 7개 경로 제목·설명 · 택일 0 · canonical 정리', () => {
    const paths = ['/', '/home', '/timeline', '/calendar', '/settings', '/lucky-day', '/naming'];
    expect(Object.keys(ROUTE_META).sort()).toEqual([...paths].sort());
    for (const p of paths) {
      const m = routeMeta(p);
      expect(m.title.length, p).toBeGreaterThan(5);
      expect(m.description.length, p).toBeGreaterThan(20);
      // v10.7.4: 루트 설명만 검색 키워드로 '길일찾기(택일)'을 괄호로 함께 적는다 — 제목·다른 화면은 여전히 0
      expect(m.title, p).not.toContain('택일');
      expect(m.description.replace('길일찾기(택일)', '길일찾기'), p).not.toContain('택일');
      expect(m.canonical).toBe('https://gachi-baby.web.app' + p);
    }
    expect(routeMeta('/naming/').canonical).toBe('https://gachi-baby.web.app/naming');
    expect(routeMeta('/naming?utm_source=share').canonical).toBe('https://gachi-baby.web.app/naming');
    expect(routeMeta('/lucky-day?r=abc').canonical).toBe('https://gachi-baby.web.app/lucky-day');
    expect(routeMeta('/about').title).toBe(ROUTE_META['/settings'].title);
    expect(routeMeta('/unknown')).toMatchObject({ title: ROUTE_META['/'].title, canonical: 'https://gachi-baby.web.app/' });
  });
  it('D08 applyRouteMeta — 제목·설명·canonical·og·twitter를 바꾼다', () => {
    const attrs = new Map<string, Record<string, string>>();
    const el = (sel: string) => {
      if (!attrs.has(sel)) attrs.set(sel, {});
      const a = attrs.get(sel)!;
      return { setAttribute: (k: string, v: string) => void (a[k] = v), getAttribute: (k: string) => a[k] ?? null };
    };
    const doc = { title: '', querySelector: (sel: string) => el(sel) } as unknown as Document;
    applyRouteMeta('/naming', doc);
    const m = routeMeta('/naming');
    expect(doc.title).toBe(m.title);
    expect(attrs.get('meta[name="description"]')?.content).toBe(m.description);
    expect(attrs.get('link[rel="canonical"]')?.href).toBe('https://gachi-baby.web.app/naming');
    expect(attrs.get('meta[property="og:url"]')?.content).toBe('https://gachi-baby.web.app/naming');
    expect(attrs.get('meta[property="og:title"]')?.content).toBe(m.title);
    expect(rd('src/App.tsx')).toContain('applyRouteMeta(location.pathname)');
    // 정적 index.html의 대표 주소는 그대로(검색 엔진 첫 수집용)
    expect(rd('index.html')).toContain('<link rel="canonical" href="https://gachi-baby.web.app/"');
  });
  it('D09 서비스워커 캐시 키 v10.7 · /admin 예외 유지', () => {
    const sw = rd('public/sw.js');
    expect(sw).toContain("const CACHE = 'gachi-baby-v10.7.10-2026-12-24';");
    expect(sw).toMatch(/\/admin/);
  });
  it('D10 오류 신호 — 개인정보 없이 {kind, route}만 · 10분에 한 번', () => {
    expect(errorRoute('/naming?x=1')).toBe('/naming');
    expect(errorRoute('/naming/')).toBe('/naming');
    expect(errorRoute('/some/where')).toBe('other');
    expect(isChunkError('Failed to fetch dynamically imported module')).toBe(true);
    expect(isChunkError('boom')).toBe(false);
    const t = 1_900_000_000_000;
    expect(signalMeta('api_error', '/lucky-day', t)).toEqual({ kind: 'api_error', route: '/lucky-day' });
    expect(signalMeta('api_error', '/lucky-day', t + 60_000)).toBeNull();
    expect(signalMeta('api_error', '/lucky-day', t + 10 * 60_000 + 1)).toEqual({ kind: 'api_error', route: '/lucky-day' });
    expect(signalMeta('unhandled', '/lucky-day', t + 60_000)).not.toBeNull(); // 종류가 다르면 따로
    expect(rd('src/lib/errorSignals.ts')).toMatch(/track\('client_error', \{ kind[^}]*route[^}]*\}\)|track\('client_error', m\)/);
  });
  it('D11 앱 공지 — 화면별 모듈 · 기간 · 닫은 공지 숨김', () => {
    expect(moduleOf('/naming')).toBe('naming');
    expect(moduleOf('/lucky-day')).toBe('luckyday');
    for (const p of ['/home', '/timeline', '/calendar', '/settings']) expect(moduleOf(p)).toBe('baby');
    expect(moduleOf('/onboarding')).toBeNull();
    const now = Date.parse('2026-12-19T03:00:00Z');
    const n = (o: Partial<AppNotice>): AppNotice => ({
      id: 1, title: '점검', body: '', enabled: true, modules: ['naming'], starts_at: null, ends_at: null, created_at: '2026-12-19T00:00:00Z', ...o,
    });
    expect(pickNotice([n({})], '/naming', now)?.id).toBe(1);
    expect(pickNotice([n({})], '/lucky-day', now)).toBeNull();
    expect(pickNotice([n({ enabled: false })], '/naming', now)).toBeNull();
    expect(pickNotice([n({ starts_at: '2026-12-20T00:00:00Z' })], '/naming', now)).toBeNull();
    expect(pickNotice([n({ ends_at: '2026-12-18T00:00:00Z' })], '/naming', now)).toBeNull();
    expect(pickNotice([n({})], '/naming', now, [1])).toBeNull();
  });
});

/* ================================================================== */
describe('E. 회귀 · 경계', () => {
  it('E01 공유 링크 공개 진입 코드 유지(프로필 없이 열림)', () => {
    const app = rd('src/App.tsx');
    expect(app).toContain('function PublicModule');
    expect(app.match(/<PublicModule>/g)?.length).toBe(2);
  });
  it('E02 하단 탭 4개 · /guide 없음 · /about → 설정', () => {
    const app = rd('src/App.tsx');
    expect(app).not.toMatch(/path="\/guide"/);
    expect(app).toMatch(/path="\/about"[^>]*Navigate[^>]*\/settings/);
  });
  it('E03 앱 화면 소스에 택일 0건(가치택일 엔진 설명 주석 제외)', () => {
    const screens = SRC_FILES.filter((f) => /^src\/(pages|components)\//.test(f));
    expect(screens.filter((f) => rd(f).replace(/가치택일/g, '').includes('택일'))).toEqual([]);
  });
});
