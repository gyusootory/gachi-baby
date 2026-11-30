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

/**
 * 카드 아래 작은 글씨 — '신청 기한 · 출생 후 1개월 이내'.
 * 라벨 없이 '출산 전후'만 떠 있으면 언제까지 해야 하는지 알 수 없어서
 * 항목 성격(신청 기한·접종 시기 등)을 앞에 붙인다.
 */
export function timingText(e: { timingLabel?: string; ageLabel?: string }): string {
  if (!e.ageLabel) return '';
  return e.timingLabel ? `${e.timingLabel} · ${e.ageLabel}` : e.ageLabel;
}

/** 2026-11-29 → '2026년 11월 기준' */
export function asOfLabel(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  if (!y || !m) return iso;
  return `${y}년 ${m}월 기준`;
}

export const CAT_ORDER: Cat[] = ['BEN', 'ADM', 'HEA', 'CAR'];

/** 4개 카테고리 색 — 카드 왼쪽 세로 막대·배지·달력 점이 모두 이 색을 쓴다 */
export const CAT_COLOR: Record<Cat, string> = {
  BEN: '#00B368',
  ADM: '#3182F6',
  HEA: '#F04452',
  CAR: '#7C5CFF',
};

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
