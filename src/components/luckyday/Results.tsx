import { CalendarPlus, Share2 } from 'lucide-react';
import { Taegil as T, TaekilBirth as B, type BirthCell, type DayPurpose, type DayScore, type Person } from '../../lib/lucky-day';
import {
  BIRTH_G,
  CAT,
  DAY_G,
  PREF_LABEL,
  WEEK,
  WK_LABEL,
  avoidDays,
  birthCheck,
  birthId,
  birthSummary,
  calCells,
  checkDay,
  dayHeadline,
  dayId,
  daySummary,
  dayTags,
  goodDays,
  md,
  monthsOf,
  partWhy,
  whenB,
  type BirthRes,
  type DayRes,
  type Res,
} from '../../lib/lucky-day/logic';
import { Bars, ElTags, PartsList, Pillars, Pts, SaveBtn } from './parts';

const pad = (n: number) => String(n).padStart(2, '0');

export interface ResultActions {
  isSaved: (id: string) => boolean;
  toggleBirth: (c: BirthCell, ps: Person[]) => void;
  toggleDay: (cat: DayPurpose, x: DayScore, ps: Person[]) => void;
  /** 출산 카드: 내 아기 예정일에 반영(아이 프로필이 있고 예정일이 남았을 때만) */
  applyDue?: (date: string) => void;
  icsBirth: (c: BirthCell, line: string) => void;
  icsDay: (cat: DayPurpose, x: DayScore) => void;
  share: (r: Res) => void;
  unshare: () => void;
  /** 고른 칸·달력 달 바꾸기(결과에 붙여 둠) */
  update: (patch: Partial<{ sel: string; calY: number; calM: number }>) => void;
  sel: string;
}

function Head({ r, sub, a }: { r: Res; sub: string; a: ResultActions }) {
  return (
    <>
      {r.shared && (
        <div className="ld-banner">
          <span>
            {r.profiles.map((p) => p.name).join('·')}의 {CAT[r.cat].ko} 길일찾기 결과를 공유받았어요 · 링크에 생년월일은 담겨 있지 않아요
          </span>
          <button type="button" className="ld-act primary" onClick={a.unshare}>
            우리 가족도 해 보기
          </button>
        </div>
      )}
      <div className="ld-sechead">
        <div>
          <h2>
            {CAT[r.cat].ko}하기 좋은 {CAT[r.cat].unit}
          </h2>
          <p>{sub}</p>
        </div>
        <button type="button" className="ld-act primary" onClick={() => a.share(r)}>
          <Share2 size={14} /> 가족에게 공유하기
        </button>
      </div>
    </>
  );
}

/** 공유받은 결과가 아니면 본인 사주 원국 */
function SajuBox({ r }: { r: Res }) {
  const me = r.profiles[0];
  if (!me.sj.pillars) return null;
  return (
    <section className="mod-card ld-saju" aria-label="사주">
      <Pillars pillars={me.sj.pillars} byLabel />
      <div className="ld-yong">
        <span>
          {me.name} · {me.sj.animal}띠 · 필요한 기운 <ElTags els={me.sj.need.slice(0, 2)} />
        </span>
        {r.profiles.length > 1 && (
          <span className="nm-muted">함께 보는 분: {r.profiles.slice(1).map((p) => `${p.name}(${T.ANIMALS[p.sj.yB]}띠)`).join(', ')}</span>
        )}
      </div>
    </section>
  );
}

// ---------- 결혼·이사·계약·개업 ----------
export function DayCard({ x, cat, rank, extra, ps, a }: { x: DayScore; cat: DayPurpose; rank: number; extra?: string; ps: Person[]; a: ResultActions }) {
  const i = x.info;
  const g = DAY_G[x.grade];
  const tags = dayTags(x);
  return (
    <article className={`ld-card${extra ? ' hl' : ''}`}>
      <div className="ld-ctop">
        <div className="ld-rk">
          {rank > 0 && (
            <>
              <b>{pad(rank)}</b>
              <small>RANK</small>
            </>
          )}
          {extra && <span className="ld-gp">{extra}</span>}
          <span className={`ld-gp gt${g}`}>{x.grade}</span>
        </div>
        <div className="ld-sc">
          <b>{Math.round(x.total)}</b>
          <small> /100점</small>
        </div>
      </div>
      <p className="ld-when">
        {md(i)}
        <small>
          음력 {i.lunar ? `${i.lunar.leap ? '윤' : ''}${i.lunar.m}.${i.lunar.d}` : '-'}
          {cat === 'move' && i.son ? ` · 손 ${i.son === '없음' ? '없음' : `${i.son}쪽`}` : ''}
        </small>
      </p>
      <p className="ld-gzbig">
        <span className={`el-${elc(i.sEl)}`}>{T.STEMS[i.dS]}</span>
        <span className={`el-${elc(i.bEl)}`}>{T.BRANCHES[i.dB]}</span>
        <small>日 {i.gzKo}일</small>
      </p>
      <p className="ld-line">{dayHeadline(x, cat)}</p>
      {cat === 'move' && x.parts[5] && <p className="ld-sonline">{x.parts[5].why}</p>}
      {x.warns.length > 0 && (
        <>
          <span className="ld-mini">조심할 점</span>
          <Pts kind="care" items={x.warns} />
        </>
      )}
      {tags.length > 0 && (
        <div className="ld-tags">
          {tags.map((t) => (
            <span key={t} className={t === i.holiday ? 'hol' : ''}>
              {t}
            </span>
          ))}
        </div>
      )}
      <details className="ld-more">
        <summary>점수 근거 보기</summary>
        <PartsList parts={x.parts.map((z) => ({ name: z.k, pt: z.pt, max: z.max, why: z.why }))} />
      </details>
      <div className="ld-acts">
        <SaveBtn on={a.isSaved(dayId(cat, i.key))} onClick={() => a.toggleDay(cat, x, ps)} />
        <button type="button" className="ld-act" onClick={() => a.icsDay(cat, x)}>
          <CalendarPlus size={14} /> 캘린더에 저장
        </button>
      </div>
    </article>
  );
}
const ELC: Record<string, string> = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
const elc = (e: string) => ELC[e] || 'earth';

function DayLegend({ cat }: { cat: DayPurpose }) {
  return (
    <div className="ld-legend">
      <b>칸 색 = 그날의 점수 등급 (진할수록 좋은 날)</b>
      <div className="ld-lg-row">
        <span>
          <i className="ld-sw g1">80</i>대길 80점 이상
        </span>
        <span>
          <i className="ld-sw g2">68</i>길 68점 이상
        </span>
        <span>
          <i className="ld-sw g3">55</i>보통 55점 이상
        </span>
        <span>
          <i className="ld-sw g4">40</i>아쉬움
        </span>
        <span>
          <i className="ld-sw g5">!</i>피할 날 (충·破일{cat === 'move' ? '·손 방향' : ''})
        </span>
      </div>
      <div className="ld-lg-row">
        <span>칸 숫자 = 100점 만점 점수</span>
        <span>♥ = 저장한 날</span>
        <span>
          <i className="ld-sw ld-dimsw">50</i>회색 글씨 = 고른 요일이 아닌 날
        </span>
        {cat === 'move' && <span>손 = 손없는날</span>}
      </div>
    </div>
  );
}

function DayCal({ r, a }: { r: DayRes; a: ResultActions }) {
  const months = monthsOf(r);
  const mi = months.findIndex(([y, m]) => y === r.calY && m === r.calM);
  const { lead, cells } = calCells(r, r.calY, r.calM);
  const move = (n: number) => {
    let m = r.calM + n;
    let y = r.calY;
    if (m < 1) {
      m = 12;
      y--;
    }
    if (m > 12) {
      m = 1;
      y++;
    }
    a.update({ calY: y, calM: m });
  };
  return (
    <>
      <div className="ld-calnav">
        <button type="button" onClick={() => move(-1)} disabled={mi <= 0} aria-label="이전 달">
          ‹
        </button>
        <h4>
          {r.calY}년 {r.calM}월
        </h4>
        <button type="button" onClick={() => move(1)} disabled={mi >= months.length - 1} aria-label="다음 달">
          ›
        </button>
      </div>
      <div className="ld-cal">
        {WEEK.split('').map((w) => (
          <div key={w} className="wh">
            {w}
          </div>
        ))}
        {Array.from({ length: lead }, (_, k) => (
          <div key={`b${k}`} className="ld-cell blank" aria-hidden="true" />
        ))}
        {cells.map(({ d, key, x }) => {
          if (!x)
            return (
              <div key={key} className="ld-cell na">
                <span className="d">
                  <b>{d}</b>
                </span>
              </div>
            );
          const i = x.info;
          const cls = ['ld-cell', `g${DAY_G[x.grade]}`, i.holiday ? 'hol' : i.wd === 0 ? 'sun' : '', x.pass ? '' : 'dim', a.sel === key ? 'sel' : ''].filter(Boolean).join(' ');
          return (
            <button
              key={key}
              type="button"
              className={cls}
              aria-label={`${r.calM}월 ${d}일 ${x.grade} ${Math.round(x.total)}점`}
              onClick={() => {
                a.update({ sel: key });
                scrollSel();
              }}
            >
              <span className="d">
                <b>{d}</b>
                <small>{i.lunar ? i.lunar.d : ''}</small>
              </span>
              <span className="s">
                {Math.round(x.total)}
                {r.cat === 'move' && i.sonEmpty ? <span className="son"> 손</span> : null}
              </span>
              {a.isSaved(dayId(r.cat, key)) && <span className="ld-heart">♥</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
function scrollSel() {
  setTimeout(() => document.getElementById('ld-selout')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 40);
}

export function DayResultView({ r, a }: { r: DayRes; a: ResultActions }) {
  const cat = r.cat;
  const s = daySummary(r);
  const good = goodDays(r);
  const av = avoidDays(r);
  const ck = checkDay(r);
  const sel = a.sel ? r.byKey.get(a.sel) : undefined;
  return (
    <>
      <Head r={r} sub={`${md(r.from)} ~ ${md(r.to)} · ${s.n}일(${WK_LABEL[r.op.wk]}) · ${r.profiles.map((p) => p.name).join('·')}`} a={a} />
      <SajuBox r={r} />
      {ck && (
        <div className="mt-3">
          <DayCard x={ck.x} cat={cat} rank={0} extra="생각해 둔 날" ps={r.profiles} a={a} />
          <p className="ld-hint">
            {ck.inRange ? (ck.rank ? `이 기간 ${ck.total}개 후보 중 ${ck.rank}위예요.` : '피할 날이라 순위에서 뺐어요.') : '찾는 기간 밖의 날이라 순위 없이 점수만 보여 드려요.'}
            {ck.better.length > 0 && (
              <>
                {' '}
                앞뒤 2주 안에 더 좋은 날:{' '}
                {ck.better.map((z, k) => (
                  <span key={z.info.key}>
                    {k > 0 && ', '}
                    <b>
                      {md(z.info)} {Math.round(z.total)}점
                    </b>
                  </span>
                ))}
              </>
            )}
          </p>
        </div>
      )}
      <section className="mod-card ld-box">
        <h3>총평</h3>
        <p className="ld-sumtx">
          {s.n}일 중{' '}
          <b>
            대길 {s.daegil}일 · 길 {s.gil}일
          </b>
          이에요.
          {s.best && (
            <>
              {' '}
              가장 좋은 날은 <b>{md(s.best.info)}</b>, {Math.round(s.best.total)}점이에요.
            </>
          )}
        </p>
        <ul className="ld-sumlist">
          {s.people.map((p) => (
            <li key={p.name}>
              {p.name}: {p.animal}띠 · 필요한 기운 <ElTags els={p.need} />
            </li>
          ))}
          {s.years.map((y) => (
            <li key={y.animal}>
              {y.animal}띠 해(입춘 기준): 대장군방 <b>{y.daejang}쪽</b> · 삼살방 <b>{y.samsal}쪽</b>
              {y.hit.length > 0 && (
                <b className="ld-bad">
                  {' '}
                  — 이사 방향({r.op.dir}쪽)이 {y.hit.join('·')}에 걸쳐요
                </b>
              )}
            </li>
          ))}
          {cat === 'move' && <li>손없는날 {s.sonEmpty}일 — 손없는날이 아니어도 손이 다른 방향에 있으면 괜찮아요</li>}
          <li>
            피할 날 {s.avoid}일 — 일주와 충이거나 破일{cat === 'move' ? ', 손이 이사 방향에 있는 날' : ''}이에요
          </li>
        </ul>
      </section>
      <section className="mod-card ld-box">
        <h3>
          날짜별 점수 달력 <small>날짜를 누르면 풀이가 열려요</small>
        </h3>
        <DayLegend cat={cat} />
        <DayCal r={r} a={a} />
        <div id="ld-selout" style={{ scrollMarginTop: 80 }} className={sel ? 'mt-3' : ''}>
          {sel && <DayCard x={sel} cat={cat} rank={0} extra="고른 날" ps={r.profiles} a={a} />}
        </div>
      </section>
      <section className="mod-card ld-box">
        <h3>
          추천 순위 <small>TOP 10 · 1~3위는 자세히</small>
        </h3>
        {good.length === 0 && <p className="ld-hint">고른 요일에 추천할 날이 없어요. 요일이나 기간을 바꿔 보세요.</p>}
        <div className="ld-cards">
          {good.slice(0, 3).map((x, k) => (
            <DayCard key={x.info.key} x={x} cat={cat} rank={k + 1} ps={r.profiles} a={a} />
          ))}
        </div>
        <div className="mt-2">
          {good.slice(3, 10).map((x, k) => (
            <details key={x.info.key} className="ld-rowd">
              <summary className="ld-rrow">
                <span className="no">{pad(k + 4)}</span>
                <span>
                  <span className="w">
                    {md(x.info)}
                    <small>{x.grade}</small>
                  </span>
                  <span className="l">{dayHeadline(x, cat)}</span>
                </span>
                <span className="s">{Math.round(x.total)}</span>
              </summary>
              <DayCard x={x} cat={cat} rank={k + 4} ps={r.profiles} a={a} />
            </details>
          ))}
        </div>
      </section>
      <section className="mod-card ld-box">
        <h3>
          피해야 할 날 <small>이유를 숨기지 않아요</small>
        </h3>
        <ul className="ld-avoid">
          {av.length === 0 && (
            <li>
              <span>이 기간에는 크게 피할 날이 없어요.</span>
            </li>
          )}
          {av.map((x) => (
            <li key={x.info.key}>
              <button
                type="button"
                onClick={() => {
                  a.update({ sel: x.info.key, calY: x.info.y, calM: x.info.m });
                  scrollSel();
                }}
              >
                <b>
                  {md(x.info)} · {Math.round(x.total)}점
                </b>
                <span>{x.hardWhy || x.warns[0]}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <p className="ld-hint">길일은 유파마다 기준이 조금씩 달라요. 일정·예산·가족 사정을 먼저 생각하고, 이 결과는 참고로 써 주세요.</p>
    </>
  );
}

// ---------- 출산 ----------
export function BirthCard({ c, ps, rank, extra, a }: { c: BirthCell; ps: Person[]; rank: number; extra?: string; a: ResultActions }) {
  const d = B.describe(c, ps);
  const g = BIRTH_G[c.grade];
  return (
    <article className={`ld-card${extra ? ' hl' : ''}`}>
      <div className="ld-ctop">
        <div className="ld-rk">
          {rank > 0 && (
            <>
              <b>{pad(rank)}</b>
              <small>RANK</small>
            </>
          )}
          {extra && <span className="ld-gp">{extra}</span>}
          <span className={`ld-gp gt${g}`}>{B.GRADE_KO[c.grade]}</span>
        </div>
        <div className="ld-sc">
          <b>{Math.round(c.total)}</b>
          <small> /100점</small>
        </div>
      </div>
      <p className="ld-when">
        {whenB(c)}
        <small>
          {c.clock.text} · {c.clock.safe ? `출생 권장 ${c.clock.safe}` : '절기 경계 — 권장 범위 없음'}
        </small>
      </p>
      <Pillars pillars={c.sj.pillars} />
      <p className="ld-line">{d.line}</p>
      <span className="ld-mini">강점</span>
      {d.good.length ? <Pts kind="good" items={d.good.slice(0, 4)} /> : <p className="ld-hint">두드러진 강점은 없어요.</p>}
      <span className="ld-mini">조심할 점</span>
      {d.care.length ? <Pts kind="care" items={d.care} /> : <p className="ld-hint">눈에 띄는 충이나 쏠림이 없어요.</p>}
      <span className="ld-mini">실생활 팁</span>
      <Pts kind="tip" items={B.tips(c)} />
      <details className="ld-more">
        <summary>오행 분포와 점수 근거 보기</summary>
        <Bars raw={c.raw} />
        <PartsList parts={c.parts.map((p) => ({ name: p.ko, pt: p.pt, max: p.max, why: partWhy(c, p.k, ps) }))} />
      </details>
      <div className="ld-acts">
        <SaveBtn on={a.isSaved(birthId(c))} onClick={() => a.toggleBirth(c, ps)} />
        {a.applyDue && (
          <button type="button" className="ld-act" onClick={() => a.applyDue!(c.date)}>
            내 아기 예정일에 반영
          </button>
        )}
        <button type="button" className="ld-act" onClick={() => a.icsBirth(c, d.line)}>
          <CalendarPlus size={14} /> 캘린더에 저장
        </button>
      </div>
    </article>
  );
}

function BirthTable({ r, a }: { r: BirthRes; a: ResultActions }) {
  const d = r.data;
  return (
    <div className="ld-hmwrap">
      <table className="ld-hm">
        <thead>
          <tr>
            <th />
            {d.cols.map((b) => (
              <th key={b} scope="col">
                <span className="hz">{T.BRANCHES[b]}</span>
                {T.BRANCHES_KO[b]}시<span className="ck">{B.clockOf(b, d.reg).text.split('~')[0]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {d.grid.map((row) => {
            const i = row.info;
            return (
              <tr key={i.key}>
                <th scope="row" className={`rowh ${i.holiday ? 'hol' : i.wd === 0 ? 'sun' : ''}`}>
                  {i.m}.{i.d}
                  <small>
                    {i.week}
                    {i.holiday ? ` · ${i.holiday}` : ''}
                  </small>
                </th>
                {row.cells.map((c) => {
                  const key = `${c.date}|${c.b}`;
                  return (
                    <td key={key}>
                      <button
                        type="button"
                        className={`ld-hc g${BIRTH_G[c.grade]}${a.sel === key ? ' sel' : ''}`}
                        aria-label={`${i.m}월 ${i.d}일 ${T.BRANCHES_KO[c.b]}시 ${B.GRADE_KO[c.grade]} ${Math.round(c.total)}점`}
                        onClick={() => {
                          a.update({ sel: key });
                          scrollSel();
                        }}
                      >
                        {Math.round(c.total)}
                        {a.isSaved(`birth|${key}`) && <span className="ld-heart">♥</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function BirthResultView({ r, a, regionNote }: { r: BirthRes; a: ResultActions; regionNote?: string }) {
  const d = r.data;
  const ps = r.profiles;
  const s = birthSummary(r);
  const ck = birthCheck(r);
  const sel = a.sel ? r.byKey.get(a.sel) : undefined;
  return (
    <>
      <Head r={r} sub={`${md(r.from)} ~ ${md(r.to)} · ${d.grid.length}일 · ${B.region(r.op.region).ko} · ${PREF_LABEL[r.op.pref]} · ${ps.map((p) => p.name).join('·')}`} a={a} />
      {regionNote && <p className="ld-hint">{regionNote}</p>}
      <SajuBox r={r} />
      {ck && (
        <div className="mt-3">
          <BirthCard c={ck.best} ps={ps} rank={0} extra="생각해 둔 날의 가장 좋은 시각" a={a} />
          <p className="ld-hint">
            {md(r.check!)}의 시각별 점수:{' '}
            {ck.cells.map((c, k) => (
              <span key={c.b}>
                {k > 0 && ' · '}
                {T.BRANCHES_KO[c.b]}시 <b>{Math.round(c.total)}</b>
              </span>
            ))}
            {ck.inRange ? '' : ' (찾는 기간 밖의 날이에요)'}
          </p>
        </div>
      )}
      <section className="mod-card ld-box">
        <h3>총평</h3>
        <p className="ld-sumtx">
          {s.n}개 일시 중{' '}
          <b>
            최상 {s.top}곳 · 추천 {s.rec}곳
          </b>
          이에요.
          {s.best && (
            <>
              {' '}
              가장 좋은 일시는{' '}
              <b>
                {whenB(s.best)}({s.best.clock.text})
              </b>
              , {Math.round(s.best.total)}점이에요.
            </>
          )}
        </p>
        <ul className="ld-sumlist">
          {ps.map((p) => (
            <li key={p.name}>
              {p.name}에게 필요한 기운 <ElTags els={p.sj.need.slice(0, 2)} /> — 아기 사주에 이 기운이 넉넉하면 점수가 올라가요
            </li>
          ))}
          {s.rich.length > 0 && (
            <li>
              상위 일시들의 아기 사주에는 <ElTags els={s.rich} /> 기운이 넉넉한 편이에요
            </li>
          )}
          {s.care > 0 && (
            <li>
              주의 {s.care}곳은 주로 <b>{s.careWhy}</b> 때문이에요
            </li>
          )}
          <li>같은 날이라도 시진이 바뀌면 아기 사주가 달라져요. 예약은 시진 가운데 시각으로 잡는 게 안전해요</li>
        </ul>
      </section>
      <section className="mod-card ld-box">
        <h3>
          날짜 × 시각 점수표 <small>칸을 누르면 그 일시의 풀이가 열려요</small>
        </h3>
        <div className="ld-legend">
          <b>칸 색 = 그 일시의 점수 등급 (진할수록 좋은 일시)</b>
          <div className="ld-lg-row">
            <span>
              <i className="ld-sw g1">85</i>최상 85점 이상
            </span>
            <span>
              <i className="ld-sw g2">75</i>추천 75점 이상
            </span>
            <span>
              <i className="ld-sw g3">60</i>보통
            </span>
            <span>
              <i className="ld-sw g5">!</i>주의 (부모와 충·사주 안의 충·기운 쏠림)
            </span>
          </div>
          <div className="ld-lg-row">
            <span>가로 = 2시간 단위 시진 (위 시각부터 2시간)</span>
            <span>칸 숫자 = 100점 만점 점수</span>
            <span>♥ = 저장한 일시</span>
          </div>
        </div>
        <BirthTable r={r} a={a} />
        <div id="ld-selout" style={{ scrollMarginTop: 80 }} className={sel ? 'mt-3' : ''}>
          {sel && <BirthCard c={sel} ps={ps} rank={0} extra="고른 일시" a={a} />}
        </div>
      </section>
      <section className="mod-card ld-box">
        <h3>
          추천 순위 <small>TOP 10 · 1~3위는 자세히</small>
        </h3>
        {d.ranking.length === 0 && <p className="ld-hint">이 기간에는 추천할 일시가 없어요. 기간을 넓혀 보세요.</p>}
        <div className="ld-cards">
          {d.ranking.slice(0, 3).map((c, k) => (
            <BirthCard key={`${c.date}|${c.b}`} c={c} ps={ps} rank={k + 1} a={a} />
          ))}
        </div>
        <div className="mt-2">
          {d.ranking.slice(3).map((c, k) => (
            <details key={`${c.date}|${c.b}`} className="ld-rowd">
              <summary className="ld-rrow">
                <span className="no">{pad(k + 4)}</span>
                <span>
                  <span className="w">
                    {whenB(c)}
                    <small>{c.clock.text}</small>
                  </span>
                  <span className="l">{B.describe(c, ps).line}</span>
                </span>
                <span className="s">{Math.round(c.total)}</span>
              </summary>
              <BirthCard c={c} ps={ps} rank={k + 4} a={a} />
            </details>
          ))}
        </div>
      </section>
      <section className="mod-card ld-box">
        <h3>
          피해야 할 일시 <small>이유를 숨기지 않아요</small>
        </h3>
        <ul className="ld-avoid">
          {d.avoid.length === 0 && (
            <li>
              <span>이 기간에는 크게 피할 일시가 없어요.</span>
            </li>
          )}
          {d.avoid.map((c) => {
            const de = B.describe(c, ps);
            return (
              <li key={`${c.date}|${c.b}`}>
                <button
                  type="button"
                  onClick={() => {
                    a.update({ sel: `${c.date}|${c.b}` });
                    scrollSel();
                  }}
                >
                  <b>
                    {whenB(c)} {c.clock.text} · {Math.round(c.total)}점
                  </b>
                  <span>{de.care[0] || de.line}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <p className="ld-hint">출산 날짜와 시각은 의료진의 판단이 항상 먼저예요. 이 결과는 의료진이 안내한 범위 안에서 고르는 데 참고하는 만세력 계산 정보예요.</p>
    </>
  );
}
