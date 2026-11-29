import type { Cat, Phase } from '../types';

export function formatKRW(n: number): string {
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1).replace(/\.0$/, '')}억원`;
  if (n >= 10_000) return `${Math.round(n / 10_000).toLocaleString('ko-KR')}만원`;
  return `${n.toLocaleString('ko-KR')}원`;
}

export function ddayLabel(daysLeft: number): string {
  if (daysLeft === 0) return 'D-day';
  if (daysLeft > 0) return `D-${daysLeft}`;
  return `${Math.abs(daysLeft)}일 지남`;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}.${m}.${d}`;
}

export function formatDateKo(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}월 ${d}일`;
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

export function weekdayKo(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** 2026년 11월 */
export function formatMonthKo(year: number, month0: number): string {
  return `${year}년 ${month0 + 1}월`;
}

export function formatRange(from: string, to: string): string {
  if (from === to) return formatDate(from);
  return `${formatDate(from)} ~ ${formatDate(to)}`;
}

export const CAT_ORDER: Cat[] = ['BEN', 'ADM', 'HEA', 'CAR'];

export const CAT_LABEL: Record<Cat, string> = {
  BEN: '지원금',
  ADM: '행정',
  HEA: '건강·접종',
  CAR: '보육·발달',
};

/** 좁은 자리(배지·점)에 쓰는 짧은 이름 */
export const CAT_SHORT: Record<Cat, string> = {
  BEN: '지원금',
  ADM: '행정',
  HEA: '건강',
  CAR: '보육',
};

export const STATUS_LABEL: Record<string, string> = {
  upcoming: '예정',
  open: '진행 중',
  closing: '마감 임박',
  overdue: '놓침',
  done: '완료',
};

/** 타임라인 3구분 이름 — 화면에서는 이 세 단어만 상태로 보여준다. */
export const PHASE_LABEL: Record<Phase, string> = {
  planned: '예정',
  missed: '놓침',
  done: '완료',
};

/** 3구분별 톤(색) — 예정=블루, 놓침=코랄, 완료=그린 */
export const PHASE_TONE: Record<Phase, string> = {
  planned: 'blue',
  missed: 'coral',
  done: 'green',
};

/** 캘린더 알림 시점 이름 — 화면에는 이 말만 보여준다. */
export const ALARM_LABEL: Record<string, string> = {
  'D-7': '7일 전',
  'D-1': '하루 전',
  'D-0': '당일 아침',
};
