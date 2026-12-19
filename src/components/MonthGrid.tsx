import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Cat, ResolvedEvent } from '../types';
import { busyDays, dayDots, dayItems, monthGrid } from '../lib/calendar';
import { formatMonthKo } from '../lib/format';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

export default function MonthGrid({
  year,
  month0,
  selected,
  today,
  events,
  onSelect,
  onShift,
  onToday,
  lucky,
}: {
  year: number;
  month0: number;
  selected: string;
  today: string;
  events: ResolvedEvent[];
  onSelect: (iso: string) => void;
  onShift: (delta: number) => void;
  onToday: () => void;
  /** 길일찾기에서 저장한 날 → 그날 저장한 개수 */
  lucky?: Map<string, number>;
}) {
  const cells = useMemo(() => monthGrid(year, month0), [year, month0]);
  const marks = useMemo(() => {
    const map = new Map<string, { cats: Cat[]; count: number }>();
    for (const c of cells) {
      const items = dayItems(events, c.iso);
      const cats = dayDots(items);
      const n = lucky?.get(c.iso) ?? 0;
      if (items.length || n) map.set(c.iso, { cats, count: items.length + n });
    }
    return map;
  }, [cells, events, lucky]);
  const busy = useMemo(() => {
    let n = busyDays(events, year, month0);
    if (lucky)
      for (const c of cells) if (c.inMonth && lucky.has(c.iso) && !dayItems(events, c.iso).length) n += 1;
    return n;
  }, [events, year, month0, lucky, cells]);
  const isThisMonth = today.startsWith(`${year}-${String(month0 + 1).padStart(2, '0')}`);

  return (
    <section className="card cal-card">
      <div className="cal-head">
        <div className="cal-title">
          <strong>{formatMonthKo(year, month0)}</strong>
          <span className="tiny">일정 {busy}일</span>
        </div>
        <div className="cal-nav">
          {!isThisMonth && (
            <button type="button" className="cal-today" onClick={onToday}>
              오늘
            </button>
          )}
          <button type="button" className="cal-arrow" onClick={() => onShift(-1)} aria-label="이전 달">
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="cal-arrow" onClick={() => onShift(1)} aria-label="다음 달">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="cal-week" aria-hidden>
        {WEEK.map((w, i) => (
          <span key={w} className={i === 0 ? 'sun' : i === 6 ? 'sat' : ''}>
            {w}
          </span>
        ))}
      </div>

      <div className="cal-grid">
        {cells.map((c) => {
          const mark = marks.get(c.iso);
          const dots = mark?.cats ?? [];
          const isToday = c.iso === today;
          const isSelected = c.iso === selected;
          return (
            <button
              type="button"
              key={c.iso}
              className={`cal-cell ${c.inMonth ? '' : 'is-out'} ${isToday ? 'is-today' : ''} ${
                isSelected ? 'is-selected' : ''
              }`}
              aria-pressed={isSelected}
              aria-label={`${Number(c.iso.slice(5, 7))}월 ${c.day}일${mark ? `, 일정 ${mark.count}개` : ''}`}
              onClick={() => onSelect(c.iso)}
            >
              <span className="cal-day num">{c.day}</span>
              <span className="cal-dots">
                {dots.map((cat) => (
                  <i key={cat} className={`cat-${cat}`} />
                ))}
                {lucky?.has(c.iso) && <i className="cal-lucky" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
