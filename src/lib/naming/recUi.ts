/**
 * 작명 '이름 추천' 화면의 작은 규칙들 (순수 함수 — 테스트 대상).
 * - saveHint: 저장 0개 → 'save' 안내, 1개 이상 → 'saved' 안내. 닫은 모드만 기억해 숨긴다.
 * - prefillGender: 아이 프로필 성별 → 작명 성별(모르면 무관 U).
 */
import type { Gender } from './logic';

export type HintMode = 'save' | 'saved';

/** 닫아 둔 모드 목록 읽기 — 값은 'save' / 'saved' 또는 쉼표 목록 */
export function parseHintOff(raw: string | null | undefined): HintMode[] {
  return String(raw || '')
    .split(',')
    .map((x) => x.trim())
    .filter((x): x is HintMode => x === 'save' || x === 'saved');
}
export function addHintOff(raw: string | null | undefined, mode: HintMode): string {
  const set = new Set(parseHintOff(raw));
  set.add(mode);
  return [...set].join(',');
}
/** 지금 보여 줄 안내 모드 — 닫아 둔 모드면 null */
export function saveHintMode(savedCount: number, off: string | null | undefined): HintMode | null {
  const mode: HintMode = savedCount > 0 ? 'saved' : 'save';
  return parseHintOff(off).includes(mode) ? null : mode;
}

/** 아이 프로필 성별 → 작명 성별. 아직 몰라요·없음은 무관(U) */
export function prefillGender(g: string | null | undefined): Gender {
  return g === 'girl' ? 'F' : g === 'boy' ? 'M' : 'U';
}
