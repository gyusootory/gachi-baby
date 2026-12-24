import { useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  Check,
  ExternalLink,
  MapPin,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import facts from '../../data/facts.json';
import type { Fact, ResolvedEvent } from '../types';
import { formatRange, CAT_LABEL, asOfLabel, timingText } from '../lib/format';
import { whyNow } from '../lib/engine';
import { PhaseBadge, CatChip, Disclaimer, OptionalBadge, TentativeBadge, ddayClass, ddayText } from './EventBits';
import { useTimeline } from '../lib/useTimeline';
import { useToggleCheck } from '../lib/useToggleCheck';
import { useTrackOpen } from '../lib/useTrackOpen';
import { eventShareText, eventShareUrl, shareToastMessage, shareWith } from '../lib/share';
import { useToast } from '../lib/toast';
import { track } from '../lib/analytics';

const FACTS = facts as Record<string, Fact>;

export default function EventDetailModal({
  event,
  onClose,
}: {
  event: ResolvedEvent;
  onClose: () => void;
}) {
  const { events } = useTimeline();
  const toggleCheck = useToggleCheck();
  const toast = useToast();
  const shareEvent = async () => {
    const out = await shareWith({ title: `가치육아 · ${event.title}`, text: eventShareText(event), url: eventShareUrl(event.id) });
    if (out !== 'cancelled') track('event_share', { id: event.id, result: out });
    const msg = out === 'copied' ? '내용과 링크를 복사했어요. 붙여넣기로 보내 주세요.' : shareToastMessage(out);
    if (msg) toast(msg);
  };
  useTrackOpen('event_open', { id: event.id });
  const prepKey = `gachi-baby:prep:${event.id}`;
  const [prep, setPrep] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      setPrep(JSON.parse(localStorage.getItem(prepKey) || '{}'));
    } catch {
      setPrep({});
    }
  }, [prepKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const togglePrep = (item: string) => {
    setPrep((prev) => {
      const next = { ...prev, [item]: !prev[item] };
      try {
        localStorage.setItem(prepKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const nextSteps = (event.dependsOn ?? [])
    .map((id) => events.find((e) => e.id === id))
    .filter((e): e is ResolvedEvent => Boolean(e));

  const showMap = event.where && !['가정', '차량'].includes(event.where);
  const factsList = event.src.map((id) => ({ id, ...FACTS[id] })).filter((f) => f.title);

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={event.title}>
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CatChip cat={event.cat} />
              <PhaseBadge event={event} />
              {event.optional && <OptionalBadge />}
              {event.tentative && <TentativeBadge />}
            </div>
            <h2>{event.title}</h2>
            <p className="tiny" style={{ marginTop: 2 }}>
              {timingText(event)}
            </p>
          </div>
          <div className="sheet-head-actions">
            <button type="button" className="icon-btn" onClick={shareEvent} aria-label={`${event.title} 공유하기`} title="공유하기">
              <Share2 size={19} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="card mt-4" style={{ padding: 16 }}>
          <div className="kv" style={{ paddingTop: 0 }}>
            <span className="k">기간</span>
            <span className="v num">{formatRange(event.fromISO, event.toISO)}</span>
          </div>
          <div className="kv">
            <span className="k">남은 기간</span>
            <span className={`v num ${ddayClass(event)}`}>{ddayText(event)}</span>
          </div>
          {event.where && (
            <div className="kv">
              <span className="k">장소</span>
              <span className="v">{event.where}</span>
            </div>
          )}
          {event.hardDeadline && (
            <div className="kv">
              <span className="k">기한</span>
              <span className="v" style={{ color: 'var(--danger)' }}>
                {event.hardISO} 이후 불가
              </span>
            </div>
          )}
        </div>

        {event.amount?.text && (
          <div className="amount-box mt-3">
            <span>받을 수 있어요</span>
            <span className="num">{event.amount.text}</span>
          </div>
        )}

        <div className="section-title" style={{ margin: '24px 2px 10px' }}>
          <h2 style={{ fontSize: 16 }}>왜 지금인가요?</h2>
        </div>
        <p className="text-[14.5px] leading-[22px] muted" style={{ margin: 0 }}>
          {event.note || whyNow(event)}
        </p>
        {event.status === 'overdue' && (
          <p className="banner banner-warn mt-3" style={{ marginBottom: 0 }}>
            <span>
              기간이 지났어요. {event.hardDeadline ? '기한이 지나면 되돌릴 수 없으니 공식 링크에서 방법을 확인하세요.' : '공식 링크에서 지금도 가능한지 확인하세요.'}
            </span>
          </p>
        )}

        {event.prep && event.prep.length > 0 && (
          <>
            <div className="section-title" style={{ margin: '24px 2px 6px' }}>
              <h2 style={{ fontSize: 16 }}>준비물</h2>
              <span className="meta num">
                {Object.values(prep).filter(Boolean).length}/{event.prep.length}
              </span>
            </div>
            <div className="card" style={{ padding: '4px 16px' }}>
              {event.prep.map((item) => (
                <div
                  key={item}
                  className="prep"
                  data-done={Boolean(prep[item])}
                  onClick={() => togglePrep(item)}
                  role="checkbox"
                  aria-checked={Boolean(prep[item])}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      togglePrep(item);
                    }
                  }}
                >
                  <span className="box">
                    <Check size={14} />
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mt-5 flex gap-2">
          <a className="btn btn-primary" href={event.url} target="_blank" rel="noreferrer">
            <ExternalLink size={18} /> 공식 사이트 열기
          </a>
          {showMap && (
            <a
              className="btn btn-ghost"
              style={{ width: 'auto', flex: '0 0 auto', padding: '0 16px' }}
              href={`https://map.naver.com/p/search/${encodeURIComponent(event.where || '')}`}
              target="_blank"
              rel="noreferrer"
              aria-label="지도에서 찾기"
            >
              <MapPin size={18} />
            </a>
          )}
        </div>

        {nextSteps.length > 0 && (
          <>
            <div className="section-title" style={{ margin: '26px 2px 6px' }}>
              <h2 style={{ fontSize: 16 }}>이어지는 단계</h2>
            </div>
            <div className="card" style={{ padding: '4px 16px' }}>
              {nextSteps.map((n) => (
                <div key={n.id} className="row" style={{ cursor: 'default' }}>
                  <span className="catdot" style={{ background: 'var(--text-weak)' }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="title">{n.title}</div>
                    <div className="sub">{CAT_LABEL[n.cat]} · {formatRange(n.fromISO, n.toISO)}</div>
                  </div>
                  <div className="right">
                    <PhaseBadge event={n} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mt-5 source-block">
          <div className="tiny source-title">출처</div>
          <p className="source-basis num">{asOfLabel(event.verifiedAt)}</p>
          <div className="source-links">
            {factsList.map((f) => (
              <a key={f.id} className="source-link" href={f.url} target="_blank" rel="noreferrer">
                {f.title}
                <ExternalLink size={11} strokeWidth={2.4} />
              </a>
            ))}
          </div>
        </div>

        {event.disclaimer && <Disclaimer />}
        {event.optional && (
          <Disclaimer>
            정부 제도가 아닌 민간·선택 준비예요. 꼭 하지 않아도 되고, 특정 상품이나 업체를 권하지 않아요.
            조건은 업체·상품마다 다르니 계약 전에 직접 확인하세요.
          </Disclaimer>
        )}

        <div className="sticky-actions">
          {event.done ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => toggleCheck(event)}
            >
              <RotateCcw size={18} /> 완료 취소
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                toggleCheck(event);
                onClose();
              }}
            >
              <Check size={18} /> 완료로 표시
            </button>
          )}
          <button type="button" className="btn btn-ghost" style={{ flex: '0 0 96px' }} onClick={onClose}>
            나중에
          </button>
        </div>

        <p className="tiny flex items-center justify-center gap-1 pt-1" style={{ color: 'var(--text-weak)' }}>
          <Bell size={12} /> 캘린더에 넣으면 D-7·D-1에 알려드려요
        </p>
        <p className="tiny flex items-center justify-center gap-1 pb-2" style={{ color: 'var(--text-weak)' }}>
          <CalendarClock size={12} /> 기간은 아이 생년월일 기준으로 계산했어요
        </p>
      </div>
    </div>
  );
}
