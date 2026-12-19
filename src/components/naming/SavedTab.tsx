import { meanOf } from '../../lib/naming/logic';
import type { Hanja } from '../../lib/naming';
import type { CardActions } from './actions';
import type { SavedApi } from './saved';

const fmt = (t: number) => new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' }).format(new Date(t));
const FROM_KO: Record<string, string> = { find: '한자 찾기', mine: '이름 비교', rec: '이름 추천' };
const WHY_KO = ['사주 보완', '소리 흐름', '아쉬운 점', '부모 사주'];

export function SavedTab({ api, act, toast }: { api: SavedApi; act: CardActions; toast: (m: string) => void }) {
  const { saved } = api;
  const list = saved.slice().sort((a, b) => b.savedAt - a.savedAt);

  return (
    <>
      <div className="nm-intro">
        <span className="nm-intro-ic" aria-hidden="true">
          藏
        </span>
        <div>
          <h2>
            마음에 든 이름을 <b>모아 두는 곳</b>이에요
          </h2>
          <p>이 휴대폰·브라우저에만 보관돼요</p>
        </div>
      </div>

      <div className="nm-sechead">
        <span className="nm-cap">Saved</span>
        <h3>저장한 이름</h3>
        {saved.length > 0 && <p>{saved.length}개 · 최근 저장한 순서 · 점수는 저장할 때의 사주 기준</p>}
      </div>
      {!saved.length && (
        <div className="nm-empty">
          <span className="nm-seal" aria-hidden="true">
            藏
          </span>
          <p>
            추천 카드의 <b>♡ 저장</b>을 누르면 여기에 모여요 <small>(이 휴대폰·브라우저에 보관돼요)</small>
          </p>
        </div>
      )}
      {list.map((r) => {
        return (
          <article key={r.key} className="nm-vrow">
            <div className="vr-top">
              <div className="vr-name">
                <span className="vr-hz" aria-hidden="true">
                  <span className="sur">{r.sur.hanja}</span>
                  {r.given.map((g) => g.ch).join('')}
                </span>
                <span className="vr-ko">
                  <b>{r.ko}</b> · {r.given.map((g) => `${g.hun} ${g.eum}`).join(' · ')}
                </span>
                <span className="vr-mean">{r.given.map((g) => meanOf(g as Hanja)).join(' · ')}</span>
              </div>
              <span className="vr-sc">
                <b className="num">{r.score}</b>점
              </span>
            </div>
            <details className="vr-more">
              <summary>
                풀이 자세히 보기{' '}
                <span className="sdate">
                  {fmt(r.savedAt)} · {FROM_KO[r.from] || '이름 추천'}
                </span>
              </summary>
              <p className="nm-c-head">{r.head}</p>
              <ul className="nm-c-why">
                {r.why.map((t, k) => (
                  <li key={k} className={k === 2 ? 'flaw' : ''}>
                    <span className="wk">
                      <i>0{k + 1}</i>
                      {WHY_KO[k]}
                    </span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <ul className="nm-mlist">
                {r.given.map((g, k) => (
                  <li key={k}>
                    <b>{g.ch}</b>
                    <span className="mh">
                      {g.hun} {g.eum}
                    </span>
                    <span className="mk">{g.mean}</span>
                  </li>
                ))}
              </ul>
              <div className="nm-cact">
                <button type="button" className="nm-act ghost" onClick={() => act.share(r.share)}>
                  공유
                </button>
                <button type="button" className="nm-act ghost" onClick={() => act.copy(`${r.ko} ${r.hz}`)}>
                  이름 복사
                </button>
                <button
                  type="button"
                  className="nm-act ghost del"
                  onClick={() => {
                    api.remove(r.key);
                    toast('저장한 이름을 지웠어요');
                  }}
                >
                  삭제
                </button>
              </div>
            </details>
          </article>
        );
      })}
    </>
  );
}
