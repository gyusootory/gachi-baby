import { useEffect, useMemo, useState } from 'react';
import { Copy, Download, Smartphone, X } from 'lucide-react';
import type { Child, ResolvedEvent } from '../types';
import { buildScriptableCode, buildWidgetPayload } from '../lib/scriptable';
import { copyText, downloadText, icsFilename } from '../lib/download';
import { buildICS } from '../lib/ics';

export default function WidgetModal({
  child,
  top3,
  ageDays,
  today,
  events,
  onClose,
  onToast,
}: {
  child: Child;
  top3: ResolvedEvent[];
  ageDays: number | null;
  today: string;
  events: ResolvedEvent[];
  onClose: () => void;
  onToast: (m: string) => void;
}) {
  const [tab, setTab] = useState<'calendar' | 'scriptable'>('calendar');
  const payload = useMemo(() => buildWidgetPayload(child, top3, ageDays, today), [child, top3, ageDays, today]);
  const script = useMemo(() => buildScriptableCode(payload), [payload]);
  const json = useMemo(() => JSON.stringify(payload, null, 2), [payload]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    onToast(ok ? `${label} 복사했어요` : '복사하지 못했어요. 길게 눌러 선택해 주세요.');
  };

  const downloadWidgetICS = () => {
    const ics = buildICS(events, child, ['D-7', 'D-1']);
    downloadText(icsFilename(child.nickname, today), ics, 'text/calendar;charset=utf-8');
    onToast('캘린더 파일을 내려받았어요');
  };

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label="위젯 안내">
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            <h2 style={{ marginTop: 2 }}>홈 화면 위젯</h2>
            <p className="tiny">오늘 할 일 3개를 앱을 열지 않고 보세요.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="segmented mt-4">
          <button type="button" aria-pressed={tab === 'calendar'} onClick={() => setTab('calendar')}>
            캘린더 위젯
          </button>
          <button type="button" aria-pressed={tab === 'scriptable'} onClick={() => setTab('scriptable')}>
            Scriptable
          </button>
        </div>

        {/* 미리보기 */}
        <div
          className="mt-4"
          style={{
            borderRadius: 20,
            padding: 16,
            background: 'var(--card)',
            border: '1px solid var(--line)',
            boxShadow: 'var(--shadow)',
          }}
        >
          <div className="flex items-center justify-between">
            <span style={{ color: 'var(--brand)', fontSize: 11, fontWeight: 800 }}>가치육아 · {payload.nickname}</span>
            <span className="tiny num">{payload.ageDays === null ? '' : `D+${payload.ageDays}`}</span>
          </div>
          {payload.top3.length === 0 && <p className="tiny mt-2">오늘 할 일이 없어요</p>}
          {payload.top3.map((t, i) => (
            <div key={i} className="mt-2 flex items-center gap-2">
              <span
                className="num"
                style={{ fontSize: 12, fontWeight: 800, color: t.dday <= 3 ? 'var(--danger)' : 'var(--text-sub)', width: 44 }}
              >
                {t.dday > 0 ? `D-${t.dday}` : t.dday === 0 ? 'D-day' : '지남'}
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {t.title}
              </span>
            </div>
          ))}
        </div>

        {tab === 'calendar' ? (
          <>
            <ol className="steps-list mt-4">
              <li>아래 버튼으로 캘린더 파일(.ics)을 내려받고, 파일을 열어 “캘린더에 추가”를 누르세요.</li>
              <li>아이폰 홈 화면을 길게 누르고 좌측 상단 + 를 눌러 “캘린더” 위젯을 추가하세요.</li>
              <li>위젯을 길게 눌러 “위젯 편집”에서 방금 추가한 “가치육아 · {payload.nickname}” 캘린더를 고르세요.</li>
            </ol>
            <p className="banner banner-neutral mt-2" style={{ marginBottom: 0 }}>
              <span>
                캘린더 위젯은 캘린더 앱에 일정이 들어 있어야 내용이 보여요. 일정은 D-7·D-1 오전 9시에 알림이 울리도록
                들어갑니다.
              </span>
            </p>
            <button type="button" className="btn btn-primary mt-4" onClick={downloadWidgetICS}>
              <Download size={18} /> 캘린더 위젯용 .ics 내려받기
            </button>
          </>
        ) : (
          <>
            <ol className="steps-list mt-4">
              <li>App Store에서 무료 앱 Scriptable을 설치하세요.</li>
              <li>Scriptable에서 새 스크립트를 만들고 아래 코드를 전체 복사해 붙여넣으세요.</li>
              <li>홈 화면에 Scriptable 위젯을 추가하고, 위젯 편집에서 방금 만든 스크립트를 고르세요.</li>
            </ol>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => copy(script, 'Scriptable 코드를')}>
                <Copy size={15} /> 코드 복사
              </button>
              <button type="button" className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => copy(json, '위젯 JSON을')}>
                <Copy size={15} /> JSON 복사
              </button>
            </div>
            <pre className="code mt-3">{script}</pre>
            <p className="tiny mt-3">
              이 코드에는 오늘 기준 Top3와 태명만 들어 있어요. 생년월일·준비물·메모는 위젯 데이터에 담기지 않습니다.
              아이 정보를 바꾸면 코드를 다시 복사해 주세요.
            </p>
          </>
        )}

        <p className="tiny flex items-center justify-center gap-1 pt-4 pb-2" style={{ color: 'var(--text-weak)' }}>
          <Smartphone size={12} /> 안드로이드는 캘린더 앱 위젯에 일정이 그대로 보여요
        </p>
      </div>
    </div>
  );
}
