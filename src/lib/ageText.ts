import type { Child } from '../types';
import { ageInMonths, ageInMonthsDays, correctedAge, correctedBirthDate, diffDays } from './date';
import { formatDate } from './format';

export interface AgeText {
  big: string;
  meta: string;
  ageDays: number | null;
  months: number;
}

/** 홈 상단 나이 표기. D+일수는 출생일=0. */
export function ageText(child: Child, today: string): AgeText {
  const future = child.birthDate > today;
  if (future) {
    const left = diffDays(today, child.birthDate);
    return {
      big: `출생까지 D-${left}`,
      meta: `${formatDate(child.birthDate)} 출생 예정 · 예정일 기준으로 계산했어요`,
      ageDays: null,
      months: 0,
    };
  }

  const days = diffDays(child.birthDate, today);
  const { months, days: d } = ageInMonthsDays(child.birthDate, today);
  const bits = [`${formatDate(child.birthDate)} 태어남`, `만 ${months}개월${d > 0 ? ` ${d}일` : ''}`];
  const corrected = correctedAge(child, today);
  if (corrected && ageInMonths(child.birthDate, today) < 24) {
    const dueLeft = diffDays(today, correctedBirthDate(child));
    // 원래 예정일 전이면 교정연령이 마이너스가 되므로 '예정일까지 N일'로 보여 준다
    bits.push(
      dueLeft > 0
        ? `원래 예정일까지 ${dueLeft}일`
        : `교정 ${corrected.months}개월${corrected.days > 0 ? ` ${corrected.days}일` : ''}`
    );
  }
  return {
    big: months === 0 && days === 0 ? '태어난 날' : `생후 ${days}일`,
    meta: bits.join(' · '),
    ageDays: days,
    months,
  };
}
