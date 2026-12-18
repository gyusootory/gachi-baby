import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink, RotateCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/store';
import { ScrollHint } from '../components/ScrollHint';
import { track } from '../lib/analytics';
import { todayISO } from '../lib/date';
import { formatDate } from '../lib/format';
import {
  GUIDE_ORIGIN,
  defaultCategorySlug,
  fetchCategories,
  fetchPosts,
  sanitizeHtml,
  type GuideCategory,
  type GuidePost,
} from '../lib/guideFeed';
import '../styles/modules.css';

/** 인터넷이 없거나 아직 글이 없을 때 대신 보여 주는 가치육아 자체 안내 글 */
const LOCAL_GUIDES = [
  { href: '/guide.html', title: '가치육아 이용 가이드', sub: '0~7세 육아 타임라인과 핵심 일정' },
  { href: '/benefits.html', title: '출산·육아 지원금 한눈에', sub: '부모급여·아동수당·첫만남이용권' },
  { href: '/vaccines.html', title: '예방접종·건강검진 일정', sub: '0~7세 국가예방접종·영유아 건강검진 시기' },
  { href: '/faq.html', title: '자주 묻는 질문', sub: '지원금·로타바이러스·미숙아 교정연령' },
];

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; posts: GuidePost[]; stale: boolean };

export default function Guide() {
  const { child } = useApp();
  const today = todayISO();
  const [cats, setCats] = useState<GuideCategory[]>([]);
  const [cat, setCat] = useState<number | null | undefined>(undefined); // undefined = 아직 기본 분류를 고르기 전
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [open, setOpen] = useState<GuidePost | null>(null);

  // 분류 목록 → 아이 시기에 맞는 기본 분류
  useEffect(() => {
    let alive = true;
    fetchCategories()
      .then((list) => {
        if (!alive) return;
        setCats(list);
        const slug = defaultCategorySlug(child?.birthDate, today);
        const hit = list.find((c) => c.slug === slug && c.count > 0);
        setCat(hit ? hit.id : null);
      })
      .catch(() => alive && setCat(null));
    return () => {
      alive = false;
    };
  }, [child?.birthDate, today]);

  const load = useCallback(() => {
    if (cat === undefined) return;
    setState({ kind: 'loading' });
    fetchPosts(cat)
      .then(({ posts, stale }) => setState({ kind: 'ready', posts, stale }))
      .catch(() => setState({ kind: 'error' }));
  }, [cat]);
  useEffect(load, [load]);

  const catName = useMemo(() => Object.fromEntries(cats.map((c) => [c.id, c.name])), [cats]);

  if (open) return <Reader post={open} catName={catName} onBack={() => setOpen(null)} />;

  return (
    <>
      <header className="appbar">
        <div>
          <p className="eyebrow">베이비트렌드</p>
          <h1>육아 가이드</h1>
        </div>
      </header>
      <main className="page" style={{ paddingTop: 0 }}>
        {cats.length > 0 && (
          <ScrollHint>
            <div className="mod-tabs" role="group" aria-label="분류">
              <button type="button" className="mod-tab" aria-pressed={cat === null} onClick={() => setCat(null)}>
                전체
              </button>
              {cats.map((c) => (
                <button key={c.id} type="button" className="mod-tab" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                  {c.name}
                </button>
              ))}
            </div>
          </ScrollHint>
        )}

        {state.kind === 'loading' && (
          <section className="mod-card" role="status" aria-live="polite" aria-label="글을 불러오는 중이에요">
            {[0, 1, 2].map((i) => (
              <div key={i} className="post-card" aria-hidden>
                <div className="post-thumb mod-skel" style={{ margin: 0 }} />
                <div style={{ flex: 1 }}>
                  <div className="mod-skel" style={{ height: 16, margin: '4px 0 8px' }} />
                  <div className="mod-skel" style={{ height: 12, width: '70%', margin: 0 }} />
                </div>
              </div>
            ))}
          </section>
        )}

        {state.kind === 'error' && (
          <div className="mod-empty" role="alert">
            <p>최신 글을 불러오지 못했어요</p>
            <p className="mod-note">인터넷 연결을 확인해 주세요. 아래 가치육아 안내 글은 바로 볼 수 있어요.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={load}>
              <RotateCw size={15} /> 다시 시도
            </button>
          </div>
        )}

        {state.kind === 'ready' && (
          <>
            {state.stale && <p className="mod-note mod-warn">최신 글을 불러오지 못했어요 · 마지막으로 받아 둔 글을 보여 드려요</p>}
            {state.posts.length === 0 ? (
              <div className="mod-empty">
                <p>{cat ? '이 분류에는 아직 글이 없어요' : '베이비트렌드에 곧 새 글이 올라와요'}</p>
                <p className="mod-note">그동안 아래 가치육아 안내 글을 먼저 읽어 보세요.</p>
              </div>
            ) : (
              <section className="mod-card">
                {state.posts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="post-card"
                    onClick={() => {
                      setOpen(p);
                      window.scrollTo(0, 0);
                      track('module_use', { name: 'guide', action: 'read' });
                    }}
                  >
                    {p.image ? <img className="post-thumb" src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
                    <div style={{ minWidth: 0 }}>
                      <div className="post-title">{p.title}</div>
                      <div className="post-excerpt">{p.excerpt}</div>
                      <div className="mod-item-sub num" style={{ marginTop: 4 }}>
                        {formatDate(p.date.slice(0, 10))}
                        {p.categories[0] && catName[p.categories[0]] ? ` · ${catName[p.categories[0]]}` : ''}
                      </div>
                    </div>
                  </button>
                ))}
              </section>
            )}
          </>
        )}

        <section className="mod-card">
          <h3>가치육아 안내 글</h3>
          <ul className="mod-list">
            {LOCAL_GUIDES.map((g) => (
              <li key={g.href} className="mod-item">
                <a href={g.href} className="mod-item-title" style={{ color: 'inherit' }}>
                  {g.title}
                </a>
                <div className="mod-item-sub">{g.sub}</div>
              </li>
            ))}
          </ul>
        </section>

        <p className="mod-note mt-4">
          글은 육아 정보 사이트{' '}
          <a href={GUIDE_ORIGIN} target="_blank" rel="noreferrer noopener">
            베이비트렌드
          </a>
          에서 가져와요. 의학적 판단이 필요하면 꼭 의료진과 상담해 주세요. <Link to="/home">홈으로</Link>
        </p>
      </main>
    </>
  );
}

function Reader({ post, catName, onBack }: { post: GuidePost; catName: Record<number, string>; onBack: () => void }) {
  const html = useMemo(() => sanitizeHtml(post.contentHtml), [post.contentHtml]);
  return (
    <>
      <header className="appbar">
        <button type="button" className="icon-btn" aria-label="목록으로" onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="eyebrow">{post.categories.map((c) => catName[c]).filter(Boolean).join(' · ') || '육아 가이드'}</p>
        </div>
      </header>
      <main className="page" style={{ paddingTop: 0 }}>
        <article className="mod-card">
          <h1 style={{ fontSize: 21, lineHeight: 1.4, margin: '0 0 6px' }}>{post.title}</h1>
          <p className="mod-item-sub num">{formatDate(post.date.slice(0, 10))}</p>
          {/* sanitizeHtml: 허용 목록의 태그·속성만 남긴 HTML */}
          <div className="reader" dangerouslySetInnerHTML={{ __html: html }} />
        </article>
        <a className="btn btn-secondary mt-4" href={post.link} target="_blank" rel="noreferrer noopener">
          <ExternalLink size={16} /> 베이비트렌드 원문에서 보기
        </a>
        <button type="button" className="btn btn-ghost mt-3" onClick={onBack}>
          목록으로
        </button>
      </main>
    </>
  );
}
