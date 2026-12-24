import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ExternalLink, MapPin } from 'lucide-react';
import rawEvents from '../../data/events.json';
import facts from '../../data/facts.json';
import type { EventSeed, Fact } from '../types';
import { asOfLabel, timingText } from '../lib/format';
import { useApp } from '../lib/store';
import { useTimeline } from '../lib/useTimeline';
import { track } from '../lib/analytics';
import { CatChip, Disclaimer, OptionalBadge, TentativeBadge } from '../components/EventBits';

const SEEDS = rawEvents as EventSeed[];
const FACTS = facts as Record<string, Fact>;

/**
 * v10.7.10 — 일정 공유 링크(/event/:id)로 들어온 화면.
 * - 이 기기에 아이 정보가 있고 그 아이 일정에 있으면: 홈으로 가서 그 일정 상세를 바로 연다(우리 아이 날짜로 계산됨).
 * - 아이 정보가 없거나(받은 사람) 그 아이에게 해당 없는 일정이면: 날짜 없이 일정 설명만 보여 주고 '시작하기'로 안내한다.
 */
export default function EventShared() {
  const { id = '' } = useParams();
  const { child, ready } = useApp();
  const { events } = useTimeline();
  const seed = SEEDS.find((s) => s.id === id);
  const mine = Boolean(child && events.some((e) => e.id === id));

  useEffect(() => {
    if (ready && seed) track('event_open', { id: seed.id, via: 'link' });
  }, [ready, seed]);

  if (!ready) {
    return (
      <div className="page" style={{ paddingTop: 40 }}>
        <div className="skeleton" />
      </div>
    );
  }
  if (!seed) return <Navigate to={child ? '/home' : '/'} replace />;
  if (mine) return <Navigate to={`/home?e=${encodeURIComponent(seed.id)}`} replace />;

  const showMap = seed.where && !['가정', '차량'].includes(seed.where);
  const factsList = seed.src.map((v) => ({ id: v, ...FACTS[v] })).filter((f) => f.title);

  return (
    <main className="page event-shared" style={{ paddingTop: 20 }}>
      <p className="eyebrow">가치육아 · 공유받은 일정</p>
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <CatChip cat={seed.cat} />
        {seed.optional && <OptionalBadge />}
        {seed.tentative && <TentativeBadge />}
      </div>
      <h1 className="event-shared-title">{seed.title}</h1>
      <p className="tiny" style={{ marginTop: 2 }}>
        {timingText(seed)}
      </p>

      <div className="banner mt-4" role="note">
        <span>
          {child
            ? '지금 보고 있는 아이에게는 해당하지 않는 시기의 일정이에요. 설명만 보여 드려요.'
            : '아이 출생(예정)일을 넣으면 이 일정이 언제부터 언제까지인지 우리 아이 날짜로 계산해 드려요.'}
        </span>
      </div>

      {(seed.where || seed.amount?.text) && (
        <div className="card mt-3" style={{ padding: 16 }}>
          {seed.where && (
            <div className="kv" style={{ paddingTop: 0 }}>
              <span className="k">장소</span>
              <span className="v">{seed.where}</span>
            </div>
          )}
          {seed.amount?.text && (
            <div className="kv" style={seed.where ? undefined : { paddingTop: 0 }}>
              <span className="k">받을 수 있어요</span>
              <span className="v num">{seed.amount.text}</span>
            </div>
          )}
        </div>
      )}

      {seed.note && (
        <>
          <div className="section-title" style={{ margin: '24px 2px 10px' }}>
            <h2 style={{ fontSize: 16 }}>알아 두세요</h2>
          </div>
          <p className="text-[14.5px] leading-[22px] muted" style={{ margin: 0 }}>
            {seed.note}
          </p>
        </>
      )}

      {seed.prep && seed.prep.length > 0 && (
        <>
          <div className="section-title" style={{ margin: '24px 2px 6px' }}>
            <h2 style={{ fontSize: 16 }}>준비물</h2>
          </div>
          <ul className="card event-shared-prep">
            {seed.prep.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-5 flex gap-2">
        <a className="btn btn-secondary" href={seed.url} target="_blank" rel="noreferrer">
          <ExternalLink size={18} /> 공식 사이트 열기
        </a>
        {showMap && (
          <a
            className="btn btn-ghost"
            style={{ flex: '0 0 56px' }}
            href={`https://map.naver.com/p/search/${encodeURIComponent(seed.where ?? '')}`}
            target="_blank"
            rel="noreferrer"
            aria-label="지도에서 찾기"
          >
            <MapPin size={18} />
          </a>
        )}
      </div>

      <Link to={child ? '/home' : '/'} className="btn btn-primary mt-3" style={{ width: '100%' }}>
        {child ? '우리 아이 일정 보기' : '우리 아이 날짜로 계산해 보기'}
      </Link>

      <div className="mt-5 source-block">
        <div className="tiny source-title">출처</div>
        <p className="source-basis num">{asOfLabel(seed.verifiedAt)}</p>
        <div className="source-links">
          {factsList.map((f) => (
            <a key={f.id} className="source-link" href={f.url} target="_blank" rel="noreferrer">
              {f.title}
              <ExternalLink size={11} strokeWidth={2.4} />
            </a>
          ))}
        </div>
      </div>

      {seed.disclaimer && <Disclaimer />}
      {seed.optional && (
        <Disclaimer>
          정부 제도가 아닌 민간·선택 준비예요. 꼭 하지 않아도 되고, 특정 상품이나 업체를 권하지 않아요.
        </Disclaimer>
      )}
    </main>
  );
}
