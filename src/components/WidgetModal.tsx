import { useMemo, useState } from 'react';
import { CalendarPlus, ChevronDown, Copy, Smartphone, X } from 'lucide-react';
import type { Child, ResolvedEvent } from '../types';
import { buildScriptableCode, buildWidgetPayload } from '../lib/scriptable';
import { copyText } from '../lib/download';
import { rankNow } from '../lib/engine';
import { ageText } from '../lib/ageText';
import { useApp } from '../lib/store';
import { useSheetLock } from '../lib/useSheetLock';
import { useTrackOpen } from '../lib/useTrackOpen';
import { calendarTargets, registerCalendar } from '../lib/register';

export default function WidgetModal({
  child,
  events,
  today,
  onClose,
  onToast,
}: {
  child: Child;
  events: ResolvedEvent[];
  today: string;
  onClose: () => void;
  onToast: (m: string) => void;
}) {
  const { prefs, markCalendar } = useApp();
  const [tab, setTab] = useState<'scriptable' | 'calendar'>('scriptable');
  useSheetLock(onClose);
  useTrackOpen('widget_open');

  const top3 = useMemo(() => rankNow(events).slice(0, 3), [events]);
  const age = useMemo(() => ageText(child, today), [child, today]);
  const payload = useMemo(() => buildWidgetPayload(child, top3, age.ageDays, today), [child, top3, age, today]);
  const script = useMemo(() => buildScriptableCode(payload), [payload]);
  const json = useMemo(() => JSON.stringify(payload, null, 2), [payload]);

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    onToast(ok ? `${label} 복사했어요` : '복사하지 못했어요. 길게 눌러 선택해 주세요.');
  };

  const register = () => {
    const targets = calendarTargets(events, prefs);
    const n = registerCalendar(targets, child, prefs.icsMoms ?? ['D-7', 'D-1'], today);
    markCalendar(targets.map((e) => e.id));
    onToast(n ? `일정 ${n}개를 준비했어요. 열린 화면에서 ‘추가’만 누르면 끝이에요.` : '등록할 일정이 없어요.');
  };

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label="위젯 설정">
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            <p className="eyebrow">홈 화면에서 오늘 할 일 3개</p>
            <h2 style={{ marginTop: 2 }}>위젯 설정</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="notice">
          <p className="notice-title">아이폰 위젯 목록에는 아직 안 떠요</p>
          <p className="tiny">
            지금은 웹앱이라 아이폰 기본 위젯 목록에 ‘가치육아’가 바로 나오지 않아요. 앱스토어 네이티브 앱으로
            바뀌면 위젯에서 바로 보여 드릴게요. 그때까지는 무료 앱 Scriptable로 같은 위젯을 오늘 바로 만들 수
            있어요.
          </p>
        </div>

        <div className="segmented mt-4">
          <button type="button" aria-pressed={tab === 'scriptable'} onClick={() => setTab('scriptable')}>
            Scriptable로 만들기
          </button>
          <button type="button" aria-pressed={tab === 'calendar'} onClick={() => setTab('calendar')}>
            캘린더 앱 위젯
          </button>
        </div>

        <div className="widget-preview mt-4">
          <div className="flex items-center justify-between">
            <span className="preview-brand">가치육아 · {payload.nickname}</span>
            <span className="tiny num">{payload.ageDays === null ? '' : `D+${payload.ageDays}`}</span>
          </div>
          {payload.top3.length === 0 && <p className="tiny mt-2">오늘 할 일이 없어요</p>}
          {payload.top3.map((t, i) => (
            <div key={i} className="mt-2 flex items-center gap-2">
              <span
                className="num preview-dday"
                style={{ color: t.dday <= 3 ? 'var(--danger)' : 'var(--text-sub)' }}
              >
                {t.dday > 0 ? `D-${t.dday}` : t.dday === 0 ? 'D-day' : '지남'}
              </span>
              <span className="preview-title">{t.title}</span>
            </div>
          ))}
        </div>

        {tab === 'scriptable' ? (
          <>
            <ol className="steps-list mt-4">
              <li>App Store에서 무료 앱 Scriptable을 설치하세요.</li>
              <li>Scriptable에서 새 스크립트를 만들고 아래 코드를 전체 복사해 붙여넣으세요.</li>
              <li>홈 화면을 길게 누르고 + 를 눌러 Scriptable 위젯을 추가한 뒤, 위젯 편집에서 방금 만든 스크립트를 고르세요.</li>
            </ol>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => copy(script, 'Scriptable 코드를')}>
                <Copy size={15} /> 코드 복사
              </button>
              <button type="button" className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => copy(json, '위젯 데이터를')}>
                <Copy size={15} /> 데이터 복사
              </button>
            </div>
            <details className="code-details mt-3">
              <summary>
                코드 미리 보기 <ChevronDown size={15} />
              </summary>
              <pre className="code">{script}</pre>
            </details>
            <p className="tiny mt-3">
              코드에는 오늘 기준 할 일 3개와 태명만 들어 있어요. 생년월일·준비물·메모는 담기지 않아요. 아이 정보를
              바꾸면 코드를 다시 복사해 주세요.
            </p>
          </>
        ) : (
          <>
            <ol className="steps-list mt-4">
              <li>아래 버튼으로 일정을 기기 캘린더에 등록하세요.</li>
              <li>홈 화면을 길게 누르고 + 를 눌러 ‘캘린더’ 위젯을 추가하세요.</li>
              <li>위젯을 길게 눌러 ‘위젯 편집’에서 가치육아 캘린더를 고르세요.</li>
            </ol>
            <p className="banner banner-neutral mt-2" style={{ marginBottom: 0 }}>
              <span>캘린더 위젯은 기기 캘린더에 일정이 들어 있어야 내용이 보여요. 일정은 7일 전·하루 전에 알림이 울리도록 들어갑니다.</span>
            </p>
            <button type="button" className="btn btn-primary mt-4" onClick={register}>
              <CalendarPlus size={18} /> 캘린더에 등록하기
            </button>
          </>
        )}

        <p className="tiny flex items-center justify-center gap-1 pt-4 pb-2" style={{ color: 'var(--text-weak)' }}>
          <Smartphone size={12} /> 안드로이드는 캘린더 앱 위젯에 일정이 그대로 보여요
        </p>
      </div>
    </div>
  );
}
