import { useEffect, useState } from 'react';
import { track } from '../../lib/analytics';
import { shareWith } from '../../lib/share';
import { meanOf, voteLink } from '../../lib/naming/logic';
import type { Hanja } from '../../lib/naming';
import type { CardActions } from './actions';
import type { SavedApi } from './saved';

const fmt = (t: number) => new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' }).format(new Date(t));
const FROM_KO: Record<string, string> = { find: '한자 찾기', mine: '이름 비교', rec: '이름 추천' };
const WHY_KO = ['사주 보완', '소리 흐름', '아쉬운 점', '부모 사주'];

export function SavedTab({
  api,
  act,
  preset,
  toast,
}: {
  api: SavedApi;
  act: CardActions;
  /** '가족 투표 만들기'로 들어오면 최근 저장한 5개를 미리 골라 둠 */
  preset: number;
  toast: (m: string) => void;
}) {
  const { saved, polls } = api;
  const [picks, setPicks] = useState<Set<string>>(new Set());
  const list = saved.slice().sort((a, b) => b.savedAt - a.savedAt);

  useEffect(() => {
    if (!preset) return;
    const p = new Set(list.slice(0, 5).map((r) => r.key));
    setPicks(p);
    if (p.size) toast(`최근 저장한 ${p.size}개를 후보로 골라 뒀어요 · 빼고 싶은 이름은 ‘후보’를 눌러 해제하세요`);
    requestAnimationFrame(() => document.getElementById('nm-votebar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    // preset 값이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  const n = [...picks].filter((k) => saved.some((x) => x.key === k)).length;
  const toggle = (k: string) =>
    setPicks((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const makeVote = async () => {
    const items = list.filter((r) => picks.has(r.key)).slice(0, 5);
    if (items.length < 2) return;
    const { id, url } = voteLink(
      items.map((r) => ({
        surKo: r.sur.ko,
        surHz: r.sur.hanja,
        hz: r.given.map((g) => g.ch).join(''),
        ko: r.given.map((g) => g.ko).join(''),
        score: r.score,
        need: r.need || '',
        avoid: r.avoid || '',
      }))
    );
    api.addPoll({ id, url, names: items.map((r) => r.ko), at: Date.now() });
    track('module_use', { name: 'naming', mode: 'vote' });
    const text = `우리 아기 이름 후보 ${items.length}개예요. 풀이를 보고 마음에 드는 이름에 투표해 주세요!\n${items.map((r) => `· ${r.ko} (${r.hz})`).join('\n')}`;
    const res = await shareWith({ title: '가족 투표 · 아기 이름', text, url });
    if (res === 'copied') toast('투표 링크를 복사했어요! 가족 단톡방에 붙여넣기 하세요');
    if (res === 'failed') toast('링크를 열지 못했어요');
  };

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
          <p>저장한 이름 중 2~5개를 골라 가족에게 투표를 받아 보세요</p>
        </div>
      </div>

      {(saved.length > 0 || polls.length > 0) && (
        <div className="nm-votebar" id="nm-votebar">
          <div className="vb-row">
            <div className="vb-tx">
              <b>가족 투표</b>
              <span>
                {saved.length < 2
                  ? '이름을 2개 이상 저장하면 투표를 만들 수 있어요'
                  : n < 2
                    ? `아래 이름의 ‘후보’를 2~5개 골라 주세요${n ? ` · ${n}개 고름` : ''}`
                    : n > 5
                      ? `후보는 5개까지예요 · 지금 ${n}개`
                      : `${n}개를 골랐어요 · 링크를 보내면 가족이 투표해요`}
              </span>
            </div>
            <button type="button" className="nm-act" disabled={n < 2 || n > 5} onClick={makeVote}>
              투표 링크 보내기
            </button>
          </div>
          <p className="mod-note">
            투표는 가치작명소 투표 화면에서 받아요. 링크에는 이름·한자·점수와 사주에 필요한 기운만 담기고, 생년월일은 들어가지 않아요.
          </p>
          {polls.length > 0 && (
            <details className="nm-mypolls">
              <summary>내가 만든 투표 {polls.length}개 · 결과 보기</summary>
              <ul>
                {polls
                  .slice()
                  .reverse()
                  .map((p) => (
                    <li key={p.id}>
                      <a href={p.url} target="_blank" rel="noopener noreferrer">
                        {p.names.join(' · ')}
                      </a>
                      <span>{fmt(p.at)}</span>
                    </li>
                  ))}
              </ul>
            </details>
          )}
        </div>
      )}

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
            추천 카드의 <b>♡ 저장</b>을 누르면 여기에 모여요. 2개 이상 모이면 <b>가족 투표</b> 링크를 보낼 수 있어요 <small>(이 휴대폰·브라우저에 보관돼요)</small>
          </p>
        </div>
      )}
      {list.map((r) => {
        const on = picks.has(r.key);
        return (
          <article key={r.key} className={`nm-vrow${on ? ' picked' : ''}`}>
            <div className="vr-top">
              <button type="button" className="nm-pick" aria-pressed={on} aria-label={`${r.ko} 투표 후보로 고르기`} onClick={() => toggle(r.key)}>
                <span className="pk" aria-hidden="true" />
                <span className="pk-t">후보</span>
              </button>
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
