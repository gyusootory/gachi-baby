import { useCallback, useEffect, useRef, useState } from 'react';
import { setSaved, useLuckySaved } from '../lib/luckySaved';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RotateCcw, Share2, Sparkles } from 'lucide-react';
import { useApp } from '../lib/store';
import { useToast } from '../lib/toast';
import { track } from '../lib/analytics';
import { formatDate } from '../lib/format';
import { downloadDayICS } from '../lib/moduleIcs';
import { shareWith } from '../lib/share';
import { KEYS } from '../lib/storageKeys';
import { ROLE_GENDER, ROLE_KO, otherRole, setSelfRole, updateParent, useFamily, type ParentRole } from '../lib/familyProfile';
import { DateSelect } from '../components/DateSelect';
import { TimeSelect } from '../components/TimeSelect';
import { PURPOSE_TABS, TaekilBirth as B, regionIdOf, type BirthCell, type DayPurpose, type DayScore, type Person, type Purpose } from '../lib/lucky-day';
import {
  CAT,
  COMPASS_ORDER,
  PUBLIC_LUCKY_URL,
  blankForm,
  computeBirth,
  computeDays,
  daysText,
  defaultOpts,
  dirNote,
  lunarWhy,
  md,
  nDays,
  openShared,
  parseIso,
  prefNote,
  rangeError,
  rangeOf,
  savedShareText,
  shareMessage,
  shareUrl,
  slotName,
  slotsOf,
  snapshotBirth,
  snapshotDay,
  solarOfForm,
  todayYmd,
  toPerson,
  whenB,
  type BirthOpts,
  type DayOpts,
  type Opts,
  type PersonForm,
  type Res,
  type SavedItem,
  type Slot,
  type Wk,
} from '../lib/lucky-day/logic';
import { BirthResultView, DayResultView, type ResultActions } from '../components/luckyday/Results';
import { LuckyHelp, MySchedule } from '../components/luckyday/MySchedule';
import { ScrollHint } from '../components/ScrollHint';
import '../styles/modules.css';
import '../styles/luckyday.css';

/**
 * 길일찾기 — 원본 gachi-taekil 앱의 화면·기능을 그대로 옮겼다(엔진은 기기 안에서만 계산).
 * 엄마·아빠(본인·배우자) 정보는 '가족 정보' 한 곳에서 읽고 쓰고(작명·설정과 같은 값),
 * 동업자·함께 사는 가족처럼 다른 사람만 탭마다 따로 둔다.
 */
interface Store {
  others: Record<string, PersonForm>;
  on: Record<string, boolean>;
  opts: Partial<Record<Purpose, Opts>>;
  last: Purpose;
}
function loadStore(): Store {
  const empty: Store = { others: {}, on: {}, opts: {}, last: 'birth' };
  try {
    const v = JSON.parse(localStorage.getItem(KEYS.luckyDay) || 'null') as Partial<Store> | null;
    if (!v || typeof v !== 'object') return empty;
    return {
      others: v.others && typeof v.others === 'object' ? v.others : {},
      on: v.on && typeof v.on === 'object' ? v.on : {},
      opts: v.opts && typeof v.opts === 'object' ? v.opts : {},
      last: v.last && CAT[v.last] ? v.last : 'birth',
    };
  } catch {
    return empty;
  }
}
const keepJSON = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 저장 공간이 없어도 계산은 된다 */
  }
};
const mobile = () => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;
const baseUrl = () =>
  /^https:$/.test(location.protocol) && !/claude|anthropic|localhost|127\.0\.0\.1/.test(location.hostname) ? `${location.origin}/lucky-day` : PUBLIC_LUCKY_URL;

export default function LuckyDay() {
  const { child, activeChildId, updateChild } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const fam = useFamily();
  const t = todayYmd();
  const todayIso = `${t.y}-${String(t.m).padStart(2, '0')}-${String(t.d).padStart(2, '0')}`;
  const due = child && child.birthDate > todayIso ? child.dueDate || child.birthDate : null;
  const regionId = regionIdOf(child?.region);
  const regionNote = child?.region === '그 외 지역' ? '거주 지역이 목록에 없으면 태어날 병원과 가까운 지역을 골라 주세요.' : '';

  const [store, setStore] = useState<Store>(loadStore);
  const [view, setView] = useState<'find' | 'my'>(() => (params.get('view') === 'saved' ? 'my' : 'find'));
  const [tab, setTab] = useState<Purpose>(store.last);
  const [res, setRes] = useState<Partial<Record<Purpose, Res>>>({});
  const [sel, setSel] = useState<Partial<Record<Purpose, string>>>({});
  const [miss, setMiss] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState(false);
  const saved = useLuckySaved();
  const [arm, setArm] = useState(false);
  const armT = useRef<ReturnType<typeof setTimeout>>();

  const save = (next: Store) => {
    setStore(next);
    keepJSON(KEYS.luckyDay, next);
  };
  const opts = (cat: Purpose): Opts => store.opts[cat] ?? defaultOpts(cat, t, regionId, due);
  const setOpt = (patch: Partial<BirthOpts & DayOpts>) => {
    save({ ...store, opts: { ...store.opts, [tab]: { ...opts(tab), ...patch } as Opts } });
    setMiss(new Set());
  };

  // ---------- 가족 공유 링크로 들어왔을 때 ----------
  const sharedCode = params.get('r');
  useEffect(() => {
    if (!sharedCode) return;
    const r = openShared(sharedCode);
    if (!r) {
      toast('공유 링크를 읽지 못했어요. 링크가 잘리지 않았는지 확인해 주세요');
      navigate('/lucky-day', { replace: true });
      return;
    }
    setRes((s) => ({ ...s, [r.cat]: r }));
    setTab(r.cat);
    setView('find');
    track('module_use', { name: 'lucky_day', purpose: r.cat, action: 'shared_open' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedCode]);

  // ---------- 사람 칸 ----------
  const roleOf = (cat: Purpose, id: string): ParentRole | null => {
    if (cat === 'birth') return id === 'mom' || id === 'dad' ? id : null;
    if (id === 'me') return fam.selfRole;
    if (id === 'partner' && (cat === 'wed' || cat === 'move')) return otherRole(fam.selfRole);
    return null;
  };
  const pv = (cat: Purpose, id: string): PersonForm => {
    const role = roleOf(cat, id);
    if (role) return { ...fam[role], gender: ROLE_GENDER[role] };
    return store.others[`${cat}.${id}`] ?? blankForm();
  };
  const setPerson = (cat: Purpose, id: string, patch: Partial<PersonForm>) => {
    const role = roleOf(cat, id);
    if (role) {
      const { gender: _g, ...rest } = patch;
      void _g;
      updateParent(role, rest);
    } else {
      const k = `${cat}.${id}`;
      save({ ...store, others: { ...store.others, [k]: { ...(store.others[k] ?? blankForm()), ...patch } } });
    }
    setMiss(new Set());
  };
  const slots = slotsOf(tab, fam.selfRole);
  const slotOn = (cat: Purpose, s: Slot) => {
    if (s[2] === 0) return true;
    const v = store.on[`${cat}.${s[0]}`];
    if (v !== undefined) return v;
    // 가족 정보에 이미 생년월일이 있으면 처음부터 켜 둔다(다시 입력하지 않게)
    const role = roleOf(cat, s[0]);
    return !!(role && fam[role].bdate);
  };
  const toggleSlot = (id: string, on: boolean) => save({ ...store, on: { ...store.on, [`${tab}.${id}`]: on } });

  // ---------- 계산 ----------
  const readPeople = (cat: Purpose): { ps: Person[] | null; bad: Set<string>; why: string } => {
    const bad = new Set<string>();
    const ps: Person[] = [];
    let why = '';
    slotsOf(cat, fam.selfRole)
      .filter((s) => slotOn(cat, s))
      .forEach((s) => {
        const x = pv(cat, s[0]);
        if (!x.gender) bad.add(`${s[0]}.g`);
        if (!solarOfForm(x)) {
          bad.add(`${s[0]}.b`);
          why = why || lunarWhy(x);
        }
        const p = toPerson(x, slotName(s[1]));
        if (p) ps.push(p);
      });
    return { ps: bad.size ? null : ps, bad, why };
  };
  const run = () => {
    const cat = tab;
    const { ps, bad, why } = readPeople(cat);
    if (!ps) {
      setMiss(bad);
      toast(why || '표시한 칸을 채워 주세요');
      requestAnimationFrame(() => document.querySelector('.ld-page .mod-field.miss')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    const o = opts(cat);
    const err = rangeError(cat, o);
    if (err) {
      setMiss(new Set(['range']));
      toast(err);
      return;
    }
    const { from, to } = rangeOf(cat, o);
    const check = parseIso(o.check);
    const r =
      cat === 'birth'
        ? computeBirth(ps, from!, to!, { pref: (o as BirthOpts).pref, region: (o as BirthOpts).region }, false, check)
        : computeDays(cat as DayPurpose, ps, from!, to!, { wk: (o as DayOpts).wk, dir: cat === 'move' ? (o as DayOpts).dir : '' }, false, check);
    setRes((s) => ({ ...s, [cat]: r }));
    setSel((s) => ({ ...s, [cat]: '' }));
    if (sharedCode) navigate('/lucky-day', { replace: true });
    track('module_use', { name: 'lucky_day', purpose: cat, days: nDays(from!, to!), people: ps.length, check: !!o.check });
    if (mobile()) setCollapsed(true);
    setTimeout(() => document.getElementById('ld-res')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  // ---------- 저장(♥) ----------
  const keepSaved = (next: SavedItem[]) => setSaved(next);
  const isSaved = useCallback((id: string) => saved.some((s) => s.id === id), [saved]);
  const toggle = (item: SavedItem) => {
    if (saved.some((s) => s.id === item.id)) {
      keepSaved(saved.filter((s) => s.id !== item.id));
      toast('저장을 취소했어요');
    } else {
      keepSaved([...saved, item]);
      toast(child ? `${CAT[item.cat].ko} 길일로 저장했어요 · 캘린더에서도 보여요` : `${CAT[item.cat].ko} 길일로 저장했어요 · ‘저장한 길일’에서 모아 볼 수 있어요`);
      track('module_use', { name: 'lucky_day', purpose: item.cat, action: 'save' });
    }
  };

  // ---------- 공유 ----------
  const shareResult = async (r: Res) => {
    const out = await shareWith({ title: '가치육아 길일찾기', text: shareMessage(r), url: shareUrl(r, baseUrl()) });
    if (out === 'copied') toast('복사했어요 · 카톡에 붙여넣기 하세요');
    if (out === 'failed') toast('공유를 열지 못했어요');
    track('module_use', { name: 'lucky_day', purpose: r.cat, action: 'share' });
  };
  const shareApp = async () => {
    const out = await shareWith({
      title: '가치육아 길일찾기',
      text: '출산·결혼·이사·개업·계약, 우리 가족의 좋은 날을 만세력으로 무료로 계산해 주는 가치육아 길일찾기예요.',
      url: `${baseUrl()}?utm_source=share`,
    });
    if (out === 'copied') toast('링크를 복사했어요 · 카톡에 붙여넣기 하세요');
  };

  const applyDue = (date: string) => {
    if (!child || !activeChildId) return;
    const ok = window.confirm(`${child.nickname || '우리 아이'}의 출생예정일을 ${formatDate(date)}로 바꿀까요?\n0~7세 일정이 이 날짜로 다시 계산돼요.`);
    if (!ok) return;
    updateChild(activeChildId, { birthDate: date, dueDate: date, isDueDate: true });
    toast('예정일에 반영했어요');
  };

  const r = res[tab];
  const actions: ResultActions = {
    isSaved,
    toggleBirth: (c: BirthCell, ps: Person[]) => toggle(snapshotBirth(c, ps)),
    toggleDay: (cat: DayPurpose, x: DayScore, ps: Person[]) => toggle(snapshotDay(cat, x, ps)),
    applyDue: due && child && activeChildId && !r?.shared ? applyDue : undefined,
    icsBirth: (c, line) =>
      downloadDayICS(c.date, `${child?.nickname || '우리 아기'} 출산 예정(길일)`, `${whenB(c)} · 출생 권장 ${c.clock.safe || c.clock.text} · ${line}`, `lucky-birth-${c.date}-${c.b}`),
    icsDay: (cat, x) => downloadDayICS(x.info.key, `${CAT[cat].ko} 길일`, `${Math.round(x.total)}점 · ${x.grade}${x.tags.length ? ` · ${x.tags.join(', ')}` : ''}`, `lucky-${cat}-${x.info.key}`),
    share: shareResult,
    unshare: () => {
      setRes((s) => ({ ...s, [tab]: undefined }));
      navigate('/lucky-day', { replace: true });
      window.scrollTo(0, 0);
    },
    update: (patch) => {
      if (patch.sel !== undefined) setSel((s) => ({ ...s, [tab]: patch.sel }));
      if (patch.calY && r && r.cat !== 'birth') setRes((s) => ({ ...s, [tab]: { ...r, calY: patch.calY!, calM: patch.calM! } }));
    },
    sel: sel[tab] || '',
  };

  // ---------- 초기화: 두 번 눌러 확인 ----------
  const reset = () => {
    if (!arm) {
      setArm(true);
      clearTimeout(armT.current);
      armT.current = setTimeout(() => setArm(false), 3000);
      return;
    }
    clearTimeout(armT.current);
    setArm(false);
    const drop = <V,>(o: Record<string, V>) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(`${tab}.`)));
    const nextOpts = { ...store.opts };
    delete nextOpts[tab];
    save({ ...store, others: drop(store.others), on: drop(store.on), opts: nextOpts });
    setRes((s) => ({ ...s, [tab]: undefined }));
    setCollapsed(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast(`${CAT[tab].ko} 입력값을 지웠어요 · 엄마·아빠 정보는 설정 > 가족 정보에서 지울 수 있어요`);
  };
  useEffect(() => () => clearTimeout(armT.current), []);

  const pickTab = (p: Purpose) => {
    setTab(p);
    setView('find');
    setMiss(new Set());
    setCollapsed(!!res[p] && mobile());
    save({ ...store, last: p });
  };

  const o = opts(tab);
  const C = CAT[tab];
  const yearNow = new Date().getFullYear();
  const savedCount = saved.length;

  return (
    <div className="ld-page">
      <header className="appbar">
        <div>
          <p className="eyebrow">만세력 계산</p>
          <h1>길일찾기</h1>
        </div>
        <div className="appbar-actions">
          <button type="button" className="icon-btn" aria-label="길일찾기 공유하기" onClick={shareApp}>
            <Share2 size={20} />
          </button>
        </div>
      </header>
      <main className="page" style={{ paddingTop: 0 }}>
        <div className="ld-views" role="group" aria-label="길일 찾기와 저장한 길일">
          <button type="button" aria-pressed={view === 'find'} onClick={() => setView('find')}>
            <Sparkles size={15} /> 길일 찾기
          </button>
          <button type="button" aria-pressed={view === 'my'} onClick={() => setView('my')}>
            저장한 길일 {savedCount > 0 && <span className="ld-badge">{savedCount}</span>}
          </button>
        </div>

        {view === 'my' ? (
          <MySchedule
            saved={saved}
            onRemove={(id) => {
              keepSaved(saved.filter((s) => s.id !== id));
              toast('저장을 취소했어요');
            }}
            onShare={async (s) => {
              const out = await shareWith({ title: '가치육아 길일찾기', text: savedShareText(s), url: baseUrl() });
              if (out === 'copied') toast('복사했어요 · 카톡에 붙여넣기 하세요');
            }}
            onGoFind={() => setView('find')}
            onGoCalendar={child ? () => navigate('/calendar?lucky=1') : undefined}
          />
        ) : (
          <>
            <ScrollHint>
              <div className="mod-tabs" role="group" aria-label="어떤 일을 앞두고 있나요">
                {PURPOSE_TABS.map((p) => (
                  <button key={p.key} type="button" className="mod-tab" aria-pressed={tab === p.key} onClick={() => pickTab(p.key)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </ScrollHint>
            <div className="ld-intro">
              <h2>{C.h}</h2>
              <p>{C.p}</p>
            </div>
            {tab === 'birth' && child && (
              <p className="mod-note" style={{ marginTop: 4 }}>
                {child.nickname || '우리 아이'}
                {due ? ` · 출생예정일 ${formatDate(due)}` : ' · 이미 태어난 아이예요'}
                {child.gender === 'girl' ? ' · 딸' : child.gender === 'boy' ? ' · 아들' : ''} — 프로필에서 불러왔어요
              </p>
            )}

            {collapsed && r ? (
              <button type="button" className="ld-fsum" onClick={() => setCollapsed(false)}>
                <span>
                  {r.profiles.map((p) => p.name).join('·')} · {md(r.from)}부터 {nDays(r.from, r.to)}일
                </span>
                <b>바꾸기</b>
              </button>
            ) : (
              <form
                className="mod-card"
                onSubmit={(e) => {
                  e.preventDefault();
                  run();
                }}
                noValidate
              >
                <div className="ld-sh">
                  <b>01</b>
                  <span>누구 기준으로 볼까요?</span>
                </div>
                <p className="ld-reqnote">
                  <i className="ld-req">필수</i> 필수값만 넣어도 결과를 볼 수 있어요 · 엄마·아빠 정보는 작명·설정의 가족 정보와 함께 쓰여요
                </p>
                <div className="ld-role" role="group" aria-label="본인은 누구인가요">
                  <span>본인은</span>
                  {(['mom', 'dad'] as const).map((rl) => (
                    <button key={rl} type="button" className="ld-chip" aria-pressed={fam.selfRole === rl} onClick={() => setSelfRole(rl)}>
                      {ROLE_KO[rl]}
                    </button>
                  ))}
                </div>
                {slots
                  .filter((s) => slotOn(tab, s))
                  .map((s) => (
                    <PersonBlock
                      key={`${tab}.${s[0]}`}
                      slot={s}
                      fixedGender={roleOf(tab, s[0]) ? ROLE_GENDER[roleOf(tab, s[0])!] : s[3]}
                      shared={!!roleOf(tab, s[0])}
                      value={pv(tab, s[0])}
                      miss={miss}
                      yearNow={yearNow}
                      onChange={(p) => setPerson(tab, s[0], p)}
                      onOff={s[2] ? () => toggleSlot(s[0], false) : undefined}
                    />
                  ))}
                {(() => {
                  const adds = slots.filter((s) => !slotOn(tab, s)).filter((s, i, a) => a.findIndex((z) => slotName(z[1]) === slotName(s[1])) === i);
                  return adds.length ? (
                    <div className="ld-adds">
                      {adds.map((s) => (
                        <button key={s[0]} type="button" className="ld-addp" onClick={() => toggleSlot(s[0], true)}>
                          + {slotName(s[1])} 함께 보기 <span className="ld-opt">선택</span>
                        </button>
                      ))}
                    </div>
                  ) : null;
                })()}

                <div className="ld-sh">
                  <b>02</b>
                  <span>{tab === 'birth' ? '병원에서 안내받은 기간을 넣어 주세요' : '조회하고 싶은 기간을 선택해 주세요'}</span>
                </div>
                <div className={`mod-field${miss.has('range') ? ' miss' : ''}`}>
                  <span>
                    시작일 <i className="ld-req">필수</i>
                  </span>
                  <DateSelect value={o.from} onChange={(v) => setOpt({ from: v })} minYear={Math.max(1950, yearNow - 1)} maxYear={Math.min(2050, yearNow + 5)} />
                </div>
                {tab === 'birth' ? (
                  <div className={`mod-field${miss.has('range') ? ' miss' : ''}`}>
                    <span>
                      종료일 <i className="ld-req">필수</i>
                    </span>
                    <DateSelect value={(o as BirthOpts).to} onChange={(v) => setOpt({ to: v })} minYear={Math.max(1950, yearNow - 1)} maxYear={Math.min(2050, yearNow + 5)} />
                  </div>
                ) : (
                  <div className="mod-field">
                    <span>기간</span>
                    <div className="ld-span" role="group" aria-label="기간">
                      {[1, 2, 3, 6, 12].map((n) => (
                        <button key={n} type="button" className="ld-chip" aria-pressed={+(o as DayOpts).span === n} onClick={() => setOpt({ span: n })}>
                          {n === 12 ? '1년' : `${n}개월`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <p className="ld-hint num">{daysText(tab, o)}</p>

                <div className="ld-sh">
                  <b>03</b>
                  <span>선택 사항</span>
                </div>
                {tab === 'birth' ? (
                  <>
                    <div className="mod-field">
                      <span>선호 시간대</span>
                      <div className="ld-chips" role="group" aria-label="선호 시간대">
                        {([['all', '전체'], ['am', '오전'], ['pm', '오후']] as const).map(([v, l]) => (
                          <button key={v} type="button" className="ld-chip" aria-pressed={(o as BirthOpts).pref === v} onClick={() => setOpt({ pref: v })}>
                            {l}
                          </button>
                        ))}
                      </div>
                      <p className="ld-hint">{prefNote((o as BirthOpts).pref, (o as BirthOpts).region)}</p>
                    </div>
                    <label className="mod-field">
                      <span>태어날 지역</span>
                      <select className="mod-input" value={(o as BirthOpts).region} onChange={(e) => setOpt({ region: e.target.value })}>
                        {B.REGIONS.map((rg) => (
                          <option key={rg.id} value={rg.id}>
                            {rg.ko}
                          </option>
                        ))}
                      </select>
                      <p className="ld-hint">
                        지역의 경도에 따라 2시간 단위 시진이 바뀌는 시각이 달라져요(서울은 시계보다 약 32분 늦게 바뀜).{regionNote ? ` ${regionNote}` : ''}
                      </p>
                    </label>
                  </>
                ) : (
                  <>
                    <div className="mod-field">
                      <span>요일</span>
                      <div className="ld-chips" role="group" aria-label="요일">
                        {([['all', '모든 날'], ['off', '주말·공휴일'], ['week', '평일']] as [Wk, string][]).map(([v, l]) => (
                          <button key={v} type="button" className="ld-chip" aria-pressed={(o as DayOpts).wk === v} onClick={() => setOpt({ wk: v })}>
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>
                    {tab === 'move' && (
                      <div className="mod-field">
                        <span>
                          이사 가는 방향 <small className="ld-opt">선택</small>
                        </span>
                        <div className="ld-compass" role="group" aria-label="이사 가는 방향">
                          {COMPASS_ORDER.map((d) => (
                            <button key={d || 'mid'} type="button" data-mid={d ? undefined : '1'} aria-pressed={((o as DayOpts).dir || '') === d} onClick={() => setOpt({ dir: d })}>
                              {d || '모름'}
                            </button>
                          ))}
                        </div>
                        <p className="ld-hint">{dirNote((o as DayOpts).dir)}</p>
                      </div>
                    )}
                  </>
                )}
                <div className="mod-field">
                  <span>
                    생각해 둔 날짜 <small className="ld-opt">선택</small>
                  </span>
                  <DateSelect value={o.check || ''} onChange={(v) => setOpt({ check: v })} minYear={Math.max(1950, yearNow - 1)} maxYear={Math.min(2050, yearNow + 5)} />
                  <p className="ld-hint">
                    {tab === 'birth' ? '예약을 생각해 둔 날이 있으면 그날의 시각별 점수를 따로 보여 드려요.' : '예식장·계약일처럼 이미 생각한 날이 있으면 점수와 순위를 따로 보여 드려요.'}
                    {o.check && (
                      <>
                        {' '}
                        <button type="button" className="ld-x" onClick={() => setOpt({ check: '' })}>
                          지우기
                        </button>
                      </>
                    )}
                  </p>
                </div>
                {tab === 'birth' && (
                  <p className="ld-medical">
                    <b>의료진의 판단이 항상 먼저예요.</b> 날짜는 담당 의료진이 안내한 범위 안에서만 넣어 주세요.
                  </p>
                )}
                <button type="submit" className="btn btn-primary mt-4">
                  <Sparkles size={18} /> {C.ko}하기 좋은 {C.unit} 찾기
                </button>
                <p className="ld-hint">입력한 정보는 이 기기 안에서만 계산하고, 어디에도 보내지 않아요.</p>
              </form>
            )}

            <div id="ld-res" style={{ scrollMarginTop: 72 }}>
              {r?.cat === 'birth' && <BirthResultView r={r} a={actions} />}
              {r && r.cat !== 'birth' && <DayResultView r={r} a={actions} />}
            </div>
            <LuckyHelp birth={tab === 'birth'} />
            <button type="button" className="ld-reset" data-arm={arm ? '1' : undefined} onClick={reset}>
              <RotateCcw size={14} /> {arm ? '한 번 더 누르면 지워져요' : '초기화'}
            </button>
          </>
        )}
      </main>
    </div>
  );
}

function PersonBlock({
  slot,
  fixedGender,
  shared,
  value,
  miss,
  yearNow,
  onChange,
  onOff,
}: {
  slot: Slot;
  fixedGender?: 'F' | 'M';
  shared: boolean;
  value: PersonForm;
  miss: Set<string>;
  yearNow: number;
  onChange: (p: Partial<PersonForm>) => void;
  onOff?: () => void;
}) {
  const [id, label] = slot;
  const name = slotName(label);
  const calVal = value.cal === 'lunar' ? (value.leap ? 'leap' : 'lunar') : 'solar';
  return (
    <div className="ld-person" data-slot={id}>
      <div className="ld-person-h">
        <b>
          {label} {shared && <small>· 가족 정보</small>}
        </b>
        {onOff && (
          <button type="button" className="ld-x" onClick={onOff}>
            빼기 ✕
          </button>
        )}
      </div>
      <div className="mod-row">
        <label className={`mod-field${miss.has(`${id}.g`) ? ' miss' : ''}`}>
          <span>
            성별 <i className="ld-req">필수</i>
          </span>
          {fixedGender ? (
            <span className="ld-fixed">{fixedGender === 'F' ? '여자' : '남자'}</span>
          ) : (
            <select className="mod-input" value={value.gender} onChange={(e) => onChange({ gender: e.target.value as PersonForm['gender'] })}>
              <option value="">선택</option>
              <option value="F">여자</option>
              <option value="M">남자</option>
            </select>
          )}
        </label>
        <label className="mod-field">
          <span>달력</span>
          <select
            className="mod-input"
            aria-label={`${name} 양력·음력`}
            value={calVal}
            onChange={(e) => onChange({ cal: e.target.value === 'solar' ? 'solar' : 'lunar', leap: e.target.value === 'leap' })}
          >
            <option value="solar">양력</option>
            <option value="lunar">음력</option>
            <option value="leap">음력(윤달)</option>
          </select>
        </label>
      </div>
      <div className={`mod-field${miss.has(`${id}.b`) ? ' miss' : ''}`}>
        <span>
          생년월일 <i className="ld-req">필수</i>
        </span>
        <DateSelect value={value.bdate} onChange={(v) => onChange({ bdate: v })} minYear={1920} maxYear={yearNow} lunar={value.cal === 'lunar'} />
      </div>
      <div className="mod-field">
        <span>
          태어난 시각 <small className="ld-opt">모르면 비워 두세요</small>
        </span>
        <TimeSelect value={value.time} label={`${name} 태어난 시각`} onChange={(v) => onChange({ time: v })} />
      </div>
    </div>
  );
}
