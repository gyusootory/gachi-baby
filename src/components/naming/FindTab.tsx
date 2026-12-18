import { fromNamingParent, toNamingParent, updateParent, useFamily } from '../../lib/familyProfile';
import { useMemo, useState } from 'react';
import { Naming as N, extReady, loadExt, type Surname } from '../../lib/naming';
import { famKey, familyFit, isErr, josa, readBirth, readParents, sajuOf, type BirthInput, type Item } from '../../lib/naming/logic';
import { track } from '../../lib/analytics';
import { NameCard } from './NameCard';
import { BirthFields, Check, ElTag, InfoToggle, ParentFields, SajuBox, SurnameField, type ParentInput } from './parts';
import type { CardActions } from './actions';
import { ReportLink } from './NamingExtras';

const yearNow = new Date().getFullYear();

export function FindTab({
  surnames,
  sur,
  setSur,
  initBirth,
  act,
  toast,
}: {
  surnames: Surname[];
  sur: string;
  setSur: (v: string) => void;
  initBirth: BirthInput;
  act: CardActions;
  toast: (m: string) => void;
}) {
  const [want, setWant] = useState('');
  const [useSaju, setUseSaju] = useState(false);
  const [birth, setBirth] = useState<BirthInput>(initBirth);
  const [useExt, setUseExt] = useState(false);
  const [useParent, setUseParent] = useState(false);
  // 부모 정보는 가족 정보(설정·길일찾기와 같은 곳)에서 읽고 쓴다
  const fam = useFamily();
  const dad = toNamingParent(fam.dad);
  const mom = toNamingParent(fam.mom);
  const setDad = (p: ParentInput) => updateParent('dad', fromNamingParent(p));
  const setMom = (p: ParentInput) => updateParent('mom', fromNamingParent(p));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [parentErr, setParentErr] = useState('');
  const [res, setRes] = useState<{ list: Item[]; meta: string; syl: string[]; ext: boolean; sj: ReturnType<typeof sajuOf> } | null>(null);
  const [shown, setShown] = useState(6);

  const surname = surnames.find((s) => `${s.ko}|${s.hanja}` === sur) ?? null;
  const b = useMemo(() => (useSaju ? readBirth(birth) : null), [useSaju, birth]);

  const submit = async () => {
    const raw = want.replace(/\s/g, '');
    setErr('');
    if (!surname) return setErr('성씨를 선택해 주세요.');
    if (!/^[가-힣]{1,2}$/.test(raw)) return setErr('이름(성 제외)을 한글 1~2자로 입력해 주세요. 예: 서윤');
    const sko = surname.ko;
    if (raw.length === 2 && raw[0] === sko && !N.candidates(raw[0]).length)
      return setErr(`성씨 ‘${sko}’${josa(sko, '은', '는').slice(sko.length)} 빼고 이름만 입력해 주세요. 예: ${sko}서윤 → 서윤`);
    if (useSaju && !birth.date) return setErr('생년월일을 넣어 주세요 (사주 반영을 끄면 생년월일 없이 찾을 수 있어요)');
    if (useSaju && isErr(b)) return setErr(b.error);
    const par = readParents(useParent, dad, mom);
    setParentErr(par.error);
    if (par.error) return toast('부모 생년월일을 확인해 주세요');
    setBusy(true);
    if (!extReady()) {
      try {
        await loadExt();
      } catch {
        setBusy(false);
        return setErr('한자 사전을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.');
      }
    }
    const syl = raw.split('');
    // 인명용 전체: 직접 켰거나, 엄선 한자에 없는 소리라 자동으로 넓힌 경우
    const autoExt = !useExt && syl.some((s) => !N.candidates(s).length && N.candidates(s, true).length);
    const ext = useExt || autoExt;
    const missing = syl.filter((s) => !N.candidates(s, ext).length);
    const sj = useSaju ? sajuOf(b) : null;
    if (missing.length) {
      setBusy(false);
      setRes({ list: [], meta: '', syl, ext, sj });
      return setErr(`‘${missing.join(', ')}’ 음의 이름용 한자가 데이터에 없어 한자 조합을 만들 수 없습니다.`);
    }
    const list: Item[] = N.rankHanja(surname, syl, sj, null, false, ext).map((x) => ({ hangul: raw, ...x }));
    if (par.parents.length) {
      list.forEach((x) => (x.fam = familyFit(x.ev.gEls, par.parents)));
      list.sort((a, c) => famKey(c) - famKey(a));
    }
    const meta =
      `${surname.ko}${raw} · 가능한 한자 조합 ${list.length.toLocaleString('ko-KR')}개를 점수순으로 정렬했습니다${sj ? ' (사주 반영)' : ' (사주 미반영)'}${ext ? ' · 인명용 한자 전체에서 찾음' : ''}${par.parents.length ? ' · 부모 사주 함께 고려' : ''}.` +
      (autoExt ? ' 엄선 한자에 없는 소리라 인명용 전체로 넓혀서 찾았어요.' : '');
    setRes({ list, meta, syl, ext, sj });
    setShown(6);
    setBusy(false);
    track('module_use', { name: 'naming', mode: 'find' });
    requestAnimationFrame(() => document.getElementById('nm-find-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <>
      <div className="nm-intro">
        <span className="nm-intro-ic" aria-hidden="true">
          字
        </span>
        <div>
          <h2>
            원하는 이름에 맞는 <b>한자를 찾아</b> 드려요
          </h2>
          <p>한글 이름을 넣으면 어울리는 한자 조합을 점수순으로 보여 드려요</p>
        </div>
      </div>
      <section className="mod-card nm-form">
        <div className="mod-row">
          <SurnameField id="nm-f-sur" surnames={surnames} value={sur} onChange={setSur} />
          <label className="mod-field">
            <span>
              이름 (성 제외) <em className="nm-req">필수</em>
            </span>
            <input className="mod-input" value={want} maxLength={2} placeholder="예: 서윤" onChange={(e) => setWant(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
          </label>
        </div>
        <Check checked={useSaju} onChange={setUseSaju}>
          생년월일시(사주)도 반영하기 <small className="nm-opt">선택</small>
        </Check>
        {useSaju && (
          <div className="nm-subbox">
            <BirthFields value={birth} onChange={setBirth} minYear={yearNow - 8} maxYear={yearNow + 1} />
          </div>
        )}
        <ParentFields on={useParent} onToggle={setUseParent} dad={dad} mom={mom} setDad={setDad} setMom={setMom} err={parentErr} />
        <div className="nm-info-row">
          <Check checked={useExt} onChange={setUseExt}>
            인명용 한자 전체에서 찾기 <small className="nm-opt">약 9,000자</small>
          </Check>
          <InfoToggle label="인명용 한자 전체에서 찾기가 무엇인지 보기">
            <b>인명용 한자 전체에서 찾기란?</b>
            <p>
              평소 이름에 많이 쓰고 뜻이 좋은 <b>엄선 한자 약 570자</b>로 조합을 만들어요. 이걸 켜면 대법원이 이름에 쓸 수 있도록 정한 <b>인명용 한자 전체(약 9,000자)</b>까지 넓혀서 찾아요.
            </p>
            <p className="nm-ex">
              예) ‘희’ 엄선 한자 8자 → 인명용 전체 <b>35자</b>
              <br />
              엄선 한자에 없는 소리(예: ‘교’)는 켜지 않아도 자동으로 넓혀서 찾아요.
            </p>
            <p className="nm-tip">✓ 원하는 한자가 목록에 없을 때 켜 보세요. 넓혀서 찾은 한자는 ‘사전 뜻’으로 표시되고, 뜻이 이름에 어울리는지 한 번 더 확인하시는 게 좋아요.</p>
          </InfoToggle>
        </div>
        {err && (
          <p className="nm-err" role="alert">
            {err}
          </p>
        )}
        <button type="button" className="btn btn-primary mt-4" disabled={busy} onClick={submit}>
          {busy ? '한자 불러오는 중…' : '한자 추천 받기'}
        </button>
        {useSaju && <SajuBox b={b} />}
      </section>

      <div id="nm-find-results" style={{ scrollMarginTop: 72 }} />
      {res && res.list.length > 0 && surname && (
        <section className="nm-results">
          <div className="nm-sechead">
            <span className="nm-cap">Hanja</span>
            <h3>추천 한자 조합</h3>
            <p>{res.meta}</p>
          </div>
          {res.list.slice(0, shown).map((x, k) => (
            <NameCard key={x.given.map((g) => g.ch).join('')} item={x} rank={k + 1} sur={surname} sj={res.sj} {...act.props(surname, x, res.sj, 'find')} />
          ))}
          {shown < res.list.length && (
            <button type="button" className="btn btn-secondary mt-3" onClick={() => setShown((n) => n + 6)}>
              조합 6개 더 보기
            </button>
          )}
        </section>
      )}
      {res && (
        <div className="nm-candwrap">
          {res.syl.map((s) => {
            const all = N.candidates(s, res.ext);
            const base = all.filter((h) => !h.ext);
            const more = all.filter((h) => h.ext);
            return (
              <div key={s} className="nm-cand">
                <h4>
                  ‘{s}’ 후보 한자{' '}
                  <span className="nm-muted">
                    {base.length}자{more.length ? ` + 인명용 ${more.length}자` : ''}
                  </span>
                </h4>
                <ul>
                  {base.concat(more.slice(0, 40)).map((h) => (
                    <li key={h.ch}>
                      <ElTag e={h.el} />
                      <b>{h.ch}</b> {h.hun} {h.eum} <span className="num">{h.strokes}획</span>
                      <small>{h.ext ? '사전 뜻' : h.mean}</small>
                    </li>
                  ))}
                  {!all.length && (
                    <li className="nm-muted">
                      데이터에 없는 음입니다 · <ReportLink eum={s} where="find" />
                    </li>
                  )}
                  {more.length > 40 && <li className="nm-muted">외 {more.length - 40}자 (위 결과에는 모두 반영)</li>}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
