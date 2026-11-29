import type { Child, ResolvedEvent } from '../types';
import { addDays, parseDate, toISO } from './date';

export type Alarm = 'D-7' | 'D-1' | 'D-0';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function icsDate(iso: string): string {
  return iso.replace(/-/g, '');
}

function icsUTCStamp(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

/** 해당 날짜 09:00 KST = 전날 00:00Z */
function utc9am(iso: string, offsetDays: number): string {
  const d = addDays(parseDate(iso), offsetDays);
  return `${toISO(d).replace(/-/g, '')}T000000Z`;
}

export function escapeICS(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** RFC 5545: 75옥텟(UTF-8 바이트) 접기 */
const encoder = new TextEncoder();

function byteLen(s: string): number {
  return encoder.encode(s).length;
}

export function foldLine(line: string): string {
  if (byteLen(line) <= 75) return line;
  const out: string[] = [];
  let chunk: string[] = [];
  let len = 0;
  for (const ch of line) {
    const b = byteLen(ch);
    if (len + b > 75) {
      out.push(chunk.join(''));
      chunk = [ch];
      len = b;
    } else {
      chunk.push(ch);
      len += b;
    }
  }
  if (chunk.length) out.push(chunk.join(''));
  return out[0] + out.slice(1).map((c) => '\r\n ' + c).join('');
}

function description(e: ResolvedEvent): string {
  const parts: string[] = [];
  if (e.ageLabel) parts.push(`시기: ${e.ageLabel}`);
  parts.push(`기간: ${e.fromISO} ~ ${e.toISO}`);
  if (e.amount?.text) parts.push(`금액: ${e.amount.text}`);
  if (e.prep?.length) parts.push(`준비물: ${e.prep.join(', ')}`);
  if (e.where) parts.push(`장소: ${e.where}`);
  parts.push(`공식: ${e.url}`);
  parts.push(`기준 ${e.verifiedAt} · 가치육아`);
  return parts.join('\n');
}

export interface ICSCopy {
  nickname: string;
  birthDate: string;
}

export function buildICS(
  events: ResolvedEvent[],
  child: Child,
  alarms: Alarm[] = ['D-7', 'D-1']
): string {
  const stamp = icsUTCStamp(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GachiYuga//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:가치육아 · ${escapeICS(child.nickname || '우리 아이')}`,
    'X-WR-TIMEZONE:Asia/Seoul',
    'X-WR-CALDESC:우리 아이 날짜로 계산한 0~7세 육아 일정 (gachi-baby.web.app)',
  ];

  const childKey = `${child.birthDate.replace(/-/g, '')}`;

  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${childKey}-${e.id}@gachi-baby`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(e.fromISO)}`,
      `DTEND;VALUE=DATE:${icsDate(toISO(addDays(parseDate(e.toISO), 1)))}`,
      `SUMMARY:${escapeICS(`[육아] ${e.title}`)}`,
      `DESCRIPTION:${escapeICS(description(e))}`,
      `CATEGORIES:${e.cat}`,
      'TRANSP:TRANSPARENT',
      'SEQUENCE:1',
      `URL:${e.url}`
    );
    for (const alarm of alarms) {
      const offset = alarm === 'D-7' ? -7 : alarm === 'D-1' ? -1 : 0;
      const label = alarm === 'D-7' ? '7일 전' : alarm === 'D-1' ? '내일' : '오늘';
      lines.push(
        'BEGIN:VALARM',
        `TRIGGER;VALUE=DATE-TIME:${utc9am(e.fromISO, offset)}`,
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeICS(`${e.title} ${label}`)}`,
        'END:VALARM'
      );
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function countValarms(ics: string): number {
  return (ics.match(/BEGIN:VALARM/g) || []).length;
}
