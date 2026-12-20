import { describe, expect, it } from 'vitest';
import { markCalendarForActive, migrateSaved, setCheckForActive } from '../src/lib/children';
import { buildICS } from '../src/lib/ics';
import type { Child } from '../src/types';
import home from '../src/pages/Home.tsx?raw';
import timeline from '../src/pages/Timeline.tsx?raw';
import calendarPage from '../src/pages/CalendarPage.tsx?raw';
import detail from '../src/components/EventDetailModal.tsx?raw';
import widget from '../src/components/WidgetModal.tsx?raw';
import sw from '../public/sw.js?raw';
import settings from '../src/pages/Settings.tsx?raw';
import editSheet from '../src/components/ChildEditSheet.tsx?raw';
import { formOf, payloadOf, sameChildInfo } from '../src/lib/childForm';
import { resolveAll, rankNow } from '../src/lib/engine';
import events from '../data/events.json';
import type { EventSeed } from '../src/types';

/**
 * v10.7.9 — 항목별 '캘린더에 추가'. 완료 체크처럼 카드·행·상세마다 하나씩 넣을 수 있고,
 * 넣은 기록은 아이마다 따로 남는다.
 */
const child: Child = { nickname: '토리', birthDate: '2026-06-01', isDueDate: false, gender: 'unknown' };
const base = () =>
  migrateSaved({
    children: [
      { ...child, id: 'a', completedIds: {} },
      { ...child, nickname: '둘째', id: 'b', completedIds: {} },
    ],
    activeChildId: 'a',
  });
const SRC: Record<string, string> = { home, timeline, calendarPage, detail, widget, sw };
const read = (k: string) => SRC[k];

describe('v10.7.9 항목별 캘린더 추가', () => {
  it('넣은 항목은 지금 아이에만 남고, 완료 체크와 섞이지 않는다', () => {
    const s = markCalendarForActive(base(), ['ev1'], 123);
    const a = s.children.find((c) => c.id === 'a')!;
    const b = s.children.find((c) => c.id === 'b')!;
    expect(a.calendarIds).toEqual({ ev1: 123 });
    expect(b.calendarIds).toBeUndefined();
    expect(a.completedIds).toEqual({});
    const s2 = setCheckForActive(s, 'ev1', true, 5);
    expect(s2.children[0].calendarIds).toEqual({ ev1: 123 });
  });

  it('한 번에 등록하면 여러 항목이 한꺼번에 표시되고, 빈 목록은 그대로', () => {
    const s = markCalendarForActive(base(), ['x', 'y'], 7);
    expect(s.children[0].calendarIds).toEqual({ x: 7, y: 7 });
    const same = base();
    expect(markCalendarForActive(same, [])).toBe(same);
  });

  it('다시 열어도(저장 → 불러오기) 넣은 기록이 남는다', () => {
    const saved = JSON.parse(JSON.stringify(markCalendarForActive(base(), ['ev1'], 9)));
    expect(migrateSaved(saved).children[0].calendarIds).toEqual({ ev1: 9 });
  });

  it('항목 하나 캘린더 파일은 일정 1개, 같은 항목은 같은 UID(다시 넣어도 겹치지 않음)', () => {
    const ev = {
      id: 'ev1', title: '테스트', cat: 'ADM', fromISO: '2027-01-01', toISO: '2027-01-10', url: 'https://x', verifiedAt: '2026-12-20', src: [],
    } as unknown as Parameters<typeof buildICS>[0][number];
    const one = buildICS([ev], child, ['D-1']);
    const again = buildICS([ev], child, ['D-1']);
    expect((one.match(/BEGIN:VEVENT/g) || []).length).toBe(1);
    expect(one.match(/UID:.*/)?.[0]).toBe(again.match(/UID:.*/)?.[0]);
  });

  it('홈 카드·타임라인·캘린더 목록·상세 시트에 버튼이 붙고, 한 번에 등록도 기록한다', () => {
    expect(read('home')).toContain('onAddCalendar={() => cal.add(e)}');
    expect(read('timeline').match(/onAddCalendar=\{\(\) => cal\.add\(e\)\}/g)).toHaveLength(2);
    expect(read('calendarPage')).toContain('onAddCalendar={() => cal.add(e)}');
    expect(read('detail')).toContain('이 일정만 캘린더에 추가');
    expect(read('detail')).toContain('cal-detail-btn');
    for (const f of ['home', 'calendarPage', 'widget'])
      expect(read(f), f).toContain('markCalendar(targets.map((e) => e.id))');
  });

  it('서비스워커 캐시 키를 올렸다', () => {
    expect(read('sw')).toContain("const CACHE = 'gachi-baby-v10.7.9-2026-12-20';");
  });
});

describe('v10.7.9 출산예정일 바꾸면 바로 일정 반영', () => {
  it('설정 수정 화면과 홈의 아이 정보 시트 모두 바로 저장한다', () => {
    expect(settings).toContain("useLiveChildSave(editing?.mode === 'edit' ? editing.id : null, form)");
    expect(editSheet).toContain('useLiveChildSave(child.id, form)');
  });

  it('바뀐 게 없으면 다시 쓰지 않고, 날짜가 바뀌면 다르다고 본다', () => {
    const due: Child = { nickname: '토리', birthDate: '2027-07-31', isDueDate: true, dueDate: '2027-07-31', gestWeeks: 40, region: '남양주시', birthOrder: 1, gender: 'unknown' };
    expect(sameChildInfo(due, payloadOf(formOf(due)))).toBe(true);
    expect(sameChildInfo(due, payloadOf({ ...formOf(due), birthDate: '2027-02-07' }))).toBe(false);
  });

  it('예정일을 바꾸면 맨 위 할 일도 그 주차에 맞게 바뀐다(8주 → 33주)', () => {
    const seeds = events as EventSeed[];
    const mk = (d: string): Child => ({ nickname: '토리', birthDate: d, isDueDate: true, dueDate: d, gestWeeks: 40, birthOrder: 1, gender: 'unknown' });
    const top = (d: string) => rankNow(resolveAll(seeds, mk(d), '2026-12-20', {})).slice(0, 3).map((e) => e.id);
    expect(top('2027-07-31')).not.toEqual(top('2027-02-07'));
    expect(top('2027-02-07')).toContain('pre_tdap');
  });
});
