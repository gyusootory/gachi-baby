import { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCw, Star } from 'lucide-react';
import { useApp } from '../lib/store';
import { useToast } from '../lib/toast';
import { track } from '../lib/analytics';
import { todayISO } from '../lib/date';
import { formatDate } from '../lib/format';
import { DateSelect } from '../components/DateSelect';
import { NAMES } from '../lib/naming/names';
import { Naming as N, extReady, loadCore, loadExt, type Ranked, type Saju, type Surname } from '../lib/naming';
import '../styles/modules.css';

/**
 * 아기 작명 — 가치작명소 엔진(사주·자원오행·81수리·발음오행)을 앱 안에서 돌린다.
 * 아이 프로필(성별·생일)은 읽기만 하고, 입력값·저장한 이름은 이 기기에만 둔다.
 */
const INPUT_KEY = 'gachi-baby:naming';
const FAV_KEY = 'gachi-baby:naming-fav';
const TOP = 20;
const PAGE = 5;

type G = 'M' | 'F';
interface Fav {
  id: string;
  sur: string;
  hangul: string;
  hanja: string;
  total: number;
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 저장 공간이 없어도 계산은 된다 */
  }
}

function scrollToResults() {
  requestAnimationFrame(() =>
    document.getElementById('mod-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  );
}

type Load = 'loading' | 'ready' | 'error';

export default function Naming() {
  const { child } = useApp();
  const toast = useToast();
  const today = todayISO();

  const [load, setLoad] = useState<Load>('loading');
  const [surnames, setSurnames] = useState<Surname[]>([]);
  const fetchCore = useCallback(() => {
    setLoad('loading');
    loadCore()
      .then((s) => {
        setSurnames(s);
        setLoad('ready');
      })
      .catch(() => setLoad('error'));
  }, []);
  useEffect(fetchCore, [fetchCore]);

  const saved = readJSON<{ sur?: string; time?: string }>(INPUT_KEY, {});
  const [sur, setSur] = useState(saved.sur || '김|金');
  const [gender, setGender] = useState<G>(child?.gender === 'girl' ? 'F' : 'M');
  const born = Boolean(child && child.birthDate <= today);
  const [bdate, setBdate] = useState(child?.birthDate ?? '');
  const [time, setTime] = useState(saved.time || '');
  const [useSaju, setUseSaju] = useState(true);
  const [mode, setMode] = useState<'rec' | 'find'>('rec');
  const [want, setWant] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [list, setList] = useState<(Ranked & { hangul: string })[]>([]);
  const [shown, setShown] = useState(PAGE);
  const [favs, setFavs] = useState<Fav[]>(() => readJSON<Fav[]>(FAV_KEY, []));

  useEffect(() => writeJSON(INPUT_KEY, { sur, time }), [sur, time]);

  const surname = useMemo(() => {
    const [ko, hz] = sur.split('|');
    return surnames.find((s) => s.ko === ko && s.hanja === hz) ?? null;
  }, [sur, surnames]);

  const saju = useMemo<Saju | null>(() => {
    if (!useSaju || load !== 'ready' || !/^\d{4}-\d{2}-\d{2}$/.test(bdate)) return null;
    const [y, m, d] = bdate.split('-').map(Number);
    const t = /^(\d{1,2}):(\d{2})$/.exec(time);
    return N.saju({ y, m, d, hour: t ? Number(t[1]) : null, minute: t ? Number(t[2]) : null, correct: true });
  }, [useSaju, load, bdate, time]);

  const recommend = () => {
    if (!surname) return setMsg('성씨를 골라 주세요.');
    setBusy(true);
    setMsg('');
    // 수천 개 조합을 계산하므로 화면이 먼저 '계산 중'을 그린 뒤 시작
    setTimeout(() => {
      const pop = NAMES[gender].filter((n) => n.length === 2);
      let pool = pop
        .map((n) => {
          const r = N.rankHanja(surname, n.split(''), saju, null, true);
          return r.length ? { hangul: n, ...r[0] } : null;
        })
        .filter((x): x is Ranked & { hangul: string } => x !== null)
        .sort((a, b) => b.ev.total - a.ev.total);
      // 다양하게: 같은 첫 글자는 앞쪽에 2개까지만 (원본 가치작명소와 같은 규칙)
      const cnt: Record<string, number> = {};
      const front: typeof pool = [];
      const back: typeof pool = [];
      pool.forEach((x) => ((cnt[x.hangul[0]] = (cnt[x.hangul[0]] || 0) + 1) <= 2 ? front : back).push(x));
      pool = front.concat(back).slice(0, TOP);
      setList(pool);
      setShown(PAGE);
      setBusy(false);
      if (!pool.length) setMsg('추천할 이름을 찾지 못했어요.');
      track('module_use', { name: 'naming', mode: 'rec' });
      scrollToResults();
    }, 30);
  };

  const find = async () => {
    const raw = want.replace(/\s/g, '');
    if (!/^[가-힣]{1,2}$/.test(raw)) return setMsg('이름(성 제외)을 한글 1~2자로 입력해 주세요. 예: 서윤');
    if (!surname) return setMsg('성씨를 골라 주세요.');
    setBusy(true);
    setMsg('');
    const syl = raw.split('');
    let ext = false;
    if (syl.some((s) => !N.candidates(s).length)) {
      try {
        await loadExt();
        ext = true;
      } catch {
        setBusy(false);
        return setMsg('한자 사전을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.');
      }
    } else ext = extReady();
    const missing = syl.filter((s) => !N.candidates(s, ext).length);
    if (missing.length) {
      setBusy(false);
      setList([]);
      return setMsg(`‘${missing[0]}’ 소리의 인명용 한자를 찾지 못했어요.`);
    }
    const r = N.rankHanja(surname, syl, saju, null, false, ext).map((x) => ({ hangul: raw, ...x }));
    setList(r);
    setShown(6);
    setBusy(false);
    track('module_use', { name: 'naming', mode: 'find' });
    scrollToResults();
  };

  const favId = (x: Ranked & { hangul: string }) => `${sur}|${x.hangul}|${x.given.map((g) => g.ch).join('')}`;
  const toggleFav = (x: Ranked & { hangul: string }) => {
    const id = favId(x);
    setFavs((prev) => {
      const has = prev.some((f) => f.id === id);
      const next = has
        ? prev.filter((f) => f.id !== id)
        : [{ id, sur: sur.split('|')[0], hangul: x.hangul, hanja: x.given.map((g) => g.ch).join(''), total: x.ev.total }, ...prev].slice(0, 50);
      writeJSON(FAV_KEY, next);
      toast(has ? '저장을 해제했어요' : '이름을 저장했어요');
      return next;
    });
  };

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">가치 패밀리 · 성명학 계산</p>
          <h1>아기 작명</h1>
        </div>
      </header>
      <main className="page" style={{ paddingTop: 0 }}>
        {load === 'loading' && (
          <div role="status" aria-live="polite">
            <div className="mod-skel" style={{ height: 120 }} />
            <p className="mod-note" style={{ textAlign: 'center' }}>
              한자 사전을 불러오는 중이에요
            </p>
          </div>
        )}
        {load === 'error' && (
          <div className="mod-empty" role="alert">
            <p>한자 사전을 불러오지 못했어요.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={fetchCore}>
              <RotateCw size={15} /> 다시 시도
            </button>
          </div>
        )}

        {load === 'ready' && (
          <>
            <div className="mod-tabs" role="group" aria-label="작명 방식">
              <button type="button" className="mod-tab" aria-pressed={mode === 'rec'} onClick={() => (setMode('rec'), setList([]), setMsg(''))}>
                이름 추천
              </button>
              <button type="button" className="mod-tab" aria-pressed={mode === 'find'} onClick={() => (setMode('find'), setList([]), setMsg(''))}>
                이름 풀이
              </button>
            </div>

            <section className="mod-card">
              <h3>01 아이 정보</h3>
              {child && (
                <p className="mod-note" style={{ marginTop: 0 }}>
                  {child.nickname || '우리 아이'} 프로필에서 불러왔어요
                  {child.birthDate ? ` · ${born ? '생일' : '출생예정일'} ${formatDate(child.birthDate)}` : ''}
                </p>
              )}
              <div className="mod-row">
                <label className="mod-field">
                  <span>성씨</span>
                  <select className="mod-input" value={sur} onChange={(e) => setSur(e.target.value)}>
                    {surnames.map((s) => (
                      <option key={`${s.ko}|${s.hanja}`} value={`${s.ko}|${s.hanja}`}>
                        {s.ko} ({s.hanja})
                      </option>
                    ))}
                  </select>
                </label>
                <div className="mod-field">
                  <span>성별</span>
                  <div className="segmented">
                    <button type="button" aria-pressed={gender === 'M'} onClick={() => setGender('M')}>
                      남아
                    </button>
                    <button type="button" aria-pressed={gender === 'F'} onClick={() => setGender('F')}>
                      여아
                    </button>
                  </div>
                </div>
              </div>
              <label className="mod-field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={useSaju} onChange={(e) => setUseSaju(e.target.checked)} />
                <span style={{ margin: 0 }}>사주(생년월일시)로 부족한 오행 보완</span>
              </label>
              {useSaju && (
                <>
                  <div className="mod-field">
                    <span>{born ? '생년월일(양력)' : '생년월일(양력 · 아직이면 예정일)'}</span>
                    <DateSelect value={bdate} onChange={setBdate} minYear={new Date().getFullYear() - 8} maxYear={new Date().getFullYear() + 1} />
                  </div>
                  <label className="mod-field">
                    <span>태어난 시각 (모르면 비워 두기)</span>
                    <input className="mod-input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                  </label>
                  {saju && <SajuLine sj={saju} />}
                </>
              )}
            </section>

            {mode === 'find' && (
              <section className="mod-card">
                <h3>02 생각해 둔 이름</h3>
                <label className="mod-field">
                  <span>이름(성 제외, 한글 1~2자)</span>
                  <input
                    className="mod-input"
                    value={want}
                    maxLength={4}
                    placeholder="예: 서윤"
                    onChange={(e) => setWant(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && find()}
                  />
                </label>
              </section>
            )}

            {msg && (
              <p className="mod-note mod-warn" role="alert">
                {msg}
              </p>
            )}
            <button type="button" className="btn btn-primary mt-4" disabled={busy} onClick={mode === 'rec' ? recommend : find}>
              {busy ? '계산 중이에요…' : mode === 'rec' ? '좋은 이름 추천받기' : '한자 조합 찾기'}
            </button>

            <div id="mod-results" style={{ scrollMarginTop: 72 }} />
            {list.length > 0 && (
              <section className="mod-card">
                <h3>
                  {mode === 'rec' ? `점수 상위 ${list.length}개` : `${surname?.ko}${list[0].hangul} · 한자 조합 ${list.length.toLocaleString('ko-KR')}개`}
                  {saju ? ' (사주 반영)' : ''}
                </h3>
                <ol className="mod-list">
                  {list.slice(0, shown).map((x, i) => (
                    <NameCard key={favId(x)} x={x} rank={i + 1} surname={surname!} fav={favs.some((f) => f.id === favId(x))} onFav={() => toggleFav(x)} />
                  ))}
                </ol>
                {shown < list.length && (
                  <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => setShown((n) => n + PAGE)}>
                    더 보기
                  </button>
                )}
              </section>
            )}

            {favs.length > 0 && (
              <section className="mod-card">
                <h3>저장한 이름 {favs.length}</h3>
                <ul className="mod-list">
                  {favs.map((f) => (
                    <li key={f.id} className="mod-item mod-item-head">
                      <div>
                        <div className="mod-item-title">
                          {f.sur}
                          {f.hangul} <span className="name-hanja">{f.hanja}</span>
                        </div>
                        <div className="mod-item-sub num">{f.total}점</div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`${f.sur}${f.hangul} 저장 해제`}
                        onClick={() =>
                          setFavs((prev) => {
                            const next = prev.filter((p) => p.id !== f.id);
                            writeJSON(FAV_KEY, next);
                            return next;
                          })
                        }
                      >
                        <Star size={18} fill="currentColor" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="mod-note mt-4">
              81수리·음양·발음오행·삼원오행·자원오행을 계산한 참고용 점수예요. 유파마다 판단이 다를 수 있어요. 출생신고 전 대법원 인명용 한자인지 꼭 확인해 주세요.
            </p>
          </>
        )}
      </main>
    </>
  );
}

function SajuLine({ sj }: { sj: Saju }) {
  return (
    <div className="mod-note" style={{ marginTop: 4 }}>
      <b>사주</b> {sj.pillars.map((p) => p.stem + p.branch).join(' ')}
      {!sj.hourKnown ? ' (시주 모름)' : ''} · {sj.animal}띠 · 일간 {sj.dayMaster.stem}({N.EL_KO[sj.dayMaster.el]})
      <br />
      <b>보완하면 좋은 오행</b> {sj.need.map((e) => `${e}(${N.EL_KO[e]})`).join(' · ') || '—'}
      {sj.jieqiDay ? ' · 절기가 바뀌는 날이라 시각을 넣으면 더 정확해요' : ''}
    </div>
  );
}

function NameCard({
  x,
  rank,
  surname,
  fav,
  onFav,
}: {
  x: Ranked & { hangul: string };
  rank: number;
  surname: Surname;
  fav: boolean;
  onFav: () => void;
}) {
  const ev = x.ev;
  return (
    <li className="mod-item">
      <div className="mod-item-head">
        <div>
          <div className="mod-item-title">
            {rank}. {surname.ko}
            {x.hangul} <span className="name-hanja">{surname.hanja + x.given.map((g) => g.ch).join('')}</span>
          </div>
          <div className="mod-item-sub">
            {x.given.map((g) => `${g.ch} ${g.hun} ${g.eum}(${g.strokes}획·${N.EL_KO[g.el]})`).join(' / ')}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="mod-score">
            {ev.total}
            <small>점</small>
          </div>
          <span className="mod-pill">{ev.grade}</span>
        </div>
      </div>
      <p className="mod-item-sub">{x.given.map((g) => g.mean).join(' · ')}</p>
      <p className="mod-item-sub num">
        수리 {ev.gyeok.map((g) => `${g.key} ${g.num}(${N.GRADE_KO[g.grade]})`).join(' · ')}
      </p>
      {ev.warn.length > 0 && <p className="mod-item-sub mod-warn">{ev.warn.join(' · ')}</p>}
      <div className="mod-actions">
        <button type="button" className="btn btn-ghost btn-sm" aria-pressed={fav} onClick={onFav}>
          <Star size={15} fill={fav ? 'currentColor' : 'none'} /> {fav ? '저장됨' : '저장'}
        </button>
      </div>
    </li>
  );
}
