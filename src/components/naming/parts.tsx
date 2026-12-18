import { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { DateSelect } from '../DateSelect';
import { TimeSelect } from '../TimeSelect';
import { Naming as N, type El, type Hanja, type Saju, type Surname } from '../../lib/naming';
import { isErr, type BirthInput, type BirthResult, type Cal } from '../../lib/naming/logic';

/** 오행 태그 — 木 목 */
export const EL_CLASS: Record<El, string> = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
export function ElTag({ e }: { e: El }) {
  return (
    <span className={`nm-el nm-el-${EL_CLASS[e]}`}>
      {e}
      <small>{N.EL_KO[e]}</small>
    </span>
  );
}

/** ⓘ 눌러서 펼치는 설명 */
export function InfoToggle({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="nm-info-btn" aria-expanded={open} aria-label={label} onClick={() => setOpen((v) => !v)}>
        <Info size={16} />
      </button>
      {open && (
        <div className="nm-info-pop" role="note">
          {children}
        </div>
      )}
    </>
  );
}

export function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="nm-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

const CORRECT_INFO = (
  <>
    <b>왜 30분을 빼나요?</b>
    <p>
      우리나라 시계(표준시)는 일본 <b>도쿄(동경 135°)</b> 기준이라, <b>서울(동경 약 127°)</b>의 실제 해 위치보다 <b>약 30분 빠릅니다.</b>{' '}
      사주의 태어난 시(時)는 실제 해의 위치로 정하기 때문에 30분을 빼서 계산해요.
    </p>
    <p className="nm-ex">
      예) 오전 <b>7:20</b> 출생 → 실제 해 시각 <b>6:50</b> → <b>묘시(卯時)</b>
      <br />
      보정하지 않으면 진시(辰時)로 계산돼 시주가 달라져요.
    </p>
    <p className="nm-tip">✓ 대부분의 작명소·만세력이 쓰는 방식이라 켜 두시는 걸 권해요. 태어난 시각을 모르면 영향이 없어요.</p>
  </>
);

export const emptyBirth = (date = ''): BirthInput => ({ date, cal: 'solar', time: '', unknown: false, correct: true });

/** 달력(양력·음력·윤달) + 생년월일 + 태어난 시각 + 시간 모름 + 경도 보정 */
export function BirthFields({
  value,
  onChange,
  minYear,
  maxYear,
  err,
}: {
  value: BirthInput;
  onChange: (b: BirthInput) => void;
  minYear: number;
  maxYear: number;
  err?: string;
}) {
  const set = (p: Partial<BirthInput>) => onChange({ ...value, ...p });
  return (
    <>
      <div className="mod-row nm-cal-row">
        <label className="mod-field">
          <span>달력</span>
          <select className="mod-input" value={value.cal} onChange={(e) => set({ cal: e.target.value as Cal })}>
            <option value="solar">양력</option>
            <option value="lunar">음력</option>
            <option value="leap">음력 (윤달)</option>
          </select>
        </label>
        <div className="mod-field">
          <span>
            생년월일 <em className="nm-req">필수</em>
          </span>
          <DateSelect value={value.date} onChange={(d) => set({ date: d })} minYear={minYear} maxYear={maxYear} lunar={value.cal !== 'solar'} />
        </div>
      </div>
      {err && (
        <p className="nm-err" role="alert">
          {err}
        </p>
      )}
      <div className="mod-field">
        <span>
          태어난 시각 <small className="nm-opt">선택</small>
        </span>
        <TimeSelect value={value.unknown ? '' : value.time} disabled={value.unknown} onChange={(t) => set({ time: t })} />
      </div>
      <Check checked={value.unknown} onChange={(v) => set({ unknown: v })}>
        시간 모름
      </Check>
      <div className="nm-info-row">
        <Check checked={value.correct} onChange={(v) => set({ correct: v })}>
          서울 경도 보정(−30분) 적용
        </Check>
        <InfoToggle label="서울 경도 보정이 무엇인지 보기">{CORRECT_INFO}</InfoToggle>
      </div>
    </>
  );
}

/** 부모 사주(선택) — 아빠·엄마 생년월일·시각·달력 */
export interface ParentInput {
  date: string;
  time: string;
  cal: Cal;
}
export const emptyParent = (): ParentInput => ({ date: '', time: '', cal: 'solar' });
export function ParentFields({
  on,
  onToggle,
  dad,
  mom,
  setDad,
  setMom,
  err,
}: {
  on: boolean;
  onToggle: (v: boolean) => void;
  dad: ParentInput;
  mom: ParentInput;
  setDad: (p: ParentInput) => void;
  setMom: (p: ParentInput) => void;
  err?: string;
}) {
  const now = new Date().getFullYear();
  const one = (who: string, v: ParentInput, set: (p: ParentInput) => void) => (
    <div className="nm-pp">
      <b className="nm-pp-t">{who}</b>
      <div className="mod-row nm-cal-row">
        <label className="mod-field">
          <span>달력</span>
          <select className="mod-input" value={v.cal} onChange={(e) => set({ ...v, cal: e.target.value as Cal })}>
            <option value="solar">양력</option>
            <option value="lunar">음력</option>
            <option value="leap">음력 (윤달)</option>
          </select>
        </label>
        <div className="mod-field">
          <span>생년월일</span>
          <DateSelect value={v.date} onChange={(d) => set({ ...v, date: d })} minYear={1940} maxYear={now - 14} lunar={v.cal !== 'solar'} />
        </div>
      </div>
      <div className="mod-field">
        <span>
          태어난 시각 <small className="nm-opt">선택</small>
        </span>
        <TimeSelect value={v.time} label={`${who} 태어난 시각`} onChange={(t) => set({ ...v, time: t })} />
      </div>
    </div>
  );
  return (
    <>
      <Check checked={on} onChange={onToggle}>
        부모 사주도 함께 고려
      </Check>
      {on && (
        <div className="nm-parentbox">
          <p className="nm-pp-note">
            아이 사주를 먼저 맞추고, 부모 사주와 잘 어울리는 이름을 앞쪽으로 올려요. 한 분만 넣어도 돼요. 입력한 정보는 이 기기 안에서만 계산돼요.
          </p>
          {err && (
            <p className="nm-err" role="alert">
              {err}
            </p>
          )}
          {one('아빠', dad, setDad)}
          {one('엄마', mom, setMom)}
        </div>
      )}
    </>
  );
}

/** 성씨 고르기 — 한글(김)·한자(金)·초성(ㄱ)·복성(남궁)으로 찾기 */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const choOf = (w: string) =>
  [...w]
    .map((c) => {
      const d = N.decompose(c);
      return d ? CHO[d.cho] : c;
    })
    .join('');
export const surKey = (s: Pick<Surname, 'ko' | 'hanja'>) => `${s.ko}|${s.hanja}`;
export function SurnameField({
  surnames,
  value,
  onChange,
  id,
}: {
  surnames: Surname[];
  value: string;
  onChange: (v: string) => void;
  id: string;
}) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.replace(/\s|\(|\)/g, '');
    if (!t) return surnames;
    const isCho = /^[ㄱ-ㅎ]+$/.test(t);
    const hit = surnames.filter((s) => (isCho ? choOf(s.ko).startsWith(t) : s.ko.startsWith(t) || s.hanja.includes(t) || (s.ko + s.hanja).startsWith(t)));
    return hit.sort((a, b) => Number(b.ko === t) - Number(a.ko === t));
  }, [q, surnames]);
  return (
    <div className="mod-field">
      <span>
        성씨 <em className="nm-req">필수</em>
      </span>
      <select className="mod-input" value={value} onChange={(e) => onChange(e.target.value)} aria-label="성씨">
        <option value="">성씨 선택</option>
        {surnames.map((s) => (
          <option key={surKey(s)} value={surKey(s)}>
            {s.ko} ({s.hanja})
          </option>
        ))}
      </select>
      <input
        className="mod-input nm-sur-q"
        id={id}
        value={q}
        placeholder="성씨 검색 (김 · 金 · ㄱ · 남궁)"
        autoComplete="off"
        aria-label="성씨 찾기"
        onChange={(e) => {
          const v = e.target.value;
          setQ(v);
          const t = v.replace(/\s/g, '');
          const exact = surnames.filter((s) => s.ko === t || s.hanja === t);
          if (exact.length) onChange(surKey(exact[0]));
        }}
      />
      {q && (
        <div className="nm-sur-list" role="listbox" aria-label="성씨 목록">
          {list.slice(0, 30).map((s) => (
            <button
              key={surKey(s)}
              type="button"
              role="option"
              aria-selected={surKey(s) === value}
              onClick={() => {
                onChange(surKey(s));
                setQ('');
              }}
            >
              <b>{s.ko}</b>
              <span>{s.hanja}</span>
            </button>
          ))}
          {!list.length && <p className="mod-note">찾는 성씨가 없어요</p>}
        </div>
      )}
    </div>
  );
}

/** 한 글자 소리의 한자 고르기 — 뜻으로 검색 · '목록에 없어요' */
export function HanjaPick({
  syl,
  value,
  onChange,
  extOn,
}: {
  syl: string;
  value: string;
  onChange: (v: string) => void;
  extOn: boolean;
}) {
  const [q, setQ] = useState('');
  const all = useMemo<Hanja[]>(() => N.candidates(syl, extOn), [syl, extOn]);
  const list = q.trim() ? all.filter((h) => h.ch === q.trim() || h.hun.includes(q.trim()) || (h.mean || '').includes(q.trim())) : all;
  return (
    <div className="mod-field">
      <span>
        ‘{syl}’ 한자 <em className="nm-req">필수</em>
      </span>
      {all.length > 12 && (
        <input className="mod-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="뜻으로 찾기 (예: 상서, 빛)" aria-label={`‘${syl}’ 한자 뜻으로 찾기`} />
      )}
      <select className="mod-input" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`‘${syl}’ 한자`}>
        <option value="">한자 선택 ({all.length}자)</option>
        {list.map((h) => (
          <option key={h.ch} value={h.ch}>
            {h.ch} {h.hun} {h.eum} · {h.strokes}획{h.ext ? ' · 인명용 전체' : ''}
          </option>
        ))}
        <option value="__none">목록에 없어요</option>
      </select>
    </div>
  );
}

/** 사주 기둥·오행 막대·용신 */
export function SajuBox({ b }: { b: BirthResult }) {
  if (!b) return null;
  if (isErr(b))
    return (
      <p className="nm-err" role="alert">
        {b.error}
      </p>
    );
  const sj: Saju = b;
  const ps = [...sj.pillars].reverse(); // 시·일·월·연 순(전통 표기)
  const max = Math.max(...N.ELS.map((e) => sj.count[e]), 1);
  const i = sj.input;
  return (
    <div className="nm-saju">
      <div className="nm-pillars">
        {!sj.hourKnown && (
          <div className="nm-pillar ghost">
            <span className="pl">시주</span>
            <span className="gz">?</span>
            <span className="gz">?</span>
            <span className="pko">시간 모름</span>
          </div>
        )}
        {ps.map((p) => (
          <div key={p.label} className={`nm-pillar${p.label === '일주' ? ' me' : ''}`}>
            <span className="pl">{p.label}</span>
            <span className={`gz nm-c-${EL_CLASS[p.sEl]}`}>{p.stem}</span>
            <span className={`gz nm-c-${EL_CLASS[p.bEl]}`}>{p.branch}</span>
            <span className="pko">{p.ko}</span>
          </div>
        ))}
      </div>
      <p className="nm-sajumeta">
        양력 {i.y}.{i.m}.{i.d} · {sj.animal}띠 · {sj.jieqi} 절기 구간{sj.tzNote ? ' · ' + sj.tzNote : ''}
      </p>
      {sj.jieqiDay && <p className="nm-edge">이날은 절기가 바뀌는 날이라 태어난 시각을 모르면 월주가 달라질 수 있어요. 시각을 입력하면 정확해집니다.</p>}
      {sj.hourKnown && sj.hourEdge !== null && sj.hourEdge <= 5 && (
        <p className="nm-edge">
          보정한 출생 시각이 시(時)가 바뀌는 경계에서 {sj.hourEdge}분 거리예요. 기록이 몇 분만 달라도 시주가 바뀔 수 있으니 출생증명서의 시각을 한 번 더 확인해 주세요.
        </p>
      )}
      <div className="nm-bars">
        {N.ELS.map((e) => (
          <div key={e} className="nm-bar">
            <span className="bl">{e}</span>
            <span className="track">
              <span className={`fill nm-bg-${EL_CLASS[e]}`} style={{ width: `${(sj.count[e] / max) * 100}%` }} />
            </span>
            <span className="bn num">{sj.raw[e]}</span>
          </div>
        ))}
      </div>
      <dl className="nm-yong">
        <div>
          <dt>일간</dt>
          <dd>
            {sj.dayMaster.stem}({sj.dayMaster.ko}) <ElTag e={sj.dayMaster.el} /> · {sj.strong ? '신강' : '신약'}
          </dd>
        </div>
        <div className="need">
          <dt>보완할 오행</dt>
          <dd>
            {sj.need.map((e) => (
              <ElTag key={e} e={e} />
            ))}
          </dd>
        </div>
        <div>
          <dt>피할 오행</dt>
          <dd>{sj.avoid.length ? sj.avoid.map((e) => <ElTag key={e} e={e} />) : <span className="nm-muted">없음</span>}</dd>
        </div>
      </dl>
    </div>
  );
}

/** ‹ 1 … 4 5 6 … 18 › */
export function Pager({ cur, pages, go }: { cur: number; pages: number; go: (n: number) => void }) {
  if (pages <= 1) return null;
  const nums = pages <= 6 ? [...Array(pages).keys()] : [...new Set([0, pages - 1, cur - 1, cur, cur + 1].filter((n) => n >= 0 && n < pages))].sort((a, b) => a - b);
  const out: React.ReactNode[] = [];
  nums.forEach((n, k) => {
    if (k && n - nums[k - 1] > 1)
      out.push(
        <span key={`g${n}`} className="gap">
          …
        </span>
      );
    out.push(
      <button key={n} type="button" aria-current={n === cur ? 'page' : undefined} onClick={() => go(n)}>
        {n + 1}
      </button>
    );
  });
  return (
    <nav className="nm-pager" aria-label="추천 이름 페이지">
      <button type="button" disabled={cur === 0} onClick={() => go(cur - 1)} aria-label="이전 페이지">
        ‹ 이전
      </button>
      {out}
      <button type="button" disabled={cur >= pages - 1} onClick={() => go(cur + 1)} aria-label="다음 페이지">
        다음 ›
      </button>
    </nav>
  );
}
