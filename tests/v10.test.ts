import { describe, expect, it } from 'vitest';
import { Taegil, TaekilBirth, PURPOSE_TABS, regionIdOf, solarOf, timeOf } from '../src/lib/lucky-day';
import { Naming, loadCore, loadExt } from '../src/lib/naming';
import { NAMES } from '../src/lib/naming/names';
import { defaultCategorySlug, TTL_MS, POSTS_URL } from '../src/lib/guideFeed';
import { PAGE_LABEL } from '../src/lib/analytics';

import appSrc from '../src/App.tsx?raw';
import homeSrc from '../src/pages/Home.tsx?raw';
import luckySrc from '../src/pages/LuckyDay.tsx?raw';
import namingSrc from '../src/pages/Naming.tsx?raw';
import guideSrc from '../src/pages/Guide.tsx?raw';
import timelineSrc from '../src/pages/Timeline.tsx?raw';
import calendarSrc from '../src/pages/CalendarPage.tsx?raw';
import aboutSrc from '../src/pages/About.tsx?raw';
import feedSrc from '../src/lib/guideFeed.ts?raw';

const SRC: Record<string, string> = {
  'src/App.tsx': appSrc,
  'src/pages/Home.tsx': homeSrc,
  'src/pages/LuckyDay.tsx': luckySrc,
  'src/pages/Naming.tsx': namingSrc,
  'src/pages/Guide.tsx': guideSrc,
  'src/pages/Timeline.tsx': timelineSrc,
  'src/pages/CalendarPage.tsx': calendarSrc,
  'src/pages/About.tsx': aboutSrc,
  'src/lib/guideFeed.ts': feedSrc,
};
import mainSrc from '../src/main.tsx?raw';
import btCss from '../src/styles/babytrend.css?raw';
import indexHtml from '../index.html?raw';
import adminHtml from '../admin.html?raw';
import manifestSrc from '../public/manifest.webmanifest?raw';
import swSrc from '../public/sw.js?raw';
import guideCss from '../public/guide.css?raw';
import guideHtml from '../public/guide.html?raw';
import benefitsHtml from '../public/benefits.html?raw';
import vaccinesHtml from '../public/vaccines.html?raw';
import faqHtml from '../public/faq.html?raw';
import onboardingSrc from '../src/pages/Onboarding.tsx?raw';
import indexCss from '../src/index.css?raw';
import v3Css from '../src/styles/v3.css?raw';
import formatSrc from '../src/lib/format.ts?raw';
import adminCss from '../src/admin/admin.css?raw';

const read = (p: string) => SRC[p];
const GUIDES: Record<string, string> = { guide: guideHtml, benefits: benefitsHtml, vaccines: vaccinesHtml, faq: faqHtml };

// public 폴더는 Vite가 복사만 하므로 Node 파일 API로 읽는다(v94와 같은 방식)
const FS_MODULE = 'node:fs';
const fs = (await import(/* @vite-ignore */ FS_MODULE)) as {
  readdirSync(path: URL): string[];
  readFileSync(path: URL): Uint8Array;
  statSync(path: URL): { size: number };
};
const PUBLIC = new URL('../public/', import.meta.url);
const pngHeader = (name: string) => {
  const b = fs.readFileSync(new URL(name, PUBLIC));
  const u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  return { png: String.fromCharCode(b[1], b[2], b[3]), w: u32(16), h: u32(20), colorType: b[25] };
};
/** 주석을 뺀 소스(화면 문구 검사용) */
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

describe('v10.5 구조: 하단 4탭 + 홈 바로가기', () => {
  const app = read('src/App.tsx');
  it('하단 탭은 홈·길일찾기·작명·가이드 4개, 빠진 화면은 홈 바로가기로', () => {
    const tabs = [...app.matchAll(/\{ to: '([^']+)', label: '([^']+)'/g)].map((m) => `${m[1]}=${m[2]}`);
    expect(tabs).toEqual(['/home=홈', '/lucky-day=길일찾기', '/naming=작명', '/guide=가이드']);
    const home = read('src/pages/Home.tsx');
    for (const r of ['/timeline', '/calendar', '/about']) {
      expect(home).toContain(`to="${r}" className="quick-link"`);
      expect(app).toMatch(new RegExp(`HOME_GROUP = \\[[^\\]]*'${r}'`));
    }
    for (const f of ['src/pages/Timeline.tsx', 'src/pages/CalendarPage.tsx', 'src/pages/About.tsx']) expect(read(f)).toContain('<BackHome />');
  });
  it('모듈 화면은 React.lazy로 따로 내려받는다', () => {
    for (const m of ['LuckyDay', 'Naming', 'Guide']) expect(app).toContain(`lazy(() => import('./pages/${m}'))`);
  });
  it("홈의 '가치 패밀리' 안내 영역은 없앴다", () => {
    expect(fs.readdirSync(new URL('../src/components/', import.meta.url))).not.toContain('AppHub.tsx');
    for (const f of ['src/pages/Home.tsx', 'src/pages/LuckyDay.tsx', 'src/pages/Naming.tsx', 'src/pages/Guide.tsx', 'src/App.tsx'])
      expect(code(f)).not.toContain('가치 패밀리');
    expect(btCss).not.toContain('.app-hub');
  });
  it('모든 라우트가 살아 있고 분석 화면 이름표도 있다', () => {
    for (const r of ['/timeline', '/calendar', '/settings', '/about', '/lucky-day', '/naming', '/guide']) {
      expect(app).toContain(`path="${r}"`);
      expect(PAGE_LABEL[r]).toBeTruthy();
    }
  });
  it('탭바 칸을 4개로 나눈다', () => {
    expect(btCss).toContain('grid-template-columns: repeat(4, minmax(0, 1fr));');
  });
  it("화면 문구에 '택일'이 나오지 않는다", () => {
    for (const f of ['src/pages/LuckyDay.tsx', 'src/pages/Naming.tsx', 'src/pages/Guide.tsx', 'src/App.tsx', 'src/pages/Home.tsx'])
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

describe('v10 톤: 베이비트렌드 토큰', () => {
  /** 선택자 블록 하나의 변수 값 */
  const block = (sel: string) => {
    const i = btCss.indexOf(sel + ' {');
    expect(i, sel).toBeGreaterThanOrEqual(0);
    return btCss.slice(i, btCss.indexOf('}', i));
  };
  it('라이트 핵심 토큰', () => {
    const b = block(':root');
    const want: Record<string, string> = {
      '--bg': '#faf7f1', '--bg-2': '#f3ede2', '--card': '#ffffff', '--text': '#1d1b17', '--text-sub': '#55504a',
      '--text-weak': '#6e685f', '--line': '#e6dfd2', '--brand': '#1e5349', '--brand-deep': '#143c34', '--brand-weak': '#e6efeb',
      '--accent': '#c4603f', '--accent-weak': '#f8e9e1', '--accent-ink': '#a44d2c', '--accent-fill': '#b0563a',
    };
    for (const [k, v] of Object.entries(want)) expect(b, k).toMatch(new RegExp(`${k}: ${v};`));
  });
  it('다크 핵심 토큰', () => {
    const b = block("[data-theme='dark']");
    const want: Record<string, string> = {
      '--bg': '#1d2c28', '--bg-2': '#17241f', '--card': '#293d37', '--text': '#f7f5ef', '--brand': '#74c7ac', '--accent': '#f0926a',
    };
    for (const [k, v] of Object.entries(want)) expect(b, k).toMatch(new RegExp(`${k}: ${v};`));
  });
  it('main.tsx에서 babytrend.css가 마지막 CSS import', () => {
    const css = [...mainSrc.matchAll(/^import '(.+\.css)';/gm)].map((m) => m[1]);
    expect(css.at(-1)).toBe('./styles/babytrend.css');
  });
  it('정적 가이드 토큰(guide.css)과 HTML 5장의 theme-color', () => {
    expect(guideCss).toContain(':root{--bg:#faf7f1;--card:#fff;--ink:#1d1b17;--sub:#55504a;--mute:#6e685f;--line:#e6dfd2;--blue:#1e5349;--blue-soft:#e6efeb;--warn:#ab4529}');
    expect(guideCss).toContain('--bg:#1d2c28;--card:#293d37;');
    for (const [name, html] of Object.entries({ index: indexHtml, admin: adminHtml, ...GUIDES }))
      expect(html, name).toMatch(/<meta name="theme-color" content="#FAF7F1"/);
    expect(indexHtml).toContain('media="(prefers-color-scheme: dark)" content="#1D2C28"');
    const m = JSON.parse(manifestSrc) as { background_color: string; theme_color: string };
    expect([m.background_color, m.theme_color]).toEqual(['#FAF7F1', '#FAF7F1']);
  });
  it('화면에 쓰는 코드에 옛 파란색이 없다', () => {
    const OLD = /#(3182f6|6aabff|4c9aff|9ecbff|dce9fb|dbe9fd|e2edfb|e5eefa|e8f3ff|f5faff|1b64da|9db4d2|77bdfd|3471f1)\b/i;
    for (const [name, src] of Object.entries({ indexHtml, adminHtml, guideCss, btCss, indexCss, v3Css, formatSrc, adminCss, ...SRC })) {
      expect(src, name).not.toMatch(OLD);
      expect(src, name).not.toMatch(/49,\s*130,\s*246|49 130 246/); // 옛 브랜드 파랑의 rgba 표기
    }
  });
});

describe('v10 아이콘·공유 이미지', () => {
  const SIZES: Record<string, [number, number]> = {
    'favicon-32-v7.png': [32, 32], 'favicon-64-v7.png': [64, 64], 'icon-192-v7.png': [192, 192], 'icon-512-v7.png': [512, 512],
    'icon-maskable-512-v7.png': [512, 512], 'apple-touch-icon-v7.png': [180, 180], 'og-image-v8.png': [1200, 630],
  };
  it.each(Object.entries(SIZES))('%s: 정해진 크기 · 알파 없는 RGB PNG', (name, [w, h]) => {
    const p = pngHeader(name);
    expect(p).toEqual({ png: 'PNG', w, h, colorType: 2 }); // colorType 2 = RGB(알파 없음)
  });
  it('공유 이미지는 1MB 이하', () => {
    expect(fs.statSync(new URL('og-image-v8.png', PUBLIC)).size).toBeLessThan(1024 * 1024);
  });
  it('옛 -v6 아이콘·og-image-v7은 지워졌다', () => {
    expect(fs.readdirSync(PUBLIC).filter((f) => /-v6\.png$|og-image-v7/.test(f))).toEqual([]);
  });
  it('모든 참조가 -v7 / og-image-v8만 가리킨다', () => {
    const swCode = swSrc.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    const all: Record<string, string> = { indexHtml, adminHtml, manifestSrc, swCode, onboardingSrc, ...GUIDES };
    for (const [name, src] of Object.entries(all)) expect(src, name).not.toMatch(/-v6\.png|og-image-v7/);
    for (const [name, html] of Object.entries({ index: indexHtml, ...GUIDES })) {
      expect(html, name).toContain('content="https://gachi-baby.web.app/og-image-v8.png"');
      expect(html.match(/og-image-v8\.png/g)?.length, name).toBe(2); // og:image + twitter:image
      expect(html, name).toContain('href="/favicon-32-v7.png"');
      expect(html, name).toContain('href="/apple-touch-icon-v7.png"');
    }
    for (const name of Object.keys(GUIDES)) expect(GUIDES[name], name).toContain('src="/icon-192-v7.png"');
    expect(adminHtml).toContain('src="/icon-192-v7.png"');
    expect(onboardingSrc).toContain('src="/icon-192-v7.png"');
    for (const icon of ['/icon-192-v7.png', '/icon-512-v7.png', '/favicon-32-v7.png', '/apple-touch-icon-v7.png'])
      expect(swSrc).toContain(`'${icon}'`);
  });
  it('public의 모든 PNG가 어딘가에서 쓰인다(쓰이지 않는 파일 0)', () => {
    const refs = indexHtml + adminHtml + manifestSrc + swSrc + Object.values(GUIDES).join('');
    for (const f of fs.readdirSync(PUBLIC).filter((x) => x.endsWith('.png'))) expect(refs, f).toContain(f);
  });
  it('서비스워커 캐시 키가 v10', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-v10(?:\.[1-5])?-2026-12-18';/);
  });
});
