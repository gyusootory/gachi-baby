import { describe, expect, it } from 'vitest';
import { APPS, MODULE_LABEL, MODULE_ORDER, actOf, babyDemo, luckydayDemo, moduleKey, moduleView, namingDemo } from '../src/admin/apps';
import { MAIN_PROJECT, SESSION_KEY, TABS } from '../src/admin/auth';
import { reportGroups, type ReportRow } from '../src/admin/inbox';
import { HanjaDb, makeDict, firstHanja, type HanjaRow } from '../src/admin/naming';
import { durationText, funnel, inRange, referrerGroups, sessionGroups, summarize, type StatRow } from '../src/admin/stats';
import adminHtml from '../admin.html?raw';
import mainSrc from '../src/admin/main.ts?raw';
import appsSrc from '../src/admin/apps.ts?raw';
import namingSrc from '../src/admin/naming.ts?raw';
import dictSrc from '../src/admin/vendor/hanja-dict.js?raw';

/**
 * v10.3 · 가치 통합 관리자 — 가치육아 · 가치택일 · 가치작명소를 한 화면에서
 */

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

describe('v10.3 → v10.7 · 통합 관리자 구조(DB 하나 · 탭 6개)', () => {
  it('모듈 3개를 같은 틀로 — 모두 메인 DB의 baby_events 한 곳에서 읽는다', () => {
    expect(MODULE_ORDER).toEqual(['baby', 'luckyday', 'naming']);
    for (const id of MODULE_ORDER) expect(APPS[id].id).toBe(id);
    expect(MAIN_PROJECT.url).toBe('https://hpwcvfscxeuupkhgzxke.supabase.co');
    expect(SESSION_KEY).toBe('gachi-admin-session');
    for (const id of TABS) expect(adminHtml).toContain(`data-tab="${id}"`);
    expect(adminHtml).toContain('가치 통합 관리자');
    expect(appsSrc).not.toMatch(/PROJECTS|taekil_events|xwlmclwozhhyoomhmwza/);
  });
  it('저장소 키는 공개 키만 — 비밀 키·관리자 이메일은 코드에 없다', () => {
    expect(MAIN_PROJECT.key.startsWith('sb_publishable_')).toBe(true);
    expect(MAIN_PROJECT.url).toMatch(/^https:\/\/[a-z0-9]+\.supabase\.co$/);
    for (const src of [adminHtml, mainSrc, appsSrc, namingSrc]) {
      expect(src).not.toMatch(/sb_secret_|service_role/);
      expect(src).not.toMatch(/[\w.+-]+@gmail\.com/);
    }
  });
  it('세 모듈 모두 공통 카드(요약·추이·기능·유입·흐름·기기·시간대·요일·최근 기록·CSV)를 쓴다', () => {
    for (const id of ['kpis', 'trendChart', 'features', 'refs', 'funnel', 'devices', 'hourChart', 'weekChart', 'recent', 'csv'])
      expect(adminHtml).toContain(`id="${id}"`);
    for (const [app, ids] of Object.entries({
      baby: ['pages', 'modules', 'topChecked', 'stages'],
      luckyday: ['byCat', 'cond'],
      naming: ['tabs'],
    }))
      for (const id of ids) expect(adminHtml, `${app}:${id}`).toMatch(new RegExp(`data-only="${app}"[\\s\\S]*?id="${id}"`));
    // 제보·의견은 인박스 탭으로 옮겼다
    expect(adminHtml).toMatch(/id="pInbox"[\s\S]*id="reports"[\s\S]*id="fbList"/);
    for (const gone of ['id="depth"', 'id="mineStat"', 'id="topNames"', 'id="appSeg"', 'id="nmLogin"']) expect(adminHtml).not.toContain(gone);
  });
  it('각 모듈의 예시 데이터가 같은 계산으로 그려진다', () => {
    const DEMO = { baby: babyDemo, luckyday: luckydayDemo, naming: namingDemo };
    const all = babyDemo('2026-11-01', '2026-11-30');
    for (const id of MODULE_ORDER) {
      const a = APPS[id];
      expect(DEMO[id]('2026-11-01', '2026-11-30').length, id).toBeGreaterThan(0);
      const rows = inRange(moduleView(all, id), '2026-11-15', '2026-11-30');
      const s = summarize(rows, actOf(a));
      expect(s.visitors, id).toBeGreaterThan(5);
      expect(s.activeRate, id).toBeGreaterThan(0);
      for (const k of a.kpis) expect(Number.isFinite(k.value(rows)), `${id}:${k.label}`).toBe(true);
      const f = funnel(rows, a.funnel, actOf(a));
      expect(f[0][0]).toBe('방문');
      expect(f.length).toBe(a.funnel.length + 1);
      for (let i = 1; i < f.length; i++) expect(f[i][1]).toBeLessThanOrEqual(f[0][1]);
    }
  });
  it('길일찾기 이용 흐름은 조회 → 저장 → 가족 공유 (가치육아 안의 module_use 기록에서)', () => {
    const lucky = (session: string, action: string | undefined, visitor = 'a') =>
      row({ session, visitor, event: 'module_use', meta: { name: 'lucky_day', purpose: 'wed', ...(action ? { action } : {}) } });
    const rows = [
      row({ session: 's1' }),
      lucky('s1', undefined),
      lucky('s1', 'save'),
      row({ session: 's2', visitor: 'b' }),
      lucky('s2', 'shared_open', 'b'),
      row({ session: 's3', visitor: 'c' }), // 길일찾기를 안 쓴 방문은 빠진다
    ];
    const view = moduleView(rows, 'luckyday');
    expect(funnel(view, APPS.luckyday.funnel, actOf(APPS.luckyday))).toEqual([
      ['방문', 2],
      ['길일 조회', 1],
      ['날짜 저장', 1],
      ['가족 공유', 0],
    ]);
    // 공유 링크로 들어온 것만으로는 기능 사용이 아니다
    expect(summarize(view, actOf(APPS.luckyday)).activeRate).toBe(0.5);
    expect(APPS.luckyday.info(view.find((r) => r.event === 'search')!)).toBe('결혼');
  });
  it('작명의 화면 이동·오류 신호는 기능 사용으로 치지 않는다', () => {
    const act = actOf(APPS.naming);
    expect(act('page')).toBe(false);
    expect(act('client_error')).toBe(false);
    expect(act('rec')).toBe(true);
  });
  it('가치육아 안의 길일·작명 사용을 나눠 센다 (가족 투표·가이드 없음)', () => {
    expect(moduleKey({ name: 'lucky_day', purpose: 'birth' })).toBe('길일찾기 · 출산');
    expect(moduleKey({ name: 'naming', mode: 'rec' })).toBe('작명 · 이름 추천');
    expect(moduleKey({ name: 'naming', mode: 'save' })).toBe('작명 · 이름 저장');
    expect(moduleKey({ name: 'naming', mode: 'share_app' })).toBe('작명 · 앱 공유');
    expect(Object.keys(MODULE_LABEL).some((k) => k.includes('vote') || k.startsWith('guide'))).toBe(false);
  });
});

describe('v10.3 · 유입 경로 · 최근 이용 기록', () => {
  it('가치택일의 utm: 표기와 가치작명소의 공유 링크를 알아본다', () => {
    const g = referrerGroups([row({ referrer: 'utm:instagram' }), row({ referrer: 'share', session: 'x' }), row({ referrer: 'search.naver.com', session: 'y' })], true);
    expect(g.find((x) => x.name === '📌 홍보 링크')?.details[0].text).toBe('인스타그램');
    expect(g.find((x) => x.name === '앱에서 보낸 공유 링크')?.n).toBe(1);
    expect(g.find((x) => x.name === '네이버 통합검색_PC')?.details[0].text).toContain('사이트 이름만');
  });
  it('세션별로 묶고 최근 끝난 순서 · 재방문 횟수 · 머문 시간', () => {
    const rows = [
      row({ session: 's1', created_at: '2026-12-10T01:00:00Z', meta: { new_visitor: true } }),
      row({ session: 's1', created_at: '2026-12-10T01:03:20Z', event: 'recommend' }),
      row({ session: 's2', created_at: '2026-12-11T05:00:00Z' }),
      row({ session: 's3', visitor: 'b', created_at: '2026-12-09T05:00:00Z' }),
    ];
    const { list, total } = sessionGroups(rows, 2);
    expect(total).toBe(3);
    expect(list.map((g) => g.key)).toEqual(['s2', 's1']);
    expect(list[1].isNew).toBe(true);
    expect(list[1].events.map((r) => r.event)).toEqual(['visit', 'recommend']);
    expect(list[0].visitsOfVisitor).toBe(2);
    expect(durationText(list[1].start, list[1].end)).toBe('3분 20초');
  });
});

describe('v10.3 · 가치작명소 관리(없는 한자 제보 · 한자 추가)', () => {
  const HANJA: HanjaRow[] = [
    ['玹', '현', '옥돌', 9, '金', 96, '옥돌', 1],
    ['賢', '현', '어질', 15, '金', 154, '어질', 1],
    ['羅', '나', '새그물', 20, '木', 122, '그물', 1],
  ];
  const db = () => new HanjaDb(HANJA, [{ date: '2026-11-14', chars: [['玹', '현', '옥돌']] }]);
  let nid = 0;
  const rep = (r: Partial<ReportRow>, at = '2026-12-10T01:00:00Z'): ReportRow => ({
    id: ++nid,
    created_at: at,
    eum: '',
    hanja: '',
    hun: '',
    src: 'find',
    forced: false,
    status: 'open',
    handled_at: null,
    ...r,
  });

  it('소리+뜻으로 앱 한자를 찾는다 ("옥돌 현"·"옥돌")', () => {
    expect(db().findByHun('현', '옥돌 현')).toBe('玹');
    expect(db().findByHun('현', '옥돌')).toBe('玹');
    expect(db().findByHun('현', '검을')).toBeNull();
  });
  it('추가됨 · 원래 있음(빼기) · 대기 · 처리 완료 · 처리 불가', () => {
    const rows = [
      rep({ eum: '현', hanja: '玹', hun: '옥돌 현' }),
      rep({ eum: '현', hanja: '', hun: '옥돌' }),
      rep({ eum: '현', hanja: '賢' }),
      rep({ eum: '규', hanja: '珪', hun: '홀' }),
      rep({ eum: '규', hanja: '珪', hun: '홀' }, '2026-12-11T01:00:00Z'),
      rep({ eum: '자', hanja: '', status: 'done' }),
      rep({ eum: '윤', hanja: '昀', status: 'impossible' }),
    ];
    const g = reportGroups(rows, db());
    const by = Object.fromEntries(g.map((x) => [x.key, x.state]));
    expect(by['현|玹']).toBe('added');
    expect(by['현|']).toBe('added'); // 뜻으로 찾음
    expect(by['현|賢']).toBeUndefined(); // 원래 있던 글자 → 목록에서 뺌
    expect(by['규|珪']).toBe('wait');
    expect(by['자|']).toBe('done');
    expect(by['윤|昀']).toBe('reject');
    expect(g[0]).toMatchObject({ key: '규|珪', n: 2, state: 'wait' }); // 대기가 맨 위
    expect(g[0].ids).toHaveLength(2); // 처리 상태를 한꺼번에 바꿀 행 id
  });
  it("'다른 글자예요'(force)로 보낸 제보는 뜻이 같아도 대기", () => {
    const g = reportGroups([rep({ eum: '현', hanja: '', hun: '옥돌', forced: true })], db());
    expect(g[0].state).toBe('wait');
  });
  it('서버에 추가한 한자를 합치면 새 글자는 추가됨, 같은 글자는 뜻 더하기', () => {
    const d = db();
    d.absorb([
      { id: 1, created_at: '2026-12-01T00:00:00Z', ch: '珪', eum: '규', hun: '홀', strokes: 11, elem: '金', radical: 96, meaning: null, notice: true },
      { id: 2, created_at: '2026-12-02T00:00:00Z', ch: '羅', eum: '나', hun: '비단', strokes: 20, elem: '木', radical: 122, meaning: null, notice: false },
    ]);
    expect(d.set.has('珪')).toBe(true);
    expect(d.addedAt['珪']).toBe('2026-12-01');
    expect(d.find('羅', '나')?.[2]).toBe('새그물·비단');
    expect(d.baseKeys.has('羅나')).toBe(true);
    expect(reportGroups([rep({ eum: '규', hanja: '珪' })], d)[0].state).toBe('added');
  });
  it('관리자 한자 사전: 부수·원획·소리·인명용·자원오행 자동 채움', () => {
    const v = new Function(`${dictSrc}\n;return { HZ_DICT, HZ_ELEM_OVR, HZ_ELEM_BY_RAD };`)() as {
      HZ_DICT: string;
      HZ_ELEM_OVR: Record<string, string>;
      HZ_ELEM_BY_RAD: Record<string, string>;
    };
    const dict = makeDict(v.HZ_DICT, v.HZ_ELEM_OVR, v.HZ_ELEM_BY_RAD);
    const ra = dict.get('羅');
    expect(ra).toMatchObject({ radical: 122, strokes: 20, inmyeong: true });
    expect(ra?.sounds).toContain('나');
    expect(dict.elem('羅', ra!).elem).toBe('木');
    const gyu = dict.get('珪');
    expect(gyu?.strokes).toBe(11);
    expect(dict.elem('珪', gyu!).elem).toBe('金');
    expect(firstHanja('例 羅')).toBe('例');
    expect(firstHanja('abc')).toBe('');
  });
  it('한자 목록은 함께 넣은 사본만 읽는다(다른 사이트에서 코드를 받아 실행하지 않음)', () => {
    expect(namingSrc).not.toContain('gachi-naming.web.app');
    expect(namingSrc).toContain("import('./vendor/hanja-data.js?raw')");
  });
  it('사용자가 쓴 글(의견·제보)은 화면에 넣기 전에 모두 이스케이프한다', () => {
    expect(mainSrc).toMatch(/const esc = /);
    expect(mainSrc).toContain('esc(x.msg)');
    expect(mainSrc).toContain("esc(g.hun.join(', '))");
    expect(mainSrc).not.toMatch(/\$\{x\.msg\}/);
  });
});
