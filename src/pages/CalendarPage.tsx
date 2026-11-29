import { useMemo, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { useTimeline } from '../lib/useTimeline';
import { useApp } from '../lib/store';
import { useToast } from '../lib/toast';
import { ALARM_LABEL, CAT_LABEL, CAT_ORDER, formatDateKo, weekdayKo } from '../lib/format';
import { DAY_KIND_LABEL, dayItems, shiftMonth, todayParts } from '../lib/calendar';
import type { ResolvedEvent } from '../types';
import { EventRow } from '../components/EventBits';
import EventDetailModal from '../components/EventDetailModal';
import MonthGrid from '../components/MonthGrid';
import RegisterOptionsSheet from '../components/RegisterOptionsSheet';
import { calendarTargets, registerCalendar } from '../lib/register';

export default function CalendarPage() {
  const { child, today, events } = useTimeline();
  const { prefs, setCheck } = useApp();
  const toast = useToast();
  const initial = todayParts(today);
  const [cursor, setCursor] = useState(initial);
  const [selected, setSelected] = useState(today);
  const [detail, setDetail] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const targets = useMemo(() => (child ? calendarTargets(events, prefs) : []), [events, prefs, child]);
  const alarms = prefs.icsMoms ?? ['D-7', 'D-1'];
  const items = useMemo(() => dayItems(events, selected), [events, selected]);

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
    toast(
      n
        ? `일정 ${n}개를 준비했어요. 열린 화면에서 ‘추가’만 누르면 끝이에요.`
        : '등록할 일정이 없어요. 아래에서 카테고리를 골라 주세요.'
    );
  };

  const toggle = (e: ResolvedEvent) => {
    setCheck(e.id, !e.done);
    toast(e.done ? '완료를 취소했어요' : `${e.title} 완료로 표시했어요`);
  };

  const event = events.find((e) => e.id === detail) ?? null;

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">한 번 넣으면 알아서 알려드려요</p>
          <h1>캘린더</h1>
        </div>
      </header>

      <main className="page" style={{ paddingTop: 4 }}>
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

        <MonthGrid
          year={cursor.year}
          month0={cursor.month0}
          selected={selected}
          today={today}
          events={events}
          onSelect={setSelected}
          onShift={shift}
          onToday={goToday}
        />

        <div className="cal-legend" aria-hidden>
          {CAT_ORDER.map((c) => (
            <span key={c}>
              <i className={`legend-dot cat-${c}`} />
              {CAT_LABEL[c]}
            </span>
          ))}
        </div>

        <section className="day-panel">
          <div className="day-head">
            <div className="flex items-center gap-2">
              <h2>
                {formatDateKo(selected)} <span className="day-week">({weekdayKo(selected)})</span>
              </h2>
              {selected === today && <span className="badge badge-open">오늘</span>}
            </div>
            <span className="meta num">{items.length}개</span>
          </div>

          {items.length === 0 ? (
            <div className="card empty-card">
              <p className="muted" style={{ margin: 0 }}>
                이 날은 할 일이 없어요.
              </p>
              <p className="tiny mt-1">달력에서 다른 날짜를 눌러 보세요.</p>
            </div>
          ) : (
            <div className="card list-card" style={{ padding: '2px 16px' }}>
              {items.map(({ event: e, kind }) => (
                <EventRow
                  key={`${e.id}-${kind}`}
                  event={e}
                  caption={kind === 'single' || e.done ? undefined : DAY_KIND_LABEL[kind]}
                  onClick={() => setDetail(e.id)}
                  onToggleCheck={() => toggle(e)}
                />
              ))}
            </div>
          )}
        </section>

        <p className="tiny mt-4 text-center" style={{ color: 'var(--text-weak)' }}>
          모든 기간은 {child.birthDate} 기준 계산값이에요. 금액·기한은 공식 링크에서 다시 확인하세요.
        </p>
      </main>

      {event && <EventDetailModal event={event} onClose={() => setDetail(null)} onToast={toast} />}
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
