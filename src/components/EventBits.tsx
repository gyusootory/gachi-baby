import { Check, ChevronRight } from 'lucide-react';
import facts from '../../data/facts.json';
import type { Cat, Fact, ResolvedEvent } from '../types';
import { CAT_LABEL, CAT_SHORT, STATUS_LABEL, ddayLabel, formatRange } from '../lib/format';
import { whyNow } from '../lib/engine';
import { diffDays, todayISO } from '../lib/date';

const FACTS = facts as Record<string, Fact>;

export const CAT_COLOR: Record<Cat, string> = {
  BEN: '#12B76A',
  ADM: '#3182F6',
  HEA: '#F04438',
  CAR: '#7A5AF8',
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

/** 원탭 완료 버튼 — 행 안의 다른 클릭(상세 열기)과 섞이지 않게 막는다. */
function CheckButton({
  event,
  onToggle,
  size = 'md',
}: {
  event: ResolvedEvent;
  onToggle: () => void;
  size?: 'md' | 'sm';
}) {
  return (
    <button
      type="button"
      className={`check-btn ${size === 'sm' ? 'check-btn-sm' : ''}`}
      aria-pressed={event.done}
      aria-label={event.done ? `${event.title} 완료 취소` : `${event.title} 완료로 표시`}
      title={event.done ? '완료 취소' : '완료로 표시'}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onToggle();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Check size={size === 'sm' ? 15 : 16} strokeWidth={3} />
    </button>
  );
}

export function TopCard({
  event,
  rank,
  onClick,
  onToggleCheck,
}: {
  event: ResolvedEvent;
  rank: number;
  onClick: () => void;
  onToggleCheck?: () => void;
}) {
  return (
    <div
      className={`top-card ${event.status === 'overdue' ? 'is-danger' : ''} ${event.done ? 'is-done' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      aria-label={`${event.title} 자세히 보기`}
    >
      <span className="rank num">{rank}</span>
      <div className="top-row">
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
        <p className="top-amount num">{event.amount.text}</p>
      )}
      <div className="top-row foot">
        <span className="tiny">{event.ageLabel ?? formatRange(event.fromISO, event.toISO)}</span>
        {onToggleCheck ? (
          <span className="flex items-center gap-1.5">
            <span className="tiny" style={{ color: 'var(--text-sub)' }}>
              {event.done ? '완료됨' : '완료'}
            </span>
            <CheckButton event={event} onToggle={onToggleCheck} size="sm" />
          </span>
        ) : (
          <span className="tiny flex items-center gap-0.5" style={{ color: 'var(--text-sub)' }}>
            자세히 <ChevronRight size={13} />
          </span>
        )}
      </div>
    </div>
  );
}

export function EventRow({
  event,
  onClick,
  onToggleCheck,
  showDate = true,
  caption,
}: {
  event: ResolvedEvent;
  onClick: () => void;
  onToggleCheck?: () => void;
  showDate?: boolean;
  caption?: string;
}) {
  return (
    <div
      className={`row ${event.done ? 'is-done' : ''} ${onToggleCheck ? 'has-check' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      aria-label={`${event.title} 자세히 보기`}
    >
      {event.status === 'overdue' ? (
        <span className="overdue-dot" aria-hidden />
      ) : (
        <span className="catdot" style={{ background: CAT_COLOR[event.cat] }} aria-hidden />
      )}
      <div className="row-main">
        <div className="title" style={event.done ? { color: 'var(--text-weak)' } : undefined}>
          {event.title}
        </div>
        <div className="sub">
          {caption ? `${caption} · ` : ''}
          {showDate ? formatRange(event.fromISO, event.toISO) : event.ageLabel}
          {event.ageLabel && showDate ? ` · ${event.ageLabel}` : ''}
        </div>
      </div>
      <div className="right">
        <StatusBadge event={event} />
        {!event.done && <span className="tiny num">{ddayText(event)}</span>}
      </div>
      {onToggleCheck && <CheckButton event={event} onToggle={onToggleCheck} />}
    </div>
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
