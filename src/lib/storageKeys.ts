/**
 * 이 기기에 저장하는 모든 키를 한곳에 모은 목록.
 * 새 키를 만들면 여기에 먼저 등록한다(화면 코드에 문자열을 직접 쓰지 않는다).
 * '모든 데이터 지우기'는 APP_DATA_KEYS·APP_DATA_PREFIXES를 전부 지우고, 익명 통계 키는 남긴다.
 */
export const KEYS = {
  /** 아이·완료 체크·설정 */
  app: 'gachi-baby:v1',
  appBackup: 'gachi-baby:v6-backup',
  /** 엄마·아빠 생년월일 — 길일찾기와 작명이 함께 쓰는 유일한 부모 정보 */
  family: 'gachi-baby:family',
  /** 길일찾기: 탭별 조건·다른 사람(동업자·가족) 입력 */
  luckyDay: 'gachi-baby:lucky-day-v2',
  /** 길일찾기: ♥ 저장한 길일 — 캘린더에도 함께 보인다 */
  luckySaved: 'gachi-baby:lucky-day-saved',
  /** 길일찾기 옛 저장(본인·상대) — 처음 열 때 family로 한 번 옮긴다 */
  luckyLegacy: 'gachi-baby:lucky-day',
  /** 작명: 입력(성씨) · 저장한 이름 · 내 투표 · 옛 즐겨찾기 · 관리자 추가 한자 캐시 · 공지 닫기 */
  naming: 'gachi-baby:naming',
  namingSaved: 'gachi-baby:naming-saved',
  namingPolls: 'gachi-baby:naming-polls',
  namingFavLegacy: 'gachi-baby:naming-fav',
  namingExtra: 'gachi-baby:naming-extra',
  namingNoticeOff: 'gachi-baby:naming-notice-off',
} as const;

/** 이름 앞부분으로 여러 개가 생기는 키(가이드 글 캐시 등) */
export const APP_DATA_PREFIXES = ['gachi-baby:guide-cache:', 'gachi-baby:naming-voted-', 'gachi-baby:prep:'] as const;

/** 익명 통계 키 — '모든 데이터 지우기'에서도 남긴다(기존 동작) */
export const ANALYTICS_KEYS = ['gachi-baby:vid', 'gachi-baby:sid', 'gachi-baby:no-track'] as const;

export const APP_DATA_KEYS: string[] = Object.values(KEYS);

/** 앱 데이터(아이·가족·길일·작명·캐시)를 모두 지운다. 통계 키는 남긴다. */
export function clearAppData(ls: Pick<Storage, 'removeItem' | 'key' | 'length'> = localStorage): void {
  try {
    APP_DATA_KEYS.forEach((k) => ls.removeItem(k));
    const extra: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k && APP_DATA_PREFIXES.some((p) => k.startsWith(p))) extra.push(k);
    }
    extra.forEach((k) => ls.removeItem(k));
  } catch {
    /* 저장소를 쓸 수 없는 환경이면 무시 */
  }
}
