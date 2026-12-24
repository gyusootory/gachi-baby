import { describe, expect, it } from 'vitest';
import { LUCKY_CAT_KO, luckyOn, parseSaved, type SavedItem } from '../src/lib/luckySaved';
import { KEYS } from '../src/lib/storageKeys';
import calSrc from '../src/pages/CalendarPage.tsx?raw';
import gridSrc from '../src/components/MonthGrid.tsx?raw';
import luckySrc from '../src/pages/LuckyDay.tsx?raw';
import mySrc from '../src/components/luckyday/MySchedule.tsx?raw';
import settingsSrc from '../src/pages/Settings.tsx?raw';
import storeSrc from '../src/lib/store.tsx?raw';
import homeSrc from '../src/pages/Home.tsx?raw';
import timelineSrc from '../src/pages/Timeline.tsx?raw';
import indexHtml from '../index.html?raw';
import swSrc from '../public/sw.js?raw';

const item = (p: Partial<SavedItem>): SavedItem => ({
  id: 'move|2027-01-10|',
  cat: 'move',
  date: '2027-01-10',
  b: null,
  when: '1월 10일(일)',
  total: 82,
  grade: '대길',
  g: 1,
  line: '손 없는 날',
  who: '본인',
  at: 0,
  ...p,
});

describe('v10.6 저장한 길일 — 길일찾기·캘린더 공용 저장소', () => {
  it('잘못된 값은 거르고 맞는 값만 읽는다', () => {
    const raw = JSON.stringify([item({}), { id: 'x', cat: 'zzz', date: '2027-01-01' }, { id: 'y', cat: 'wed', date: '2027/1/1' }, null]);
    expect(parseSaved(raw).map((s) => s.id)).toEqual(['move|2027-01-10|']);
    expect(parseSaved('not json')).toEqual([]);
    expect(LUCKY_CAT_KO.birth).toBe('출산');
  });
  it('그날 저장한 길일만, 출산은 시각 순', () => {
    const list = [item({ id: 'a', cat: 'birth', b: 6 }), item({ id: 'b', cat: 'birth', b: 3 }), item({ id: 'c', date: '2027-01-11' })];
    expect(luckyOn(list, '2027-01-10').map((s) => s.id)).toEqual(['b', 'a']);
  });
  it('같은 저장 키를 쓰고, 전체 초기화 때 다시 읽는다', () => {
    expect(KEYS.luckySaved).toBe('gachi-baby:lucky-day-saved');
    expect(storeSrc).toContain('reloadSaved()');
    expect(luckySrc).toContain('useLuckySaved()');
  });
});

describe('v10.6 캘린더 = 육아 일정 + 저장한 길일', () => {
  it('캘린더가 저장한 길일을 읽어 달력 점·날짜 목록에 보여 준다', () => {
    expect(calSrc).toContain('useLuckySaved()');
    expect(calSrc).toContain("'LUCKY'");
    expect(calSrc).toContain('lucky={luckyMap}');
    expect(gridSrc).toContain('cal-lucky');
    expect(calSrc).toContain('downloadDayICS(');
  });
  it("길일찾기 '캘린더에서 보기' ↔ 캘린더 길일 → 길일찾기 '저장한 길일'", () => {
    expect(luckySrc).toContain("navigate('/calendar?lucky=1')");
    expect(calSrc).toContain("navigate('/lucky-day?view=saved')");
    expect(luckySrc).toContain("params.get('view') === 'saved'");
    expect(mySrc).toContain('캘린더에서 육아 일정과 함께 보기');
    expect(luckySrc).toContain('저장한 길일');
    expect(luckySrc).not.toContain('>\n            내 일정');
  });
});

describe('v10.6 정보 화면 → 설정 > 기기 정보 > 앱 정보', () => {
  it('개인정보·주의·출처·서체 표기만 남기고 긴 변경 기록은 없앴다', () => {
    expect(settingsSrc).toContain('<strong>앱 정보</strong>');
    expect(settingsSrc).toContain('공식 출처');
    expect(settingsSrc).toContain('경기천년제목체');
    expect(settingsSrc).toContain("params.get('tab') === 'device'");
    expect(settingsSrc).not.toContain('to="/about"');
  });
  it('홈 바로가기 줄은 없고, 전체 일정은 뒤로 가기 버튼이 있다', () => {
    expect(homeSrc).not.toContain('quick-links');
    expect(timelineSrc).toContain('aria-label="홈으로"');
  });
  it('검색 정보에서 육아 가이드 항목을 뺐다', () => {
    expect(indexHtml).not.toContain('육아 가이드 글');
  });
  it('캐시 키 v10.6', () => {
    expect(swSrc).toMatch(/const CACHE = 'gachi-baby-(?:v10\.6-2026-12-18|v10\.7(?:\.\d+)?-2026-12-(?:19|20|24))';/);
  });
});
