import { useState } from 'react';
import { Bell, CalendarPlus, Check, Download, Smartphone } from 'lucide-react';
import { useTimeline } from '../lib/useTimeline';
import { useApp } from '../lib/store';
import { useToast } from '../lib/toast';
import { buildICS, type Alarm } from '../lib/ics';
import { copyText, downloadText, icsFilename } from '../lib/download';
import { CAT_LABEL, formatRange } from '../lib/format';
import type { Cat } from '../types';
import { CatChip } from '../components/EventBits';
import WidgetModal from '../components/WidgetModal';
import { topThree } from '../lib/engine';
import { ageText } from '../lib/ageText';

const CATS: Cat[] = ['ADM', 'BEN', 'HEA', 'CAR', 'DEV'];
const ALARMS: { key: Alarm; label: string }[] = [
  { key: 'D-7', label: '7일 전' },
  { key: 'D-1', label: '하루 전' },
  { key: 'D-0', label: '당일 09:00' },
];

export default function CalendarPage() {
  const { child, today, events } = useTimeline();
  const { prefs, setPrefs, toggleIcsCat } = useApp();
  const toast = useToast();
  const [widgetOpen, setWidgetOpen] = useState(false);

  if (!child) return null;

  const cats = prefs.icsCats ?? CATS;
  const alarms = prefs.icsMoms ?? ['D-7', 'D-1'];
  const chosen = events.filter((e) => cats.includes(e.cat));
  const top = topThree(events);
  const age = ageText(child, today);

  const toggleAlarm = (key: Alarm) => {
    const next = alarms.includes(key) ? alarms.filter((a) => a !== key) : [...alarms, key];
    setPrefs({ icsMoms: next });
  };

  const download = () => {
    if (!chosen.length) {
      toast('내보낼 일정이 없어요. 카테고리를 하나 이상 골라 주세요.');
      return;
    }
    const ics = buildICS(chosen, child, alarms);
    downloadText(icsFilename(child.nickname, today), ics, 'text/calendar;charset=utf-8');
    toast(`${chosen.length}개 일정을 캘린더 파일로 내려받았어요`);
  };

  const copySummary = async () => {
    const text = chosen
      .slice(0, 12)
      .map((e) => `[${CAT_LABEL[e.cat]}] ${e.title} (${formatRange(e.fromISO, e.toISO)})`)
      .join('\n');
    const ok = await copyText(text);
    toast(ok ? '일정 목록을 복사했어요' : '복사하지 못했어요');
  };

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">한 번 넣으면 알아서 알려드려요</p>
          <h1>캘린더</h1>
        </div>
      </header>

      <main className="page">
        <section className="card">
          <div className="flex items-center gap-2">
            <CalendarPlus size={20} color="var(--brand)" />
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>아이폰·구글 캘린더에 넣기</h2>
          </div>
          <p className="tiny mt-2">
            {child.nickname || '우리 아이'}의 일정 {chosen.length}개를 .ics 파일로 만들어 드려요. 파일을 열고
            “캘린더에 추가”만 누르면 끝.
          </p>

          <div className="divider" />

          <p className="tiny" style={{ fontWeight: 700, marginBottom: 6 }}>
            어떤 일정을 넣을까요?
          </p>
          {CATS.map((c) => {
            const n = events.filter((e) => e.cat === c).length;
            const on = cats.includes(c);
            return (
              <div
                key={c}
                className="toggle-row"
                role="checkbox"
                aria-checked={on}
                tabIndex={0}
                onClick={() => toggleIcsCat(c)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleIcsCat(c);
                  }
                }}
              >
                <span className="checkbox" aria-hidden>
                  <Check size={14} />
                </span>
                <CatChip cat={c} />
                <span className="tiny num" style={{ marginLeft: 'auto' }}>
                  {n}개
                </span>
              </div>
            );
          })}

          <div className="divider" />

          <p className="tiny flex items-center gap-1" style={{ fontWeight: 700, marginBottom: 6 }}>
            <Bell size={13} /> 알림 시점
          </p>
          <div className="flex flex-wrap gap-2">
            {ALARMS.map((a) => {
              const on = alarms.includes(a.key);
              return (
                <button
                  key={a.key}
                  type="button"
                  className="filter-chip"
                  aria-pressed={on}
                  onClick={() => toggleAlarm(a.key)}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
          <p className="tiny mt-2" style={{ color: 'var(--text-weak)' }}>
            알림은 오전 9시(KST)에 울려요. 캘린더 앱 설정에 따라 다를 수 있어요.
          </p>
        </section>

        <button type="button" className="btn btn-primary mt-4" onClick={download}>
          <Download size={18} /> .ics 내려받기 ({chosen.length}개)
        </button>

        <div className="card-flat mt-3">
          <p className="tiny" style={{ fontWeight: 700, marginBottom: 6 }}>
            넣는 방법
          </p>
          <ol className="steps-list" style={{ margin: 0 }}>
            <li>내려받은 .ics 파일을 눌러 “캘린더에 추가”를 선택하세요.</li>
            <li>구글 캘린더는 PC에서 calendar.google.com → 설정 → 가져오기에서 같은 파일을 올리면 됩니다.</li>
            <li>일정마다 D-7·D-1 알림이 함께 들어가요. 이미 넣은 일정은 같은 UID라 중복 대신 업데이트돼요.</li>
          </ol>
        </div>

        <button type="button" className="btn btn-ghost mt-3" onClick={copySummary}>
          일정 목록 복사하기
        </button>

        <section className="card mt-4">
          <div className="flex items-center gap-2">
            <Smartphone size={19} color="var(--info)" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>홈 화면 위젯</h2>
          </div>
          <p className="tiny mt-2">
            앱을 열지 않아도 오늘 할 일 3개를 볼 수 있어요. 캘린더 위젯이나 Scriptable로 5분 만에 설정해요.
          </p>
          <button type="button" className="btn btn-secondary mt-3" onClick={() => setWidgetOpen(true)}>
            위젯 설정 보기
          </button>
        </section>

        <section className="mt-4">
          <div className="section-title">
            <h2>내보낼 일정 미리보기</h2>
            <span className="meta num">{chosen.length}개</span>
          </div>
          <div className="card" style={{ padding: '8px 16px' }}>
            {chosen.slice(0, 5).map((e) => (
              <div key={e.id} className="kv" style={{ fontSize: 13.5 }}>
                <span className="k" style={{ flex: '0 0 auto' }}>
                  {e.fromISO}
                </span>
                <span className="v" style={{ flex: 1, textAlign: 'right' }}>
                  {e.title}
                </span>
              </div>
            ))}
            {chosen.length > 5 && (
              <p className="tiny" style={{ padding: '10px 0 2px' }}>
                외 {chosen.length - 5}개
              </p>
            )}
          </div>
        </section>
      </main>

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
