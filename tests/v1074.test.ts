/**
 * v10.7.4 · 카카오톡/SNS 공유 메타 — 작명·길일찾기·육아 일정 통합 앱 문구 + og-image-v10
 * - index.html의 title·og·twitter·JSON-LD 설명이 새 문구와 같은가
 * - 런타임 루트 메타(meta.ts)도 같은 문구로 덮어쓰는가(화면 이동 뒤 옛 문구로 돌아가지 않게)
 * - 공유 이미지 og-image-v10(1200×630, 1MB 이하)만 쓰고 v8은 어디에도 남지 않았는가
 */
import { describe, it, expect } from 'vitest';
import { routeMeta } from '../src/lib/meta';

// 앱 tsconfig에는 node 타입이 없어서 기존 테스트(v10)와 같은 방식으로 node:fs를 불러온다
const FS_MODULE = 'node:fs';
const fs = (await import(/* @vite-ignore */ FS_MODULE)) as {
  readFileSync(path: URL, enc?: 'utf8'): string & Uint8Array;
  existsSync(path: URL): boolean;
};
const ROOT = new URL('../', import.meta.url);
const read = (p: string): string => fs.readFileSync(new URL(p, ROOT), 'utf8');

const TITLE = '가치육아 — 무료 작명·길일찾기·육아 일정까지 한 번에';
const DESC =
  '아기 사주·오행 무료 작명, 출산·이사 길일찾기(택일), 0~7세 지원금·예방접종 타임라인까지. 회원가입 없이 무료로 쓰는 출산·육아 통합 앱.';
const ALT = '가치육아 — 무료 작명·길일찾기·0~7세 육아 일정 통합 앱';
const IMG = 'https://gachi-baby.web.app/og-image-v10.png';

const indexHtml = read('index.html');
const GUIDES = ['guide', 'benefits', 'vaccines', 'faq'].map((n) => [n, read(`public/${n}.html`)] as const);

/** 줄바꿈된 속성까지 잡도록 meta 태그 하나의 content 값을 꺼낸다 */
function metaContent(html: string, attr: 'name' | 'property', key: string): string | undefined {
  const re = new RegExp(`<meta\\s+${attr}="${key.replace(/[.:]/g, '\\$&')}"\\s+content="([^"]*)"`, 's');
  return html.match(re)?.[1];
}

describe('v10.7.4 · 공유 메타 문구', () => {
  it('title / og:title / twitter:title', () => {
    expect(indexHtml).toContain(`<title>${TITLE}</title>`);
    expect(metaContent(indexHtml, 'property', 'og:title')).toBe(TITLE);
    expect(metaContent(indexHtml, 'name', 'twitter:title')).toBe(TITLE);
  });

  it('description / og:description / twitter:description', () => {
    expect(metaContent(indexHtml, 'name', 'description')).toBe(DESC);
    expect(metaContent(indexHtml, 'property', 'og:description')).toBe(DESC);
    expect(metaContent(indexHtml, 'name', 'twitter:description')).toBe(DESC);
  });

  it('JSON-LD(SoftwareApplication) description', () => {
    const blocks = [...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const app = blocks.find((b) => b['@type'] === 'SoftwareApplication');
    expect(app?.description).toBe(DESC);
  });

  it('og:image:alt / twitter:image:alt', () => {
    expect(metaContent(indexHtml, 'property', 'og:image:alt')).toBe(ALT);
    expect(metaContent(indexHtml, 'name', 'twitter:image:alt')).toBe(ALT);
  });

  it('옛 문구가 공유 메타에 남지 않았다', () => {
    const head = indexHtml.split('</head>')[0];
    expect(head).not.toContain('<title>가치육아 — 우리 아이 날짜로, 잊지 않게</title>');
    expect(head).not.toContain('0~7세 육아 타임라인을 날짜로 챙겨 드려요');
    expect(head).not.toContain('크림 톤 홈 화면과 3D 아기 캐릭터');
  });

  it('런타임 루트 메타도 같은 문구(/ · 모르는 경로)', () => {
    for (const p of ['/', '/없는-경로']) {
      const m = routeMeta(p);
      expect(m.title).toBe(TITLE);
      expect(m.description).toBe(DESC);
    }
  });
});

describe('v10.7.4 · og-image-v10', () => {
  it('index와 정적 가이드 4장이 og:image·twitter:image 모두 v9를 가리킨다', () => {
    for (const [name, html] of [['index', indexHtml] as const, ...GUIDES]) {
      expect(metaContent(html, 'property', 'og:image') ?? html.match(/property="og:image" content="([^"]+)"/)?.[1], name).toBe(IMG);
      expect(html.match(/name="twitter:image" content="([^"]+)"/)?.[1], name).toBe(IMG);
    }
  });

  it('public/og-image-v10.png 는 1200×630 RGB PNG, 1MB 이하이고 v8 파일은 없다', () => {
    const buf = fs.readFileSync(new URL('public/og-image-v10.png', ROOT)) as Uint8Array;
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    expect(String.fromCharCode(buf[1], buf[2], buf[3])).toBe('PNG');
    expect([dv.getUint32(16), dv.getUint32(20)]).toEqual([1200, 630]);
    expect(buf[25]).toBe(2); // RGB(알파 없음)
    expect(buf.byteLength).toBeLessThan(1024 * 1024);
    expect(fs.existsSync(new URL('public/og-image-v8.png', ROOT))).toBe(false);
    expect(fs.existsSync(new URL('public/og-image-v9.png', ROOT))).toBe(false);
  });

  it('코드·설정 어디에도 og-image-v8 참조가 남지 않았다(주석 제외)', () => {
    const files = ['index.html', 'admin.html', 'public/manifest.webmanifest', 'src/lib/meta.ts', 'src/lib/share.ts', 'scripts/brand/make_og.mjs', 'scripts/brand/og-image.html'];
    for (const f of files) expect(read(f), f).not.toContain('og-image-v8');
    for (const f of files) expect(read(f), f).not.toContain('og-image-v9.png');
    const swCode = read('public/sw.js').split('\n').filter((l: string) => !l.trim().startsWith('//')).join('\n');
    expect(swCode).not.toContain('og-image-v8');
  });

  it('OG 원본(og-image.html)에 4가지 기능 칩이 보인다', () => {
    const src = read('scripts/brand/og-image.html');
    for (const chip of ['무료 작명', '길일찾기', '육아 일정', '지원금·접종']) expect(src).toContain(`>${chip}</span>`);
  });
});
