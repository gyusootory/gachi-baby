import type { Dispatch, SetStateAction } from 'react';
import { DateSelect } from './DateSelect';
import GenderChips from './GenderChips';
import { BIRTH_WEEKS, REGIONS, birthWeekLabel, type ChildForm } from '../lib/childForm';

/**
 * 아이 정보 입력 칸 — 설정의 '아이 정보'와 홈 아기 아이콘에서 여는 수정 시트가 함께 쓴다.
 * 이름·생년월일(예정일)·성별·출생 주수·지역·출생 순위를 같은 순서·같은 문구로 보여준다.
 */
export default function ChildFormFields({
  form,
  setForm,
  nicknamePlaceholder = '예: 토리',
}: {
  form: ChildForm;
  setForm: Dispatch<SetStateAction<ChildForm>>;
  /** 등록 화면에서는 '예: 둘째 태명'처럼 순위에 맞춘 예시를 보여준다 */
  nicknamePlaceholder?: string;
}) {
  return (
    <>
      <div className="field">
        <label htmlFor="s-nickname">태명 또는 이름</label>
        <input
          id="s-nickname"
          className="input"
          value={form.nickname}
          placeholder={nicknamePlaceholder}
          maxLength={12}
          onChange={(e) => setForm({ ...form, nickname: e.target.value })}
        />
      </div>

      <div className="field">
        <label htmlFor="s-birth">
          {form.isDueDate ? '출생예정일(또는 실제 생년월일)' : '생년월일'}
        </label>
        <DateSelect
          value={form.birthDate}
          onChange={(v) => setForm({ ...form, birthDate: v })}
          minYear={new Date().getFullYear() - 8}
          maxYear={new Date().getFullYear() + 3}
        />
      </div>

      <div className="field">
        <label>날짜 기준</label>
        <div className="segmented">
          <button
            type="button"
            aria-pressed={form.isDueDate}
            onClick={() => setForm({ ...form, isDueDate: true })}
          >
            출생예정일
          </button>
          <button
            type="button"
            aria-pressed={!form.isDueDate}
            onClick={() => setForm({ ...form, isDueDate: false })}
          >
            생년월일
          </button>
        </div>
        <p className="tiny mt-2">태어난 뒤에는 실제 생년월일로 바꿔 주세요.</p>
      </div>

      <div className="field">
        <label>성별</label>
        <GenderChips value={form.gender} onChange={(gender) => setForm({ ...form, gender })} />
        <p className="tiny mt-2">
          고른 성별로 시기별 캐릭터가 달라져요. '아직 몰라요'는 아들 그림으로 보여드리고, 나중에 바꿀
          수 있어요.
        </p>
      </div>

      {/* 출생 주수는 이미 태어난 아기만 — 출생예정일 아기는 아직 알 수 없어 묻지 않는다 */}
      {!form.isDueDate && (
        <div className="field">
          <label htmlFor="s-weeks">출생 주수 (미숙아 교정연령)</label>
          <select
            id="s-weeks"
            className="select"
            value={form.gestWeeks}
            onChange={(e) => setForm({ ...form, gestWeeks: e.target.value })}
          >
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
        <label htmlFor="s-region">거주 지역</label>
        <select
          id="s-region"
          className="select"
          value={form.region}
          onChange={(e) => setForm({ ...form, region: e.target.value })}
        >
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
              aria-pressed={form.birthOrder === n}
              onClick={() => setForm({ ...form, birthOrder: n as 1 | 2 | 3 })}
            >
              {n === 1 ? '첫째' : n === 2 ? '둘째' : '셋째 이상'}
            </button>
          ))}
        </div>
        <p className="tiny mt-2">첫만남이용권 같은 지원금 금액이 순위로 달라져요.</p>
      </div>
    </>
  );
}
