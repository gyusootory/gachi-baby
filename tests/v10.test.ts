import { describe, expect, it } from 'vitest';
import { Taegil, TaekilBirth, PURPOSE_TABS, regionIdOf, solarOf, timeOf } from '../src/lib/lucky-day';
import { Naming, loadCore, loadExt } from '../src/lib/naming';
import { NAMES } from '../src/lib/naming/names';
import { defaultCategorySlug, TTL_MS, POSTS_URL } from '../src/lib/guideFeed';
import { HUB_APPS } from '../src/components/AppHub';
import { PAGE_LABEL } from '../src/lib/analytics';

import appSrc from '../src/App.tsx?raw';
import homeSrc from '../src/pages/Home.tsx?raw';
import luckySrc from '../src/pages/LuckyDay.tsx?raw';
import namingSrc from '../src/pages/Naming.tsx?raw';
import guideSrc from '../src/pages/Guide.tsx?raw';
import hubSrc from '../src/components/AppHub.tsx?raw';
import feedSrc from '../src/lib/guideFeed.ts?raw';

const SRC: Record<string, string> = {
  'src/App.tsx': appSrc,
  'src/pages/Home.tsx': homeSrc,
  'src/pages/LuckyDay.tsx': luckySrc,
  'src/pages/Naming.tsx': namingSrc,
  'src/pages/Guide.tsx': guideSrc,
  'src/components/AppHub.tsx': hubSrc,
  'src/lib/guideFeed.ts': feedSrc,
};
const read = (p: string) => SRC[p];
/** 주석을 뺀 소스(화면 문구 검사용) */
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

describe('v10 구조: 4탭 · 가치 패밀리 허브', () => {
  const app = read('src/App.tsx');
  it('하단 탭은 홈·길일찾기·작명·가이드 4개', () => {
    for (const [to, label] of [['/home', '홈'], ['/lucky-day', '길일찾기'], ['/naming', '작명'], ['/guide', '가이드']])
      expect(app).toContain(`{ to: '${to}', label: '${label}'`);
  });
  it('모듈 화면은 React.lazy로 따로 내려받는다', () => {
    for (const m of ['LuckyDay', 'Naming', 'Guide']) expect(app).toContain(`lazy(() => import('./pages/${m}'))`);
  });
  it('탭에서 빠진 화면도 라우트가 살아 있다(고아 화면 없음)', () => {
    for (const r of ['/timeline', '/calendar', '/settings', '/about']) expect(app).toContain(`path="${r}"`);
    expect(read('src/pages/Home.tsx')).toContain('to="/calendar"');
    expect(read('src/pages/Home.tsx')).toContain('<AppHub />');
  });
  it('허브는 일정·길일·작명·가이드 4개, 분석 화면 이름표도 있다', () => {
    expect(HUB_APPS.map((a) => a.to)).toEqual(['/timeline', '/lucky-day', '/naming', '/guide']);
    for (const r of ['/lucky-day', '/naming', '/guide']) expect(PAGE_LABEL[r]).toBeTruthy();
  });
  it("화면 문구에 '택일'이 나오지 않는다", () => {
    for (const f of ['src/pages/LuckyDay.tsx', 'src/pages/Naming.tsx', 'src/pages/Guide.tsx', 'src/components/AppHub.tsx', 'src/App.tsx', 'src/pages/Home.tsx'])
      expect(code(f)).not.toContain('택일');
    expect(PURPOSE_TABS.map((t) => t.label).join()).not.toContain('택일');
  });
});

describe('길일찾기 엔진(오프라인)', () => {
  const mom = Taegil.person({ name: '엄마', gender: 'F', y: 1992, m: 3, d: 14, hour: null, minute: 0 });
  const dad = Taegil.person({ name: '아빠', gender: 'M', y: 1990, m: 8, d: 2, hour: 9, minute: 30 });
  it('출산: 기간 안 날짜로 TOP 10을 점수순으로 돌려준다', () => {
    const r = TaekilBirth.analyze([mom, dad], { y: 2027, m: 1, d: 11 }, { y: 2027, m: 1, d: 31 }, 'all', 'seoul');
    expect(r.ranking).toHaveLength(10);
    for (const c of r.ranking) {
      expect(c.date >= '2027-01-11' && c.date <= '2027-01-31').toBe(true);
      expect(c.clock.text).toMatch(/\d{2}:\d{2}/);
      expect(c.pillars.length).toBe(4);
    }
    const totals = r.ranking.map((c) => c.total);
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);
  });
  it('오전만 고르면 오전 시각만 나온다', () => {
    const r = TaekilBirth.analyze([mom], { y: 2027, m: 1, d: 11 }, { y: 2027, m: 1, d: 20 }, 'am', 'seoul');
    for (const c of r.ranking) expect(Number(c.clock.text.slice(0, 2))).toBeLessThan(12);
  });
  it('결혼·이사·개업·계약 스캔은 하루씩 점수를 낸다', () => {
    for (const p of ['wed', 'move', 'open', 'contract'] as const) {
      const s = Taegil.scan(p, [mom, dad], { y: 2027, m: 3, d: 1 }, { y: 2027, m: 3, d: 31 });
      expect(s).toHaveLength(31);
      expect(s.every((d) => d.total >= 0 && d.total <= 100)).toBe(true);
    }
  });
  it('입력 도우미', () => {
    expect(regionIdOf('서울특별시')).toBe('seoul');
    expect(regionIdOf('경기도 남양주시')).toBe('gyeonggi');
    expect(regionIdOf('부산광역시')).toBe('busan');
    expect(regionIdOf(undefined)).toBe('seoul');
    expect(solarOf('2026-02-17', false)).toEqual({ y: 2026, m: 2, d: 17 });
    expect(solarOf('2026-01-01', true)).toEqual({ y: 2026, m: 2, d: 17 }); // 2026 설날
    expect(solarOf('nope', false)).toBeNull();
    expect(timeOf('07:05')).toEqual({ hour: 7, minute: 5 });
    expect(timeOf('')).toEqual({ hour: null, minute: 0 });
  });
});

describe('아기 작명 엔진', () => {
  it('성씨·한자 사전을 불러온다', async () => {
    const s = await loadCore();
    expect(s.length).toBeGreaterThan(100);
    expect(s[0]).toEqual({ ko: '김', hanja: '金', strokes: [8], els: ['金'] });
    expect(Naming.candidates('서').length).toBeGreaterThan(0);
  });
  it('사주: 2000-01-01은 己卯년 丙子월 戊午일', async () => {
    await loadCore();
    const sj = Naming.saju({ y: 2000, m: 1, d: 1, hour: null, minute: null, correct: true });
    expect(sj.pillars.map((p) => p.stem + p.branch)).toEqual(['己卯', '丙子', '戊午']);
    expect(sj.need.length).toBeGreaterThan(0);
  });
  it('한자 조합은 점수순이고 0~100점 사이', async () => {
    const [kim] = await loadCore();
    const r = Naming.rankHanja(kim, ['서', '윤'], null, null, false);
    expect(r.length).toBeGreaterThan(1);
    for (let i = 1; i < r.length; i++) expect(r[i - 1].ev.total).toBeGreaterThanOrEqual(r[i].ev.total);
    expect(r.every((x) => x.ev.total >= 0 && x.ev.total <= 100 && x.ev.gyeok.length === 4)).toBe(true);
  });
  it('확장 사전은 따로 불러오고, 엄선 한자에 없는 소리를 채운다', async () => {
    await loadCore();
    const before = Naming.candidates('돌', true).length;
    await loadExt();
    expect(Naming.candidates('돌', true).length).toBeGreaterThan(before);
  });
  it('인기 이름 후보 목록', () => {
    expect(NAMES.M.length).toBeGreaterThan(300);
    expect(NAMES.F.length).toBeGreaterThan(250);
  });
});

describe('육아 가이드', () => {
  it('베이비트렌드 REST · 10분 캐시', () => {
    expect(POSTS_URL).toBe('https://baby.ktrend.info/wp-json/wp/v2/posts?_embed&per_page=10');
    expect(TTL_MS).toBe(600000);
  });
  it('아이 시기별 기본 분류', () => {
    expect(defaultCategorySlug('2027-02-01', '2026-12-18')).toBe('pregnancy-birth');
    expect(defaultCategorySlug('2026-06-01', '2026-12-18')).toBe('newborn');
    expect(defaultCategorySlug('2024-05-10', '2026-12-18')).toBe('baby-health');
    expect(defaultCategorySlug(undefined, '2026-12-18')).toBeNull();
  });
  it('본문은 정리(sanitize)한 HTML만 넣는다', () => {
    const g = read('src/pages/Guide.tsx');
    expect(g).toContain('sanitizeHtml(post.contentHtml)');
    expect(g.match(/dangerouslySetInnerHTML/g)).toHaveLength(1);
    const feed = read('src/lib/guideFeed.ts');
    for (const t of ["'script'", "'style'", "'iframe'", "'object'"]) expect(feed).toContain(t);
    expect(feed).toContain("u.protocol === 'https:' || u.protocol === 'http:'");
    expect(read('src/pages/Guide.tsx')).toContain('rel="noreferrer noopener"');
  });
});
