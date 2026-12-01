import { X } from 'lucide-react';
import type { ResolvedEvent } from '../types';
import { formatKRW, formatRange } from '../lib/format';
import { CAT_COLOR, ddayClass, ddayText } from './EventBits';
import { useSheetLock } from '../lib/useSheetLock';
import { useTrackOpen } from '../lib/useTrackOpen';

export type SummaryKind = 'closing' | 'money' | 'missed';

const TITLE: Record<SummaryKind, string> = {
  closing: '이번 주 마감',
  money: '받을 돈',
  missed: '놓친 마감',
};

const LEAD: Record<SummaryKind, string> = {
  closing: '오늘부터 7일 안에 끝나요',
  money: '아직 받지 않은 지원금이에요',
  missed: '기한이 지난 일이에요',
};

const EMPTY: Record<SummaryKind, string> = {
  closing: '이번 주에 마감되는 일이 없어요.',
  money: '지금 받을 수 있는 지원금이 없어요.',
  missed: '놓친 일이 없어요. 잘하고 계세요.',
};

export default function SummarySheet({
  kind,
  items,
  onClose,
  onSelect,
}: {
  kind: SummaryKind;
  items: ResolvedEvent[];
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  useSheetLock(onClose);
  useTrackOpen('summary_open', { kind });
  const total = items.reduce((sum, e) => sum + (e.amount?.krw ?? 0), 0);

  return (
    <div
      className="overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={TITLE[kind]}
    >
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            <p className="eyebrow">{LEAD[kind]}</p>
            <h2>{TITLE[kind]}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        {kind === 'money' && items.length > 0 && (
          <div className="total-box">
            <span>합계</span>
            <span className="num">{formatKRW(total)}</span>
          </div>
        )}

        {items.length === 0 ? (
          <p className="empty" style={{ padding: '32px 0' }}>
            {EMPTY[kind]}
          </p>
        ) : (
          <div className={`list-card ${kind === 'money' ? 'is-money' : ''}`}>
            {items.map((e) => (
              <div
                key={e.id}
                className={`row ${e.status === 'overdue' ? 'is-overdue' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(e.id)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    onSelect(e.id);
                  }
                }}
                aria-label={`${e.title} 자세히 보기`}
              >
                <span className="catdot" style={{ background: CAT_COLOR[e.cat] }} aria-hidden />
                <div className="row-main">
                  <div className="title">{e.title}</div>
                  <div className="sub">
                    {kind === 'money' ? '기한 ' : '기간 '}
                    {formatRange(e.fromISO, e.toISO)}
                  </div>
                  {kind === 'money' && e.amount?.text ? (
                    <div className="money-line num">{e.amount.text}</div>
                  ) : null}
                </div>
                <span className={`tiny num ${ddayClass(e)}`} style={{ flex: '0 0 auto' }}>
                  {ddayText(e)}
                </span>
              </div>
            ))}
          </div>
        )}

        <p className="tiny mt-4" style={{ color: 'var(--text-weak)' }}>
          {kind === 'money'
            ? '금액은 공식 안내 기준이에요. 소득과 사는 지역에 따라 달라질 수 있어요.'
            : kind === 'closing'
              ? '기한이 지나면 되돌릴 수 없는 일도 있어요. 하나씩 확인해 보세요.'
              : '지난 일도 공식 사이트에서 지금 가능한지 확인할 수 있어요.'}
        </p>
      </div>
    </div>
  );
}
