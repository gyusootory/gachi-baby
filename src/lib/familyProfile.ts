import { useSyncExternalStore } from 'react';
import { KEYS } from './storageKeys';

/**
 * 가족 정보(엄마·아빠 생년월일) — 길일찾기와 아기 작명이 함께 쓰는 단 하나의 부모 정보.
 * 어느 화면에서 고쳐도 같은 곳에 저장되고, 다른 화면에 바로 반영된다.
 * 이 기기(localStorage)에만 저장하고 어디로도 보내지 않는다.
 */
export interface PersonBirth {
  /** 'YYYY-MM-DD' — cal 기준 날짜(양력이면 양력, 음력이면 음력) */
  bdate: string;
  cal: 'solar' | 'lunar';
  /** 음력일 때만 의미 */
  leap: boolean;
  /** 'HH:MM' 또는 ''(모름) */
  time: string;
}
export type ParentRole = 'mom' | 'dad';
export interface FamilyProfile {
  version: 1;
  mom: PersonBirth;
  dad: PersonBirth;
  /** 길일찾기 결혼·이사·계약·개업 탭의 '본인'이 누구인지 */
  selfRole: ParentRole;
  updatedAt: number;
}

export const blankBirth = (): PersonBirth => ({ bdate: '', cal: 'solar', leap: false, time: '' });
export const ROLE_KO: Record<ParentRole, string> = { mom: '엄마', dad: '아빠' };
export const ROLE_GENDER: Record<ParentRole, 'F' | 'M'> = { mom: 'F', dad: 'M' };
export const otherRole = (r: ParentRole): ParentRole => (r === 'mom' ? 'dad' : 'mom');

const DEFAULT: FamilyProfile = { version: 1, mom: blankBirth(), dad: blankBirth(), selfRole: 'mom', updatedAt: 0 };

function cleanBirth(v: unknown): PersonBirth {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const bdate = typeof o.bdate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.bdate) ? o.bdate : '';
  const time = typeof o.time === 'string' && /^\d{1,2}:\d{2}$/.test(o.time) ? o.time : '';
  const cal = o.cal === 'lunar' ? 'lunar' : 'solar';
  return { bdate, cal, leap: cal === 'lunar' && o.leap === true, time };
}

/** 저장된 값을 안전하게 읽는다. 깨진 값이면 빈 프로필. */
export function parseFamily(raw: string | null): FamilyProfile | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (!o || typeof o !== 'object') return null;
    return {
      version: 1,
      mom: cleanBirth(o.mom),
      dad: cleanBirth(o.dad),
      selfRole: o.selfRole === 'dad' ? 'dad' : 'mom',
      updatedAt: typeof o.updatedAt === 'number' ? o.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

/**
 * 옛 길일찾기 저장({me, partner}: bdate·lunar·leap·time·gender)을 가족 정보로 한 번 옮긴다.
 * me가 남자면 본인=아빠, 아니면 본인=엄마.
 */
export function migrateLegacyLucky(raw: string | null): FamilyProfile | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as { me?: Record<string, unknown>; partner?: Record<string, unknown> };
    if (!o || typeof o !== 'object') return null;
    const conv = (p?: Record<string, unknown>): PersonBirth =>
      cleanBirth(p ? { bdate: p.bdate, cal: p.lunar ? 'lunar' : 'solar', leap: p.leap, time: p.time } : null);
    const self: ParentRole = o.me?.gender === 'M' ? 'dad' : 'mom';
    const me = conv(o.me);
    const partner = conv(o.partner);
    if (!me.bdate && !partner.bdate) return null;
    return {
      version: 1,
      selfRole: self,
      mom: self === 'mom' ? me : partner,
      dad: self === 'dad' ? me : partner,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

// ---------- 저장소(작은 외부 상태) ----------
let cache: FamilyProfile | null = null;
const subs = new Set<() => void>();

function read(): FamilyProfile {
  if (cache) return cache;
  let v: FamilyProfile | null = null;
  try {
    v = parseFamily(localStorage.getItem(KEYS.family));
    if (!v) {
      v = migrateLegacyLucky(localStorage.getItem(KEYS.luckyLegacy));
      if (v) localStorage.setItem(KEYS.family, JSON.stringify(v));
    }
  } catch {
    v = null;
  }
  cache = v ?? DEFAULT;
  return cache;
}

function write(next: FamilyProfile) {
  cache = next;
  try {
    localStorage.setItem(KEYS.family, JSON.stringify(next));
  } catch {
    /* 저장 공간이 없어도 이번 화면에서는 쓴다 */
  }
  subs.forEach((f) => f());
}

export function loadFamily(): FamilyProfile {
  return read();
}
export function updateParent(role: ParentRole, patch: Partial<PersonBirth>): void {
  const cur = read();
  const p = { ...cur[role], ...patch };
  if (p.cal !== 'lunar') p.leap = false;
  write({ ...cur, [role]: p, updatedAt: Date.now() });
}
export function setSelfRole(role: ParentRole): void {
  const cur = read();
  if (cur.selfRole !== role) write({ ...cur, selfRole: role, updatedAt: Date.now() });
}
export function clearParent(role: ParentRole): void {
  updateParent(role, blankBirth());
}
/** 다른 탭에서 바꾼 값·'모든 데이터 지우기'를 다시 읽게 한다 */
export function reloadFamily(): void {
  cache = null;
  subs.forEach((f) => f());
}

function subscribe(f: () => void) {
  subs.add(f);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KEYS.family) reloadFamily();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    subs.delete(f);
    window.removeEventListener('storage', onStorage);
  };
}

export function useFamily(): FamilyProfile {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}

/** 작명 화면의 부모 입력 형식(달력 셀렉트 'solar'|'lunar'|'leap')과 서로 바꾸기 */
export type NamingCal = 'solar' | 'lunar' | 'leap';
export function toNamingParent(p: PersonBirth): { date: string; time: string; cal: NamingCal } {
  return { date: p.bdate, time: p.time, cal: p.cal === 'lunar' ? (p.leap ? 'leap' : 'lunar') : 'solar' };
}
export function fromNamingParent(v: { date: string; time: string; cal: NamingCal }): PersonBirth {
  return { bdate: v.date, time: v.time, cal: v.cal === 'solar' ? 'solar' : 'lunar', leap: v.cal === 'leap' };
}
