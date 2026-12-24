import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Info,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { useTimeline } from '../lib/useTimeline';
import { closingSoon, missedDeadlines, moneyItems, phaseCounts, rankNow } from '../lib/engine';
import { ageText } from '../lib/ageText';
import { diffDays } from '../lib/date';
import { formatKRW, formatDateKo } from '../lib/format';
import { TopCard } from '../components/EventBits';
import { characterSrc } from '../lib/characters';
import ChildEditSheet from '../components/ChildEditSheet';
import ChildSwitcher from '../components/ChildSwitcher';
import EventDetailModal from '../components/EventDetailModal';
import GrowthSheet from '../components/GrowthSheet';
import SummarySheet, { type SummaryKind } from '../components/SummarySheet';
import { growthSnapshot } from '../data/growthStages';
import { useToast } from '../lib/toast';
import { useToggleCheck } from '../lib/useToggleCheck';
import { DONE_LEAVE_MS, DONE_SHIFT_MS, bumpDone, flyToDone, reduceMotion } from '../lib/doneMotion';
import { useApp } from '../lib/store';
import { calendarTargets, registerCalendar } from '../lib/register';
import { AppbarActions } from '../components/AppbarActions';

const PAGE = 5;

/** 히어로 오른쪽 원형 진행률 — 가운데는 우리 아이의 지금 시기 3D 클레이 캐릭터 */
const RING_R = 33;
const RING_C = 2 * Math.PI * RING_R;

function HeroRing({
  pct,
  artSrc,
  onOpen,
  label,
}: {
  pct: number;
  artSrc: string;
  onOpen: () => void;
  label: string;
}) {
  const clamped = Math.min(100, Math.max(0, pct));
  const len = (clamped / 100) * RING_C;
  return (
    <div className="hero-ring" data-zero={clamped === 0}>
      <svg viewBox="0 0 80 80" width={80} height={80} focusable="false" aria-hidden="true">
        <defs>
          <linearGradient id="hero-ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2c6f60" />
            <stop offset="1" stopColor="#1e5349" />
          </linearGradient>
        </defs>
        <circle className="hero-ring-track" cx="40" cy="40" r={RING_R} fill="none" strokeWidth={7} />
        <circle
          cx="40"
          cy="40"
          r={RING_R}
          fill="none"
          stroke="url(#hero-ring-grad)"
          strokeWidth={7}
          strokeLinecap={clamped > 0 ? 'round' : 'butt'}
          strokeDasharray={`${len} ${RING_C}`}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <button
        type="button"
        className="hero-ring-mark"
        onClick={onOpen}
        aria-label={label}
        title={label}
      >
        <span className="hero-ring-face" aria-hidden="true">
          <img src={artSrc} alt="" width={52} height={52} decoding="async" />
        </span>
        <span className="hero-ring-hint" aria-hidden="true">
          <ChevronRight size={9} strokeWidth={3.4} />
        </span>
      </button>
    </div>
  );
}

export default function Home() {
  const { child, today, events } = useTimeline();
  const { prefs, activeChild } = useApp();
  const toggleCheck = useToggleCheck();
  const toast = useToast();
  // v10.7.10 — 일정 공유 링크(/event/:id → /home?e=id)로 들어오면 그 일정 상세를 바로 연다
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string | null>(() => params.get('e'));
  useEffect(() => {
    if (params.has('e')) setParams({}, { replace: true });
  }, [params, setParams]);
  const [sheet, setSheet] = useState<SummaryKind | null>(null);
  const [growthOpen, setGrowthOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [infoOpen, setInfoOpen] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);
  // 완료 체크 움직임 — 빠지는 카드 · 아래 카드 올라오기 · '완료' 칸
  const doneLinkRef = useRef<HTMLAnchorElement | null>(null);
  const top3Ref = useRef<HTMLDivElement | null>(null);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [shift, setShift] = useState<{ after: number; px: number; n: number } | null>(null);

  // 진행률 설명은 바깥을 누르거나 Esc 로 닫는다
  useEffect(() => {
    if (!infoOpen) return;
    const onDown = (e: PointerEvent) => {
      if (heroRef.current && !heroRef.current.contains(e.target as Node)) setInfoOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [infoOpen]);

  const growth = useMemo(() => (child ? growthSnapshot(child, today) : null), [child, today]);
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
  const character = characterSrc(child, today);
  const stale = events.some((e) => diffDays(e.verifiedAt, today) > 180);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const event = events.find((e) => e.id === selected) ?? null;
  const visible = top.slice(0, shown);
  const hasMore = top.length > shown;

  const sheetItems =
    sheet === 'closing' ? closing : sheet === 'money' ? moneyList : sheet === 'missed' ? missed : [];

  /** 지금 당장 할 일 카드의 완료 체크 — 바로 사라지지 않고 '완료'로 넘어가는 게 보이게 */
  const completeTop = (e: (typeof visible)[number], btn: HTMLElement, index: number) => {
    if (e.done || reduceMotion()) {
      toggleCheck(e);
      return;
    }
    if (leaving.includes(e.id)) return;
    const card = btn.closest('.top-card') as HTMLElement | null;
    const gap = top3Ref.current ? parseFloat(getComputedStyle(top3Ref.current).rowGap) || 0 : 0;
    const px = card ? card.getBoundingClientRect().height + gap : 0;
    setLeaving((l) => [...l, e.id]);
    flyToDone(btn, doneLinkRef.current);
    window.setTimeout(() => {
      toggleCheck(e);
      setLeaving((l) => l.filter((x) => x !== e.id));
      bumpDone(doneLinkRef.current);
      if (px) {
        const n = Date.now();
        setShift({ after: index, px, n });
        window.setTimeout(() => setShift((s) => (s && s.n === n ? null : s)), DONE_SHIFT_MS + 40);
      }
    }, DONE_LEAVE_MS);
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
        <AppbarActions />
      </header>

      <main className="page">
        <ChildSwitcher />

        <section className="hero" ref={heroRef}>
          <div className="hero-top">
            <div className="hero-main">
              <p className="hero-eyebrow">
                {child.birthDate > today ? '출생을 기다리는 중' : '오늘도 잘 자라고 있어요'}
              </p>
              <p className="hero-big num">{age.big}</p>
              <p className="hero-meta">{age.meta}</p>
            </div>
            {growth && (
              <HeroRing
                pct={pct}
                artSrc={character}
                onOpen={() => setEditOpen(true)}
                label="아이 정보 수정"
              />
            )}
          </div>

          {growth && (
            <button type="button" className="hero-stage" onClick={() => setGrowthOpen(true)}>
              <span className="hero-stage-art" aria-hidden="true">
                <img src={character} alt="" width={48} height={48} loading="lazy" decoding="async" />
              </span>
              <span className="hero-stage-body">
                <span className="hero-stage-top">
                  <b>{growth.title}</b>
                  <span className="hero-stage-tag">{growth.tag}</span>
                </span>
                <span className="hero-stage-metrics num">{growth.metrics}</span>
                <span className="hero-stage-line">{growth.line}</span>
              </span>
              <ChevronRight className="hero-stage-arrow" size={16} />
            </button>
          )}
          <div className="hero-progress">
            <div className="hero-progress-head">
              <p className="hero-progress-label">
                지금까지 챙긴 일정
                <button
                  type="button"
                  className="info-btn"
                  aria-label="진행률이 무슨 뜻인지 보기"
                  aria-expanded={infoOpen}
                  onClick={() => setInfoOpen((v) => !v)}
                >
                  <Info size={12} strokeWidth={2.8} />
                </button>
              </p>
              <p className={`hero-count num${done === 0 ? ' is-zero' : ''}`}>
                {done} / {total}개
              </p>
            </div>
            <div
              className="bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
              aria-valuetext={`${total}개 일정 중 ${done}개 완료`}
            >
              <i style={{ width: `${pct}%` }} />
            </div>
            {infoOpen && (
              <p className="hero-note" id="hero-progress-note" role="note">
                0~7세 전체 일정({total}개) 중 지금까지 완료로 체크한 비율이에요. 일정을 완료할 때마다
                올라가요.
              </p>
            )}
          </div>
        </section>

        <nav className="phase-strip" aria-label="상태별 일정">
          <Link to="/timeline?status=planned" className="phase-link" data-phase="planned">
            예정 <b className="num">{counts.planned}</b>
          </Link>
          <Link to="/timeline?status=missed" className="phase-link" data-phase="missed">
            놓침 <b className="num">{counts.missed}</b>
          </Link>
          <Link to="/timeline?status=done" className="phase-link" data-phase="done" ref={doneLinkRef}>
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
              <span className="empty-mark" aria-hidden="true">
                <Check size={30} strokeWidth={2.6} />
              </span>
              <p className="muted" style={{ margin: '4px 0 0' }}>
                지금 할 일이 없어요. 다음 일정은 타임라인에서 미리 볼 수 있어요.
              </p>
              <Link to="/timeline" className="btn btn-secondary mt-4">
                타임라인 보기
              </Link>
            </div>
          ) : (
            <>
              <div className="top3" ref={top3Ref}>
                {visible.map((e, i) => {
                  const isLeaving = leaving.includes(e.id);
                  return (
                    <TopCard
                      key={e.id}
                      event={isLeaving ? { ...e, done: true } : e}
                      rank={i + 1}
                      leaving={isLeaving}
                      shiftPx={shift && i >= shift.after ? shift.px : 0}
                      onClick={() => setSelected(e.id)}
                      onToggleCheck={(btn) => completeTop(e, btn, i)}
                    />
                  );
                })}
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

      {editOpen && activeChild && (
        <ChildEditSheet child={activeChild} onClose={() => setEditOpen(false)} />
      )}
      {growthOpen && growth && (
        <GrowthSheet
          snapshot={growth}
          artSrc={character}
          nickname={child.nickname.trim() || '우리 아이'}
          onClose={() => setGrowthOpen(false)}
        />
      )}
      {event && <EventDetailModal event={event} onClose={() => setSelected(null)} />}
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
