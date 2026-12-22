export type Cat = 'BEN' | 'ADM' | 'HEA' | 'CAR';
/** 아이 성별 — 고르지 않았으면 'unknown'(기존 저장 데이터도 여기로 온다) */
export type Gender = 'boy' | 'girl' | 'unknown';
export type AgeBasis = 'chronological' | 'corrected';
export type Status = 'upcoming' | 'open' | 'closing' | 'overdue' | 'done';

/**
 * 타임라인 3구분 — 화면에서 사용자가 보는 유일한 상태 체계.
 * 예정: 기한 전·미완료 / 놓침: 기한이 지났는데 미완료 / 완료: 사용자가 체크
 */
export type Phase = 'planned' | 'missed' | 'done';

export type Offset = {
  d?: number;
  m?: number;
  y?: number;
  plusDays?: number;
  minusDays?: number;
};

export interface EventSeed {
  id: string;
  cat: Cat;
  kind: 'deadline' | 'window' | 'vaccine' | 'checkup' | 'benefit' | 'admin' | 'milestone' | 'info';
  title: string;
  short?: string;
  ageLabel?: string;
  /** 카드 아래 작은 글씨의 앞머리 — '신청 기한', '접종 시기'처럼 언제 해야 하는지 성격을 알려준다. */
  timingLabel?: string;
  ageBasis: AgeBasis;
  window: { from: Offset; to: Offset };
  hardDeadline?: Offset;
  priority: 0 | 1 | 2 | 3;
  prep?: string[];
  where?: string;
  url: string;
  src: string[];
  verifiedAt: string;
  note?: string;
  tentative?: boolean;
  amount?: { text: string; krw?: number };
  disclaimer?: boolean;
  dependsOn?: string[];
  /**
   * 'prenatal' = 임신 중 할 일(window는 출생예정일 기준 음수 일). 태어난 뒤에는 목록에서 빠지고,
   * 시기가 지나도 '놓침'으로 세지 않는다(임신 중간에 등록한 사람에게 이미 한 검사를 놓쳤다고 하지 않게).
   */
  stage?: 'prenatal';
  /**
   * 민간·선택 준비(태아보험·산후조리원·제대혈 등) — 정부 제도가 아니라 꼭 하지 않아도 되는 일.
   * 화면에 '선택' 표시가 붙고, 시기가 지나도 '놓침'으로 세지 않는다.
   */
  optional?: true;
}

export interface Fact {
  title: string;
  value: string;
  url: string;
  verifiedAt: string;
  asOf?: string;
}

export interface Child {
  nickname: string;
  birthDate: string; // ISO, 생년월일 또는 출생예정일
  isDueDate: boolean;
  dueDate?: string | null;
  gestWeeks?: number | null;
  region?: string;
  birthOrder?: 1 | 2 | 3;
  /** 시기별 캐릭터를 고르는 값. 없던 예전 데이터는 'unknown'으로 읽는다. */
  gender?: Gender;
}

export interface Checks {
  [eventId: string]: number; // 완료 시각(ms)
}

/**
 * 등록한 아이 한 명 (v7 다자녀).
 * 아이마다 completedIds를 따로 가져서 첫째·둘째의 완료 체크가 섞이지 않는다.
 */
export interface ChildProfile extends Child {
  /** 기기 안에서만 쓰는 구분자 */
  id: string;
  completedIds: Checks;
}

export interface Prefs {
  theme?: 'light' | 'dark' | 'system';
  /** 2 = '기본 라이트' 전환(2026.12.18) 이후 저장된 값 — 예전 '기기 설정' 기본값은 라이트로 한 번 옮긴다 */
  themeV?: 2;
  icsCats?: Cat[];
  icsMoms?: ('D-7' | 'D-1' | 'D-0')[];
}

export interface ResolvedEvent extends EventSeed {
  fromISO: string;
  toISO: string;
  hardISO?: string;
  status: Status;
  daysLeft: number; // to 기준 D-day(오늘부터)
  score: number;
  done: boolean;
}
