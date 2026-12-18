import { KEYS } from '../../lib/storageKeys';
import { useCallback, useEffect, useState } from 'react';
import { Naming as N, type El, type Evaluation, type Given, type SajuLite, type Surname } from '../../lib/naming';
import { cardText, reading, type FamilyFit } from '../../lib/naming/logic';

/** 저장한 이름 — 이 기기·브라우저에만 보관 (가치작명소 'gachi-saved'와 같은 구조) */
export const SAVED_KEY = KEYS.namingSaved;
export const POLL_KEY = KEYS.namingPolls;
const OLD_FAV_KEY = KEYS.namingFavLegacy;

export type From = 'rec' | 'find' | 'mine';
export interface SavedName {
  key: string;
  ko: string;
  hz: string;
  sur: { ko: string; hanja: string };
  from: From;
  given: { ch: string; ko: string; eum: string; hun: string; mean: string; strokes: number; el: El; inm: boolean }[];
  score: number;
  grade: string;
  head: string;
  why: string[];
  need: string;
  avoid: string;
  share: string;
  savedAt: number;
}
export interface Poll {
  id: string;
  url: string;
  names: string[];
  at: number;
}

function read<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

/** 이름 카드 → 저장 항목 (점수는 이 순간의 사주 기준 · 가족 투표 때 같은 점수가 나오도록 필요한/많은 기운도 보관) */
export function toSaved(sur: Surname, given: Given[], ev: Evaluation, sj: SajuLite | null, from: From, fam?: FamilyFit | null): SavedName {
  const ko = sur.ko + given.map((g) => g.ko).join('');
  const hz = sur.hanja + given.map((g) => g.ch).join('');
  const rd = reading(given, ev, sj);
  return {
    key: hz,
    ko,
    hz,
    sur: { ko: sur.ko, hanja: sur.hanja },
    from,
    given: given.map((g) => ({ ch: g.ch, ko: g.ko, eum: g.eum, hun: g.hun, mean: g.mean, strokes: g.strokes, el: g.el, inm: g.inm })),
    score: Math.round(ev.total),
    grade: ev.grade,
    head: rd.head,
    why: [rd.saju, rd.sound, rd.flaw, ...(fam ? [fam.text] : [])],
    need: sj && sj.need ? sj.need.join('') : '',
    avoid: sj && sj.avoid ? sj.avoid.join('') : '',
    share: cardText(ko, hz, given, ev, rd.head),
    savedAt: Date.now(),
  };
}

/** 예전 '★ 저장'(이름·한자·점수만) → 새 저장 형식으로 한 번 옮김 */
export function migrateOldFavs(surnames: Surname[]): SavedName[] {
  const old = read<{ id: string; total: number }>(OLD_FAV_KEY);
  if (!old.length) return [];
  const out: SavedName[] = [];
  old.forEach((f, k) => {
    const [ko, hanja, hangul, hzs] = String(f.id).split('|');
    const sur = surnames.find((s) => s.ko === ko && s.hanja === hanja);
    if (!sur || !hangul || !hzs || hangul.length !== hzs.length) return;
    const given = [...hangul].map((s, i) => {
      const h = N.candidates(s, true).find((x) => x.ch === hzs[i]);
      return h ? { ...h, ko: s } : null;
    });
    if (given.some((g) => !g)) return;
    const gs = given as Given[];
    const item = toSaved(sur, gs, N.evaluate(sur, gs, null), null, 'rec');
    item.score = Math.round(f.total);
    item.savedAt = Date.now() - k * 1000;
    out.push(item);
  });
  try {
    localStorage.removeItem(OLD_FAV_KEY);
  } catch {
    /* 지우지 못해도 다음에 다시 옮길 뿐 */
  }
  return out;
}

export function useSaved(surnames: Surname[]) {
  const [saved, setSaved] = useState<SavedName[]>(() => read<SavedName>(SAVED_KEY));
  const [polls, setPolls] = useState<Poll[]>(() => read<Poll>(POLL_KEY));

  useEffect(() => {
    if (!surnames.length) return;
    const moved = migrateOldFavs(surnames);
    if (!moved.length) return;
    setSaved((prev) => {
      const next = [...prev, ...moved.filter((m) => !prev.some((p) => p.key === m.key))];
      write(SAVED_KEY, next);
      return next;
    });
  }, [surnames]);

  const toggle = useCallback(
    (item: SavedName) => {
      const has = saved.some((x) => x.key === item.key);
      const next = has ? saved.filter((x) => x.key !== item.key) : [...saved, item];
      write(SAVED_KEY, next);
      setSaved(next);
      return !has;
    },
    [saved]
  );
  const remove = useCallback((key: string) => {
    setSaved((prev) => {
      const next = prev.filter((x) => x.key !== key);
      write(SAVED_KEY, next);
      return next;
    });
  }, []);
  const addPoll = useCallback((p: Poll) => {
    setPolls((prev) => {
      const next = [...prev, p].slice(-20);
      write(POLL_KEY, next);
      return next;
    });
  }, []);
  return { saved, polls, toggle, remove, addPoll, has: (key: string) => saved.some((x) => x.key === key) };
}
export type SavedApi = ReturnType<typeof useSaved>;
