import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronUp, ListChecks } from 'lucide-react';
import { useTimeline } from '../lib/useTimeline';
import { PRENATAL_GROUP, filterByPhase, monthGroups, phaseCounts, phaseOf } from '../lib/engine';
import { ageInMonths, addMonths, parseDate, toISO } from '../lib/date';
import { CAT_LABEL, CAT_ORDER, PHASE_LABEL, formatDate } from '../lib/format';
import type { Cat, Phase, ResolvedEvent } from '../types';
import { EventRow } from '../components/EventBits';
import EventDetailModal from '../components/EventDetailModal';
import ChildSwitcher from '../components/ChildSwitcher';
import { useToggleCheck } from '../lib/useToggleCheck';
import { useAddToCalendar } from '../lib/useAddToCalendar';

const FILTERS: { key: 'ALL' | Cat; label: string }[] = [
  { key: 'ALL', label: '전체' },
  ...CAT_ORDER.map((c) => ({ key: c, label: CAT_LABEL[c] })),
];

type StatusKey = 'all' | Phase;

const STATUS_TABS: { key: StatusKey; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'planned', label: PHASE_LABEL.planned },
  { key: 'missed', label: PHASE_LABEL.missed },
  { key: 'done', label: PHASE_LABEL.done },
];

const EMPTY_TEXT: Record<StatusKey, string> = {
  all: '이 카테고리에는 일정이 없어요.',
  planned: '앞으로 할 일이 없어요. 다음 일정은 전체에서 볼 수 있어요.',
  missed: '놓친 일정이 없어요. 잘하고 계세요.',
  done: '아직 완료한 일정이 없어요. 카드 오른쪽 동그라미를 눌러 보세요.',
};

export default function Timeline() {
  const { child, today, events } = useTimeline();
  const toggle = useToggleCheck();
  const cal = useAddToCalendar();
  const [cat, setCat] = useState<'ALL' | Cat>('ALL');
  const [selected, setSelected] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [params, setParams] = useSearchParams();
  const currentRef = useRef<HTMLDivElement | null>(null);
  const scrolled = useRef(false);

  const rawStatus = params.get('status');
  const status: StatusKey =
    rawStatus === 'planned' || rawStatus === 'missed' || rawStatus === 'done' ? rawStatus : 'all';
  const setStatus = (next: StatusKey) => {
    setParams(next === 'all' ? {} : { status: next }, { replace: true });
    scrolled.current = true;
  };

  const currentMonth = useMemo(() => {
    if (!child) return 0;
    if (child.birthDate > today) return PRENATAL_GROUP;
    return Math.max(0, ageInMonths(child.birthDate, today));
  }, [child, today]);

  const counts = useMemo(() => phaseCounts(events), [events]);

  const inCat = useMemo(
    () => (cat === 'ALL' ? events : events.filter((e) => e.cat === cat)),
    [events, cat]
  );

  const filtered = useMemo(() => filterByPhase(inCat, status), [inCat, status]);

  /** 3구분 탭은 전체 기준 개수를 보여준다(카테고리 필터와 무관). */
  const tabCount = (key: StatusKey) =>
    key === 'all' ? events.length : counts[key];

  const groups = useMemo<Map<number, ResolvedEvent[]>>(
    () => (child ? monthGroups(filtered, child.birthDate) : new Map()),
    [filtered, child]
  );

  const descending = status === 'missed' || status === 'done';

  const months = useMemo(() => {
    const list = [...groups.keys()].filter((m) => m <= 90).sort((a, b) => a - b);
    return descending ? list.reverse() : list;
  }, [groups, descending]);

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
    if (scrolled.current || status !== 'all') return;
    const t = window.setTimeout(() => {
      currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      scrolled.current = true;
    }, 220);
    return () => window.clearTimeout(t);
  }, [currentMonth, status]);

  if (!child) return null;

  /** 묶음 이름 — 임신 중 할 일은 '임신 중', 나머지는 생후 N개월 */
  const groupLabel = (m: number) => (m === PRENATAL_GROUP ? '임신 중' : `${m}개월`);
  const groupAnchor = (m: number) =>
    m === PRENATAL_GROUP
      ? `${formatDate(child.birthDate)} 출생 전까지`
      : formatDate(toISO(addMonths(parseDate(child.birthDate), m)));
  const pastMonths = months.filter((m) => m < currentMonth);
  const pastCount = pastMonths.reduce((n, m) => n + (groups.get(m)?.length ?? 0), 0);
  const event = events.find((e) => e.id === selected) ?? null;

  return (
    <>
      <header className="appbar">
        <div className="flex items-center gap-2">
          <Link to="/home" className="icon-btn" aria-label="홈으로">
            <ChevronLeft size={20} />
          </Link>
          <div>
            <p className="eyebrow">{child.birthDate > today ? '임신부터 7세까지' : '0세부터 7세까지'} · {events.length}개 일정</p>
            <h1>전체 일정</h1>
          </div>
        </div>
        <span className="appbar-pill num">
          완료 <b>{counts.done}</b>/{events.length}
        </span>
      </header>

      <main className="page" style={{ paddingTop: 0 }}>
        <div className="tl-sticky">
          <ChildSwitcher flush />

          <div className="seg-status" role="tablist" aria-label="상태 필터">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={status === t.key}
                className={`seg-item ${status === t.key ? 'is-on' : ''}`}
                data-key={t.key}
                onClick={() => setStatus(t.key)}
              >
                <span className="seg-label">{t.label}</span>
                <span className="seg-count num">{tabCount(t.key)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="filters" role="tablist" aria-label="카테고리 필터">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className="filter-chip"
              aria-pressed={cat === f.key}
              data-cat={f.key === 'ALL' ? undefined : f.key}
              onClick={() => setCat(f.key)}
            >
              {f.key !== 'ALL' && <i className={`filter-dot cat-${f.key}`} aria-hidden />}
              {f.label}
            </button>
          ))}
        </div>

        <p className="tiny timeline-hint">
          {status === 'all'
            ? '오른쪽 동그라미를 누르면 상세 화면 없이 바로 완료돼요'
            : status === 'planned'
              ? '기한이 남은 일정만 시작일이 빠른 순서로 모았어요'
              : status === 'missed'
                ? '기한이 지났지만 아직 완료하지 않은 일정이에요'
                : '완료로 표시한 일정이에요. 다시 누르면 되돌릴 수 있어요'}
        </p>

        {status === 'all' && pastCount > 0 && (
          <button type="button" className="past-toggle" onClick={() => setShowPast((v) => !v)}>
            {showPast ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            {showPast ? '지난 일 접기' : `지난 일 ${pastCount}개 보기`}
          </button>
        )}

        {months.length === 0 && (
          <div className="empty-block">
            <span className="empty-mark" aria-hidden="true">
              <CalendarDays size={32} strokeWidth={2.2} />
            </span>
            <p className="empty-title">{EMPTY_TEXT[status]}</p>
            <p className="tiny">
              {status === 'all' ? '다른 카테고리를 눌러 보세요.' : '위 탭에서 다른 상태를 볼 수 있어요.'}
            </p>
          </div>
        )}

        {status !== 'all' && months.length > 0 && (
          <div className="card flat-months">
            {months.map((m) => {
              const list = (groups.get(m) ?? [])
                .slice()
                .sort((a, b) =>
                  descending ? b.fromISO.localeCompare(a.fromISO) : a.fromISO.localeCompare(b.fromISO)
                );
              const missedInGroup = list.filter((e) => phaseOf(e) === 'missed').length;
              const anchor = groupAnchor(m);
              return (
                <div key={m} className="flat-group">
                  <div className="flat-head">
                    <span className="age num">{groupLabel(m)}</span>
                    <span className="when num">{anchor}</span>
                    {missedInGroup > 0 && <span className="month-miss">놓침 {missedInGroup}</span>}
                    <span className="count num">{list.length}</span>
                  </div>
                  {list.map((e) => (
                    <EventRow
                      key={e.id}
                      event={e}
                      onClick={() => setSelected(e.id)}
                      onToggleCheck={() => toggle(e)}
                      calAdded={cal.isAdded(e.id)}
                      onAddCalendar={() => cal.add(e)}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {status === 'all' &&
          months.map((m) => {
            const isPast = m < currentMonth;
            if (isPast && !showPast) return null;
            const list = (groups.get(m) ?? [])
              .slice()
              .sort((a, b) => a.fromISO.localeCompare(b.fromISO));
            const isOpen = open[m] ?? false;
            const missedInGroup = list.filter((e) => phaseOf(e) === 'missed').length;
            const anchor = groupAnchor(m);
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
                    <span className="age num">
                      {groupLabel(m)}{m === currentMonth ? <em className="now-tag">지금</em> : null}
                    </span>
                    <span className="when">{anchor}</span>
                  </span>
                  {missedInGroup > 0 && <span className="month-miss">놓침 {missedInGroup}</span>}
                  <span className="count num">{list.length}</span>
                  {isOpen ? (
                    <ChevronUp size={18} color="var(--text-weak)" />
                  ) : (
                    <ChevronDown size={18} color="var(--text-weak)" />
                  )}
                </button>
                {isOpen && (
                  <div className="month-body">
                    {list.map((e) => (
                      <EventRow
                        key={e.id}
                        event={e}
                        onClick={() => setSelected(e.id)}
                        onToggleCheck={() => toggle(e)}
                        calAdded={cal.isAdded(e.id)}
                        onAddCalendar={() => cal.add(e)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

        {months.length > 0 && (
          <p className="tiny mt-4 text-center" style={{ color: 'var(--text-weak)' }}>
            <ListChecks size={13} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} />
            모든 기간은 {child.birthDate} 기준 계산값이에요. 금액·기한은 공식 링크에서 다시 확인하세요.
          </p>
        )}
      </main>

      {event && <EventDetailModal event={event} onClose={() => setSelected(null)} />}
    </>
  );
}
