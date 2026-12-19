import { useState } from 'react';
import { Naming as N, type El, type Evaluation, type Given, type Ranked, type SajuLite, type Surname } from '../../lib/naming';
import { GY_LIFE, meanOf, reading, type FamilyFit } from '../../lib/naming/logic';
import { ElTag } from './parts';

/** 사주 기운 → 이름이 채우는 기운 비교 */
function FillCard({ given, ev, sj }: { given: Given[]; ev: Evaluation; sj: SajuLite | null }) {
  if (!sj || !sj.need) return <p className="nm-muted">생년월일을 넣으면 사주에 부족한 기운과 이름이 채우는 기운을 나란히 보여 드려요.</p>;
  const raw = sj.raw;
  const st = (e: El) => (sj.need[0] === e ? '용신' : sj.need.includes(e) ? '필요' : sj.avoid.includes(e) ? '많음' : '');
  const cls = { 용신: 'y', 필요: 'n', 많음: 'a', '': '' } as const;
  return (
    <div className="nm-fc">
      <div className="nm-fc-col">
        <span className="nm-fc-t">{raw ? '사주 여덟 글자의 기운' : '사주에 필요한 기운'}</span>
        <ul className="nm-fc-els">
          {N.ELS.map((e) => (
            <li key={e} className={st(e) ? `s-${cls[st(e)]}` : ''}>
              <ElTag e={e} />
              {raw && <b className="num">{raw[e]}</b>}
              {st(e) && <em>{st(e)}</em>}
            </li>
          ))}
        </ul>
      </div>
      <span className="nm-fc-arr" aria-hidden="true">
        →
      </span>
      <div className="nm-fc-col">
        <span className="nm-fc-t">이름 한자가 더하는 기운</span>
        <ul className="nm-fc-gs">
          {given.map((g, k) => {
            const n = ev.jaNote[k];
            const c = n === '용신 보완' ? 'y' : n === '부족 오행 보완' ? 'n' : n.startsWith('과다') ? 'a' : '';
            return (
              <li key={k} className={c ? `s-${c}` : ''}>
                <b className="nm-fc-hz">{g.ch}</b>
                <ElTag e={ev.gEls[k]} />
                <em>{n}</em>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function InmLine({ given }: { given: Given[] }) {
  const no = given.filter((g) => g.inm === false);
  const ext = given.filter((g) => g.ext);
  return (
    <>
      {no.length ? (
        <p className="nm-inm no">
          ⚠ {no.map((g) => `${g.ch}(${g.hun} ${g.eum})`).join(', ')}: 대법원 인명용 한자 목록에서 확인되지 않았어요 · 출생신고 전 꼭 확인하세요
        </p>
      ) : (
        <p className="nm-inm ok">
          ✓ 모두 대법원 인명용 한자예요 <small>(2024년 6월 기준)</small>
        </p>
      )}
      {ext.length > 0 && <p className="nm-inm ext">ⓘ {ext.map((g) => g.ch).join(', ')}: 인명용 전체에서 찾은 한자라 뜻은 사전 기준이에요</p>}
    </>
  );
}

export interface CardItem {
  given: Given[];
  ev: Evaluation;
  fam?: FamilyFit | null;
  alts?: Ranked[];
}

export function NameCard({
  item,
  rank,
  sur,
  sj,
  cap,
  saved,
  onSave,
  onShare,
  onCopy,
}: {
  item: CardItem;
  rank?: number;
  sur: Surname;
  sj: SajuLite | null;
  cap?: string;
  saved?: boolean;
  onSave?: () => void;
  onShare?: () => void;
  onCopy?: () => void;
}) {
  const { given, ev } = item;
  const [dtOpen, setDtOpen] = useState(false);
  const fullKo = sur.ko + given.map((g) => g.ko).join('');
  const rd = reading(given, ev, sj);
  const P = ev.parts;
  const parts: [string, number, number][] = [
    ['81수리', P.suri, 40],
    ['자원오행', P.ja, 25],
    ['발음오행', P.sound, 15],
    ['음양', P.yinyang, 10],
    ['삼원오행', P.sam, 10],
  ];
  return (
    <article className="nm-card">
      <header className="nm-c-top">
        {rank ? <span className="nm-c-rank num">{String(rank).padStart(2, '0')}</span> : null}
        <span className="nm-cap">{rank ? 'Rank' : cap || 'Name'}</span>
        <span className="nm-c-grade">{ev.grade}</span>
        {item.fam && item.fam.adj !== 0 && (
          <span className={`nm-c-fam${item.fam.adj < 0 ? ' minus' : ''}`} title="부모 사주와의 어울림 (순위에만 반영)">
            가족 조화 {item.fam.adj > 0 ? '+' : ''}
            {item.fam.adj}
          </span>
        )}
        <span className="nm-c-score">
          <b className="num">{Math.round(ev.total)}</b>
          <small>/100점</small>
        </span>
      </header>
      <div className="nm-c-name">
        <div className="nm-c-hz" aria-hidden="true">
          {[...sur.hanja].map((c, k) => (
            <span key={`s${k}`} className="sur">
              {c}
            </span>
          ))}
          {given.map((g, k) => (
            <span key={k}>{g.ch}</span>
          ))}
        </div>
        <div className="nm-c-ko">
          <b>{fullKo}</b> <span>{given.map((g) => `${g.hun} ${g.eum}`).join(' · ')}</span>
        </div>
        <p className="nm-c-mean">
          <span className="nm-cap">뜻</span>
          {given.map((g, k) => (
            <span key={k} className="mn">
              <b>{g.ch}</b>
              {meanOf(g)}
            </span>
          ))}
        </p>
      </div>
      <p className="nm-c-head">{rd.head}</p>
      <ul className="nm-c-why">
        <li>
          <span className="wk">
            <i>01</i>사주 보완
          </span>
          <span>{rd.saju}</span>
        </li>
        <li>
          <span className="wk">
            <i>02</i>소리 흐름
          </span>
          <span>{rd.sound}</span>
        </li>
        <li className={rd.none ? 'ok' : 'flaw'}>
          <span className="wk">
            <i>03</i>
            {rd.none ? '감점 요소' : '아쉬운 점'}
          </span>
          <span>{rd.flaw}</span>
        </li>
        {item.fam && (
          <li>
            <span className="wk">
              <i>04</i>부모 사주
            </span>
            <span>{item.fam.text}</span>
          </li>
        )}
      </ul>
      <InmLine given={given} />
      <details className="nm-dt" open={dtOpen} onToggle={(e) => setDtOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>
          <span>
            <b>{dtOpen ? '상세 감명 접기' : '상세 감명 보기'}</b>
            <small>오행 보완 · 81수리 시기별 풀이 · 점수 구성</small>
          </span>
        </summary>
        <h4>사주에 필요한 기운 → 이름이 채우는 기운</h4>
        <FillCard given={given} ev={ev} sj={sj} />
        <h4>글자 풀이</h4>
        <ul className="nm-mlist">
          {given.map((g, k) => (
            <li key={k}>
              <b>{g.ch}</b>
              <span className="mh">
                {g.hun} {g.eum}
              </span>
              <span className="mk">
                {g.mean} <span className="nm-muted num">· {g.strokes}획(원획)</span>
              </span>
            </li>
          ))}
        </ul>
        <h4>81수리 4격 · 시기별 풀이</h4>
        <ul className="nm-gys">
          {ev.gyeok.map((g) => {
            const L = GY_LIFE[g.key];
            return (
              <li key={g.key} className={`g${g.grade}`}>
                <div className="nm-gy-h">
                  <b>{g.key}</b>
                  <span>
                    {L[0]} · {L[1]}
                  </span>
                  <span className={`nm-gpill g${g.grade}`}>
                    {g.num}수 {N.GRADE_KO[g.grade]}
                  </span>
                </div>
                <p>
                  <span className="nm-gy-a">{L[2]}</span> {g.name} — {g.desc}
                </p>
              </li>
            );
          })}
        </ul>
        <h4>
          점수 구성 <span className="nm-muted">{Math.round(ev.total * 10) / 10}/100</span>
        </h4>
        <ul className="nm-parts">
          {parts.map(([k, v, m]) => (
            <li key={k}>
              <span>{k}</span>
              <span className="pt">
                <i style={{ width: `${(v / m) * 100}%` }} />
              </span>
              <span className="num">
                {v}/{m}
              </span>
            </li>
          ))}
        </ul>
        <h4>음양 · 발음오행 · 삼원오행</h4>
        <ul className="nm-facts">
          <li>
            <b>획수 음양</b> {ev.yy.join(' · ')} → {ev.mixed ? '음양 조화' : '한쪽으로 치우침'}
          </li>
          <li>
            <b>발음오행</b>{' '}
            {ev.syl.map((x, k) => (
              <span key={k}>
                {k > 0 && ' → '}
                {x}({N.CHO_NAME[N.decompose(x)?.cho ?? 0]}) <ElTag e={ev.sEls[k]} />
              </span>
            ))}{' '}
            <span className="nm-muted">{ev.soundRel.join(', ')}</span>
          </li>
          <li>
            <b>삼원오행</b> 천격 <ElTag e={ev.sam[0]} /> → 인격 <ElTag e={ev.sam[1]} /> → 지격 <ElTag e={ev.sam[2]} />{' '}
            <span className="nm-muted">{ev.samRel.join(', ')}</span>
          </li>
        </ul>
        {item.alts && item.alts.length > 0 && (
          <>
            <h4>같은 소리의 다른 한자 조합</h4>
            <ul className="nm-alts">
              {item.alts.map((a, k) => (
                <li key={k}>
                  <b>{a.given.map((g) => g.ch).join('')}</b> {a.given.map((g) => `${g.hun} ${g.eum}`).join(', ')}{' '}
                  <span className="num">{a.ev.total}점</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="nm-basis">대법원 인명용 한자 · 강희자전 원획 · 절기 만세력 기준으로 계산했어요</p>
      </details>
      {(onSave || onShare || onCopy) && (
        <div className="nm-cact">
          {onSave && (
            <button type="button" className={`nm-act${saved ? ' on' : ''}`} aria-pressed={!!saved} onClick={onSave}>
              {saved ? '♥ 저장됨' : '♡ 저장'}
            </button>
          )}
          {onShare && (
            <button type="button" className="nm-act ghost" onClick={onShare}>
              공유
            </button>
          )}
          {onCopy && (
            <button type="button" className="nm-act ghost" onClick={onCopy}>
              이름 복사
            </button>
          )}
        </div>
      )}
    </article>
  );
}

