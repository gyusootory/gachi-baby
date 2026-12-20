import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronLeft } from 'lucide-react';
import GenderChips from '../components/GenderChips';
import { useApp } from '../lib/store';
import { DateSelect } from '../components/DateSelect';
import { BIRTH_WEEKS, DEFAULT_REGION, REGIONS, birthWeekLabel } from '../lib/childForm';
import type { Gender } from '../types';
import { track } from '../lib/analytics';

export default function Onboarding() {
  const { setChild } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [nickname, setNickname] = useState('');
  const [mode, setMode] = useState<'birth' | 'due'>('due');
  const [date, setDate] = useState('');
  const [gestWeeks, setGestWeeks] = useState('40');
  const [region, setRegion] = useState(DEFAULT_REGION);
  const [birthOrder, setBirthOrder] = useState<1 | 2 | 3>(1);
  const [gender, setGender] = useState<Gender>('unknown');

  const finish = () => {
    if (!date) return;
    setChild({
      nickname: nickname.trim(),
      birthDate: date,
      isDueDate: mode === 'due',
      dueDate: mode === 'due' ? date : null,
      // 출생예정일 아기는 주수를 아직 모른다 → 만삭(40) 기준
      gestWeeks: mode === 'due' ? 40 : Number(gestWeeks) || 40,
      region,
      birthOrder,
      gender,
    });
    // 임신 중/출생 후 구분만 보낸다 (날짜·이름은 보내지 않음)
    track('onboard_done', { stage: mode === 'due' ? 'prenatal' : 'born' });
    navigate('/home', { replace: true });
  };

  return (
    <div className="onboard">
      <div className="flex items-center justify-between">
        <div className="brand">
          <img className="logo" src="/icon-192-v7.png" alt="" width={34} height={34} />
          가치육아
        </div>
        {step > 0 && (
          <button type="button" className="icon-btn" onClick={() => setStep((s) => s - 1)} aria-label="이전 단계">
            <ChevronLeft size={20} />
          </button>
        )}
      </div>

      <div className="steps" aria-label={`${step + 1} / 3 단계`}>
        {[0, 1, 2].map((i) => (
          <i key={i} className={i <= step ? 'on' : ''} />
        ))}
      </div>

      {step === 0 && (
        <>
          <h2>
            우리 아이를
            <br />
            뭐라고 부를까요?
          </h2>
          <p className="lead">태명이나 이름이면 충분해요. 비워 두고 시작해도 됩니다.</p>
          <div className="field">
            <label htmlFor="nickname">태명 또는 이름</label>
            <input
              id="nickname"
              className="input"
              placeholder="예: 토리"
              maxLength={12}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              autoComplete="off"
            />
          </div>
          <p className="tiny">이름은 이 기기 브라우저에만 저장되고 서버로 보내지 않아요.</p>
          <div className="spacer" />
          <button type="button" className="btn btn-primary" onClick={() => setStep(1)}>
            다음 <ArrowRight size={18} />
          </button>
          <button type="button" className="btn btn-ghost mt-2" style={{ border: 0 }} onClick={() => setStep(1)}>
            건너뛰기
          </button>
        </>
      )}

      {step === 1 && (
        <>
          <h2>
            아이의 날짜를
            <br />
            알려주세요
          </h2>
          <p className="lead">
            이 날짜 하나로 0~7세 일정 86개가 전부 우리 아이 날짜로 계산돼요.
          </p>
          <div className="segmented mb-4">
            <button type="button" aria-pressed={mode === 'due'} onClick={() => setMode('due')}>
              출생예정일
            </button>
            <button type="button" aria-pressed={mode === 'birth'} onClick={() => setMode('birth')}>
              생년월일
            </button>
          </div>
          <div className="field">
            <label htmlFor="birth">{mode === 'due' ? '출생예정일' : '생년월일'}</label>
            <DateSelect
              value={date}
              onChange={setDate}
              minYear={new Date().getFullYear() - 8}
              maxYear={new Date().getFullYear() + (mode === 'due' ? 3 : 0)}
            />
          </div>
          <p className="tiny">
            <CalendarDays size={13} style={{ display: 'inline', verticalAlign: -2 }} /> 예정일로 시작하면 출생 후
            설정에서 실제 생년월일로 고칠 수 있어요.
          </p>
          <div className="spacer" />
          <button type="button" className="btn btn-primary" disabled={!date} onClick={() => setStep(2)}>
            다음 <ArrowRight size={18} />
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <h2>
            마지막으로
            <br />
            조금만 더
          </h2>
          <p className="lead">
            {mode === 'due' ? '캐릭터와 지자체 지원금에만 쓰여요.' : '미숙아 교정연령과 지자체 지원금에만 쓰여요.'} 건너뛰어도
            괜찮아요.
          </p>

          <div className="field">
            <label>성별</label>
            <GenderChips value={gender} onChange={setGender} />
            <p className="tiny mt-2">고른 성별로 시기별 캐릭터가 달라져요. 아직 모르면 그냥 넘어가도 돼요.</p>
          </div>

          {/* 출생 주수는 이미 태어난 아기만 */}
          {mode === 'birth' && (
            <div className="field">
              <label htmlFor="weeks">출생 주수</label>
              <select id="weeks" className="select" value={gestWeeks} onChange={(e) => setGestWeeks(e.target.value)}>
                {BIRTH_WEEKS.map((w) => (
                  <option key={w} value={w}>
                    {birthWeekLabel(w)}
                  </option>
                ))}
              </select>
              <p className="tiny mt-2">37주 전에 태어났다면 발달 일정을 교정연령으로 맞춰 드려요.</p>
            </div>
          )}

          <div className="field">
            <label htmlFor="region">거주 지역</label>
            <select id="region" className="select" value={region} onChange={(e) => setRegion(e.target.value)}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <p className="tiny mt-2">
              남양주시 외 지역은 검증된 지자체 금액이 없어 금액 대신 공식 확인 링크만 보여드려요.
            </p>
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

          <div className="spacer" />
          <button type="button" className="btn btn-primary" onClick={finish}>
            타임라인 만들기 <ArrowRight size={18} />
          </button>
          <button type="button" className="btn btn-ghost mt-2" style={{ border: 0 }} onClick={finish}>
            건너뛰기
          </button>
        </>
      )}
    </div>
  );
}
