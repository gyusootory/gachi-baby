import type { Offset } from '../types';

const MS_DAY = 86400000;

/** "YYYY-MM-DD" → UTC 자정 Date */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, n: number): Date {
  return new Date(date.getTime() + n * MS_DAY);
}

/** 일(day) 유지, 대상 월에 없으면 말일로 보정. 1/31 +1M = 2/28 */
export function addMonths(date: Date, n: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const day = date.getUTCDate();
  const idx = m + n;
  const ty = y + Math.floor(idx / 12);
  const tm = ((idx % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ty, tm, Math.min(day, lastDay)));
}

/** 표시용 월말. 이벤트 기간 계산에는 쓰지 않는다. */
export function endOfMonth(date: Date, n = 0): Date {
  return addDays(addMonths(date, n + 1), -1);
}

/** 생년월일 + 오프셋. y*12+m 개월 → d일 → plusDays → -minusDays */
export function resolve(offset: Offset, birthISO: string): string {
  let d = parseDate(birthISO);
  const totalMonths = (offset.y ?? 0) * 12 + (offset.m ?? 0);
  if (totalMonths) d = addMonths(d, totalMonths);
  if (offset.d) d = addDays(d, offset.d);
  if (offset.plusDays) d = addDays(d, offset.plusDays);
  if (offset.minusDays) d = addDays(d, -offset.minusDays);
  return toISO(d);
}

export function diffDays(fromISO: string, toISOStr: string): number {
  return Math.round((parseDate(toISOStr).getTime() - parseDate(fromISO).getTime()) / MS_DAY);
}

export function todayISO(now: Date = new Date()): string {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 만 개월 수(생일 기준) */
export function ageInMonths(birthISO: string, onISO: string): number {
  const b = parseDate(birthISO);
  const t = parseDate(onISO);
  let months = (t.getUTCFullYear() - b.getUTCFullYear()) * 12 + (t.getUTCMonth() - b.getUTCMonth());
  if (addMonths(b, months).getTime() > t.getTime()) months -= 1;
  return months;
}

/** 만 개월 + 일수 */
export function ageInMonthsDays(birthISO: string, onISO: string): { months: number; days: number } {
  const months = ageInMonths(birthISO, onISO);
  const anchor = toISO(addMonths(parseDate(birthISO), months));
  return { months, days: Math.max(0, diffDays(anchor, onISO)) };
}

/** 미숙아 교정 기준일: 예정일이 있으면 예정일, 없으면 출생일 + (40-주수)*7일 */
export function correctedBirthDate(child: {
  birthDate: string;
  dueDate?: string | null;
  gestWeeks?: number | null;
}): string {
  if (child.dueDate) return child.dueDate;
  if (child.gestWeeks && child.gestWeeks < 37) {
    return toISO(addDays(parseDate(child.birthDate), (40 - child.gestWeeks) * 7));
  }
  return child.birthDate;
}

export function isPreterm(child: { gestWeeks?: number | null }): boolean {
  return typeof child.gestWeeks === 'number' && child.gestWeeks < 40 && child.gestWeeks < 37;
}

/** 교정연령은 37주 미만 + 24개월 미만일 때만 의미가 있다 */
export function correctedAge(child: {
  birthDate: string;
  dueDate?: string | null;
  gestWeeks?: number | null;
}, onISO: string): { months: number; days: number } | null {
  if (!isPreterm(child)) return null;
  if (ageInMonths(child.birthDate, onISO) >= 24) return null;
  return ageInMonthsDays(correctedBirthDate(child), onISO);
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}
