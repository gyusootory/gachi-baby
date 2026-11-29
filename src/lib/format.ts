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

export function formatRange(from: string, to: string): string {
  if (from === to) return formatDate(from);
  return `${formatDate(from)} ~ ${formatDate(to)}`;
}

export const CAT_LABEL: Record<string, string> = {
  ADM: '행정·신고',
  BEN: '지원금·혜택',
  HEA: '건강',
  CAR: '보육·교육',
  DEV: '발달·안전',
};

export const CAT_SHORT: Record<string, string> = {
  ADM: '행정',
  BEN: '돈',
  HEA: '건강',
  CAR: '교육',
  DEV: '발달',
};

export const STATUS_LABEL: Record<string, string> = {
  upcoming: '예정',
  open: '진행 중',
  closing: '마감 임박',
  overdue: '지남',
  done: '완료',
};
