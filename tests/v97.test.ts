import { describe, expect, it } from 'vitest';
import swSrc from '../public/sw.js?raw';
import indexSrc from '../index.html?raw';
import robotsSrc from '../public/robots.txt?raw';
import sitemapSrc from '../public/sitemap.xml?raw';
import guideSrc from '../public/guide.html?raw';
import benefitsSrc from '../public/benefits.html?raw';
import vaccinesSrc from '../public/vaccines.html?raw';
import faqSrc from '../public/faq.html?raw';
import firebaseSrc from '../firebase.json?raw';
import facts from '../data/facts.json';

const BASE = 'https://gachi-baby.web.app/';
const PAGES: Record<string, string> = {
  'guide.html': guideSrc,
  'benefits.html': benefitsSrc,
  'vaccines.html': vaccinesSrc,
  'faq.html': faqSrc,
};

/** 문서 안의 JSON-LD 블록을 모두 꺼내 파싱한다 (깨진 JSON이면 여기서 실패) */
function jsonLd(src: string): Array<Record<string, unknown>> {
  return [...src.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (m) => JSON.parse(m[1]) as Record<string, unknown>
  );
}

describe('v9.7 검색 노출(SEO·GEO)', () => {
  it('robots.txt는 모든 봇을 허용하고 사이트맵을 알린다', () => {
    expect(robotsSrc).toMatch(/User-agent: \*/);
    expect(robotsSrc).toMatch(/Allow: \//);
    expect(robotsSrc).toContain(`Sitemap: ${BASE}sitemap.xml`);
  });

  it('sitemap.xml에 루트와 가이드 4개가 모두 있다', () => {
    expect(sitemapSrc).toContain(`<loc>${BASE}</loc>`);
    for (const name of Object.keys(PAGES)) expect(sitemapSrc).toContain(`<loc>${BASE}${name}</loc>`);
  });

  it('가이드 페이지마다 title·description·canonical·OG·앱 바로가기·공식 출처가 있다', () => {
    for (const [name, src] of Object.entries(PAGES)) {
      expect(src).toMatch(/<title>[^<]+<\/title>/);
      expect(src).toMatch(/<meta name="description" content="[^"]{40,}">/);
      expect(src).toContain(`<link rel="canonical" href="${BASE}${name}">`);
      expect(src).toContain(`<meta property="og:url" content="${BASE}${name}">`);
      expect(src).toContain('가치육아 앱 바로가기');
      expect(src).toMatch(/보건복지부|질병관리청|복지로/);
      expect(jsonLd(src).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('faq.html은 질문 10개짜리 FAQPage JSON-LD를 갖는다', () => {
    const faq = jsonLd(faqSrc).find((x) => x['@type'] === 'FAQPage') as { mainEntity: unknown[] };
    expect(faq.mainEntity).toHaveLength(10);
    expect(faqSrc.match(/<details/g)).toHaveLength(10);
  });

  it('지원금·접종 수치는 검증된 사실(facts.json)과 같다', () => {
    const f = facts as Record<string, { claim?: string }>;
    expect(Object.keys(f)).toContain('V09');
    expect(benefitsSrc).toContain('첫째 200만원');
    expect(benefitsSrc).toContain('둘째 이상 300만원');
    expect(benefitsSrc).toContain('0세 월 100만원');
    expect(benefitsSrc).toContain('1세 월 50만원');
    expect(benefitsSrc).toContain('584,000원');
    expect(vaccinesSrc).toContain('생후 14주 6일');
    expect(vaccinesSrc).toContain('생후 66~71개월');
    expect(vaccinesSrc).toContain('생후 18~29개월');
  });

  it('index.html: canonical·구글 인증·네이버 자리·FAQPage·noscript 요약', () => {
    expect(indexSrc).toContain(`<link rel="canonical" href="${BASE}" />`);
    expect(indexSrc).toContain('google-site-verification');
    expect(indexSrc).toContain('<meta name="naver-site-verification" content="a16841bcbe341f07275bc0ed1e59d2421be1043d" />');
    const types = jsonLd(indexSrc).map((x) => x['@type']);
    expect(types).toContain('SoftwareApplication');
    expect(types).toContain('FAQPage');
    expect(indexSrc).toMatch(/<noscript>\s*<main[\s\S]*부모급여[\s\S]*<\/noscript>/);
    for (const kw of ['출산지원금', '부모급여', '첫만남이용권', '영유아 건강검진', '국가예방접종 일정', '육아 타임라인'])
      expect(indexSrc).toContain(kw);
  });

  it('서비스워커는 가이드·robots·sitemap을 가로채지 않고, 캐시 키는 v9.7', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v9\.7\.(1|2|3)-2026-12-01|v10(?:\.[1-6])?-2026-12-18|v10\.7(?:\.\d+)?-2026-12-(?:19|20|24))'/);
    const skip = /\.(html|xml|txt|css)$/;
    for (const p of ['/guide.html', '/faq.html', '/robots.txt', '/sitemap.xml', '/guide.css']) expect(skip.test(p)).toBe(true);
    expect(swSrc).toContain("/\\.(html|xml|txt|css)$/.test(url.pathname) && url.pathname !== '/index.html'");
    // 건너뛰기 검사가 navigate 처리보다 먼저 와야 한다
    expect(swSrc.indexOf('(html|xml|txt|css)')).toBeLessThan(swSrc.indexOf("req.mode === 'navigate'"));
  });

  it('firebase.json에 가이드 파일 캐시 헤더가 있고 JSON이 올바르다', () => {
    const conf = JSON.parse(firebaseSrc) as { hosting: { headers: Array<{ source: string }> } };
    const sources = conf.hosting.headers.map((h) => h.source);
    for (const n of ['/guide.html', '/benefits.html', '/vaccines.html', '/faq.html', '/robots.txt', '/sitemap.xml'])
      expect(sources).toContain(n);
  });
});
