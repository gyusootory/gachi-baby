import { describe, expect, it } from 'vitest';
import { EVENT_LABEL, PAGE_LABEL, isTrackableUrl, readSource } from '../src/lib/analytics';
import {
  addDays,
  bucketOf,
  change,
  demoRows,
  featureUsage,
  funnel,
  hourly,
  inRange,
  kstDay,
  pageUsage,
  previousRange,
  referrerGroups,
  spanDays,
  stageSplit,
  summarize,
  timeSeries,
  topChecked,
  weekdayOf,
  weekly,
  type StatRow,
} from '../src/admin/stats';
import analyticsSrc from '../src/lib/analytics.ts?raw';
import appSrc from '../src/App.tsx?raw';
import mainSrc from '../src/main.tsx?raw';
import toggleSrc from '../src/lib/useToggleCheck.ts?raw';
import registerSrc from '../src/lib/register.ts?raw';
import onboardingSrc from '../src/pages/Onboarding.tsx?raw';
import settingsInfoSrc from '../src/pages/Settings.tsx?raw';
import adminHtml from '../admin.html?raw';
import indexHtml from '../index.html?raw';
import viteSrc from '../vite.config.ts?raw';
import firebaseSrc from '../firebase.json?raw';
import sqlSrc from '../supabase/baby_events.sql?raw';
import swSrc from '../public/sw.js?raw';

/**
 * v9.5 · 관리자 통계 화면(/admin) + 익명 이용 통계
 * - 유입 경로 읽기·통계를 보낼 주소 판단이 맞는가
 * - 일별·주별·월별 방문/순 방문자, 기능·화면 사용, 이용 흐름, 유입 경로 계산이 맞는가
 * - 앱이 개인정보(이름·생년월일 등)를 보내지 않는가
 * - 관리자 화면이 앱과 따로 빌드되고, 서비스워커·호스팅 설정이 맞는가
 */

const row = (p: Partial<StatRow> & { created_at: string; event: string; visitor: string }): StatRow => ({
  session: p.visitor + '-s',
  device: 'mobile',
  app_mode: 'web',
  referrer: null,
  meta: {},
  ...p,
});

// 한국 시간 2026-11-28(토) ~ 2026-12-01(화)
const ROWS: StatRow[] = [
  row({ created_at: '2026-11-28T01:00:00Z', event: 'visit', visitor: 'a', session: 'a1', meta: { new_visitor: true }, referrer: 'kakaotalk' }),
  row({ created_at: '2026-11-28T01:01:00Z', event: 'page', visitor: 'a', session: 'a1', meta: { page: '/home' } }),
  row({ created_at: '2026-11-28T01:02:00Z', event: 'check', visitor: 'a', session: 'a1', meta: { id: 'admin_birth_report' } }),
  row({ created_at: '2026-11-28T02:00:00Z', event: 'visit', visitor: 'b', session: 'b1', meta: { new_visitor: true, ref_kw: '출산 지원금' }, referrer: 'm.search.naver.com' }),
  // 같은 날 a가 다시 옴 → 방문 2회, 순 방문자는 그대로
  row({ created_at: '2026-11-28T12:00:00Z', event: 'visit', visitor: 'a', session: 'a2', meta: { new_visitor: false } }),
  row({ created_at: '2026-11-28T12:01:00Z', event: 'calendar_add', visitor: 'a', session: 'a2', meta: { count: 86 } }),
  // 한국 시간 11-30 00:30 (UTC로는 11-29)
  row({ created_at: '2026-11-29T15:30:00Z', event: 'visit', visitor: 'b', session: 'b2', meta: { new_visitor: false }, device: 'desktop' }),
  row({ created_at: '2026-11-29T15:31:00Z', event: 'check', visitor: 'b', session: 'b2', meta: { id: 'admin_birth_report' } }),
  row({ created_at: '2026-11-29T15:32:00Z', event: 'uncheck', visitor: 'b', session: 'b2', meta: { id: 'admin_birth_report' } }),
  row({ created_at: '2026-11-30T23:00:00Z', event: 'visit', visitor: 'c', session: 'c1', meta: { new_visitor: true, utm: { source: 'naver_cafe', content: '공지글' } }, referrer: 'naver_cafe' }),
  row({ created_at: '2026-11-30T23:01:00Z', event: 'onboard_done', visitor: 'c', session: 'c1', meta: { stage: 'prenatal' } }),
];

describe('v9.5 · 유입 경로 읽기', () => {
  const HERE = 'https://gachi-baby.web.app/';
  it('홍보 링크(utm)가 가장 먼저다', () => {
    const s = readSource(HERE + '?utm_source=naver_cafe&utm_content=공지', 'https://m.search.naver.com/x?query=a', '');
    expect(s.referrer).toBe('naver_cafe');
    expect(s.meta.utm).toEqual({ source: 'naver_cafe', content: '공지' });
  });
  it('검색 사이트에서 오면 검색어만 남긴다', () => {
    const s = readSource(HERE, 'https://m.search.naver.com/search.naver?where=m&query=%EC%B6%9C%EC%82%B0+%EC%A7%80%EC%9B%90%EA%B8%88&sm=abc', '');
    expect(s).toEqual({ referrer: 'm.search.naver.com', meta: { ref_kw: '출산 지원금' } });
  });
  it('블로그 글은 글 번호만 남기고 다른 물음표 뒤 값은 버린다', () => {
    const s = readSource(HERE, 'https://m.blog.naver.com/PostView.naver?blogId=mom&logNo=2236&trackingCode=secret', '');
    expect(s.meta.ref_url).toBe('m.blog.naver.com/PostView.naver?blogId=mom&logNo=2236');
    expect(JSON.stringify(s)).not.toContain('secret');
  });
  it('주소를 숨기는 카카오톡 안 브라우저도 알아본다', () => {
    expect(readSource(HERE, '', 'Mozilla/5.0 (iPhone) KAKAOTALK 10.4.0').referrer).toBe('kakaotalk');
  });
  it('우리 사이트 안에서 이동한 건 유입으로 보지 않는다', () => {
    expect(readSource(HERE + 'home', 'https://gachi-baby.web.app/timeline', '').referrer).toBe('');
  });
});

describe('v9.5 · 통계를 보내는 곳', () => {
  it('실제 서비스 주소만 보낸다', () => {
    expect(isTrackableUrl('https://gachi-baby.web.app/home')).toBe(true);
    expect(isTrackableUrl('http://localhost:5173/home')).toBe(false);
    expect(isTrackableUrl('https://gachi-baby--pr12-abc.web.app/')).toBe(false);
    expect(isTrackableUrl('https://gachi-baby.web.app/admin')).toBe(false);
    expect(isTrackableUrl('https://gachi-baby.web.app/admin.html')).toBe(false);
  });
  it('자동화 브라우저와 관리자가 뺀 기기에서는 보내지 않는다', () => {
    expect(analyticsSrc).toContain('navigator.webdriver');
    expect(analyticsSrc).toContain('OPT_OUT_KEY');
  });
  it('앱이 보내는 기록에 아이 정보가 들어가지 않는다', () => {
    const sendBody = analyticsSrc.slice(analyticsSrc.indexOf('function send('), analyticsSrc.indexOf('export function initAnalytics'));
    for (const bad of ['nickname', 'birthDate', 'dueDate', 'region', 'gender', 'birthOrder']) {
      expect(sendBody).not.toContain(bad);
    }
    // 온보딩은 임신 중/출생 후 구분만
    expect(onboardingSrc).toContain("track('onboard_done', { stage: mode === 'due' ? 'prenatal' : 'born' })");
  });
  it('앱 곳곳에서 기록한다 — 시작·화면 이동·완료 체크·캘린더 등록', () => {
    expect(mainSrc).toContain('initAnalytics()');
    expect(appSrc).toContain("track('page', { page: location.pathname })");
    expect(toggleSrc).toContain("track(event.done ? 'uncheck' : 'check', { id: event.id })");
    expect(registerSrc).toContain("track('calendar_add'");
  });
  it('기록 종류마다 관리자 화면 이름표가 있다', () => {
    expect(Object.keys(EVENT_LABEL)).toEqual(expect.arrayContaining(['visit', 'page', 'check', 'calendar_add', 'share_app']));
    expect(PAGE_LABEL['/home']).toBe('홈');
  });
  it('설정 > 기기 정보 > 앱 정보의 개인정보 안내에 익명 통계를 알린다', () => {
    expect(settingsInfoSrc).toContain('익명 통계');
  });
});

describe('v9.5 · 날짜 계산 (한국 시간)', () => {
  it('UTC 15시 이후는 한국 날짜로 다음 날이다', () => {
    expect(kstDay('2026-11-29T15:30:00Z')).toBe('2026-11-30');
  });
  it('날짜 더하기·기간 길이·요일', () => {
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02');
    expect(spanDays('2026-11-24', '2026-11-30')).toBe(7);
    expect(weekdayOf('2026-11-30')).toBe(0); // 월요일
    expect(weekdayOf('2026-11-29')).toBe(6); // 일요일
  });
  it('바로 앞 같은 길이 기간', () => {
    expect(previousRange('2026-11-24', '2026-11-30')).toEqual({ from: '2026-11-17', to: '2026-11-23' });
  });
  it('주는 월요일, 월은 YYYY-MM 으로 묶는다', () => {
    expect(bucketOf('2026-11-29', 'week')).toBe('2026-11-23');
    expect(bucketOf('2026-12-01', 'week')).toBe('2026-11-30');
    expect(bucketOf('2026-12-01', 'month')).toBe('2026-12');
  });
});

describe('v9.5 · 방문 통계', () => {
  it('순 방문자·방문 수·신규·기능 사용률', () => {
    const s = summarize(ROWS);
    expect(s.visitors).toBe(3); // a, b, c
    expect(s.visits).toBe(5); // a1, b1, a2, b2, c1
    expect(s.newVisitors).toBe(3);
    expect(s.returning).toBe(0);
    expect(s.pageviews).toBe(1);
    expect(s.activeRate).toBeCloseTo(4 / 5); // a1·a2·b2·c1 에서 기능 사용
  });
  it('일별: 빈 날도 0으로 채우고, 같은 날 두 번 온 사람은 한 명으로 센다', () => {
    const d = timeSeries(ROWS, '2026-11-28', '2026-12-01', 'day');
    expect(d.map((b) => [b.key, b.visitors, b.visits])).toEqual([
      ['2026-11-28', 2, 3],
      ['2026-11-29', 0, 0],
      ['2026-11-30', 1, 1],
      ['2026-12-01', 1, 1],
    ]);
  });
  it('주별: 한 주 안에서 겹치는 사람은 한 번만 센다', () => {
    const w = timeSeries(ROWS, '2026-11-28', '2026-12-01', 'week');
    expect(w.map((b) => [b.key, b.from, b.to, b.visitors, b.visits])).toEqual([
      ['2026-11-23', '2026-11-28', '2026-11-29', 2, 3],
      ['2026-11-30', '2026-11-30', '2026-12-01', 2, 2],
    ]);
  });
  it('월별 묶음', () => {
    const m = timeSeries(ROWS, '2026-11-28', '2026-12-01', 'month');
    expect(m.map((b) => [b.label, b.visitors])).toEqual([
      ['11월', 2],
      ['12월', 1],
    ]);
  });
  it('기간 자르기와 지난 기간 대비', () => {
    expect(inRange(ROWS, '2026-12-01', '2026-12-01').map((r) => r.visitor)).toEqual(['c', 'c']);
    expect(change(12, 10)).toBe(20);
    expect(change(5, 0)).toBeNull();
  });
  it('시간대·요일', () => {
    const h = hourly(ROWS);
    expect(h[10]).toBe(1); // 01:00Z = 10시
    expect(h[0]).toBe(1); // 15:30Z = 0시
    expect(h.reduce((a, b) => a + b, 0)).toBe(5);
    expect(weekly(ROWS)[5]).toBe(3); // 토요일 3번
  });
});

describe('v9.5 · 기능·유입 통계', () => {
  it('주 사용 기능은 쓴 사람 수 순서', () => {
    const f = featureUsage(ROWS);
    expect(f[0]).toMatchObject({ key: 'check', label: '일정 완료 체크', count: 2, users: 2 });
    expect(f.map((x) => x.key)).not.toContain('visit');
    expect(f.map((x) => x.key)).not.toContain('page');
  });
  it('화면별 이용', () => {
    expect(pageUsage(ROWS)).toEqual([{ key: '/home', label: '홈', count: 1, users: 1 }]);
  });
  it('많이 완료한 일정은 취소한 만큼 뺀다', () => {
    expect(topChecked(ROWS, (id) => id.toUpperCase())).toEqual([
      { key: 'admin_birth_report', label: 'ADMIN_BIRTH_REPORT', count: 1, users: 1 },
    ]);
  });
  it('이용 흐름', () => {
    expect(funnel(ROWS)).toEqual([
      ['방문', 5],
      ['기능 사용', 4],
      ['일정 완료 체크', 2],
      ['캘린더 등록·공유', 1],
    ]);
  });
  it('첫 등록 단계', () => {
    expect(stageSplit(ROWS)).toEqual([
      ['임신 중(출생 예정일)', 1],
      ['출생 후(생년월일)', 0],
    ]);
  });
  it('유입 경로를 네이버 통계처럼 경로 → 검색어로 묶는다', () => {
    const g = referrerGroups(ROWS);
    expect(g[0]).toMatchObject({ name: '직접 방문·알 수 없음', n: 2 });
    const naver = g.find((x) => x.name === '네이버 통합검색_모바일');
    expect(naver?.details[0]).toMatchObject({ text: '🔍 출산 지원금', n: 1 });
    expect(g.find((x) => x.name === '카카오톡')?.n).toBe(1);
    expect(g.find((x) => x.name === '📌 홍보 링크')?.details[0].text).toBe('네이버 카페 · 공지글');
  });
  it('예시 데이터도 같은 계산으로 그려진다', () => {
    const rows = demoRows('2026-11-01', '2026-11-30', ['admin_birth_report', 'admin_card']);
    const s = summarize(inRange(rows, '2026-11-01', '2026-11-30'));
    expect(s.visitors).toBeGreaterThan(50);
    expect(s.visits).toBeGreaterThanOrEqual(s.visitors);
  });
});

describe('v9.5 · 관리자 화면 배포 설정', () => {
  it('관리자 화면은 앱과 따로 빌드되고 검색에 나오지 않는다', () => {
    expect(viteSrc).toContain("admin: 'admin.html'");
    expect(adminHtml).toContain('noindex, nofollow');
    expect(adminHtml).toContain('/src/admin/main.ts');
    expect(mainSrc).not.toContain('admin');
  });
  it('관리자 화면 아이콘은 실서비스와 같은 세트다', () => {
    for (const icon of ['/favicon-32-v7.png', '/favicon-64-v7.png', '/icon-192-v7.png', '/apple-touch-icon-v7.png']) {
      expect(adminHtml).toContain(`href="${icon}"`);
      expect(indexHtml).toContain(`href="${icon}"`);
    }
  });
  it('/admin 주소가 관리자 화면으로 이어진다', () => {
    const fb = JSON.parse(firebaseSrc) as { hosting: { rewrites: { source: string; destination: string }[] } };
    expect(fb.hosting.rewrites[0]).toEqual({ source: '/admin', destination: '/admin.html' });
    expect(fb.hosting.rewrites.at(-1)?.source).toBe('**');
  });
  it('서비스워커는 관리자 화면을 캐시하지 않고 캐시 키를 v9.5로 올렸다', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v9\.(5|6|7|7\.1|7\.2|7\.3)-2026-12-01|v10(?:\.[1-6])?-2026-12-18|v10\.7(?:\.\d+)?-2026-12-(?:19|20|24))'/);
    expect(swSrc).toContain("url.pathname.startsWith('/admin')");
  });
  it('저장소 표는 기록만 누구나, 조회는 관리자만', () => {
    expect(sqlSrc).toContain('create table if not exists public.baby_events');
    expect(sqlSrc).toContain('enable row level security');
    expect(sqlSrc).toMatch(/for select to authenticated\s+using \(\(auth\.jwt\(\) ->> 'email'\) = 'admin@example\.com'\)/);
    expect(sqlSrc).not.toMatch(/for (update|delete)/);
  });
});
