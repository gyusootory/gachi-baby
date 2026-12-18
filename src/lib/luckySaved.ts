import { useSyncExternalStore } from 'react';
import { KEYS } from './storageKeys';

/**
 * 길일찾기에서 ♡ 저장한 날 — 길일찾기 화면과 가치육아 캘린더가 같이 쓰는 작은 저장소.
 * (만세력 엔진을 불러오지 않도록 계산 코드와 분리했다)
 */
export type LuckyCat = 'birth' | 'wed' | 'move' | 'contract' | 'open';
export interface SavedItem {
  id: string;
  cat: LuckyCat;
  date: string;
  b: number | null;
  when: string;
  total: number;
  grade: string;
  g: number;
  line: string;
  who: string;
  at: number;
}
export const LUCKY_CAT_KO: Record<LuckyCat, string> = { birth: '출산', wed: '결혼', move: '이사', contract: '계약', open: '개업' };

export function parseSaved(raw: string | null): SavedItem[] {
  try {
    const v = JSON.parse(raw || '[]');
    return Array.isArray(v)
      ? v.filter((s) => s && typeof s.id === 'string' && s.cat in LUCKY_CAT_KO && /^\d{4}-\d{2}-\d{2}$/.test(s.date))
      : [];
  } catch {
    return [];
  }
}

let cache: SavedItem[] | null = null;
const subs = new Set<() => void>();
const read = (): SavedItem[] => {
  if (cache) return cache;
  try {
    cache = parseSaved(localStorage.getItem(KEYS.luckySaved));
  } catch {
    cache = [];
  }
  return cache;
};
export const loadSaved = read;
export function setSaved(next: SavedItem[]) {
  cache = next;
  try {
    localStorage.setItem(KEYS.luckySaved, JSON.stringify(next));
  } catch {
    /* 저장 공간이 없어도 이번 화면에서는 쓴다 */
  }
  subs.forEach((f) => f());
}
/** 전체 초기화 뒤 다시 읽기 */
export function reloadSaved() {
  cache = null;
  subs.forEach((f) => f());
}
function subscribe(f: () => void) {
  subs.add(f);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEYS.luckySaved) reloadSaved();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    subs.delete(f);
    window.removeEventListener('storage', onStorage);
  };
}
export function useLuckySaved(): SavedItem[] {
  return useSyncExternalStore(subscribe, read, read);
}
/** 그 날짜에 저장한 길일(시각 순) */
export const luckyOn = (list: SavedItem[], iso: string) => list.filter((s) => s.date === iso).sort((a, b) => (a.b ?? -1) - (b.b ?? -1));
