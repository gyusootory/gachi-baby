import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Cat, Child, Checks, Prefs } from '../types';
import { CAT_ORDER } from './format';

const KEY = 'gachi-baby:v1';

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

interface Persisted {
  child: Child | null;
  checks: Checks;
  prefs: Prefs;
  onboardedAt?: number;
}

const DEFAULT: Persisted = {
  child: null,
  checks: {},
  prefs: { theme: 'system', icsCats: [...CAT_ORDER], icsMoms: ['D-7', 'D-1'] },
};

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<Persisted>;
    const prefs = { ...DEFAULT.prefs, ...(parsed.prefs ?? {}) };
    return {
      child: parsed.child ?? null,
      checks: parsed.checks ?? {},
      prefs: { ...prefs, icsCats: normalizeCats(prefs.icsCats) },
      onboardedAt: parsed.onboardedAt,
    };
  } catch {
    return DEFAULT;
  }
}

interface Ctx {
  child: Child | null;
  checks: Checks;
  prefs: Prefs;
  ready: boolean;
  setChild: (child: Child) => void;
  toggleCheck: (id: string) => void;
  setCheck: (id: string, done: boolean) => void;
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
    const theme = state.prefs.theme ?? 'system';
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

  const value = useMemo<Ctx>(
    () => ({
      child: state.child,
      checks: state.checks,
      prefs: state.prefs,
      ready,
      setChild: (child) => setState((s) => ({ ...s, child, onboardedAt: s.onboardedAt ?? Date.now() })),
      toggleCheck: (id) =>
        setState((s) => {
          const next = { ...s.checks };
          if (next[id]) delete next[id];
          else next[id] = Date.now();
          return { ...s, checks: next };
        }),
      setCheck: (id, done) =>
        setState((s) => {
          const next = { ...s.checks };
          if (done) next[id] = Date.now();
          else delete next[id];
          return { ...s, checks: next };
        }),
      setPrefs: (p) => setState((s) => ({ ...s, prefs: { ...s.prefs, ...p } })),
      toggleIcsCat: (cat) =>
        setState((s) => {
          const cur = s.prefs.icsCats ?? DEFAULT.prefs.icsCats!;
          const next = cur.includes(cat) ? cur.filter((c) => c !== cat) : [...cur, cat];
          return { ...s, prefs: { ...s.prefs, icsCats: next } };
        }),
      reset: () => {
        localStorage.removeItem(KEY);
        setState(DEFAULT);
      },
    }),
    [state, ready]
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('AppProvider가 없습니다');
  return ctx;
}
