import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Download, Settings, Smartphone, TriangleAlert } from 'lucide-react';
import { useTimeline } from '../lib/useTimeline';
import { missedDeadlines, moneySoon, nextUpcoming, topThree } from '../lib/engine';
import { ageText } from '../lib/ageText';
import { diffDays } from '../lib/date';
import { formatKRW, formatDateKo } from '../lib/format';
import { EventRow, TopCard } from '../components/EventBits';
import EventDetailModal from '../components/EventDetailModal';
import WidgetModal from '../components/WidgetModal';
import { useToast } from '../lib/toast';

export default function Home() {
  const { child, today, events } = useTimeline();
  const toast = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [widgetOpen, setWidgetOpen] = useState(false);

  if (!child) return null;

  const top = topThree(events);
  const missed = missedDeadlines(events);
  const withinMonth = nextUpcoming(events, today);
  const next =
    withinMonth.length > 0
      ? withinMonth
      : events
          .filter((e) => !e.done && e.status === 'upcoming')
          .sort((a, b) => a.fromISO.localeCompare(b.fromISO))
          .slice(0, 4);
  const done = events.filter((e) => e.done).length;
  const total = events.length;
  const closing = events.filter((e) => !e.done && e.status === 'closing').length;
  const money = moneySoon(events);
  const age = ageText(child, today);
  const stale = events.some((e) => diffDays(e.verifiedAt, today) > 180);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const event = events.find((e) => e.id === selected) ?? null;

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">우리 아이 날짜로, 잊지 않게</p>
          <h1>{child.nickname || '우리 아이'}</h1>
        </div>
        <Link to="/settings" className="icon-btn" aria-label="아이 정보 설정">
          <Settings size={20} />
        </Link>
      </header>

      <main className="page">
        <section className="hero">
          <p className="name">{child.isDueDate ? '출생을 기다리는 중' : '오늘도 잘 자라고 있어요'}</p>
          <p className="big num">{age.big}</p>
          <p className="meta">{age.meta}</p>
          <div className="bar">
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="hero-foot">
            <span className="num">
              완료 {done}/{total}
            </span>
            <span className="num">{pct}%</span>
          </div>
        </section>

        <div className="summary">
          <div>
            <div className="label">이번 주 마감</div>
            <div className="value num">
              {closing}
              <small>건</small>
            </div>
          </div>
          <div>
            <div className="label">받을 돈</div>
            <div className="value num" style={{ color: 'var(--ok)' }}>
              {money > 0 ? formatKRW(money) : '—'}
            </div>
          </div>
          <div>
            <div className="label">놓친 마감</div>
            <div className="value num" style={{ color: missed.length ? 'var(--danger)' : undefined }}>
              {missed.length}
              <small>건</small>
            </div>
          </div>
        </div>

        {stale && (
          <p className="banner banner-neutral mt-4" style={{ marginBottom: 0 }}>
            <TriangleAlert size={16} style={{ flex: '0 0 auto', marginTop: 1 }} />
            <span>이 정보는 오래되었을 수 있어요. 공식 링크를 확인하세요.</span>
          </p>
        )}

        {missed.length > 0 && (
          <section>
            <div className="section-title">
              <h2>놓친 마감</h2>
              <span className="meta num">{missed.length}건</span>
            </div>
            <p className="banner banner-warn" style={{ marginBottom: 12 }}>
              <TriangleAlert size={17} style={{ flex: '0 0 auto', marginTop: 1 }} />
              <span>
                기한이 지난 일이 있어요. 되돌릴 수 없는 항목부터 확인해 주세요.
              </span>
            </p>
            <div className="card" style={{ padding: '4px 16px' }}>
              {missed.slice(0, 3).map((e) => (
                <EventRow key={e.id} event={e} onClick={() => setSelected(e.id)} />
              ))}
            </div>
            {missed.length > 3 && (
              <Link to="/timeline" className="btn btn-ghost btn-sm mt-3" style={{ width: '100%' }}>
                지난 일 모두 보기 <ChevronRight size={15} />
              </Link>
            )}
          </section>
        )}

        <section>
          <div className="section-title">
            <h2>지금 당장 할 일</h2>
            <span className="meta">Top 3</span>
          </div>
          {top.length === 0 ? (
            <div className="card">
              <p className="muted" style={{ margin: 0 }}>
                지금 할 일이 없어요. 다음 일정은 타임라인에서 미리 볼 수 있어요.
              </p>
              <Link to="/timeline" className="btn btn-secondary mt-4">
                타임라인 보기
              </Link>
            </div>
          ) : (
            <div className="top3">
              {top.map((e, i) => (
                <TopCard key={e.id} event={e} rank={i + 1} onClick={() => setSelected(e.id)} />
              ))}
            </div>
          )}
        </section>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link to="/calendar" className="btn btn-secondary" style={{ minHeight: 60, flexDirection: 'column', gap: 2, fontSize: 14 }}>
            <Download size={18} />
            캘린더에 넣기
          </Link>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: 60, flexDirection: 'column', gap: 2, fontSize: 14 }}
            onClick={() => setWidgetOpen(true)}
          >
            <Smartphone size={18} />
            위젯으로 보기
          </button>
        </div>

        <section>
          <div className="section-title">
            <h2>곧 다가와요</h2>
            <Link to="/timeline" className="meta link" style={{ textDecoration: 'none' }}>
              전체 보기
            </Link>
          </div>
          {next.length === 0 ? (
            <p className="tiny">앞으로 다가오는 일정이 없어요.</p>
          ) : (
            <div className="card" style={{ padding: '4px 16px' }}>
              {next.slice(0, 4).map((e) => (
                <EventRow key={e.id} event={e} onClick={() => setSelected(e.id)} />
              ))}
            </div>
          )}
        </section>

        <p className="tiny mt-6 text-center">
          데이터 기준 2026-11-29 · 이벤트 {total}개 · 모든 카드에 공식 출처가 있어요
        </p>
        <p className="tiny mt-1 text-center" style={{ color: 'var(--text-weak)' }}>
          {formatDateKo(today)} 기준으로 계산했어요
        </p>
      </main>

      {event && <EventDetailModal event={event} onClose={() => setSelected(null)} onToast={toast} />}
      {widgetOpen && (
        <WidgetModal
          child={child}
          top3={top}
          ageDays={age.ageDays}
          today={today}
          events={events}
          onClose={() => setWidgetOpen(false)}
          onToast={toast}
        />
      )}
    </>
  );
}
