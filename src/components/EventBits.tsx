import { ChevronRight } from 'lucide-react';
import facts from '../../data/facts.json';
import type { Cat, Fact, ResolvedEvent } from '../types';
import { CAT_LABEL, CAT_SHORT, STATUS_LABEL, ddayLabel, formatRange } from '../lib/format';
import { whyNow } from '../lib/engine';
import { diffDays, todayISO } from '../lib/date';

const FACTS = facts as Record<string, Fact>;

export const CAT_COLOR: Record<Cat, string> = {
  ADM: '#3182F6',
  BEN: '#12B76A',
  HEA: '#F04438',
  CAR: '#7A5AF8',
  DEV: '#F79009',
};

export function CatChip({ cat, short = false }: { cat: Cat; short?: boolean }) {
  return (
    <span className={`chip cat-${cat}`}>
      <span className="dot" />
      {short ? CAT_SHORT[cat] : CAT_LABEL[cat]}
    </span>
  );
}

export function StatusBadge({ event }: { event: ResolvedEvent }) {
  const cls =
    event.status === 'done'
      ? 'badge-done'
      : event.status === 'open'
        ? 'badge-open'
        : event.status === 'closing'
          ? 'badge-closing'
          : event.status === 'overdue'
            ? 'badge-overdue'
            : 'badge-upcoming';
  return <span className={`badge ${cls}`}>{STATUS_LABEL[event.status]}</span>;
}

export function TentativeBadge() {
  return <span className="badge badge-tentative">미확정</span>;
}

/** 예정된 일은 '시작까지' 남은 날을 보여준다. D-612 같은 오해를 막는다. */
export function ddayText(e: ResolvedEvent): string {
  if (e.done) return '완료';
  if (e.status === 'upcoming') {
    const n = diffDays(todayISO(), e.fromISO);
    if (n <= 0) return '오늘 시작';
    return `시작 D-${n}`;
  }
  return ddayLabel(e.daysLeft);
}

export function ddayClass(e: ResolvedEvent): string {
  if (e.status === 'overdue') return 'dday danger';
  if (e.status === 'closing') return 'dday warn';
  if (e.status === 'upcoming') return 'dday muted';
  return 'dday';
}

export function TopCard({
  event,
  rank,
  onClick,
}: {
  event: ResolvedEvent;
  rank: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`top-card ${event.status === 'overdue' ? 'is-danger' : ''}`}
      onClick={onClick}
      aria-label={`${event.title} 자세히 보기`}
    >
      <span className="rank num">{rank}</span>
      <div className="row">
        <span className="flex items-center gap-2">
          <CatChip cat={event.cat} short />
          {event.tentative ? <TentativeBadge /> : null}
          {event.status === 'done' ? <span className="badge badge-done">완료</span> : null}
        </span>
        <span className={`${ddayClass(event)} num`}>{ddayText(event)}</span>
      </div>
      <h3>{event.title}</h3>
      <p className="why">{whyNow(event)}</p>
      {event.amount?.text && (
        <p className="mt-2 text-[13px] font-bold" style={{ color: 'var(--ok)' }}>
          {event.amount.text}
        </p>
      )}
      <div className="row mt-3 items-center">
        <span className="tiny">{event.ageLabel ?? formatRange(event.fromISO, event.toISO)}</span>
        <span className="tiny flex items-center gap-0.5" style={{ color: 'var(--text-sub)' }}>
          자세히 <ChevronRight size={13} />
        </span>
      </div>
    </button>
  );
}

export function EventRow({
  event,
  onClick,
  showDate = true,
}: {
  event: ResolvedEvent;
  onClick: () => void;
  showDate?: boolean;
}) {
  return (
    <button type="button" className="row" onClick={onClick} aria-label={`${event.title} 자세히 보기`}>
      {event.status === 'overdue' ? (
        <span className="overdue-dot" aria-hidden />
      ) : (
        <span className="catdot" style={{ background: CAT_COLOR[event.cat] }} aria-hidden />
      )}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="title" style={event.done ? { color: 'var(--text-weak)' } : undefined}>
          {event.title}
        </div>
        <div className="sub">
          {showDate ? formatRange(event.fromISO, event.toISO) : event.ageLabel}
          {event.ageLabel && showDate ? ` · ${event.ageLabel}` : ''}
        </div>
      </div>
      <div className="right">
        <StatusBadge event={event} />
        {!event.done && <span className="tiny num">{ddayText(event)}</span>}
      </div>
    </button>
  );
}

export function SourceFooter({ event }: { event: ResolvedEvent }) {
  const names = event.src
    .map((id) => FACTS[id]?.title)
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ');
  return (
    <div className="source-footer">
      <span>기준 {event.verifiedAt}</span>
      <span aria-hidden>·</span>
      <span>{names}</span>
      <a className="link" href={event.url} target="_blank" rel="noreferrer">
        출처 보기
      </a>
    </div>
  );
}

export function Disclaimer({ children }: { children?: React.ReactNode }) {
  return (
    <p className="disclaimer">
      {children ?? '이 정보는 참고용이며, 최종 판단은 의료진과 상담하세요.'}
    </p>
  );
}
