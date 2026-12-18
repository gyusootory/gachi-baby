import { useEffect, useMemo, useState } from 'react';
import { Naming as N, extReady, loadExt, type Evaluation, type Given, type Surname } from '../../lib/naming';
import { isErr, josa, makePool, readBirth, sajuOf, type BirthInput, type Gender } from '../../lib/naming/logic';
import { track } from '../../lib/analytics';
import { NameCard } from './NameCard';
import { BirthFields, HanjaPick, SajuBox, SurnameField, emptyBirth } from './parts';
import { ReportLink } from './NamingExtras';
import type { CardActions } from './actions';

const yearNow = new Date().getFullYear();
const r1 = (v: number) => Math.round(v * 10) / 10;

interface NameIn {
  raw: string;
  hz: string[];
}
const readGiven = (n: NameIn): { given: Given[] } | { none: true } | null => {
  const raw = n.raw.replace(/\s/g, '');
  if (!/^[가-힣]{1,2}$/.test(raw)) return null;
  if (n.hz.slice(0, raw.length).some((x) => x === '__none')) return { none: true };
  const given = raw.split('').map((s, k) => {
    const h = N.candidates(s, true).find((x) => x.ch === n.hz[k]);
    return h ? { ...h, ko: s } : null;
  });
  return given.every(Boolean) ? { given: given as Given[] } : null;
};

function NameInput({ label, value, onChange, req, extOn }: { label: string; value: NameIn; onChange: (v: NameIn) => void; req: boolean; extOn: boolean }) {
  const raw = value.raw.replace(/\s/g, '');
  const ok = /^[가-힣]{1,2}$/.test(raw);
  return (
    <>
      <label className="mod-field">
        <span>
          {label} {req ? <em className="nm-req">필수</em> : <small className="nm-opt">선택 · 비교용</small>}
        </span>
        <input className="mod-input" value={value.raw} maxLength={2} placeholder={req ? '예: 영수' : '예: 서준'} onChange={(e) => onChange({ raw: e.target.value, hz: [] })} />
      </label>
      {ok && (
        <div className="mod-row">
          {raw.split('').map((s, k) => (
            <HanjaPick
              key={`${raw}${k}`}
              syl={s}
              extOn={extOn}
              value={value.hz[k] || ''}
              onChange={(v) => {
                const hz = [...value.hz];
                hz[k] = v;
                onChange({ ...value, hz });
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

export function MineTab({
  surnames,
  sur,
  setSur,
  act,
  goRec,
}: {
  surnames: Surname[];
  sur: string;
  setSur: (v: string) => void;
  act: CardActions;
  goRec: (gender: Gender | '', birth: BirthInput) => void;
}) {
  const [me, setMe] = useState<NameIn>({ raw: '', hz: [] });
  const [cand, setCand] = useState<NameIn>({ raw: '', hz: [] });
  const [birth, setBirth] = useState<BirthInput>(emptyBirth());
  const [gender, setGender] = useState<Gender | ''>('');
  const [err, setErr] = useState('');
  const [ext, setExt] = useState(extReady());
  const [out, setOut] = useState<null | {
    sur: Surname;
    meG: Given[];
    ev: Evaluation;
    cG: Given[] | null;
    cev: Evaluation | null;
    scores: number[];
    best: { hangul: string; ev: Evaluation } | null;
    sj: NonNullable<ReturnType<typeof sajuOf>>;
  }>(null);

  // 이름 비교는 '목록에 없는' 한자가 많아 인명용 전체 사전을 미리 받아 둔다
  useEffect(() => {
    if (ext) return;
    loadExt()
      .then(() => setExt(true))
      .catch(() => {});
  }, [ext]);

  const b = useMemo(() => readBirth(birth), [birth]);
  const surname = surnames.find((s) => `${s.ko}|${s.hanja}` === sur) ?? null;

  const submit = () => {
    setErr('');
    if (!surname) return setErr('성씨를 선택해 주세요.');
    const m = readGiven(me);
    if (!m) return setErr('지금 이름(성 제외)을 한글 1~2자로 넣고, 글자마다 한자를 골라 주세요.');
    const noneMsg = (who: string) => `${who}의 한자 중 아직 데이터에 없는 글자가 있어 점수를 계산할 수 없어요. 비슷한 뜻의 한자를 고르거나 다른 글자로 확인해 보세요.`;
    if ('none' in m) return setErr(noneMsg('지금 이름'));
    const c = cand.raw.trim() ? readGiven(cand) : null;
    if (cand.raw.trim() && !c) return setErr('개명할 이름도 글자마다 한자를 골라 주세요.');
    if (c && 'none' in c) return setErr(noneMsg('비교할 이름'));
    if (!birth.date) return setErr('생년월일을 넣어 주세요.');
    if (isErr(b) || !b) return setErr(isErr(b) ? b.error : '생년월일을 확인해 주세요.');
    const sj = b;
    const ev = N.evaluate(surname, m.given, sj);
    const cev = c ? N.evaluate(surname, c.given, sj) : null;
    const pool = makePool(surname, gender, sj);
    setOut({
      sur: surname,
      meG: m.given,
      ev,
      cG: c ? c.given : null,
      cev,
      scores: pool.map((x) => x.ev.total),
      best: pool[0] ? { hangul: pool[0].hangul, ev: pool[0].ev } : null,
      sj,
    });
    track('module_use', { name: 'naming', mode: 'mine' });
    requestAnimationFrame(() => document.getElementById('nm-mine-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <>
      <div className="nm-intro">
        <span className="nm-intro-ic" aria-hidden="true">
          比
        </span>
        <div>
          <h2>
            내 이름을 풀어 보고 <b>개명할 이름과 비교</b>해요
          </h2>
          <p>지금 이름의 점수를 확인하고, 생각해 둔 이름과 나란히 비교해요</p>
        </div>
      </div>
      <section className="mod-card nm-form">
        <SurnameField id="nm-m-sur" surnames={surnames} value={sur} onChange={setSur} />
        <NameInput label="지금 이름 (성 제외)" value={me} onChange={setMe} req extOn={ext} />
        <BirthFields value={birth} onChange={setBirth} minYear={1920} maxYear={yearNow + 1} />
        <label className="mod-field">
          <span>
            성별 <small className="nm-opt">개명 후보 볼 때 사용</small>
          </span>
          <select className="mod-input" value={gender} onChange={(e) => setGender(e.target.value as Gender | '')}>
            <option value="">선택 안 함</option>
            <option value="M">남자</option>
            <option value="F">여자</option>
          </select>
        </label>
        <div className="nm-subbox">
          <NameInput label="개명할 이름 (성 제외)" value={cand} onChange={setCand} req={false} extOn={ext} />
        </div>
        {err && (
          <p className="nm-err" role="alert">
            {err}
            {err.includes('데이터에 없는 글자') && (
              <>
                {' '}
                <ReportLink where="compare" />
              </>
            )}
          </p>
        )}
        <button type="button" className="btn btn-primary mt-4" onClick={submit}>
          이름 풀이 · 비교하기
        </button>
        <SajuBox b={b} />
      </section>

      <div id="nm-mine-results" style={{ scrollMarginTop: 72 }} />
      {out && <MineResult out={out} act={act} onRename={() => goRec(gender, birth)} />}
    </>
  );
}

function MineResult({
  out,
  act,
  onRename,
}: {
  out: {
    sur: Surname;
    meG: Given[];
    ev: Evaluation;
    cG: Given[] | null;
    cev: Evaluation | null;
    scores: number[];
    best: { hangul: string; ev: Evaluation } | null;
    sj: NonNullable<ReturnType<typeof sajuOf>>;
  };
  act: CardActions;
  onRename: () => void;
}) {
  const { sur, meG, ev, cG, cev, scores, best, sj } = out;
  const rankOf = (v: number) => {
    const better = scores.filter((x) => x > v).length;
    const total = scores.length + 1;
    const pos = better + 1;
    const top = Math.ceil((pos / total) * 100);
    return { pos, txt: better === 0 ? '가장 높은 수준' : `${total}개 중 ${pos}번째 (${top <= 50 ? '상위 ' + top : '하위 ' + Math.max(1, 100 - top + 1)}%)` };
  };
  const top5 = scores.slice(0, 5);
  const avg5 = top5.length ? top5.reduce((a, c) => a + c, 0) / top5.length : 0;
  const meName = sur.ko + meG.map((g) => g.ko).join('');
  const cName = cG ? sur.ko + cG.map((g) => g.ko).join('') : '';
  const summary = (e: Evaluation) => {
    const badG = e.gyeok.filter((g) => g.grade === 0);
    const goodG = e.gyeok.filter((g) => g.grade === 2).length;
    const needHit = e.gEls.filter((x) => sj.need.includes(x));
    const avoidHit = e.gEls.filter((x) => sj.avoid.includes(x));
    const S = (cls: string, mk: string, txt: string) => ({ cls, mk, txt });
    return [
      badG.length
        ? S('no', '✕', `81수리 4격 중 흉수 ${badG.length}개 (${badG.map((g) => g.key + ' ' + g.num + '수').join(', ')})`)
        : S('ok', '✓', `81수리 4격이 모두 길수·반길수예요 (길 ${goodG}개)`),
      needHit.length
        ? S('ok', '✓', `사주에 필요한 ${[...new Set(needHit)].map((x) => x + '(' + N.EL_KO[x] + ')').join('·')} 기운을 이름 한자가 채워 줘요`)
        : S(
            avoidHit.length ? 'no' : 'mid',
            avoidHit.length ? '✕' : '△',
            `사주에 필요한 ${sj.need
              .slice(0, 2)
              .map((x) => x + '(' + N.EL_KO[x] + ')')
              .join('·')} 기운을 이름이 채우지 못해요${avoidHit.length ? ' · 많은 기운을 더 보태요' : ''}`
          ),
      S(e.soundRel.includes('상극') ? 'mid' : 'ok', e.soundRel.includes('상극') ? '△' : '✓', `발음오행 흐름: ${e.soundRel.join(' → ')}`),
      S(e.mixed ? 'ok' : 'no', e.mixed ? '✓' : '✕', e.mixed ? '획수 음양이 고루 섞여 조화로워요' : '획수 음양이 한쪽으로 치우쳐 있어요'),
    ];
  };
  const Sum = ({ e }: { e: Evaluation }) => (
    <ul className="nm-sumry">
      {summary(e).map((s, k) => (
        <li key={k}>
          <span className={`mk ${s.cls}`}>{s.mk}</span>
          <span>{s.txt}</span>
        </li>
      ))}
    </ul>
  );
  const inm = (gv: Given[]) => {
    const no = gv.filter((x) => x.inm === false);
    return no.length ? `⚠ ${no.map((x) => x.ch).join('')} 확인 필요` : '✓ 모두 인명용';
  };
  const diff = cev ? r1(cev.total - ev.total) : 0;
  const P = ['suri', 'ja', 'sound', 'yinyang', 'sam'] as const;
  const PK = ['81수리', '자원오행', '발음오행', '음양', '삼원오행'];
  const PM = [40, 25, 15, 10, 10];
  const row = (k: string, a: React.ReactNode, b: React.ReactNode, na: number, nb: number) => (
    <tr key={k}>
      <th>{k}</th>
      <td className={na > nb ? 'win' : ''}>{a}</td>
      <td className={nb > na ? 'win' : ''}>{b}</td>
    </tr>
  );
  const gcell = (e: Evaluation, k: number) => (
    <>
      {e.gyeok[k].num}수 <span className={`nm-gpill g${e.gyeok[k].grade}`}>{N.GRADE_KO[e.gyeok[k].grade]}</span>
    </>
  );
  return (
    <section className="nm-results">
      <div className="nm-sechead">
        <span className="nm-cap">Compare</span>
        <h3>이름 풀이 · 비교</h3>
        <p>
          {meName}
          {cev ? ' vs ' + cName : ''} · 사주 반영 · 참고용
        </p>
      </div>
      {cev && cG && (
        <div className="nm-cmp">
          <h4>지금 이름 vs 개명할 이름</h4>
          <p className="nm-lead">
            {diff > 0 ? (
              <>
                개명할 이름 <b>{josa(cName, '이', '가')}</b> <b>{diff}점 더 높아요.</b>
              </>
            ) : diff < 0 ? (
              <>
                지금 이름 <b>{josa(meName, '이', '가')}</b> <b>{-diff}점 더 높아요.</b>
              </>
            ) : (
              <>
                두 이름의 점수가 <b>같아요.</b>
              </>
            )}
          </p>
          <div className="nm-tw">
            <table className="nm-vs">
              <thead>
                <tr>
                  <th />
                  <th>
                    지금
                    <br />
                    <b>{meName}</b>
                    <br />
                    <span className="hzs">{sur.hanja + meG.map((x) => x.ch).join('')}</span>
                  </th>
                  <th>
                    개명 후보
                    <br />
                    <b>{cName}</b>
                    <br />
                    <span className="hzs">{sur.hanja + cG.map((x) => x.ch).join('')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {row(
                  '총점',
                  <>
                    <b className="big">{r1(ev.total)}</b> {ev.grade}
                  </>,
                  <>
                    <b className="big">{r1(cev.total)}</b> {cev.grade}
                  </>,
                  ev.total,
                  cev.total
                )}
                {P.map((k, n) => row(PK[n], `${ev.parts[k]}/${PM[n]}`, `${cev.parts[k]}/${PM[n]}`, ev.parts[k], cev.parts[k]))}
                {['원격', '형격', '이격', '정격'].map((k, n) => row(k, gcell(ev, n), gcell(cev, n), ev.gyeok[n].grade, cev.gyeok[n].grade))}
                {row('인명용 한자', inm(meG), inm(cG), meG.every((x) => x.inm !== false) ? 1 : 0, cG.every((x) => x.inm !== false) ? 1 : 0)}
                {row('같은 사주 후보 중', rankOf(ev.total).txt, rankOf(cev.total).txt, -rankOf(ev.total).pos, -rankOf(cev.total).pos)}
              </tbody>
            </table>
          </div>
          <div className="nm-vs2">
            <div>
              <h5>지금 이름</h5>
              <Sum e={ev} />
            </div>
            <div>
              <h5>개명할 이름</h5>
              <Sum e={cev} />
            </div>
          </div>
        </div>
      )}
      <h5 className="nm-sub-h">지금 이름 풀이</h5>
      <NameCard item={{ given: meG, ev }} sur={sur} sj={sj} cap="이름 풀이" {...act.props(sur, { given: meG, ev }, sj, 'mine')} />
      {cev && cG && (
        <>
          <h5 className="nm-sub-h">개명할 이름 풀이</h5>
          <NameCard item={{ given: cG, ev: cev }} sur={sur} sj={sj} cap="이름 풀이" {...act.props(sur, { given: cG, ev: cev }, sj, 'mine')} />
        </>
      )}
      <div className="nm-cmp">
        <h4>같은 사주의 이름 후보와 비교</h4>
        <p className="nm-lead">
          지금 이름은 같은 사주의 이름 후보까지 <b>{rankOf(ev.total).txt}</b>예요.
        </p>
        <ul className="nm-cbars">
          <li className="me">
            <span>지금 이름</span>
            <span className="tr">
              <i style={{ width: `${ev.total}%` }} />
            </span>
            <span className="v num">{r1(ev.total)}</span>
          </li>
          {cev && (
            <li className="cand">
              <span>개명할 이름</span>
              <span className="tr">
                <i style={{ width: `${cev.total}%` }} />
              </span>
              <span className="v num">{r1(cev.total)}</span>
            </li>
          )}
          <li>
            <span>후보 상위 5개 평균</span>
            <span className="tr">
              <i style={{ width: `${avg5}%` }} />
            </span>
            <span className="v num">{r1(avg5)}</span>
          </li>
          {best && (
            <li className="top">
              <span>최고 후보 {sur.ko + best.hangul}</span>
              <span className="tr">
                <i style={{ width: `${best.ev.total}%` }} />
              </span>
              <span className="v num">{r1(best.ev.total)}</span>
            </li>
          )}
        </ul>
        {!cev && <Sum e={ev} />}
        <button type="button" className="btn btn-secondary mt-3" onClick={onRename}>
          이 사주에 맞는 개명 후보 더 보기 ›
        </button>
        <p className="mod-note">
          ※ 참고용 점수예요. 이름에는 사주 외에도 가족의 바람과 살아온 시간이 담겨 있어요. 개명은 법원 허가 절차가 필요하니 충분히 고민한 뒤 결정하세요.
        </p>
      </div>
    </section>
  );
}
