import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Cat, Child, ChildProfile, Checks, Prefs } from '../types';
import { CAT_ORDER } from './format';
import { clearAppData } from './storageKeys';
import { reloadFamily } from './familyProfile';
import { reloadSaved } from './luckySaved';
import {
  MAX_CHILDREN,
  makeProfile,
  markCalendarForActive,
  migrateSaved,
  pickActiveChild,
  removeChildFromList,
  setCheckForActive,
  updateChildInList,
  upsertActiveChild,
  type SavedState,
} from './children';

const KEY = 'gachi-baby:v1';
/** 예전 단일 아이 구조에서 옮길 때 원본을 한 번만 남겨 둔다 */
const BACKUP_KEY = 'gachi-baby:v6-backup';

/** 예전 5분류(발달)는 보육·발달로 합쳤다. 저장된 값도 함께 옮긴다. */
const LEGACY_CAT: Record<string, Cat> = { DEV: 'CAR' };

function normalizeCats(list?: string[]): Cat[] {
  const out: Cat[] = [];
  for (const raw of list ?? CAT_ORDER) {
    const cat = LEGACY_CAT[raw] ?? (raw as Cat);
    if (CAT_ORDER.includes(cat) && !out.includes(cat)) out.push(cat);
  }
  return out.length ? out : [...CAT_ORDER];
}

interface Persisted extends SavedState {
  prefs: Prefs;
}

const DEFAULT_PREFS: Prefs = {
  theme: 'light',
  themeV: 2,
  icsCats: [...CAT_ORDER],
  icsMoms: ['D-7', 'D-1'],
};

const DEFAULT: Persisted = {
  children: [],
  activeChildId: null,
  prefs: DEFAULT_PREFS,
};

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const saved = migrateSaved(parsed);

    // 예전 단일 아이 구조였다면 원본을 그대로 백업해 둔다 (자동 이동이 한 번만 일어나도록)
    if (!Array.isArray(parsed.children) && parsed.child) {
      try {
        if (!localStorage.getItem(BACKUP_KEY)) localStorage.setItem(BACKUP_KEY, raw);
      } catch {
        /* 백업을 못 해도 옮긴 데이터로 계속 쓴다 */
      }
    }

    const prefs: Prefs = { ...DEFAULT_PREFS, ...saved.prefs };
    // 예전 기본값 '기기 설정'은 휴대폰이 다크면 화면이 너무 어두웠다 → 라이트로 한 번만 옮긴다(직접 고른 다크는 유지)
    if ((saved.prefs as Prefs | undefined)?.themeV !== 2) {
      if (prefs.theme !== 'dark') prefs.theme = 'light';
      prefs.themeV = 2;
    }
    return {
      children: saved.children,
      activeChildId: saved.activeChildId,
      prefs: { ...prefs, icsCats: normalizeCats(prefs.icsCats) },
      onboardedAt: saved.onboardedAt,
      orphanChecks: saved.orphanChecks,
    };
  } catch {
    return DEFAULT;
  }
}

interface Ctx {
  /** 등록한 아이 전체 (첫째부터) */
  children: ChildProfile[];
  activeChildId: string | null;
  /** 지금 보고 있는 아이 */
  activeChild: ChildProfile | null;
  /** activeChild와 같은 값 — 기존 화면 코드가 그대로 쓴다 */
  child: Child | null;
  /** 지금 보고 있는 아이의 완료 체크 */
  checks: Checks;
  /** 지금 아이에서 캘린더로 보낸 항목 */
  calendarIds: Checks;
  prefs: Prefs;
  ready: boolean;
  /** 지금 아이 정보 저장 (아이가 없으면 첫째로 등록) */
  setChild: (child: Child) => void;
  /** 새 아이 등록 후 그 아이로 전환. 만든 아이 id를 돌려준다. */
  addChild: (child: Child) => string;
  updateChild: (id: string, patch: Partial<Child>) => void;
  /** 마지막 한 명은 지워지지 않는다 */
  removeChild: (id: string) => void;
  selectChild: (id: string) => void;
  setCheck: (id: string, done: boolean) => void;
  markCalendar: (ids: string[]) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  toggleIcsCat: (cat: Cat) => void;
  reset: () => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Persisted>(DEFAULT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* 저장 공간이 없어도 화면은 계속 동작한다 */
    }
  }, [state, ready]);

  useEffect(() => {
    const theme = state.prefs.theme ?? 'light';
    const root = document.documentElement;
    const apply = () => {
      const dark =
        theme === 'dark' ||
        (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [state.prefs.theme]);

  const value = useMemo<Ctx>(() => {
    const activeChild = pickActiveChild(state.children, state.activeChildId);
    return {
      children: state.children,
      activeChildId: state.activeChildId,
      activeChild,
      child: activeChild,
      checks: activeChild?.completedIds ?? {},
      calendarIds: activeChild?.calendarIds ?? {},
      prefs: state.prefs,
      ready,
      setChild: (child) => setState((s) => upsertActiveChild(s, child)),
      addChild: (child) => {
        const profile = makeProfile(child);
        setState((s) => {
          if (s.children.length >= MAX_CHILDREN) return s;
          const created = { ...profile, completedIds: s.orphanChecks ?? profile.completedIds };
          return {
            ...s,
            children: [...s.children, created],
            activeChildId: created.id,
            orphanChecks: undefined,
            onboardedAt: s.onboardedAt ?? Date.now(),
          };
        });
        return profile.id;
      },
      updateChild: (id, patch) =>
        setState((s) => {
          const next = updateChildInList(s.children, id, patch);
          return next === s.children ? s : { ...s, children: next };
        }),
      removeChild: (id) =>
        setState((s) => {
          const next = removeChildFromList(s.children, id);
          if (next === s.children) return s;
          const activeChildId = next.some((c) => c.id === s.activeChildId)
            ? s.activeChildId
            : next[0]?.id ?? null;
          return { ...s, children: next, activeChildId };
        }),
      selectChild: (id) =>
        setState((s) => (s.children.some((c) => c.id === id) ? { ...s, activeChildId: id } : s)),
      setCheck: (id, done) => setState((s) => setCheckForActive(s, id, done)),
      markCalendar: (ids) => setState((s) => markCalendarForActive(s, ids)),
      setPrefs: (p) => setState((s) => ({ ...s, prefs: { ...s.prefs, ...p } })),
      toggleIcsCat: (cat) =>
        setState((s) => {
          const cur = s.prefs.icsCats ?? CAT_ORDER;
          const next = cur.includes(cat) ? cur.filter((c) => c !== cat) : [...cur, cat];
          return { ...s, prefs: { ...s.prefs, icsCats: next } };
        }),
      reset: () => {
        localStorage.removeItem(KEY);
        localStorage.removeItem(BACKUP_KEY);
        // 가족 정보·길일찾기·작명·캐시까지 모두 지운다(익명 통계 키는 남김)
        clearAppData();
        reloadFamily();
        reloadSaved();
        setState(DEFAULT);
      },
    };
  }, [state, ready]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('AppProvider가 없습니다');
  return ctx;
}
