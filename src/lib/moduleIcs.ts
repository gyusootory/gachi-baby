import { escapeICS, foldLine } from './ics';
import { downloadText } from './download';

/** 길일찾기·작명 같은 모듈에서 하루짜리 일정 한 개를 캘린더 파일(.ics)로 내려받는다 */
export function buildDayICS(dateISO: string, title: string, description: string, uid: string): string {
  const d = dateISO.replace(/-/g, '');
  const next = new Date(Date.UTC(+dateISO.slice(0, 4), +dateISO.slice(5, 7) - 1, +dateISO.slice(8, 10) + 1));
  const n = `${next.getUTCFullYear()}${String(next.getUTCMonth() + 1).padStart(2, '0')}${String(next.getUTCDate()).padStart(2, '0')}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GachiYuga//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}@gachi-baby`,
    `DTSTAMP:${d}T000000Z`,
    `DTSTART;VALUE=DATE:${d}`,
    `DTEND;VALUE=DATE:${n}`,
    `SUMMARY:${escapeICS(title)}`,
    `DESCRIPTION:${escapeICS(description)}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function downloadDayICS(dateISO: string, title: string, description: string, uid: string): void {
  downloadText(`가치육아_${title.replace(/[\\/:*?"<>|\s]+/g, '_')}_${dateISO.replace(/-/g, '')}.ics`, buildDayICS(dateISO, title, description, uid), 'text/calendar;charset=utf-8');
}
