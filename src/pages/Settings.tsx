import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Database, Palette, RotateCcw, Save, Smartphone } from 'lucide-react';
import facts from '../../data/facts.json';
import type { Fact } from '../types';
import { useApp } from '../lib/store';
import { useTimeline } from '../lib/useTimeline';
import { useToast } from '../lib/toast';
import { DateSelect } from '../components/DateSelect';
import WidgetModal from '../components/WidgetModal';

const REGIONS = [
  '남양주시',
  '서울특별시',
  '경기도(남양주 외)',
  '인천광역시',
  '부산광역시',
  '대구광역시',
  '대전광역시',
  '광주광역시',
  '그 외 지역',
];

const VERSION = '2026.11.29';
const FACTS = facts as Record<string, Fact>;

export default function Settings() {
  const { child, setChild, prefs, setPrefs, reset } = useApp();
  const { events, today } = useTimeline();
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'child' | 'device'>('child');
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);

  const [nickname, setNickname] = useState(child?.nickname ?? '');
  const [birthDate, setBirthDate] = useState(child?.birthDate ?? '');
  const [isDueDate, setIsDueDate] = useState(Boolean(child?.isDueDate));
  const [gestWeeks, setGestWeeks] = useState(String(child?.gestWeeks ?? 40));
  const [region, setRegion] = useState(child?.region ?? '남양주시');
  const [birthOrder, setBirthOrder] = useState<1 | 2 | 3>((child?.birthOrder as 1 | 2 | 3) ?? 1);

  if (!child) return null;

  const save = () => {
    if (!birthDate) {
      toast('생년월일을 입력해 주세요');
      return;
    }
    setChild({
      ...child,
      nickname: nickname.trim(),
      birthDate,
      isDueDate,
      dueDate: isDueDate ? birthDate : child.dueDate ?? null,
      gestWeeks: Number(gestWeeks) || 40,
      region,
      birthOrder,
    });
    toast('아이 정보를 저장했어요');
  };

  return (
    <>
      <header className="appbar">
        <div className="flex items-center gap-2">
          <Link to="/home" className="icon-btn" aria-label="홈으로">
            <ChevronLeft size={20} />
          </Link>
          <h1>설정</h1>
        </div>
      </header>

      <main className="page" style={{ paddingTop: 4 }}>
        <div className="tabs" role="tablist" aria-label="설정 탭">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'child'}
            className={tab === 'child' ? 'is-on' : ''}
            onClick={() => setTab('child')}
          >
            아이 정보
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'device'}
            className={tab === 'device' ? 'is-on' : ''}
            onClick={() => setTab('device')}
          >
            기기 정보
          </button>
        </div>

        {tab === 'child' ? (
          <section className="card">
            <div className="field">
              <label htmlFor="s-nickname">태명 또는 이름</label>
              <input
                id="s-nickname"
                className="input"
                value={nickname}
                placeholder="예: 토리"
                maxLength={12}
                onChange={(e) => setNickname(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="s-birth">{isDueDate ? '출생예정일(또는 실제 생년월일)' : '생년월일'}</label>
              <DateSelect
                value={birthDate}
                onChange={setBirthDate}
                minYear={new Date().getFullYear() - 8}
                maxYear={new Date().getFullYear() + 3}
              />
            </div>

            <div className="field">
              <label>날짜 기준</label>
              <div className="segmented">
                <button type="button" aria-pressed={isDueDate} onClick={() => setIsDueDate(true)}>
                  출생예정일
                </button>
                <button type="button" aria-pressed={!isDueDate} onClick={() => setIsDueDate(false)}>
                  생년월일
                </button>
              </div>
              <p className="tiny mt-2">태어난 뒤에는 실제 생년월일로 바꿔 주세요.</p>
            </div>

            <div className="field">
              <label htmlFor="s-weeks">출생 주수 (미숙아 교정연령)</label>
              <select id="s-weeks" className="select" value={gestWeeks} onChange={(e) => setGestWeeks(e.target.value)}>
                {Array.from({ length: 19 }, (_, i) => 24 + i).map((w) => (
                  <option key={w} value={w}>
                    {w}주{w === 40 ? ' (만삭)' : w < 37 ? ' (미숙아)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="s-region">거주 지역</label>
              <select id="s-region" className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>출생 순위</label>
              <div className="segmented">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={birthOrder === n}
                    onClick={() => setBirthOrder(n as 1 | 2 | 3)}
                  >
                    {n === 1 ? '첫째' : n === 2 ? '둘째' : '셋째 이상'}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" className="btn btn-primary" onClick={save}>
              <Save size={18} /> 저장
            </button>
            <p className="tiny mt-2 text-center">아이 정보는 이 기기 브라우저에만 저장돼요.</p>
          </section>
        ) : (
          <section className="card device-card">
            <button type="button" className="set-row" onClick={() => setWidgetOpen(true)}>
              <span className="set-icon">
                <Smartphone size={18} />
              </span>
              <span className="set-main">
                <strong>위젯 설정</strong>
                <span className="tiny">홈 화면에서 오늘 할 일 보기</span>
              </span>
              <ChevronRight size={18} color="var(--text-weak)" />
            </button>

            <div className="set-block">
              <div className="set-row set-row-head">
                <span className="set-icon">
                  <Palette size={18} />
                </span>
                <span className="set-main">
                  <strong>화면</strong>
                  <span className="tiny">밝기 테마를 고르세요</span>
                </span>
              </div>
              <div className="segmented">
                {(['system', 'light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={(prefs.theme ?? 'system') === t}
                    onClick={() => setPrefs({ theme: t })}
                  >
                    {t === 'system' ? '기기 설정' : t === 'light' ? '라이트' : '다크'}
                  </button>
                ))}
              </div>
            </div>

            <div className="set-block">
              <button
                type="button"
                className="set-row set-row-inline"
                aria-expanded={dataOpen}
                onClick={() => setDataOpen((v) => !v)}
              >
                <span className="set-icon">
                  <Database size={18} />
                </span>
                <span className="set-main">
                  <strong>데이터</strong>
                  <span className="tiny num">
                    버전 {VERSION} · 일정 {events.length}개
                  </span>
                </span>
                <ChevronRight
                  size={18}
                  color="var(--text-weak)"
                  style={{ transform: dataOpen ? 'rotate(90deg)' : undefined, transition: 'transform .18s ease' }}
                />
              </button>

              {dataOpen && (
                <div className="set-detail">
                  <p className="tiny">
                    출처 {Object.keys(FACTS).length}건 · 모든 카드에 기준일과 공식 링크가 있어요. 아이 이름·생년월일·
                    완료 체크는 이 기기 브라우저에만 저장되고 서버로 보내지 않아요.
                  </p>
                  <Link to="/about" className="btn btn-ghost btn-sm mt-3" style={{ width: '100%' }}>
                    출처·데이터 정보 보기
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm mt-2"
                    style={{ width: '100%' }}
                    onClick={() => {
                      if (window.confirm('아이 정보와 완료 체크를 모두 지울까요? 되돌릴 수 없어요.')) {
                        reset();
                        navigate('/', { replace: true });
                      }
                    }}
                  >
                    <RotateCcw size={15} /> 모든 데이터 지우기
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {widgetOpen && (
        <WidgetModal
          child={child}
          events={events}
          today={today}
          onClose={() => setWidgetOpen(false)}
          onToast={toast}
        />
      )}
    </>
  );
}
