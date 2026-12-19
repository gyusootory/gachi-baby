import { fromNamingParent, toNamingParent, updateParent, useFamily } from '../../lib/familyProfile';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Naming as N, type Surname } from '../../lib/naming';
import {
  FEELS,
  FEEL_MAX,
  STYLES,
  buildPool,
  condMatches,
  condSummary,
  feelCounts,
  oneHangul,
  readBirth,
  readParents,
  sajuOf,
  isErr,
  type BirthInput,
  type Cond,
  type Feel,
  type Gender,
  type Item,
} from '../../lib/naming/logic';
import { track } from '../../lib/analytics';
import { KEYS } from '../../lib/storageKeys';
import { addHintOff, saveHintMode } from '../../lib/naming/recUi';
import { RotateCw } from 'lucide-react';
import { NameCard } from './NameCard';
import { BirthFields, Check, Pager, ParentFields, SajuBox, SurnameField, emptyBirth, type ParentInput } from './parts';
import type { CardActions } from './actions';

const PAGE = 5;
const TOP = 20;
const yearNow = new Date().getFullYear();

export function RecTab({
  surnames,
  sur,
  setSur,
  initGender,
  initBirth,
  act,
  savedCount,
  goSaved,
  toast,
  autoRun = false,
}: {
  surnames: Surname[];
  sur: string;
  setSur: (v: string) => void;
  initGender: Gender | '';
  initBirth: BirthInput;
  act: CardActions;
  savedCount: number;
  goSaved: () => void;
  toast: (m: string) => void;
  /** '이름 비교'에서 '개명 후보 더 보기'로 넘어온 경우: 바로 추천 */
  autoRun?: boolean;
}) {
  const [gender, setGender] = useState<Gender | ''>(initGender);
  const [birth, setBirth] = useState<BirthInput>(initBirth);
  const [useHang, setUseHang] = useState(false);
  const [hangEum, setHangEum] = useState('');
  const [hangPos, setHangPos] = useState<0 | 1>(0);
  const [hangCh, setHangCh] = useState('');
  const [allowOne, setAllowOne] = useState(false);
  const [useParent, setUseParent] = useState(false);
  // 부모 정보는 가족 정보(설정·길일찾기와 같은 곳)에서 읽고 쓴다
  const fam = useFamily();
  const dad = toNamingParent(fam.dad);
  const mom = toNamingParent(fam.mom);
  const setDad = (p: ParentInput) => updateParent('dad', fromNamingParent(p));
  const setMom = (p: ParentInput) => updateParent('mom', fromNamingParent(p));
  const [cond, setCond] = useState<Cond>({ first: '', last: '', style: 'pop', feels: [] });
  const [condOpen, setCondOpen] = useState(false);

  const [pool, setPool] = useState<Item[] | null>(null);
  const [note, setNote] = useState('');
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [errs, setErrs] = useState<{ form?: string; birth?: string; parent?: string }>({});
  const [busy, setBusy] = useState(false);
  // 결과 위 저장 안내 — 닫은 모드(save/saved)는 이 기기에 기억
  const [hintOff, setHintOff] = useState<string>(() => {
    try {
      return localStorage.getItem(KEYS.namingSaveHintOff) || '';
    } catch {
      return '';
    }
  });
  const hintMode = saveHintMode(savedCount, hintOff);
  const closeHint = () => {
    if (!hintMode) return;
    const v = addHintOff(hintOff, hintMode);
    setHintOff(v);
    try {
      localStorage.setItem(KEYS.namingSaveHintOff, v);
    } catch {
      /* 못 저장해도 이번엔 닫힌다 */
    }
  };

  const surname = surnames.find((s) => `${s.ko}|${s.hanja}` === sur) ?? null;
  const b = useMemo(() => readBirth(birth), [birth]);
  const sj = sajuOf(b);

  const hangList = useMemo(() => (hangEum.trim() ? N.candidates(hangEum.trim()) : []), [hangEum]);
  const g: Gender = gender || 'U';
  const counts = useMemo(() => feelCounts(g, cond, allowOne), [g, cond, allowOne]);
  const zero = (cond.feels.length > 0 || !!cond.first || !!cond.last) && condMatches(g, cond, allowOne) === 0;
  const sum = condSummary(cond);

  const toggleFeel = (f: Feel) => {
    const on = !cond.feels.includes(f);
    if (on && cond.feels.length >= FEEL_MAX) return toast(`분위기는 최대 ${FEEL_MAX}개까지 고를 수 있어요 · 하나를 해제한 뒤 골라 주세요`);
    setCond({ ...cond, feels: on ? [...cond.feels, f] : cond.feels.filter((x) => x !== f) });
  };

  const submit = () => {
    const e: typeof errs = {};
    if (!surname) e.form = '성씨를 골라 주세요';
    else if (!gender) e.form = '성별을 골라 주세요';
    else if (!birth.date) e.birth = '생년월일을 넣어 주세요';
    else if (isErr(b)) e.birth = b.error;
    const par = readParents(useParent, dad, mom);
    if (par.error) e.parent = par.error;
    setErrs(e);
    if (e.form || e.birth || e.parent || !surname || !sj) {
      toast(e.form || e.birth || e.parent || '입력을 확인해 주세요');
      return;
    }
    setBusy(true);
    // 수천 개 조합을 계산하므로 화면이 먼저 '계산 중'을 그린 뒤 시작
    setTimeout(() => {
      const hang = useHang && hangCh ? { eum: hangEum.trim(), ch: hangCh, pos: hangPos } : null;
      const r = buildPool({ sur: surname, gender: g, sj, cond, allowOne, hang, parents: par.parents });
      setPool(r.pool);
      setNote(r.note);
      setPage(0);
      setShowAll(false);
      setBusy(false);
      track('module_use', { name: 'naming', mode: 'rec' });
      requestAnimationFrame(() => document.getElementById('nm-rec-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }, 30);
  };

  /** 입력값 초기화 — 폼만 비운다(가족 정보는 그대로) */
  const resetForm = () => {
    setSur('');
    setGender('');
    setBirth(emptyBirth(''));
    setUseHang(false);
    setHangEum('');
    setHangCh('');
    setHangPos(0);
    setAllowOne(false);
    setUseParent(false);
    setCond({ first: '', last: '', style: 'pop', feels: [] });
    setCondOpen(false);
    setErrs({});
    setPool(null);
    setNote('');
    setShowAll(false);
    setPage(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('입력값을 초기화했어요');
  };

  const ran = useRef(false);
  useEffect(() => {
    if (autoRun && !ran.current) {
      ran.current = true;
      submit();
    }
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const view = pool ? (showAll ? pool : pool.slice(0, TOP)) : [];
  const pages = Math.ceil(view.length / PAGE);
  const cur = Math.max(0, Math.min(page, pages - 1));
  const from = cur * PAGE;
  const list = view.slice(from, from + PAGE);
  const last = cur >= pages - 1;
  const go = (n: number) => {
    setPage(n);
    requestAnimationFrame(() => document.getElementById('nm-rec-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <>
      <div className="nm-intro">
        <span className="nm-intro-ic" aria-hidden="true">
          名
        </span>
        <div>
          <h2>
            아이 생일을 넣으면 <b>이름을 추천</b>해 드려요
          </h2>
          <p>생년월일만 넣으면 사주에 맞는 이름을 점수순으로 골라 드려요</p>
        </div>
      </div>

      <section className="mod-card nm-form">
        <p className="nm-sec-no">
          <i>01</i>기본 정보
        </p>
        <div className="mod-row nm-row-1">
          <SurnameField id="nm-sur" surnames={surnames} value={sur} onChange={setSur} />
          <label className="mod-field">
            <span>
              성별 <em className="nm-req">필수</em>
            </span>
            <select className="mod-input" value={gender} onChange={(e) => setGender(e.target.value as Gender | '')}>
              <option value="">선택</option>
              <option value="M">남자</option>
              <option value="F">여자</option>
              <option value="U">무관</option>
            </select>
          </label>
        </div>
        {errs.form && <p className="nm-err">{errs.form}</p>}
        <BirthFields value={birth} onChange={setBirth} minYear={yearNow - 8} maxYear={yearNow + 1} err={errs.birth} />

        <p className="nm-sec-no">
          <i>02</i>선택 사항
        </p>
        <Check checked={useHang} onChange={setUseHang}>
          항렬자(돌림자) 반영
        </Check>
        {useHang && (
          <div className="nm-subbox">
            <div className="mod-row">
              <label className="mod-field">
                <span>항렬자 음</span>
                <input
                  className="mod-input"
                  value={hangEum}
                  maxLength={1}
                  placeholder="예: 준, 영, 수"
                  onChange={(e) => {
                    const v = oneHangul(e.target.value);
                    setHangEum(v);
                    const l = v ? N.candidates(v) : [];
                    setHangCh(l.length ? l[0].ch : '');
                  }}
                />
              </label>
              <label className="mod-field">
                <span>위치</span>
                <select className="mod-input" value={hangPos} onChange={(e) => setHangPos(Number(e.target.value) as 0 | 1)}>
                  <option value={0}>이름 첫 글자</option>
                  <option value={1}>이름 끝 글자</option>
                </select>
              </label>
            </div>
            <label className="mod-field">
              <span>항렬자 한자</span>
              <select className="mod-input" value={hangCh} onChange={(e) => setHangCh(e.target.value)}>
                <option value="">항렬자 없음</option>
                {hangList.map((h) => (
                  <option key={h.ch} value={h.ch}>
                    {h.ch} ({h.hun} {h.eum}, {h.strokes}획)
                  </option>
                ))}
              </select>
            </label>
            {hangEum && !hangList.length && <p className="mod-note">‘{hangEum}’ 음의 한자가 데이터에 없습니다.</p>}
          </div>
        )}
        <Check checked={allowOne} onChange={setAllowOne}>
          외자 이름 포함
        </Check>
        <ParentFields on={useParent} onToggle={setUseParent} dad={dad} mom={mom} setDad={setDad} setMom={setMom} err={errs.parent} />

        <details className="nm-cond" open={condOpen} onToggle={(e) => setCondOpen((e.target as HTMLDetailsElement).open)}>
          <summary>
            원하는 이름 조건 <small className="nm-opt">선택</small> {sum && <span className="nm-cond-sum">{sum}</span>}
          </summary>
          <div className="mod-field">
            <span>
              이름 분위기 <small className="nm-opt">최대 2개</small>
            </span>
            <div className="nm-chips" role="group" aria-label="이름 분위기">
              {FEELS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`nm-chip${counts[f.key] ? '' : ' empty'}`}
                  aria-pressed={cond.feels.includes(f.key)}
                  title={f.desc}
                  onClick={() => toggleFeel(f.key)}
                >
                  <b>{f.label}</b>
                  <small>{counts[f.key] ? f.ex : '해당 이름 없음'}</small>
                </button>
              ))}
            </div>
            <small className="mod-note">
              {cond.feels.length
                ? cond.feels.map((k) => `${FEELS.find((f) => f.key === k)!.label}: ${FEELS.find((f) => f.key === k)!.desc}`).join(' / ')
                : '이름의 끝소리(받침)와 자음으로 나눈 6가지예요 · 모든 이름은 이 중 딱 하나에 속해요 · 고르지 않으면 전체에서 찾아요'}
            </small>
            {zero && <small className="nm-err">조건에 맞는 이름이 없어요 · 분위기나 글자 조건을 바꿔 보세요</small>}
          </div>
          <div className="mod-row">
            <label className="mod-field">
              <span>첫 글자</span>
              <input className="mod-input" value={cond.first} maxLength={1} placeholder="예: 서" onChange={(e) => setCond({ ...cond, first: oneHangul(e.target.value) })} />
            </label>
            <label className="mod-field">
              <span>끝 글자</span>
              <input className="mod-input" value={cond.last} maxLength={1} placeholder="예: 윤" onChange={(e) => setCond({ ...cond, last: oneHangul(e.target.value) })} />
            </label>
          </div>
          <label className="mod-field">
            <span>흔한 정도</span>
            <select className="mod-input" value={cond.style} onChange={(e) => setCond({ ...cond, style: e.target.value as Cond['style'] })}>
              {STYLES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <small className="mod-note">
            인기 이름 위주: 많이 쓰는 이름 · 너무 흔하지 않게: 가장 흔한 이름은 빼고 새 이름을 섞음 · 새로운 이름 위주: 흔하지 않은 이름만 · 고려 안 함: 모든 이름을 점수로만 비교
          </small>
        </details>

        <button type="button" className="btn btn-primary mt-4" disabled={busy} onClick={submit}>
          {busy ? '계산 중이에요…' : '이름 추천 받기'}
        </button>
        <SajuBox b={b} />
      </section>

      <div id="nm-rec-results" style={{ scrollMarginTop: 72 }} />
      {pool && (
        <section className="nm-results">
          <div className="nm-sechead">
            <span className="nm-cap">Name Report</span>
            <h3>사주 맞춤 추천 이름</h3>
            <button type="button" className="btn btn-secondary btn-sm nm-reset" onClick={resetForm}>
              <RotateCw size={15} aria-hidden="true" /> 초기화
            </button>
            {pool.length > 0 && (
              <p>
                {showAll ? `전체 후보 ${pool.length}개 · ${from + 1}~${from + list.length}위` : `점수 상위 ${view.length}개만 골랐어요 · ${from + 1}~${from + list.length}위`}
                {note}
              </p>
            )}
          </div>
          {!pool.length && (
            <p className="mod-note">
              조건에 맞는 이름이 없어요.{note ? ` (${note.replace(/^ · /, '')})` : ''} 원하는 이름 조건이나 항렬자를 바꿔 보세요.
            </p>
          )}
          {pool.length > 0 && hintMode && (
            <p className="nm-savehint" data-mode={hintMode}>
              <span aria-hidden="true">{hintMode === 'saved' ? '♥' : '♡'}</span>
              {hintMode === 'saved' ? (
                <span>
                  저장한 이름 <b>{savedCount}개</b> ·{' '}
                  <button type="button" className="nm-linkbtn" onClick={goSaved}>
                    저장한 이름 보기 ›
                  </button>
                </span>
              ) : (
                <span>
                  마음에 드는 이름은 <b>저장</b>해 두세요
                </span>
              )}
              <button type="button" aria-label="안내 닫기" onClick={closeHint}>
                ✕
              </button>
            </p>
          )}
          {list.map((x, k) => (
            <NameCard key={x.hangul + x.given.map((g2) => g2.ch).join('')} item={x} rank={from + k + 1} sur={surname!} sj={sj} {...act.props(surname!, x, sj, 'rec')} />
          ))}
          {pool.length > 0 && last && (
            <div className="nm-endcard">
              <span className="nm-seal" aria-hidden="true">
                藏
              </span>
              <div>
                <b>{showAll ? `후보 ${pool.length}개를 모두 봤어요` : `상위 ${Math.min(TOP, pool.length)}개를 모두 봤어요`}</b>
                <p>
                  {savedCount
                    ? `저장한 이름이 ${savedCount}개 있어요. 저장 탭에서 모아 보고 공유할 수 있어요.`
                    : '마음에 든 이름에 ♡ 저장을 눌러 두면 여기에 모여요'}
                </p>
                <div className="nm-ec-act">
                  {savedCount > 0 && (
                    <button type="button" className="nm-act" onClick={goSaved}>
                      저장한 이름 보기 ›
                    </button>
                  )}
                  {!showAll && pool.length > TOP && (
                    <button
                      type="button"
                      className="nm-link"
                      onClick={() => {
                        setShowAll(true);
                        go(TOP / PAGE);
                      }}
                    >
                      점수가 조금 낮은 후보 {pool.length - TOP}개 더 보기
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          <Pager cur={cur} pages={pages} go={go} />
          {!last && (
            <button type="button" className="btn btn-secondary mt-3" onClick={() => go(cur + 1)}>
              다음 5개 ›
            </button>
          )}
        </section>
      )}
    </>
  );
}
