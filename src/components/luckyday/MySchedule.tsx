import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Taegil as T, type Purpose } from '../../lib/lucky-day';
import { CAT, CATS, WEEK, ddayOf, iso, parseIso, todayYmd, type SavedItem } from '../../lib/lucky-day/logic';

/**
 * 길일찾기 · 저장한 길일 — ♡ 저장한 날만 모아 보는 목록(원본 renderMy).
 * 아이를 등록한 기기는 가치육아 '캘린더'에서 육아 일정과 함께 달력으로 보므로 여기서는 목록만,
 * 공유 링크로 들어온 가족(캘린더 탭 없음)에게는 원본처럼 작은 달력도 보여 준다.
 */
export function MySchedule({
  saved,
  onRemove,
  onShare,
  onGoFind,
  onGoCalendar,
}: {
  saved: SavedItem[];
  onRemove: (id: string) => void;
  onShare: (s: SavedItem) => void;
  onGoFind: () => void;
  /** 있으면 달력 대신 '캘린더에서 보기' 버튼 */
  onGoCalendar?: () => void;
}) {
  const kinds = new Set(saved.map((x) => x.cat)).size;
  const [filter, setFilter] = useState<'all' | Purpose>('all');
  const f = kinds < 2 ? 'all' : filter;
  const list = useMemo(
    () => saved.filter((s) => f === 'all' || s.cat === f).sort((a, b) => a.date.localeCompare(b.date) || (a.b || 0) - (b.b || 0)),
    [saved, f],
  );
  const t = todayYmd();
  const tk = iso(t);
  const [ym, setYm] = useState<{ y: number; m: number } | null>(null);
  const first = list.find((s) => s.date >= tk) || list[list.length - 1];
  const base = ym ?? (first ? parseIso(first.date)! : t);
  const y = base.y;
  const m = base.m;
  const move = (n: number) => {
    let mm = m + n;
    let yy = y;
    if (mm < 1) {
      mm = 12;
      yy--;
    }
    if (mm > 12) {
      mm = 1;
      yy++;
    }
    setYm({ y: yy, m: mm });
  };
  const last = new Date(y, m, 0).getDate();
  const lead = (T.jdn(y, m, 1) + 1) % 7;
  const hol = T.holidays(y);
  const up = list.filter((s) => s.date >= tk);
  const past = list.filter((s) => s.date < tk);

  const flash = (id: string) => {
    const n = document.getElementById(`ld-ev-${id.replace(/\|/g, '_')}`);
    if (!n) return;
    n.scrollIntoView({ behavior: 'smooth', block: 'center' });
    n.classList.add('flash');
    setTimeout(() => n.classList.remove('flash'), 1400);
  };

  const row = (s: SavedItem) => {
    const dd = ddayOf(s.date, t);
    return (
      <li key={s.id} id={`ld-ev-${s.id.replace(/\|/g, '_')}`}>
        <span className={`ld-dday${dd.n < 0 ? ' past' : ''}`}>{dd.text}</span>
        <span className="t">
          <b>
            <span className={`ld-tagc ld-c-${s.cat}`}>{CAT[s.cat].ko}</span>
            {s.when}
          </b>
          <span>
            {s.total}점 {s.grade} · {s.line} · {s.who} 기준
          </span>
        </span>
        <span className="ld-acts">
          <button type="button" className="ld-act" onClick={() => onShare(s)}>
            공유
          </button>
          <button type="button" className="ld-act" onClick={() => onRemove(s.id)} aria-label={`${s.when} 삭제`}>
            삭제
          </button>
        </span>
      </li>
    );
  };

  if (!saved.length)
    return (
      <section className="mod-card">
        <div className="ld-empty">
          <p style={{ margin: 0 }}>
            아직 저장한 길일이 없어요. ‘길일 찾기’에서 앞둔 일을 고르고 빈칸을 채우면 날짜마다 100점 만점 점수가 나와요. 마음에 드는 날을 ♡ 저장하면 여기에
            모이고, 아이를 등록했다면 캘린더에도 표시돼요.
          </p>
          <button type="button" className="ld-act primary mt-3" onClick={onGoFind}>
            길일 찾으러 가기
          </button>
        </div>
      </section>
    );

  return (
    <section className="mod-card" aria-label="저장한 길일">
      <div className="ld-myhead">
        <h2>저장한 길일</h2>
        {!onGoCalendar && (
          <div className="ld-mynav">
            <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="이전 달">
              <ChevronLeft size={18} />
            </button>
            <b>
              {y}년 {m}월
            </b>
            <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="다음 달">
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
      {kinds >= 2 && (
        <div className="ld-chips mt-2" role="group" aria-label="종류로 거르기">
          {(['all', ...CATS] as const).map((k) => {
            const n = k === 'all' ? saved.length : saved.filter((s) => s.cat === k).length;
            if (k !== 'all' && !n) return null;
            return (
              <button
                key={k}
                type="button"
                className="ld-chip"
                aria-pressed={f === k}
                onClick={() => {
                  setFilter(k);
                  setYm(null);
                }}
              >
                {k !== 'all' && <span className={`ld-dot ld-c-${k}`} />}
                {k === 'all' ? '전체' : CAT[k].ko} <span className="num">{n}</span>
              </button>
            );
          })}
        </div>
      )}
      {onGoCalendar ? (
        <button type="button" className="ld-act primary mt-3" onClick={onGoCalendar}>
          캘린더에서 육아 일정과 함께 보기
        </button>
      ) : (
        <>
          <div className="ld-mcal">
            {WEEK.split('').map((w) => (
              <div key={w} className="wh">
                {w}
              </div>
            ))}
            {Array.from({ length: lead }, (_, k) => (
              <div key={`b${k}`} className="ld-mcell blank" aria-hidden="true" />
            ))}
            {Array.from({ length: last }, (_, k) => {
              const d = k + 1;
              const key = iso({ y, m, d });
              const wd = (lead + d - 1) % 7;
              const ev = list.filter((s) => s.date === key);
              return (
                <div key={key} className={`ld-mcell ${hol[`${m}-${d}`] ? 'hol' : wd === 0 ? 'sun' : ''}${key === tk ? ' today' : ''}`}>
                  <span className="d">{d}</span>
                  {ev.map((s) => (
                    <button key={s.id} type="button" className={`ld-ev ld-c-${s.cat}`} title={`${s.when} ${s.line}`} onClick={() => flash(s.id)}>
                      <span className="evl">
                        {CAT[s.cat].ko} {s.total}
                      </span>
                      <span className="evs">{CAT[s.cat].ic}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="ld-lg-row mt-2">
            {CATS.map((c) => (
              <span key={c}>
                <span className={`ld-dot ld-c-${c}`} />
                {CAT[c].ko}
              </span>
            ))}
            <span>칸 안 숫자 = 그날의 점수</span>
          </div>
        </>
      )}
      <p className="ld-hint">
        {f === 'all' ? '전체' : CAT[f].ko} {up.length}개 · 지난 길일 {past.length}개
      </p>
      <ul className="ld-mylist">
        {up.length ? up.map(row) : <li className="full ld-hint">다가오는 길일이 없어요.</li>}
        {past.length > 0 && (
          <li className="full">
            <details>
              <summary className="ld-hint" style={{ cursor: 'pointer' }}>
                지난 길일 {past.length}개
              </summary>
              <ul className="ld-mylist">{past.map(row)}</ul>
            </details>
          </li>
        )}
      </ul>
    </section>
  );
}

/** 점수 기준 — 결과 아래 접이식(원본 안내 페이지의 핵심만) */
export function LuckyHelp({ birth }: { birth: boolean }) {
  return (
    <details className="mod-card ld-help">
      <summary className="ld-more" style={{ listStyle: 'none' }}>
        <b>점수 기준 보기</b>
      </summary>
      {birth ? (
        <>
          <p>후보 기간의 하루를 2시간 단위 시진(묘시~유시)으로 나누고, 각 칸마다 그 시각에 태어난 아기의 사주 여덟 글자를 계산해 100점 만점으로 채점해요.</p>
          <table>
            <thead>
              <tr>
                <th>항목</th>
                <th>보는 것</th>
                <th>배점</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>오행 균형</td>
                <td>목·화·토·금·수가 고루 있는지(빠진 기운·한 기운 쏠림은 감점)</td>
                <td className="n">25</td>
              </tr>
              <tr>
                <td>강약 중화</td>
                <td>아기 일간을 돕는 기운의 비중이 50%에 가까운지</td>
                <td className="n">20</td>
              </tr>
              <tr>
                <td>부모와의 조화</td>
                <td>아기 일지가 엄마·아빠 일지와 충이면 0, 합이면 가산 · 부모에게 필요한 기운을 아기가 넉넉히 가졌는지</td>
                <td className="n">25</td>
              </tr>
              <tr>
                <td>원국 안정</td>
                <td>아기 사주 안 일지-시지·월지-일지·연지-월지 충</td>
                <td className="n">15</td>
              </tr>
              <tr>
                <td>용신 확보</td>
                <td>아기에게 가장 필요한 기운이 사주 안에 있는지</td>
                <td className="n">10</td>
              </tr>
              <tr>
                <td>날 기운</td>
                <td>황도일 5, 破일 0 (보조 지표)</td>
                <td className="n">5</td>
              </tr>
            </tbody>
          </table>
          <p>등급: 최상 85점 이상 · 추천 75점 이상 · 보통 · 주의. 주의는 점수가 아니라 이유(부모와 충·사주 안의 충·한 기운 쏠림·절기 경계)로 정해요.</p>
          <p>
            서울은 해가 가장 높이 뜨는 시각이 표준시보다 약 32분 늦어서, 시진이 바뀌는 시각도 그만큼 늦어요. 지역마다 경도에 맞춰 시각을 보정하고, 경계에서
            여유를 둔 ‘출생 권장’ 범위를 함께 보여 드려요.
          </p>
        </>
      ) : (
        <>
          <p>
            날마다 생기복덕(나이별 길흉), 일진과 내 사주(충·합), 필요한 기운(용신), 황도·흑도, 건제12신을 함께 봐서 100점 만점으로 채점해요. 이사는 손 방향과
            대장군방·삼살방을, 개업은 재물의 기운을, 계약은 문서의 기운을 더 봐요.
          </p>
          <p>등급: 대길 80점 이상 · 길 68점 이상 · 보통 55점 이상 · 아쉬움 · 피할 날(일주와 충, 破일, 이사 방향에 손이 있는 날).</p>
        </>
      )}
      <p>길일은 유파마다 기준이 조금씩 달라요. 이 결과는 참고 자료이고, 출산은 의료진의 판단이 항상 먼저예요.</p>
    </details>
  );
}
