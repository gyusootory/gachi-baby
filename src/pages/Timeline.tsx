import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useTimeline } from '../lib/useTimeline';
import { monthGroups } from '../lib/engine';
import { ageInMonths, addMonths, parseDate, toISO } from '../lib/date';
import { CAT_LABEL, CAT_ORDER, formatDate } from '../lib/format';
import type { Cat, ResolvedEvent } from '../types';
import { EventRow } from '../components/EventBits';
import EventDetailModal from '../components/EventDetailModal';
import { useToast } from '../lib/toast';
import { useApp } from '../lib/store';

const FILTERS: { key: 'ALL' | Cat; label: string }[] = [
  { key: 'ALL', label: '전체' },
  ...CAT_ORDER.map((c) => ({ key: c, label: CAT_LABEL[c] })),
];

export default function Timeline() {
  const { child, today, events } = useTimeline();
  const { setCheck } = useApp();
  const toast = useToast();
  const [cat, setCat] = useState<'ALL' | Cat>('ALL');
  const [selected, setSelected] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);
  const currentRef = useRef<HTMLDivElement | null>(null);
  const scrolled = useRef(false);

  const currentMonth = useMemo(() => {
    if (!child) return 0;
    if (child.birthDate > today) return 0;
    return Math.max(0, ageInMonths(child.birthDate, today));
  }, [child, today]);

  const filtered = useMemo(
    () => (cat === 'ALL' ? events : events.filter((e) => e.cat === cat)),
    [events, cat]
  );
  const groups = useMemo<Map<number, ResolvedEvent[]>>(
    () => (child ? monthGroups(filtered, child.birthDate) : new Map()),
    [filtered, child]
  );
  const months = useMemo(
    () => [...groups.keys()].filter((m) => m <= 90).sort((a, b) => a - b),
    [groups]
  );

  const [open, setOpen] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setOpen((prev) => {
      const next = { ...prev };
      if (next[currentMonth] === undefined) next[currentMonth] = true;
      const upcoming = months.find((m) => m > currentMonth);
      if (upcoming !== undefined && next[upcoming] === undefined) next[upcoming] = true;
      return next;
    });
  }, [currentMonth, months]);

  useEffect(() => {
    if (scrolled.current) return;
    const t = window.setTimeout(() => {
      currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      scrolled.current = true;
    }, 220);
    return () => window.clearTimeout(t);
  }, [currentMonth]);

  if (!child) return null;

  const pastMonths = months.filter((m) => m < currentMonth);
  const pastCount = pastMonths.reduce((n, m) => n + (groups.get(m)?.length ?? 0), 0);
  const event = events.find((e) => e.id === selected) ?? null;

  const toggle = (e: ResolvedEvent) => {
    setCheck(e.id, !e.done);
    toast(e.done ? '완료를 취소했어요' : `${e.title} 완료로 표시했어요`);
  };

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">0세부터 7세까지</p>
          <h1>타임라인</h1>
        </div>
        <span className="tiny num">
          {filtered.length}/{events.length}
        </span>
      </header>

      <main className="page" style={{ paddingTop: 0 }}>
        <div className="filters" role="tablist" aria-label="카테고리 필터">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className="filter-chip"
              aria-pressed={cat === f.key}
              onClick={() => setCat(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <p className="tiny timeline-hint">오른쪽 동그라미를 누르면 상세 화면 없이 바로 완료돼요</p>

        {pastCount > 0 && (
          <button type="button" className="past-toggle" onClick={() => setShowPast((v) => !v)}>
            {showPast ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            {showPast ? '지난 일 접기' : `지난 일 ${pastCount}개 보기`}
          </button>
        )}

        {months.length === 0 && <p className="empty">이 카테고리에는 일정이 없어요.</p>}

        {months.map((m) => {
          const isPast = m < currentMonth;
          if (isPast && !showPast) return null;
          const list = (groups.get(m) ?? []).slice().sort((a, b) => a.fromISO.localeCompare(b.fromISO));
          const isOpen = open[m] ?? false;
          const hasMissed = list.some((e) => e.status === 'overdue');
          const anchor = formatDate(toISO(addMonths(parseDate(child.birthDate), m)));
          return (
            <div
              key={m}
              className={`month ${m === currentMonth ? 'month-open' : ''}`}
              ref={m === currentMonth ? currentRef : undefined}
            >
              <button
                type="button"
                className="month-head"
                aria-expanded={isOpen}
                onClick={() => setOpen((prev) => ({ ...prev, [m]: !isOpen }))}
              >
                <span className="flex flex-col items-start">
                  <span className="age num">{m}개월</span>
                  <span className="when">
                    {anchor}
                    {m === currentMonth ? ' · 지금' : ''}
                  </span>
                </span>
                {hasMissed && <span className="overdue-dot" style={{ marginTop: 0 }} />}
                <span className="count num">{list.length}</span>
                {isOpen ? <ChevronUp size={18} color="var(--text-weak)" /> : <ChevronDown size={18} color="var(--text-weak)" />}
              </button>
              {isOpen && (
                <div className="month-body">
                  {list.map((e) => (
                    <EventRow
                      key={e.id}
                      event={e}
                      onClick={() => setSelected(e.id)}
                      onToggleCheck={() => toggle(e)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        <p className="tiny mt-4 text-center" style={{ color: 'var(--text-weak)' }}>
          모든 기간은 {child.birthDate} 기준 계산값이에요. 금액·기한은 공식 링크에서 다시 확인하세요.
        </p>
      </main>

      {event && <EventDetailModal event={event} onClose={() => setSelected(null)} onToast={toast} />}
    </>
  );
}
