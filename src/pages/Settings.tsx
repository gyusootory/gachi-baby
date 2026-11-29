import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, RotateCcw, Save } from 'lucide-react';
import { useApp } from '../lib/store';
import { useToast } from '../lib/toast';
import { DateSelect } from '../components/DateSelect';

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

export default function Settings() {
  const { child, setChild, prefs, setPrefs, reset } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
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
    navigate('/home');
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

      <main className="page">
        <section className="card">
          <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700 }}>아이 정보</h2>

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

          <div className="flex items-center justify-between mb-4">
            <span className="tiny" style={{ fontWeight: 700 }}>
              아직 태어나지 않았어요
            </span>
            <button
              type="button"
              className="filter-chip"
              aria-pressed={isDueDate}
              onClick={() => setIsDueDate((v) => !v)}
            >
              {isDueDate ? '출생예정일 기준' : '생년월일 기준'}
            </button>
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
                <button key={n} type="button" aria-pressed={birthOrder === n} onClick={() => setBirthOrder(n as 1 | 2 | 3)}>
                  {n === 1 ? '첫째' : n === 2 ? '둘째' : '셋째 이상'}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="btn btn-primary" onClick={save}>
            <Save size={18} /> 저장
          </button>
        </section>

        <section className="card mt-4">
          <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700 }}>화면</h2>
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
        </section>

        <section className="card mt-4">
          <h2 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 700 }}>데이터</h2>
          <p className="tiny" style={{ marginTop: 0 }}>
            데이터 버전 2026.11.29 · 이벤트 {86}개 · 모든 정보는 이 기기 브라우저에만 저장돼요. 로그인도 서버 전송도
            없어요.
          </p>
          <div className="divider" />
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm('아이 정보와 완료 체크를 모두 지울까요? 되돌릴 수 없어요.')) {
                reset();
                navigate('/', { replace: true });
              }
            }}
          >
            <RotateCcw size={18} /> 모든 데이터 지우기
          </button>
        </section>

        <Link to="/about" className="btn btn-ghost mt-4">
          출처·데이터 정보 보기
        </Link>
      </main>
    </>
  );
}
