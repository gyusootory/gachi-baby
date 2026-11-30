import { Check, ChevronRight } from 'lucide-react';
import type { Cat, Phase, ResolvedEvent } from '../types';
import { CAT_COLOR, CAT_LABEL, CAT_SHORT, PHASE_LABEL, ddayLabel, formatRange, timingText } from '../lib/format';
import { phaseOf, whyNow } from '../lib/engine';
import { diffDays, todayISO } from '../lib/date';

export { CAT_COLOR };

export function CatChip({ cat, short = false }: { cat: Cat; short?: boolean }) {
  return (
    <span className={`chip cat-${cat}`}>
      <span className="dot" />
      {short ? CAT_SHORT[cat] : CAT_LABEL[cat]}
    </span>
  );
}

/** 예정·놓침·완료 3구분 배지 — 예정 블루, 놓침 코랄, 완료 그린 */
export function PhaseBadge({ event, label }: { event: ResolvedEvent; label?: string }) {
  const phase: Phase = phaseOf(event);
  return (
    <span className={`badge badge-${phase}`}>
      <i aria-hidden className="badge-dot" />
      {label ?? PHASE_LABEL[phase]}
    </span>
  );
}

/** 이전 이름 유지 — 상세 화면 등에서 그대로 쓴다. */
export const StatusBadge = PhaseBadge;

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
  const phase = phaseOf(e);
  if (phase === 'done') return 'dday done';
  if (phase === 'missed') return 'dday danger';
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
  const phase = phaseOf(event);
  return (
    <div
      className={`top-card ${event.status === 'overdue' ? 'is-danger' : ''} ${event.done ? 'is-done' : ''}`}
      data-phase={phase}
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
      <span className="top-rail" aria-hidden style={{ background: CAT_COLOR[event.cat] }} />
      <span className="rank num">{rank}</span>
      <div className="top-row">
        <span className="flex items-center gap-2">
          <CatChip cat={event.cat} short />
          {phase !== 'planned' && <PhaseBadge event={event} />}
          {event.tentative ? <TentativeBadge /> : null}
        </span>
        <span className={`dday-chip ${ddayClass(event)} num`}>{ddayText(event)}</span>
      </div>
      <h3>{event.title}</h3>
      <p className="why">{whyNow(event)}</p>
      {event.amount?.text && <p className="top-amount num">{event.amount.text}</p>}
      <div className="top-row foot">
        <span className="tiny when">{timingText(event) || formatRange(event.fromISO, event.toISO)}</span>
        {onToggleCheck ? (
          <span className="check-wrap">
            <span className="tiny check-label">{event.done ? '완료됨' : '완료'}</span>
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
  showTiming = true,
  caption,
}: {
  event: ResolvedEvent;
  onClick: () => void;
  onToggleCheck?: () => void;
  /** 기간 대신 '언제 해야 하는지' 라벨(신청 기한 · …)을 보여준다 */
  showTiming?: boolean;
  caption?: string;
}) {
  const phase = phaseOf(event);
  return (
    <div
      className={`row ${event.done ? 'is-done' : ''} ${onToggleCheck ? 'has-check' : ''}`}
      data-phase={phase}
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
      <span className="row-rail" aria-hidden style={{ background: CAT_COLOR[event.cat] }} />
      <div className="row-main">
        <div className="title">{event.title}</div>
        <div className="sub">
          {caption ? `${caption} · ` : ''}
          <span className="row-cat" style={{ color: CAT_COLOR[event.cat] }}>
            {CAT_SHORT[event.cat]}
          </span>
          <span className="sub-sep" aria-hidden>
            ·
          </span>
          {showTiming
            ? timingText(event) || formatRange(event.fromISO, event.toISO)
            : formatRange(event.fromISO, event.toISO)}
        </div>
      </div>
      <div className="right">
        <PhaseBadge event={event} />
        {!event.done && <span className={`dday-mini ${ddayClass(event)} num`}>{ddayText(event)}</span>}
      </div>
      {onToggleCheck && <CheckButton event={event} onToggle={onToggleCheck} />}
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
