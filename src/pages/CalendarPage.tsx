import { AppbarActions } from '../components/AppbarActions';
import { useMemo, useState } from 'react';
import { CalendarPlus, CalendarArrowDown } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LUCKY_CAT_KO, luckyOn, useLuckySaved } from '../lib/luckySaved';
import { downloadDayICS } from '../lib/moduleIcs';
import { useTimeline } from '../lib/useTimeline';
import { useApp } from '../lib/store';
import { useToggleCheck } from '../lib/useToggleCheck';
import { useAddToCalendar } from '../lib/useAddToCalendar';
import { useToast } from '../lib/toast';
import { ALARM_LABEL, CAT_LABEL, CAT_ORDER, PHASE_LABEL, formatDateKo, weekdayKo } from '../lib/format';
import { filterByPhase, phaseCounts } from '../lib/engine';
import { DAY_KIND_LABEL, dayItems, shiftMonth, todayParts } from '../lib/calendar';
import type { Cat, Phase } from '../types';
import { EventRow } from '../components/EventBits';
import EventDetailModal from '../components/EventDetailModal';
import MonthGrid from '../components/MonthGrid';
import ChildSwitcher from '../components/ChildSwitcher';
import RegisterOptionsSheet from '../components/RegisterOptionsSheet';
import { calendarTargets, registerCalendar } from '../lib/register';

type StatusKey = 'all' | Phase;
type CatKey = 'ALL' | Cat | 'LUCKY';

const STATUS_FILTERS: { key: StatusKey; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'planned', label: PHASE_LABEL.planned },
  { key: 'missed', label: PHASE_LABEL.missed },
  { key: 'done', label: PHASE_LABEL.done },
];

const CAT_FILTERS: { key: 'ALL' | Cat; label: string }[] = [
  { key: 'ALL', label: '전체' },
  ...CAT_ORDER.map((c) => ({ key: c, label: CAT_LABEL[c] })),
];

export default function CalendarPage() {
  const { child, today, events } = useTimeline();
  const { prefs, markCalendar } = useApp();
  const cal = useAddToCalendar();
  const toast = useToast();
  const toggle = useToggleCheck();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const lucky = useLuckySaved();
  const initial = todayParts(today);
  // 길일찾기 '캘린더에서 보기'로 들어오면 다가오는 첫 길일이 있는 달을 연다
  const firstLucky = params.get('lucky') ? (lucky.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null) : null;
  const [cursor, setCursor] = useState(() => (firstLucky ? todayParts(firstLucky.date) : initial));
  const [selected, setSelected] = useState(firstLucky?.date ?? today);
  const [detail, setDetail] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [status, setStatus] = useState<StatusKey>('all');
  const [cat, setCat] = useState<CatKey>(firstLucky ? 'LUCKY' : 'ALL');

  const targets = useMemo(() => (child ? calendarTargets(events, prefs) : []), [events, prefs, child]);
  const alarms = prefs.icsMoms ?? ['D-7', 'D-1'];
  const counts = useMemo(() => phaseCounts(events), [events]);

  /** 상태·카테고리 두 필터를 함께 적용한 일정 — 달력 점과 날짜별 목록에 같이 쓴다 */
  const filtered = useMemo(() => {
    if (cat === 'LUCKY') return [];
    const inCat = cat === 'ALL' ? events : events.filter((e) => e.cat === cat);
    return filterByPhase(inCat, status);
  }, [events, cat, status]);

  /** 길일은 '할 일'이 아니라서 상태 필터(예정·놓침·완료)와 무관 — 전체·길일 칩에서만 보인다 */
  const showLucky = lucky.length > 0 && (cat === 'LUCKY' || (cat === 'ALL' && status === 'all'));
  const luckyMap = useMemo(() => {
    if (!showLucky) return undefined;
    const m = new Map<string, number>();
    for (const s of lucky) m.set(s.date, (m.get(s.date) ?? 0) + 1);
    return m;
  }, [lucky, showLucky]);
  const items = useMemo(() => dayItems(filtered, selected), [filtered, selected]);
  const luckyItems = showLucky ? luckyOn(lucky, selected) : [];

  const statusCount = (key: StatusKey) => (key === 'all' ? events.length : counts[key]);

  if (!child) return null;

  const shift = (delta: number) => {
    const next = shiftMonth(cursor.year, cursor.month0, delta);
    setCursor(next);
    const sameMonth = next.year === initial.year && next.month0 === initial.month0;
    setSelected(sameMonth ? today : `${next.year}-${String(next.month0 + 1).padStart(2, '0')}-01`);
  };

  const goToday = () => {
    setCursor(initial);
    setSelected(today);
  };

  const register = () => {
    const n = registerCalendar(targets, child, alarms, today);
    markCalendar(targets.map((e) => e.id));
    toast(
      n
        ? `일정 ${n}개를 준비했어요. 열린 화면에서 ‘추가’만 누르면 끝이에요.`
        : '등록할 일정이 없어요. 아래에서 카테고리를 골라 주세요.'
    );
  };

  const event = events.find((e) => e.id === detail) ?? null;
  const catFilters: { key: CatKey; label: string }[] = lucky.length ? [...CAT_FILTERS, { key: 'LUCKY', label: `길일 ${lucky.length}` }] : CAT_FILTERS;
  const total = items.length + luckyItems.length;

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">한 번 넣으면 알아서 알려드려요</p>
          <h1>캘린더</h1>
        </div>
        <AppbarActions />
      </header>

      <main className="page" style={{ paddingTop: 4 }}>
        <ChildSwitcher />

        <section className="cal-cta-card">
          <button type="button" className="btn btn-primary" onClick={register}>
            <CalendarPlus size={18} /> 캘린더에 등록하기
          </button>
          <p className="tiny text-center">버튼을 누르면 기기 캘린더 앱에 일정이 바로 열려요</p>
          <div className="cal-cta-meta">
            <span className="num">
              일정 {targets.length}개 · 알림 {alarms.map((a) => ALARM_LABEL[a]).join(' · ')}
            </span>
            <button type="button" className="text-btn" onClick={() => setOptionsOpen(true)}>
              바꾸기
            </button>
          </div>
        </section>

        <div className="cal-filters">
          <div className="filters" role="tablist" aria-label="상태 필터">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={status === f.key}
                className="filter-chip"
                data-key={f.key}
                onClick={() => setStatus(f.key)}
              >
                {f.label}
                <span className="chip-count num">{statusCount(f.key)}</span>
              </button>
            ))}
          </div>
          <div className="filters" role="tablist" aria-label="카테고리 필터">
            {catFilters.map((f) => (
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
        </div>

        <MonthGrid
          year={cursor.year}
          month0={cursor.month0}
          selected={selected}
          today={today}
          events={filtered}
          onSelect={setSelected}
          onShift={shift}
          onToday={goToday}
          lucky={luckyMap}
        />

        <div className="cal-legend" aria-hidden>
          {CAT_ORDER.map((c) => (
            <span key={c}>
              <i className={`legend-dot cat-${c}`} />
              {CAT_LABEL[c]}
            </span>
          ))}
          {showLucky && (
            <span>
              <i className="legend-dot cat-LUCKY" />
              길일
            </span>
          )}
        </div>

        <section className="day-panel">
          <div className="day-head">
            <div className="flex items-center gap-2">
              <h2>
                {formatDateKo(selected)} <span className="day-week">({weekdayKo(selected)})</span>
              </h2>
              {selected === today && <span className="badge badge-open">오늘</span>}
            </div>
            <span className="meta num">{total}개</span>
          </div>

          {luckyItems.length > 0 && (
            <div className="card list-card" style={{ padding: '2px 16px', marginBottom: 10 }} aria-label="저장한 길일">
              {luckyItems.map((s) => (
                <div key={s.id} className="lucky-row">
                  <button type="button" className="lucky-main" onClick={() => navigate('/lucky-day?view=saved')}>
                    <b>
                      <span className="lucky-tag">{LUCKY_CAT_KO[s.cat]} 길일</span>
                      {s.when}
                    </b>
                    <span>
                      {s.total}점 {s.grade} · {s.line}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${s.when} 기기 캘린더에 추가`}
                    onClick={() => {
                      downloadDayICS(s.date, `${LUCKY_CAT_KO[s.cat]} 길일`, `${s.when} · ${s.total}점(${s.grade})\n${s.line}`, s.id.replace(/\|/g, '-'));
                      toast('캘린더 파일을 받았어요 · 열면 기기 캘린더에 추가돼요');
                    }}
                  >
                    <CalendarArrowDown size={18} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {total === 0 ? (
            <div className="card empty-card">
              <p className="muted" style={{ margin: 0 }}>
                이 날은 {status === 'all' && cat === 'ALL' ? '할 일이 없어요.' : '선택한 조건에 맞는 일정이 없어요.'}
              </p>
              <p className="tiny mt-1">달력에서 다른 날짜를 눌러 보세요.</p>
            </div>
          ) : (
            items.length > 0 && (
            <div className="card list-card" style={{ padding: '2px 16px' }}>
              {items.map(({ event: e, kind }) => (
                <EventRow
                  key={`${e.id}-${kind}`}
                  event={e}
                  caption={kind === 'single' || e.done ? undefined : DAY_KIND_LABEL[kind]}
                  onClick={() => setDetail(e.id)}
                  onToggleCheck={() => toggle(e)}
                  calAdded={cal.isAdded(e.id)}
                  onAddCalendar={() => cal.add(e)}
                />
              ))}
            </div>
            )
          )}
        </section>

        <p className="tiny mt-4 text-center" style={{ color: 'var(--text-weak)' }}>
          모든 기간은 {child.birthDate} 기준 계산값이에요. 금액·기한은 공식 링크에서 다시 확인하세요.
        </p>
      </main>

      {event && <EventDetailModal event={event} onClose={() => setDetail(null)} />}
      {optionsOpen && (
        <RegisterOptionsSheet
          events={events}
          onClose={() => setOptionsOpen(false)}
          onRegister={() => {
            setOptionsOpen(false);
            register();
          }}
        />
      )}
    </>
  );
}
