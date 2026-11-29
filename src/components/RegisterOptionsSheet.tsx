import { Check, X } from 'lucide-react';
import type { Alarm } from '../lib/ics';
import type { ResolvedEvent } from '../types';
import { CAT_ORDER } from '../lib/format';
import { CatChip } from './EventBits';
import { ALARM_CHOICES } from '../lib/register';
import { useApp } from '../lib/store';
import { useSheetLock } from '../lib/useSheetLock';

export default function RegisterOptionsSheet({
  events,
  onClose,
  onRegister,
}: {
  events: ResolvedEvent[];
  onClose: () => void;
  onRegister: () => void;
}) {
  const { prefs, setPrefs, toggleIcsCat } = useApp();
  useSheetLock(onClose);

  const cats = prefs.icsCats ?? CAT_ORDER;
  const alarms = prefs.icsMoms ?? ['D-7', 'D-1'];

  return (
    <div
      className="overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="등록할 일정 고르기"
    >
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            <p className="eyebrow">캘린더에 넣을 일정만 골라요</p>
            <h2>등록할 일정</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="opt-list">
          {CAT_ORDER.map((c) => {
            const on = cats.includes(c);
            return (
              <button key={c} type="button" className="opt-row" aria-pressed={on} onClick={() => toggleIcsCat(c)}>
                <span className={`checkbox ${on ? 'is-on' : ''}`} aria-hidden>
                  <Check size={14} />
                </span>
                <CatChip cat={c} />
                <span className="tiny num" style={{ marginLeft: 'auto' }}>
                  {events.filter((e) => e.cat === c).length}개
                </span>
              </button>
            );
          })}
        </div>

        <p className="opt-title">알림 시점</p>
        <div className="flex flex-wrap gap-2">
          {ALARM_CHOICES.map((a) => {
            const on = alarms.includes(a.key as Alarm);
            return (
              <button
                key={a.key}
                type="button"
                className="filter-chip"
                aria-pressed={on}
                onClick={() => setPrefs({ icsMoms: on ? alarms.filter((x) => x !== a.key) : [...alarms, a.key] })}
              >
                {a.label}
              </button>
            );
          })}
        </div>
        <p className="tiny mt-2" style={{ color: 'var(--text-weak)' }}>
          알림은 오전 9시에 울려요. 기기 캘린더 설정에 따라 다를 수 있어요.
        </p>

        <button type="button" className="btn btn-primary mt-4" onClick={onRegister}>
          캘린더에 등록하기
        </button>
      </div>
    </div>
  );
}
