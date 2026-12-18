import { Users } from 'lucide-react';
import { DateSelect } from './DateSelect';
import { TimeSelect } from './TimeSelect';
import { ROLE_KO, clearParent, setSelfRole, updateParent, useFamily, type ParentRole } from '../lib/familyProfile';

/**
 * 설정 > 가족 정보 — 엄마·아빠 생년월일을 한 번만 넣으면
 * 길일찾기(출산·결혼·이사…)와 아기 작명(부모 사주 함께 고려)에 바로 쓰인다.
 * 이 기기에만 저장하고 어디로도 보내지 않는다.
 */
export default function FamilySection() {
  const fam = useFamily();
  const year = new Date().getFullYear();
  const one = (role: ParentRole) => {
    const v = fam[role];
    const calVal = v.cal === 'lunar' ? (v.leap ? 'leap' : 'lunar') : 'solar';
    const who = ROLE_KO[role];
    return (
      <div className="fam-person" key={role}>
        <div className="fam-person-h">
          <strong>{who}</strong>
          {v.bdate && (
            <button type="button" className="fam-clear" onClick={() => clearParent(role)}>
              지우기
            </button>
          )}
        </div>
        <div className="fam-row">
          <select
            className="select"
            aria-label={`${who} 양력·음력`}
            value={calVal}
            onChange={(e) => updateParent(role, { cal: e.target.value === 'solar' ? 'solar' : 'lunar', leap: e.target.value === 'leap' })}
          >
            <option value="solar">양력</option>
            <option value="lunar">음력</option>
            <option value="leap">음력(윤달)</option>
          </select>
        </div>
        <DateSelect value={v.bdate} onChange={(d) => updateParent(role, { bdate: d })} minYear={1920} maxYear={year - 14} lunar={v.cal === 'lunar'} />
        <div className="fam-time">
          <span className="tiny">태어난 시각 (모르면 비워 두세요)</span>
          <TimeSelect value={v.time} label={`${who} 태어난 시각`} onChange={(t) => updateParent(role, { time: t })} />
        </div>
      </div>
    );
  };
  return (
    <section className="card fam-card" aria-label="가족 정보">
      <div className="fam-head">
        <span className="set-icon">
          <Users size={18} />
        </span>
        <div>
          <h2>가족 정보</h2>
          <p className="tiny">엄마·아빠 생년월일을 한 번만 넣으면 길일찾기와 아기 작명(부모 사주)에 함께 쓰여요. 이 기기에만 저장돼요.</p>
        </div>
      </div>
      <div className="fam-role" role="group" aria-label="이 기기를 쓰는 사람">
        <span className="tiny">이 기기를 쓰는 사람(본인)</span>
        <div className="segmented">
          {(['mom', 'dad'] as const).map((r) => (
            <button key={r} type="button" aria-pressed={fam.selfRole === r} onClick={() => setSelfRole(r)}>
              {ROLE_KO[r]}
            </button>
          ))}
        </div>
      </div>
      {one('mom')}
      {one('dad')}
    </section>
  );
}
