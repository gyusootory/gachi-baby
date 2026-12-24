import { describe, expect, it } from 'vitest';
import {
  CAT,
  computeDays,
  defaultOpts,
  openShared,
  parseIso,
  rangeError,
  shareCode,
  shareUrl,
  slotsOf,
  toPerson,
  type DayRes,
} from '../src/lib/lucky-day/logic';
import { fromNamingParent, migrateLegacyLucky, parseFamily, toNamingParent } from '../src/lib/familyProfile';
import { ANALYTICS_KEYS, APP_DATA_PREFIXES, KEYS, clearAppData } from '../src/lib/storageKeys';
import { mergeExtraInto, type HanjaRow } from '../src/lib/naming';
import { noticeSig, noticeUpdates } from '../src/components/naming/NamingExtras';
import { HANJA_UPDATES } from '../src/lib/naming/data/updates';
import { buildDayICS } from '../src/lib/moduleIcs';
import { EVENT_LABEL } from '../src/lib/analytics';

import appSrc from '../src/App.tsx?raw';
import luckySrc from '../src/pages/LuckyDay.tsx?raw';
import resultsSrc from '../src/components/luckyday/Results.tsx?raw';
import mySrc from '../src/components/luckyday/MySchedule.tsx?raw';
import partsSrc from '../src/components/luckyday/parts.tsx?raw';
import logicSrc from '../src/lib/lucky-day/logic.ts?raw';
import namingSrc from '../src/pages/Naming.tsx?raw';
import extrasSrc from '../src/components/naming/NamingExtras.tsx?raw';
import adminSrc from '../src/admin/main.ts?raw';
import adminApiSrc from '../src/admin/api.ts?raw';
import reportInputSrc from '../src/lib/naming/reportInput.ts?raw';
import storeSrc from '../src/lib/store.tsx?raw';
import sitemap from '../public/sitemap.xml?raw';
import indexHtml from '../index.html?raw';
import swSrc from '../public/sw.js?raw';

const ymd = (s: string) => parseIso(s)!;

describe('v10.4 길일찾기 — 원본 로직 이식', () => {
  it('출산은 엄마·아빠 칸, 본인 칸만 필수', () => {
    const s = slotsOf('birth', 'dad');
    expect(s.map((x) => x[0])).toEqual(['mom', 'dad']);
    // 세 번째 값 1 = 선택 입력(원본 슬롯 형식)
    expect(s.find((x) => x[0] === 'dad')![2]).toBe(0);
    expect(s.find((x) => x[0] === 'mom')![2]).toBe(1);
    expect(s.find((x) => x[0] === 'dad')![1]).toContain('(본인)');
  });

  it('출산 기본 기간은 예정일 3주 전 ~ 하루 전(오늘 이후로)', () => {
    const o = defaultOpts('birth', ymd('2026-12-18'), 'seoul', '2027-02-01') as { from: string; to: string };
    expect(o.from).toBe('2027-01-11');
    expect(o.to).toBe('2027-01-31');
    const near = defaultOpts('birth', ymd('2026-12-18'), 'seoul', '2026-12-25') as { from: string; to: string };
    expect(near.from).toBe('2026-12-19');
  });

  it('기간 검사 문구', () => {
    expect(rangeError('birth', { from: '2027-01-01', to: '2027-03-01', pref: 'all', region: 'seoul', check: '' })).toBe('기간은 최대 31일까지예요');
    expect(rangeError('birth', { from: '2027-01-10', to: '2027-01-01', pref: 'all', region: 'seoul', check: '' })).toBe('종료일이 시작일보다 앞이에요');
    expect(rangeError('move', { from: '', span: 3, wk: 'all', dir: '', check: '' })).toBe('기간을 넣어 주세요');
  });

  it('공유 링크는 생년월일 없이 같은 결과를 다시 만든다', () => {
    const p = toPerson({ gender: 'M', cal: 'solar', leap: false, bdate: '1990-05-05', time: '' }, '본인')!;
    const r = computeDays('move', [p], ymd('2027-01-01'), ymd('2027-01-31'), { wk: 'all', dir: '' }, false) as DayRes;
    const code = shareCode(r);
    expect(atob(code.replace(/-/g, '+').replace(/_/g, '/'))).not.toContain('1990-05-05');
    expect(shareUrl(r)).toMatch(/^https:\/\/gachi-baby\.web\.app\/lucky-day\?r=/);
    const back = openShared(code) as DayRes;
    expect(back.shared).toBe(true);
    expect(back.days.length).toBe(r.days.length);
    expect(back.days[0].total).toBe(r.days[0].total);
  });

  it('잘못된 공유 링크는 null', () => {
    expect(openShared('garbage')).toBeNull();
    expect(openShared(btoa(JSON.stringify({ v: 2, c: 'move', f: '2027-01-01', t: '2027-01-02', P: [] })))).toBeNull();
  });

  it('화면 글에 "택일" 대신 "길일찾기"', () => {
    for (const s of [luckySrc, resultsSrc, mySrc, partsSrc, logicSrc]) expect(s).not.toContain('택일');
    expect(CAT.move.ko).toBe('이사');
  });

  it('길일찾기·작명은 아이 등록 없이 열린다', () => {
    expect(appSrc).toMatch(/path="\/lucky-day"\s+element=\{\s*<PublicModule>/);
    expect(appSrc).toMatch(/path="\/naming"\s+element=\{\s*<PublicModule>/);
  });
});

describe('v10.4 가족 정보(엄마·아빠) 하나로', () => {
  it('parseFamily 기본값과 정리', () => {
    const f = parseFamily(JSON.stringify({ selfRole: 'dad', mom: { bdate: '1992-01-02', cal: 'lunar', leap: true } }))!;
    expect(f.selfRole).toBe('dad');
    expect(f.mom).toMatchObject({ bdate: '1992-01-02', cal: 'lunar', leap: true });
    expect(f.dad.bdate).toBe('');
    expect(parseFamily('x')).toBeNull();
  });

  it('옛 길일찾기 {me, partner}를 엄마·아빠로 옮긴다', () => {
    const f = migrateLegacyLucky(JSON.stringify({ me: { gender: 'M', bdate: '1990-01-01' }, partner: { bdate: '1991-02-02', lunar: true } }))!;
    expect(f.selfRole).toBe('dad');
    expect(f.dad.bdate).toBe('1990-01-01');
    expect(f.mom).toMatchObject({ bdate: '1991-02-02', cal: 'lunar' });
    expect(migrateLegacyLucky(JSON.stringify({}))).toBeNull();
  });

  it('작명 입력 형식과 서로 바뀐다(윤달 포함)', () => {
    const p = { bdate: '1990-03-03', cal: 'lunar' as const, leap: true, time: '07:30' };
    expect(toNamingParent(p)).toEqual({ date: '1990-03-03', time: '07:30', cal: 'leap' });
    expect(fromNamingParent(toNamingParent(p))).toEqual(p);
  });
});

describe('v10.4 저장 키 · 초기화', () => {
  it('초기화는 앱 데이터만 지우고 방문 통계 키는 남긴다', () => {
    const m = new Map<string, string>([
      [KEYS.app, '1'],
      [KEYS.family, '1'],
      [KEYS.luckySaved, '1'],
      [KEYS.namingSaveHintOff, '1'],
      ['gachi-baby:prep:hospital', '1'],
      ...ANALYTICS_KEYS.map((k) => [k, '1'] as [string, string]),
      ['other-app', '1'],
    ]);
    const ls = {
      get length() {
        return m.size;
      },
      key: (i: number) => [...m.keys()][i] ?? null,
      removeItem: (k: string) => void m.delete(k),
    };
    clearAppData(ls);
    expect([...m.keys()].sort()).toEqual([...ANALYTICS_KEYS, 'other-app'].sort());
    // v10.7: 가이드·가족 투표 접두사는 없앴다(읽지도 않으므로 지울 필요도 없다)
    expect([...APP_DATA_PREFIXES]).toEqual(['gachi-baby:prep:']);
  });

  it('앱 전체 초기화가 가족 정보도 함께 비운다', () => {
    expect(storeSrc).toMatch(/clearAppData\(\)/);
    expect(storeSrc).toMatch(/reloadFamily\(\)/);
  });
});

describe('v10.4 작명 — 관리자 추가 한자 · 제보 · 의견 · 공지', () => {
  it('mergeExtraInto: 없는 글자는 더하고, 있는 글자는 뜻만 한 번 이어 붙인다', () => {
    const rows: HanjaRow[] = [['玹', '현', '검은 옥', 10, '土', 96, '옥돌', 1]];
    mergeExtraInto(rows, [
      { ch: '玹', eum: '현', hun: '옥돌', strokes: 10, elem: '土' },
      { ch: '玹', eum: '현', hun: '옥돌', strokes: 10, elem: '土' },
      { ch: '珢', eum: '은', hun: '옥돌', strokes: 11, elem: '金' },
    ]);
    expect(rows[0][2]).toBe('검은 옥·옥돌');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(['珢', '은', '옥돌', 11, '金', 0, '옥돌', 1]);
  });

  it('공지: 원본 목록 + 관리자 추가(공지 끔 제외)를 날짜별로, 최신이 먼저', () => {
    const list = noticeUpdates(HANJA_UPDATES, [
      { ch: '珢', eum: '은', hun: '옥돌', created_at: '2026-12-16T16:30:00Z' },
      { ch: '璟', eum: '경', hun: '옥빛', created_at: '2026-12-17T01:00:00Z', notice: false },
    ]);
    expect(list[0].date).toBe('2026-12-17');
    expect(list[0].chars.map((c) => c[0])).toEqual(['珢']);
    expect(list.some((u) => u.chars.some((c) => c[0] === '璟'))).toBe(false);
    expect(noticeSig(list[0])).toBe('2026-12-17:珢');
  });

  it('제보·의견은 이벤트가 아니라 전용 테이블로, 원본 안내 문구 그대로', () => {
    expect('hanja_report' in EVENT_LABEL).toBe(false);
    expect('feedback' in EVENT_LABEL).toBe(false);
    expect(EVENT_LABEL.client_error).toBe('오류 신호');
    expect(extrasSrc).toContain('postNamingReport');
    expect(extrasSrc).toContain('postNamingFeedback');
    expect(reportInputSrc).toContain('소리(음)나 한자 중 하나는 입력해 주세요');
    expect(extrasSrc).toContain('이미 앱에 있는 한자예요 🙂');
    expect(extrasSrc).toContain('찾는 글자가 아니에요 · 그래도 제보하기');
    expect(extrasSrc).toContain('인터넷 연결을 확인하고 다시 시도해 주세요');
    expect(extrasSrc).toContain('maxLength={500}');
    expect(namingSrc).toMatch(/fetchExtra\(\)/);
    expect(namingSrc).toContain('<NamingNotice');
  });

  it('관리자 화면은 제보·의견을 전용 테이블에서 읽는다(이벤트 조회 없음)', () => {
    expect(adminSrc).not.toContain('hanja_report');
    expect(adminSrc).not.toMatch(/event=in\.\([^)]*feedback/);
    expect(adminSrc).not.toContain('fetchBabyNamingRows');
    expect(adminApiSrc).toContain('naming_reports');
    expect(adminApiSrc).toContain('naming_feedback');
  });
});

describe('v10.4 P1 — 검색·캘린더·탭 힌트·캐시', () => {
  it('사이트맵·featureList에 길일찾기·작명', () => {
    expect(sitemap).toContain('https://gachi-baby.web.app/lucky-day');
    expect(sitemap).toContain('https://gachi-baby.web.app/naming');
    expect(indexHtml).toContain('길일찾기');
    expect(indexHtml).toContain('아기 이름 추천');
    expect(indexHtml.match(/"FAQPage"/g)?.length).toBe(1);
  });

  it('하루짜리 .ics: 종일 일정 · 다음 날 종료 · 줄바꿈 CRLF', () => {
    const s = buildDayICS('2026-12-31', '이사, 좋은 날', '설명; 테스트', 'move|2026-12-31|');
    expect(s).toContain('DTSTART;VALUE=DATE:20261231');
    expect(s).toContain('DTEND;VALUE=DATE:20270101');
    expect(s).toContain('SUMMARY:이사\\, 좋은 날');
    expect(s).toContain('DESCRIPTION:설명\\; 테스트');
    expect(s.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('서비스워커 캐시 키 v10.4', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v10\.[4-6]-2026-12-18|v10\.7(?:\.\d+)?-2026-12-(?:19|20|24))';/);
  });
});
