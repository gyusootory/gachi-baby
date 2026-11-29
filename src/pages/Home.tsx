import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Settings,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { useTimeline } from '../lib/useTimeline';
import { closingSoon, missedDeadlines, moneyItems, phaseCounts, rankNow } from '../lib/engine';
import { ageText } from '../lib/ageText';
import { diffDays } from '../lib/date';
import { formatKRW, formatDateKo } from '../lib/format';
import { EventRow, TopCard } from '../components/EventBits';
import EventDetailModal from '../components/EventDetailModal';
import SummarySheet, { type SummaryKind } from '../components/SummarySheet';
import { useToast } from '../lib/toast';
import { useApp } from '../lib/store';
import { calendarTargets, registerCalendar } from '../lib/register';

const PAGE = 5;

export default function Home() {
  const { child, today, events } = useTimeline();
  const { prefs, setCheck } = useApp();
  const toast = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SummaryKind | null>(null);
  const [shown, setShown] = useState(PAGE);

  const top = useMemo(() => rankNow(events), [events]);
  const missed = useMemo(() => missedDeadlines(events), [events]);
  const closing = useMemo(() => closingSoon(events), [events]);
  const moneyList = useMemo(() => moneyItems(events), [events]);
  const counts = useMemo(() => phaseCounts(events), [events]);

  if (!child) return null;

  const money = moneyList.reduce((sum, e) => sum + (e.amount?.krw ?? 0), 0);
  const done = counts.done;
  const total = events.length;
  const age = ageText(child, today);
  const stale = events.some((e) => diffDays(e.verifiedAt, today) > 180);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const event = events.find((e) => e.id === selected) ?? null;
  const visible = top.slice(0, shown);
  const hasMore = top.length > shown;

  const sheetItems =
    sheet === 'closing' ? closing : sheet === 'money' ? moneyList : sheet === 'missed' ? missed : [];

  const toggle = (id: string, wasDone: boolean, title: string) => {
    setCheck(id, !wasDone);
    toast(wasDone ? '완료를 취소했어요' : `${title} 완료로 표시했어요`);
  };

  const register = () => {
    const targets = calendarTargets(events, prefs);
    const n = registerCalendar(targets, child, prefs.icsMoms ?? ['D-7', 'D-1'], today);
    toast(
      n
        ? `일정 ${n}개를 준비했어요. 열린 화면에서 ‘추가’만 누르면 끝이에요.`
        : '등록할 일정이 없어요. 설정에서 카테고리를 골라 주세요.'
    );
  };

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">우리 아이 날짜로, 잊지 않게</p>
          <h1>{child.nickname || '우리 아이'}</h1>
        </div>
        <Link to="/settings" className="icon-btn" aria-label="설정">
          <Settings size={20} />
        </Link>
      </header>

      <main className="page">
        <section className="hero">
          <div className="hero-top">
            <div className="hero-main">
              <p className="hero-eyebrow">
                {child.isDueDate ? '출생을 기다리는 중' : '오늘도 잘 자라고 있어요'}
              </p>
              <p className="hero-big num">{age.big}</p>
              <p className="hero-meta">{age.meta}</p>
            </div>
            <img className="hero-art" src="/illust-sticker.png" alt="" width={92} height={92} />
          </div>
          <div className="hero-progress">
            <div className="bar">
              <i style={{ width: `${pct}%` }} />
            </div>
            <div className="hero-foot">
              <span className="num">
                완료 {done}/{total}
              </span>
              <span className="num hero-pct">{pct}%</span>
            </div>
          </div>
        </section>

        <nav className="phase-strip" aria-label="상태별 일정">
          <Link to="/timeline?status=planned" className="phase-link" data-phase="planned">
            예정 <b className="num">{counts.planned}</b>
          </Link>
          <Link to="/timeline?status=missed" className="phase-link" data-phase="missed">
            놓침 <b className="num">{counts.missed}</b>
          </Link>
          <Link to="/timeline?status=done" className="phase-link" data-phase="done">
            완료 <b className="num">{counts.done}</b>
          </Link>
        </nav>

        <div className="summary" role="group" aria-label="요약">
          <button type="button" className="tile" data-tone="blue" onClick={() => setSheet('closing')}>
            <span className="tile-ico">
              <CalendarClock size={18} />
            </span>
            <span className="tile-label">이번 주 마감</span>
            <span className="tile-value num">
              {closing.length}
              <small>건</small>
            </span>
            <ChevronRight className="tile-arrow" size={15} />
          </button>
          <button type="button" className="tile" data-tone="green" onClick={() => setSheet('money')}>
            <span className="tile-ico">
              <Wallet size={18} />
            </span>
            <span className="tile-label">받을 돈</span>
            <span className={`tile-value num ${money > 0 ? 'ok' : ''}`}>
              {money > 0 ? formatKRW(money) : '—'}
            </span>
            <ChevronRight className="tile-arrow" size={15} />
          </button>
          <button
            type="button"
            className="tile"
            data-tone="coral"
            data-empty={missed.length === 0}
            onClick={() => setSheet('missed')}
          >
            <span className="tile-ico">
              <TriangleAlert size={18} />
            </span>
            <span className="tile-label">놓친 마감</span>
            <span className={`tile-value num ${missed.length ? 'danger' : ''}`}>
              {missed.length}
              <small>건</small>
            </span>
            <ChevronRight className="tile-arrow" size={15} />
          </button>
        </div>

        {stale && (
          <p className="banner banner-neutral mt-3" style={{ marginBottom: 0 }}>
            <TriangleAlert size={16} style={{ flex: '0 0 auto', marginTop: 1 }} />
            <span>이 정보는 오래되었을 수 있어요. 공식 링크를 확인하세요.</span>
          </p>
        )}

        {missed.length > 0 && (
          <button type="button" className="banner banner-warn banner-btn mt-3" onClick={() => setSheet('missed')}>
            <TriangleAlert size={17} style={{ flex: '0 0 auto', marginTop: 1 }} />
            <span>기한이 지난 일이 {missed.length}개 있어요. 되돌릴 수 없는 항목부터 확인해 주세요.</span>
          </button>
        )}

        <section>
          <div className="section-title">
            <div>
              <h2>지금 당장 할 일</h2>
              <p className="section-sub">위에서부터 하나씩 하면 돼요</p>
            </div>
            <Link to="/timeline" className="section-link">
              전체보기
            </Link>
          </div>

          {top.length === 0 ? (
            <div className="card empty-card">
              <img src="/illust-sticker.png" alt="" width={84} height={84} className="empty-art" />
              <p className="muted" style={{ margin: '4px 0 0' }}>
                지금 할 일이 없어요. 다음 일정은 타임라인에서 미리 볼 수 있어요.
              </p>
              <Link to="/timeline" className="btn btn-secondary mt-4">
                타임라인 보기
              </Link>
            </div>
          ) : (
            <>
              <div className="top3">
                {visible.map((e, i) => (
                  <TopCard
                    key={e.id}
                    event={e}
                    rank={i + 1}
                    onClick={() => setSelected(e.id)}
                    onToggleCheck={() => toggle(e.id, e.done, e.title)}
                  />
                ))}
              </div>
              {hasMore && (
                <button type="button" className="btn btn-more mt-3" onClick={() => setShown((n) => n + PAGE)}>
                  더보기 <ChevronDown size={16} />
                </button>
              )}
              {!hasMore && top.length > PAGE && (
                <p className="tiny text-center mt-3">할 일 {top.length}개를 모두 봤어요</p>
              )}
            </>
          )}
        </section>

        <section className="cal-cta">
          <button type="button" className="btn btn-primary" onClick={register}>
            <CalendarPlus size={18} /> 캘린더에 등록하기
          </button>
          <p className="tiny text-center">버튼을 누르면 기기 캘린더 앱에 일정이 바로 열려요</p>
        </section>

        <p className="tiny mt-6 text-center">
          데이터 기준 2026-11-29 · 일정 {total}개 · 모든 카드에 공식 출처가 있어요
        </p>
        <p className="tiny mt-1 text-center" style={{ color: 'var(--text-weak)' }}>
          {formatDateKo(today)} 기준으로 계산했어요
        </p>
      </main>

      {event && <EventDetailModal event={event} onClose={() => setSelected(null)} onToast={toast} />}
      {sheet && (
        <SummarySheet
          kind={sheet}
          items={sheetItems}
          onClose={() => setSheet(null)}
          onSelect={(id) => {
            setSheet(null);
            setSelected(id);
          }}
        />
      )}
    </>
  );
}
