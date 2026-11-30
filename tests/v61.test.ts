import { describe, expect, it } from 'vitest';
import css from '../src/index.css?raw';
import timelineSrc from '../src/pages/Timeline.tsx?raw';
import calendarSrc from '../src/pages/CalendarPage.tsx?raw';
import { CAT_COLOR, CAT_ORDER } from '../src/lib/format';

/**
 * v6.1 · 카테고리 필터 칩 색 통일
 * 카드 왼쪽 막대(CAT_COLOR)와 필터 버튼이 같은 팔레트를 쓰는지, 글씨 대비가 충분한지 확인한다.
 */
const darkAt = css.indexOf("[data-theme='dark']");
const lightCss = css.slice(0, darkAt);
const darkCss = css.slice(darkAt);

function token(block: string, name: string): string {
  const m = block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`));
  if (!m) throw new Error(`토큰 없음: --${name}`);
  return m[1].toLowerCase();
}

/** WCAG 2.1 명도 대비 */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const [r, g, bl] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
    const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** 칩 배경 = 카드 색에 카테고리 색 11% (CSS의 color-mix와 같은 근사) */
function tint(hex: string, base: string, ratio = 0.11): string {
  const parse = (h: string) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
  const [r1, g1, b1] = parse(hex);
  const [r2, g2, b2] = parse(base);
  const to = (x: number, y: number) => Math.round(x * ratio + y * (1 - ratio));
  return `#${[to(r1, r2), to(g1, g2), to(b1, b2)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

const KEY: Record<string, string> = { BEN: 'ben', ADM: 'adm', HEA: 'hea', CAR: 'car' };

describe('v6.1 · 카테고리 필터 칩 색', () => {
  it('기본 색 토큰이 카드 막대 색(CAT_COLOR)과 같다', () => {
    for (const cat of CAT_ORDER) {
      expect(token(lightCss, `cat-${KEY[cat]}`)).toBe(CAT_COLOR[cat].toLowerCase());
    }
  });

  it('카테고리마다 글씨·채움·채움 위 글씨 토큰이 있다', () => {
    for (const cat of CAT_ORDER) {
      for (const suffix of ['ink', 'fill', 'on']) {
        expect(token(lightCss, `cat-${KEY[cat]}-${suffix}`)).toMatch(/^#[0-9a-f]{6}$/);
        expect(token(darkCss, `cat-${KEY[cat]}-${suffix}`)).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it('선택된 칩의 글씨는 채움 위에서 4.5:1 이상 (라이트·다크)', () => {
    for (const cat of CAT_ORDER) {
      const k = KEY[cat];
      const light = contrast(token(lightCss, `cat-${k}-on`), token(lightCss, `cat-${k}-fill`));
      const dark = contrast(token(darkCss, `cat-${k}-on`), token(darkCss, `cat-${k}-fill`));
      expect(light, `${cat} light`).toBeGreaterThanOrEqual(4.5);
      expect(dark, `${cat} dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('비선택 칩 글씨는 틴트 배경에서 4.5:1 이상 (라이트·다크)', () => {
    for (const cat of CAT_ORDER) {
      const k = KEY[cat];
      const light = contrast(
        token(lightCss, `cat-${k}-ink`),
        tint(token(lightCss, `cat-${k}`), '#ffffff')
      );
      const dark = contrast(token(darkCss, `cat-${k}-ink`), tint(token(darkCss, `cat-${k}`), '#1b1c21'));
      expect(light, `${cat} light tint`).toBeGreaterThanOrEqual(4.5);
      expect(dark, `${cat} dark tint`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('v6.1 · 두 탭이 같은 칩을 쓴다', () => {
  it('타임라인·캘린더 카테고리 칩 모두 data-cat 과 카테고리 점을 단다', () => {
    for (const src of [timelineSrc, calendarSrc]) {
      expect(src).toMatch(/data-cat=\{f\.key === 'ALL' \? undefined : f\.key\}/);
      expect(src).toMatch(/filter-dot cat-\$\{f\.key\}/);
      expect(src).toMatch(/aria-label="카테고리 필터"/);
    }
  });

  it('CSS가 data-cat 칩과 선택 상태를 스타일한다', () => {
    expect(css).toMatch(/\.filter-chip\[data-cat\]\s*\{/);
    expect(css).toMatch(/\.filter-chip\[data-cat\]\[aria-pressed='true'\]\s*\{/);
  });
});
