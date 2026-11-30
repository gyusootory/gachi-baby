import type { Child, Gender } from '../types';
import { genderOf } from './characters';

/**
 * 아이 정보 입력 폼 — 설정의 '아이 정보'와 홈 아기 아이콘에서 여는 수정 시트가
 * 같은 값·같은 규칙을 쓰도록 한 곳에 모았다.
 */
export const REGIONS = [
  '남양주시',
  '서울특별시',
  '경기도(남양주 외)',
  '인천광역시',
  '부산광역시',
  '대구광역시',
  '대전광역시',
  '광주광역시',
  '그 외 지역',
];

/** 출생 주수 선택 칸 (24~42주) — 온보딩과 아이 정보 입력이 같은 목록을 쓴다 */
export const BIRTH_WEEKS = Array.from({ length: 19 }, (_, i) => 24 + i);

/** 주수 옆 안내 — 40주는 만삭, 37주 미만은 미숙아 */
export function birthWeekLabel(week: number): string {
  return `${week}주${week === 40 ? ' (만삭)' : week < 37 ? ' (미숙아)' : ''}`;
}

export type ChildForm = {
  nickname: string;
  birthDate: string;
  isDueDate: boolean;
  gestWeeks: string;
  region: string;
  birthOrder: 1 | 2 | 3;
  gender: Gender;
};

export const EMPTY_FORM: ChildForm = {
  nickname: '',
  birthDate: '',
  isDueDate: true,
  gestWeeks: '40',
  region: '남양주시',
  birthOrder: 1,
  gender: 'unknown',
};

export function formOf(child: Child): ChildForm {
  return {
    nickname: child.nickname ?? '',
    birthDate: child.birthDate ?? '',
    isDueDate: Boolean(child.isDueDate),
    gestWeeks: String(child.gestWeeks ?? 40),
    region: child.region ?? '남양주시',
    birthOrder: (child.birthOrder as 1 | 2 | 3) ?? 1,
    gender: genderOf(child),
  };
}

/** 저장할 값으로 바꾼다 — 출생예정일이면 dueDate에 같은 날짜를 넣고, 생년월일이면 비운다. */
export function payloadOf(form: ChildForm): Child {
  return {
    nickname: form.nickname.trim(),
    birthDate: form.birthDate,
    isDueDate: form.isDueDate,
    dueDate: form.isDueDate ? form.birthDate : null,
    gestWeeks: Number(form.gestWeeks) || 40,
    region: form.region,
    birthOrder: form.birthOrder,
    gender: form.gender,
  };
}
