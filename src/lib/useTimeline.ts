import { useMemo } from 'react';
import rawEvents from '../../data/events.json';
import type { Child, EventSeed, ResolvedEvent } from '../types';
import { resolveAll } from './engine';
import { todayISO } from './date';
import { useApp } from './store';

const ALL = rawEvents as EventSeed[];

export function filterSeedsByRegion(seeds: EventSeed[], region?: string): EventSeed[] {
  if (!region || region === '남양주시') return seeds;
  return seeds.filter((s) => !s.id.startsWith('ben_namyangju'));
}

export interface TimelineData {
  child: Child | null;
  today: string;
  events: ResolvedEvent[];
  seeds: EventSeed[];
}

export function useTimeline(): TimelineData {
  const { child, checks } = useApp();
  const today = todayISO();
  const seeds = useMemo(() => filterSeedsByRegion(ALL, child?.region), [child?.region]);
  const events = useMemo(
    () => (child ? resolveAll(seeds, child, today, checks) : []),
    [seeds, child, today, checks]
  );
  return { child, today, events, seeds };
}

export function useEvent(id?: string | null): ResolvedEvent | null {
  const { events } = useTimeline();
  if (!id) return null;
  return events.find((e) => e.id === id) ?? null;
}
