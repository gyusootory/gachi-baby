import type { CSSProperties } from 'react';
import { CalendarCheck, CalendarPlus, Check, ChevronRight } from 'lucide-react';
import type { Cat, Phase, ResolvedEvent } from '../types';
import { CAT_LABEL, CAT_SHORT, PHASE_LABEL, ddayLabel, formatRange, timingText } from '../lib/format';
import { phaseOf, whyNow } from '../lib/engine';
import { diffDays, todayISO } from '../lib/date';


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
  onToggle: (el: HTMLElement) => void;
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
        onToggle(e.currentTarget);
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Check size={size === 'sm' ? 15 : 16} strokeWidth={3} />
    </button>
  );
}

/**
 * v10.7.9 — 항목별 '캘린더에 추가' 버튼. 완료 버튼 옆에 같은 크기로 붙는다.
 * 넣은 뒤에는 달력 체크 모양으로 바뀌고, 다시 누르면 한 번 더 내려받을 수 있다.
 */
export function CalendarButton({
  event,
  added,
  onAdd,
  size = 'md',
}: {
  event: ResolvedEvent;
  added: boolean;
  onAdd: () => void;
  size?: 'md' | 'sm';
}) {
  const Icon = added ? CalendarCheck : CalendarPlus;
  return (
    <button
      type="button"
      className={`cal-btn ${size === 'sm' ? 'cal-btn-sm' : ''}`}
      data-added={added || undefined}
      aria-label={added ? `${event.title} 캘린더에 다시 넣기` : `${event.title} 캘린더에 추가`}
      title={added ? '캘린더에 넣었어요 (다시 넣기)' : '캘린더에 추가'}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onAdd();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Icon size={size === 'sm' ? 15 : 16} strokeWidth={2.4} />
    </button>
  );
}

export function TopCard({
  event,
  rank,
  onClick,
  onToggleCheck,
  leaving = false,
  shiftPx = 0,
  calAdded = false,
  onAddCalendar,
}: {
  event: ResolvedEvent;
  rank: number;
  onClick: () => void;
  /** 누른 체크 버튼을 넘겨 준다(홈의 '완료로 날아가기' 움직임 시작점) */
  onToggleCheck?: (el: HTMLElement) => void;
  /** 완료 체크 직후 — 완료 모양을 잠깐 보여 주고 옆으로 빠진다 */
  leaving?: boolean;
  /** 위 카드가 빠진 만큼(px) 아래에서 올라오는 움직임 */
  shiftPx?: number;
  /** 캘린더에 이미 넣었는지 */
  calAdded?: boolean;
  /** 있으면 완료 버튼 옆에 '캘린더에 추가' 버튼을 붙인다 */
  onAddCalendar?: () => void;
}) {
  const phase = phaseOf(event);
  return (
    <div
      className={`top-card ${event.status === 'overdue' ? 'is-danger' : ''} ${event.done ? 'is-done' : ''} ${leaving ? 'is-leaving' : ''} ${shiftPx ? 'is-shifting' : ''}`}
      style={shiftPx ? ({ '--shift': `${shiftPx}px` } as CSSProperties) : undefined}
      aria-hidden={leaving || undefined}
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
      <span className={`top-rail cat-${event.cat}`} aria-hidden />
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
            {onAddCalendar && !event.done && !leaving && (
              <CalendarButton event={event} added={calAdded} onAdd={onAddCalendar} size="sm" />
            )}
            <span className="tiny check-label">{leaving ? '완료!' : event.done ? '완료됨' : '완료'}</span>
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
  calAdded = false,
  onAddCalendar,
}: {
  event: ResolvedEvent;
  onClick: () => void;
  onToggleCheck?: () => void;
  calAdded?: boolean;
  /** 있으면 완료 버튼 앞에 '캘린더에 추가' 버튼을 붙인다(완료한 항목은 숨김) */
  onAddCalendar?: () => void;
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
      <span className={`row-rail cat-${event.cat}`} aria-hidden />
      <div className="row-main">
        <div className="title">{event.title}</div>
        <div className="sub">
          {caption ? `${caption} · ` : ''}
          <span className={`row-cat cat-${event.cat}`}>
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
      {onAddCalendar && !event.done && (
        <CalendarButton event={event} added={calAdded} onAdd={onAddCalendar} />
      )}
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
