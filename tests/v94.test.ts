import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import manifestSrc from '../public/manifest.webmanifest?raw';
import swSrc from '../public/sw.js?raw';
import onboardingSrc from '../src/pages/Onboarding.tsx?raw';
import aboutSrc from '../src/pages/About.tsx?raw';

/**
 * v9.4 · 앱 아이콘·파비콘·공유 이미지를 3D 클레이 캐릭터로 교체
 * - 새 아이콘(v10부터 -v7)·공유 이미지(og-image-v8)가 정해진 크기로 들어 있는가
 * - index.html·manifest·서비스워커가 모두 새 파일만 가리키는가
 * - 옛 아이콘(-v5·-v6, icon-v5.svg, og-image-v6·v7)이 public에 남아 있지 않은가
 */

// public 폴더 파일은 Vite가 그대로 복사만 하므로, Node 파일 API로 직접 읽는다
// (프로젝트에 Node 타입 패키지가 없어 필요한 함수 모양만 적어 둔다)
const FS_MODULE = 'node:fs';
const fs = (await import(/* @vite-ignore */ FS_MODULE)) as {
  readdirSync(path: URL): string[];
  readFileSync(path: URL): Uint8Array;
};
const PUBLIC = new URL('../public/', import.meta.url);
const publicFiles = fs.readdirSync(PUBLIC);
const pngNames = publicFiles.filter((f) => f.endsWith('.png'));

/** PNG 헤더(IHDR)에서 가로·세로 크기를 읽는다 */
function pngSize(name: string): { w: number; h: number } {
  const b = fs.readFileSync(new URL(name, PUBLIC));
  const u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  expect(String.fromCharCode(b[1], b[2], b[3])).toBe('PNG');
  return { w: u32(16), h: u32(20) };
}

const EXPECTED: Record<string, [number, number]> = {
  'icon-192-v7.png': [192, 192],
  'icon-512-v7.png': [512, 512],
  'icon-maskable-512-v7.png': [512, 512],
  'apple-touch-icon-v7.png': [180, 180],
  'favicon-32-v7.png': [32, 32],
  'favicon-64-v7.png': [64, 64],
  'og-image-v8.png': [1200, 630],
};

describe('v9.4 · 새 아이콘과 공유 이미지', () => {
  it.each(Object.entries(EXPECTED))('%s 가 정해진 크기로 들어 있다', (name, [w, h]) => {
    expect(publicFiles, `${name} 없음`).toContain(name);
    expect(pngSize(name)).toEqual({ w, h });
  });

  it('옛 플랫 아이콘·공유 이미지가 public에 남아 있지 않다', () => {
    const stale = publicFiles.filter((f) => /-v5\.(png|svg)$|icon-v5|og-image-v6|-v6\.png$|og-image-v7/.test(f));
    expect(stale).toEqual([]);
  });

  it('public의 아이콘·공유 이미지는 모두 어딘가에서 쓰인다', () => {
    const refs = indexHtml + manifestSrc + swSrc;
    for (const name of pngNames) {
      expect(refs, `${name} 을 아무도 쓰지 않음`).toContain(name);
    }
  });
});

describe('v9.4 · 참조 경로', () => {
  it('index.html 이 새 파비콘·애플 아이콘·공유 이미지를 가리킨다', () => {
    expect(indexHtml).toContain('href="/favicon-32-v7.png"');
    expect(indexHtml).toContain('href="/favicon-64-v7.png"');
    expect(indexHtml).toContain('href="/apple-touch-icon-v7.png"');
    expect(indexHtml).toContain('content="https://gachi-baby.web.app/og-image-v8.png"');
    expect(indexHtml).not.toMatch(/-v5\.|icon-v5\.svg|og-image-v6|-v6\.png|og-image-v7/);
  });

  it('manifest 에 일반 아이콘 2개 + maskable 1개가 있다', () => {
    const icons = (JSON.parse(manifestSrc) as { icons: { src: string; purpose?: string }[] }).icons;
    expect(icons.map((i) => i.src)).toEqual(['/icon-192-v7.png', '/icon-512-v7.png', '/icon-maskable-512-v7.png']);
    expect(icons.find((i) => i.purpose === 'maskable')?.src).toBe('/icon-maskable-512-v7.png');
  });

  it('온보딩 로고도 옛 SVG 얼굴 대신 새 앱 아이콘을 쓴다', () => {
    expect(onboardingSrc).toContain('src="/icon-192-v7.png"');
    expect(onboardingSrc).not.toContain('BabyFace');
  });

  it('앱 정보 탭 최근 변경에 v9.4 한 줄이 있다', () => {
    expect(aboutSrc).toContain('3D 클레이 아기 캐릭터로 새로 만들었어요');
  });
});

describe('v9.4 · 서비스워커', () => {
  it('캐시 키를 v9.4로 올려 옛 플랫 아이콘이 남지 않게 한다', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v9\.(4|5|6|7|7\.1|7\.2|7\.3)-2026-12-01|v10(?:\.[1234])?-2026-12-18)'/);
    expect(swSrc).not.toContain("'gachi-baby-v9.3-2026-12-01'");
    expect(swSrc).toContain("'/icon-192-v7.png'");
    expect(swSrc).not.toMatch(/-v5\.(png|svg)/);
  });
});
