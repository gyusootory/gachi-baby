import type { Alarm } from './ics';
import { buildICS } from './ics';
import { downloadText, icsFilename } from './download';
import type { Cat, Child, Prefs, ResolvedEvent } from '../types';
import { CAT_ORDER } from './format';
import { track } from './analytics';

export const ALARM_CHOICES: { key: Alarm; label: string }[] = [
  { key: 'D-7', label: '7일 전' },
  { key: 'D-1', label: '하루 전' },
  { key: 'D-0', label: '당일 아침' },
];

/** 캘린더로 보낼 일정: 설정에서 고른 카테고리 (기본은 4개 전부) */
export function calendarTargets(events: ResolvedEvent[], prefs: Prefs): ResolvedEvent[] {
  const cats = (prefs.icsCats ?? CAT_ORDER).filter((c): c is Cat => CAT_ORDER.includes(c));
  const chosen = cats.length ? cats : CAT_ORDER;
  return events.filter((e) => chosen.includes(e.cat));
}

/**
 * '캘린더에 등록하기' 한 번으로 기기 캘린더 앱의 추가 화면이 열리도록
 * 캘린더 파일을 만들어 내려보낸다. 보낸 일정 수를 돌려준다.
 */
export function registerCalendar(
  events: ResolvedEvent[],
  child: Child,
  alarms: Alarm[],
  today: string
): number {
  if (!events.length) return 0;
  const ics = buildICS(events, child, alarms.length ? alarms : ['D-7', 'D-1']);
  downloadText(icsFilename(child.nickname, today), ics, 'text/calendar;charset=utf-8');
  track('calendar_add', { count: events.length, alarms: alarms.join(',') });
  return events.length;
}
