import { useMemo, useState } from 'react';
import { CalendarPlus, Sparkles } from 'lucide-react';
import { useApp } from '../lib/store';
import { useToast } from '../lib/toast';
import { track } from '../lib/analytics';
import { addDays, parseDate, toISO, todayISO } from '../lib/date';
import { formatDate, formatDateKo, weekdayKo } from '../lib/format';
import { downloadDayICS } from '../lib/moduleIcs';
import { DateSelect } from '../components/DateSelect';
import {
  BIRTH_GRADE_LABEL,
  PURPOSE_TABS,
  Taegil,
  TaekilBirth,
  regionIdOf,
  solarOf,
  timeOf,
  ymdOf,
  type BirthCell,
  type DayScore,
  type Gender,
  type Person,
  type Purpose,
} from '../lib/lucky-day';
import '../styles/modules.css';

/**
 * 길일찾기 — 가치택일 엔진을 앱 안에서 그대로 돌린다(네트워크 없음).
 * 아이 프로필(예정일·지역)은 읽기만 하고, 예정일 반영은 확인 버튼으로만 한다.
 * 부모 생년월일은 이 기기(localStorage)에만 저장한다.
 */
const STORE_KEY = 'gachi-baby:lucky-day';
const MAX_DAYS = 92;

interface PersonForm {
  bdate: string;
  lunar: boolean;
  leap: boolean;
  time: string;
  gender: Gender;
}
interface Saved {
  me: PersonForm;
  partner: PersonForm;
}
const EMPTY: Saved = {
  me: { bdate: '', lunar: false, leap: false, time: '', gender: 'F' },
  partner: { bdate: '', lunar: false, leap: false, time: '', gender: 'M' },
};

function loadSaved(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') as Partial<Saved> | null;
    if (!raw || typeof raw !== 'object') return EMPTY;
    return { me: { ...EMPTY.me, ...raw.me }, partner: { ...EMPTY.partner, ...raw.partner } };
  } catch {
    return EMPTY;
  }
}
function persist(s: Saved) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* 저장 공간이 없어도 계산은 된다 */
  }
}

/** 결과가 그려진 다음 결과 첫 카드로 부드럽게 이동 */
function scrollToResults() {
  requestAnimationFrame(() =>
    document.getElementById('mod-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  );
}

/** 탭마다 기본 기간 — 출산은 예정일 3주 전부터 하루 전까지, 나머지는 오늘부터 두 달 */
function defaultRange(purpose: Purpose, today: string, due?: string | null): [string, string] {
  if (purpose === 'birth' && due && due > today) {
    const from = toISO(addDays(parseDate(due), -21));
    return [from > today ? from : toISO(addDays(parseDate(today), 1)), toISO(addDays(parseDate(due), -1))];
  }
  return [today, toISO(addDays(parseDate(today), 60))];
}

function toPerson(f: PersonForm, name: string): Person | null {
  const d = solarOf(f.bdate, f.lunar, f.leap);
  if (!d) return null;
  const t = timeOf(f.time);
  return Taegil.person({ name, gender: f.gender, ...d, hour: t.hour, minute: t.minute });
}

type Result =
  | { kind: 'birth'; top: BirthCell[]; avoid: BirthCell[]; people: Person[] }
  | { kind: 'day'; top: DayScore[]; avoid: DayScore[]; purpose: Exclude<Purpose, 'birth'> };

export default function LuckyDay() {
  const { child, activeChildId, updateChild } = useApp();
  const toast = useToast();
  const today = todayISO();
  const due = child && child.birthDate > today ? child.dueDate || child.birthDate : null;

  const [purpose, setPurpose] = useState<Purpose>('birth');
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [range, setRange] = useState<[string, string]>(() => defaultRange('birth', today, due));
  const [region, setRegion] = useState(() => regionIdOf(child?.region));
  const [pref, setPref] = useState<'all' | 'am' | 'pm'>('all');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');

  const isBirth = purpose === 'birth';
  const meLabel = isBirth ? '엄마' : '본인';
  const partnerLabel = isBirth ? '아빠' : purpose === 'wed' ? '배우자' : '함께하는 분';
  const minYear = new Date().getFullYear() - 80;

  const pickPurpose = (p: Purpose) => {
    setPurpose(p);
    setRange(defaultRange(p, today, due));
    setResult(null);
    setError('');
  };

  const setPerson = (who: keyof Saved, patch: Partial<PersonForm>) => {
    setSaved((s) => {
      const next = { ...s, [who]: { ...s[who], ...patch } };
      persist(next);
      return next;
    });
  };

  const days = useMemo(() => {
    if (!range[0] || !range[1]) return 0;
    return Math.round((parseDate(range[1]).getTime() - parseDate(range[0]).getTime()) / 86400000) + 1;
  }, [range]);

  const run = () => {
    setError('');
    setResult(null);
    const me = { ...saved.me, gender: isBirth ? ('F' as Gender) : saved.me.gender };
    const partner = { ...saved.partner, gender: isBirth ? ('M' as Gender) : saved.partner.gender };
    const p1 = toPerson(me, meLabel);
    if (!p1) return setError(`${meLabel} 생년월일을 확인해 주세요${me.lunar ? ' (음력에 없는 날일 수 있어요)' : ''}.`);
    const p2 = partner.bdate ? toPerson(partner, partnerLabel) : null;
    if (partner.bdate && !p2) return setError(`${partnerLabel} 생년월일을 확인해 주세요.`);
    if (purpose === 'wed' && !p2) return setError('결혼은 두 분의 생년월일이 모두 필요해요.');
    if (days < 1) return setError('기간의 끝 날짜가 시작 날짜보다 빨라요.');
    if (days > MAX_DAYS) return setError(`기간은 ${MAX_DAYS}일 안으로 골라 주세요.`);
    const people = p2 ? [p1, p2] : [p1];
    const from = ymdOf(range[0]);
    const to = ymdOf(range[1]);
    if (isBirth) {
      const r = TaekilBirth.analyze(people, from, to, pref, region);
      setResult({ kind: 'birth', top: r.ranking, avoid: r.avoid, people });
    } else {
      const all = Taegil.scan(purpose, people, from, to);
      const top = all
        .filter((d) => d.grade !== '피할 날')
        .sort((a, b) => b.total - a.total || a.info.key.localeCompare(b.info.key))
        .slice(0, 10);
      const avoid = all
        .filter((d) => d.grade === '피할 날')
        .sort((a, b) => a.total - b.total)
        .slice(0, 3);
      setResult({ kind: 'day', top, avoid, purpose });
    }
    track('module_use', { name: 'lucky_day', purpose });
    scrollToResults();
  };

  const applyDue = (date: string) => {
    if (!child || !activeChildId) return;
    const ok = window.confirm(
      `${child.nickname || '우리 아이'}의 출생예정일을 ${formatDate(date)}로 바꿀까요?\n0~7세 일정이 이 날짜로 다시 계산돼요.`
    );
    if (!ok) return;
    updateChild(activeChildId, { birthDate: date, dueDate: date, isDueDate: true });
    toast('예정일에 반영했어요');
  };

  const label = PURPOSE_TABS.find((t) => t.key === purpose)?.label ?? '';

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">가치 패밀리 · 만세력 계산</p>
          <h1>길일찾기</h1>
        </div>
      </header>
      <main className="page" style={{ paddingTop: 0 }}>
        <div className="mod-tabs" role="group" aria-label="어떤 일을 앞두고 있나요">
          {PURPOSE_TABS.map((t) => (
            <button key={t.key} type="button" className="mod-tab" aria-pressed={purpose === t.key} onClick={() => pickPurpose(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        {isBirth && child && (
          <p className="mod-note" style={{ marginTop: 0 }}>
            {child.nickname || '우리 아이'}
            {due ? ` · 출생예정일 ${formatDate(due)}` : ' · 이미 태어난 아이예요'}
            {child.gender === 'girl' ? ' · 딸' : child.gender === 'boy' ? ' · 아들' : ''} — 프로필에서 불러왔어요
          </p>
        )}

        <section className="mod-card">
          <h3>01 누구 기준으로 볼까요</h3>
          <PersonFields
            title={`${meLabel} 생년월일`}
            value={saved.me}
            showGender={!isBirth}
            minYear={minYear}
            onChange={(p) => setPerson('me', p)}
          />
          <PersonFields
            title={`${partnerLabel} 생년월일${purpose === 'wed' ? '' : ' (선택)'}`}
            value={saved.partner}
            showGender={!isBirth}
            minYear={minYear}
            onChange={(p) => setPerson('partner', p)}
          />
          <p className="mod-note">생년월일은 이 기기에만 저장되고 서버로 보내지 않아요.</p>
        </section>

        <section className="mod-card">
          <h3>02 기간</h3>
          <div className="mod-field">
            <span>시작</span>
            <DateSelect value={range[0]} onChange={(v) => setRange([v, range[1]])} minYear={new Date().getFullYear()} maxYear={new Date().getFullYear() + 3} />
          </div>
          <div className="mod-field">
            <span>끝</span>
            <DateSelect value={range[1]} onChange={(v) => setRange([range[0], v])} minYear={new Date().getFullYear()} maxYear={new Date().getFullYear() + 3} />
          </div>
          <p className="mod-note num">{days > 0 ? `${days}일 동안을 살펴봐요 (최대 ${MAX_DAYS}일)` : '기간을 골라 주세요'}</p>
          {isBirth && (
            <div className="mod-row" style={{ marginTop: 6 }}>
              <label className="mod-field">
                <span>출생 지역(시각 보정)</span>
                <select className="mod-input" value={region} onChange={(e) => setRegion(e.target.value)}>
                  {TaekilBirth.REGIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.ko}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mod-field">
                <span>수술 시간대</span>
                <select className="mod-input" value={pref} onChange={(e) => setPref(e.target.value as 'all' | 'am' | 'pm')}>
                  <option value="all">하루 전체</option>
                  <option value="am">오전</option>
                  <option value="pm">오후</option>
                </select>
              </label>
            </div>
          )}
        </section>

        {error && (
          <p className="mod-note mod-warn" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="btn btn-primary mt-4" onClick={run}>
          <Sparkles size={18} /> {label} 좋은 날 찾기
        </button>

        <div id="mod-results" style={{ scrollMarginTop: 72 }} />
        {result?.kind === 'birth' && (
          <BirthResults
            r={result}
            canApply={Boolean(due)}
            onApply={applyDue}
            nickname={child?.nickname || '우리 아이'}
          />
        )}
        {result?.kind === 'day' && <DayResults r={result} />}

        <p className="mod-note mt-4">
          만세력(절기·사주)과 생기복덕·황도·건제12신을 계산한 참고 자료예요. 수술 날짜와 시각은 반드시 담당 의료진과 정해 주세요.
        </p>
      </main>
    </>
  );
}

function PersonFields({
  title,
  value,
  showGender,
  minYear,
  onChange,
}: {
  title: string;
  value: PersonForm;
  showGender: boolean;
  minYear: number;
  onChange: (p: Partial<PersonForm>) => void;
}) {
  return (
    <div className="mod-field">
      <span>{title}</span>
      <DateSelect value={value.bdate} onChange={(v) => onChange({ bdate: v })} minYear={minYear} maxYear={new Date().getFullYear()} />
      <div className="mod-row">
        <select
          className="mod-input"
          aria-label={`${title} 양력·음력`}
          value={value.lunar ? (value.leap ? 'leap' : 'lunar') : 'solar'}
          onChange={(e) => onChange({ lunar: e.target.value !== 'solar', leap: e.target.value === 'leap' })}
        >
          <option value="solar">양력</option>
          <option value="lunar">음력</option>
          <option value="leap">음력(윤달)</option>
        </select>
        <input
          className="mod-input"
          type="time"
          aria-label={`${title} 태어난 시각(모르면 비워 두기)`}
          value={value.time}
          onChange={(e) => onChange({ time: e.target.value })}
        />
      </div>
      {showGender && (
        <div className="segmented" style={{ marginTop: 4 }}>
          <button type="button" aria-pressed={value.gender === 'F'} onClick={() => onChange({ gender: 'F' })}>
            여성
          </button>
          <button type="button" aria-pressed={value.gender === 'M'} onClick={() => onChange({ gender: 'M' })}>
            남성
          </button>
        </div>
      )}
    </div>
  );
}

function dayTitle(iso: string): string {
  return `${formatDateKo(iso)} (${weekdayKo(iso)})`;
}

function BirthResults({
  r,
  canApply,
  onApply,
  nickname,
}: {
  r: Extract<Result, { kind: 'birth' }>;
  canApply: boolean;
  onApply: (date: string) => void;
  nickname: string;
}) {
  if (!r.top.length) return <p className="mod-empty">이 기간에는 추천할 일시가 없어요. 기간을 넓혀 보세요.</p>;
  return (
    <>
      <section className="mod-card">
        <h3>추천 일시 TOP {r.top.length}</h3>
        <ol className="mod-list">
          {r.top.map((c, i) => {
            const d = TaekilBirth.describe(c, r.people);
            return (
              <li key={`${c.date}-${c.b}`} className="mod-item">
                <div className="mod-item-head">
                  <div>
                    <div className="mod-item-title">
                      {i + 1}. {dayTitle(c.date)}
                    </div>
                    <div className="mod-item-sub num">
                      출생 권장 {c.clock.safe || c.clock.text} · 사주 {c.pillars.join(' ')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="mod-score">
                      {c.total}
                      <small>점</small>
                    </div>
                    <span className="mod-pill">{BIRTH_GRADE_LABEL[c.grade]}</span>
                  </div>
                </div>
                <p className="mod-item-sub">{d.line}</p>
                <div className="mod-actions">
                  {canApply && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onApply(c.date)}>
                      내 아기 예정일에 반영
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      downloadDayICS(c.date, `${nickname} 출산 예정(길일)`, `출생 권장 ${c.clock.safe || c.clock.text} · ${d.line}`, `lucky-birth-${c.date}-${c.b}`)
                    }
                  >
                    <CalendarPlus size={15} /> 캘린더에 저장
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      {r.avoid.length > 0 && (
        <section className="mod-card">
          <h3>피하면 좋은 일시</h3>
          <ul className="mod-list">
            {r.avoid.map((c) => (
              <li key={`${c.date}-${c.b}`} className="mod-item">
                <div className="mod-item-title">
                  {dayTitle(c.date)} <span className="num" style={{ fontWeight: 500 }}>{c.clock.text}</span>
                </div>
                <p className="mod-item-sub mod-warn">{TaekilBirth.describe(c, r.people).line}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function DayResults({ r }: { r: Extract<Result, { kind: 'day' }> }) {
  const ko = Taegil.PURPOSE[r.purpose].ko;
  if (!r.top.length) return <p className="mod-empty">이 기간에는 추천할 날이 없어요. 기간을 넓혀 보세요.</p>;
  return (
    <>
      <section className="mod-card">
        <h3>
          {ko} 좋은 날 TOP {r.top.length}
        </h3>
        <ol className="mod-list">
          {r.top.map((d, i) => (
            <li key={d.info.key} className="mod-item">
              <div className="mod-item-head">
                <div>
                  <div className="mod-item-title">
                    {i + 1}. {dayTitle(d.info.key)}
                  </div>
                  <div className="mod-item-sub">
                    {[d.info.sonEmpty ? '손없는날' : '', d.info.holiday || '', ...d.tags].filter(Boolean).join(' · ') || '—'}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="mod-score">
                    {d.total}
                    <small>점</small>
                  </div>
                  <span className="mod-pill">{d.grade}</span>
                </div>
              </div>
              {d.warns.length > 0 && <p className="mod-item-sub mod-warn">{d.warns.join(' · ')}</p>}
              <div className="mod-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    downloadDayICS(d.info.key, `${ko} 길일`, `${d.total}점 · ${d.grade}${d.tags.length ? ` · ${d.tags.join(', ')}` : ''}`, `lucky-${r.purpose}-${d.info.key}`)
                  }
                >
                  <CalendarPlus size={15} /> 캘린더에 저장
                </button>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {r.avoid.length > 0 && (
        <section className="mod-card">
          <h3>피할 날</h3>
          <ul className="mod-list">
            {r.avoid.map((d) => (
              <li key={d.info.key} className="mod-item">
                <div className="mod-item-title">{dayTitle(d.info.key)}</div>
                <p className="mod-item-sub mod-warn">{d.hardWhy || d.warns.join(' · ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
