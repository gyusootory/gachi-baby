/**
 * 육아 가이드 — 베이비트렌드(baby.ktrend.info) 워드프레스 글을 읽어 오는 곳.
 * - 읽기만 한다(GET). 아이 정보·방문 기록은 어디로도 보내지 않는다.
 * - 10분 동안은 이 기기에 저장한 사본을 쓰고, 인터넷이 끊기면 마지막 사본을 보여 준다.
 * - 본문 HTML은 허용한 태그·속성만 남기고 모두 걸러 낸 뒤 화면에 넣는다.
 */
export const GUIDE_ORIGIN = 'https://baby.ktrend.info';
const API = `${GUIDE_ORIGIN}/wp-json/wp/v2`;
export const POSTS_URL = `${API}/posts?_embed&per_page=10`;
export const CATEGORIES_URL = `${API}/categories?per_page=100`;
export const CACHE_PREFIX = 'gachi-baby:guide-cache:';
export const TTL_MS = 10 * 60 * 1000;

export interface GuideCategory {
  id: number;
  slug: string;
  name: string;
  count: number;
}
export interface GuidePost {
  id: number;
  date: string;
  link: string;
  title: string;
  excerpt: string;
  contentHtml: string;
  categories: number[];
  image: string | null;
}

interface CacheBox<T> {
  at: number;
  data: T;
}

function readCache<T>(url: string): CacheBox<T> | null {
  try {
    const box = JSON.parse(localStorage.getItem(CACHE_PREFIX + url) || 'null') as CacheBox<T> | null;
    return box && typeof box.at === 'number' ? box : null;
  } catch {
    return null;
  }
}
function writeCache<T>(url: string, data: T) {
  try {
    localStorage.setItem(CACHE_PREFIX + url, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* 저장 공간이 꽉 차도 화면은 보여 준다 */
  }
}

/** 10분 안의 사본이 있으면 그것을, 아니면 새로 받는다. 받기에 실패하면 오래된 사본이라도 돌려준다 */
export async function cachedJSON<T>(url: string, now = Date.now()): Promise<{ data: T; stale: boolean }> {
  const box = readCache<T>(url);
  if (box && now - box.at < TTL_MS) return { data: box.data, stale: false };
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as T;
    writeCache(url, data);
    return { data, stale: false };
  } catch (err) {
    if (box) return { data: box.data, stale: true };
    throw err;
  }
}

/** HTML 조각에서 글자만 (제목·요약용) */
export function textOf(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

interface WpPost {
  id: number;
  date: string;
  link: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  content?: { rendered?: string };
  categories?: number[];
  _embedded?: { 'wp:featuredmedia'?: { source_url?: string }[] };
}

export function toPost(p: WpPost): GuidePost {
  const img = p._embedded?.['wp:featuredmedia']?.[0]?.source_url;
  return {
    id: p.id,
    date: p.date,
    link: safeUrl(p.link) ?? GUIDE_ORIGIN,
    title: textOf(p.title?.rendered ?? ''),
    excerpt: textOf(p.excerpt?.rendered ?? ''),
    contentHtml: p.content?.rendered ?? '',
    categories: p.categories ?? [],
    image: img ? safeUrl(img) : null,
  };
}

export function postsUrl(categoryId?: number | null): string {
  return categoryId ? `${POSTS_URL}&categories=${categoryId}` : POSTS_URL;
}
export async function fetchPosts(categoryId?: number | null): Promise<{ posts: GuidePost[]; stale: boolean }> {
  const { data, stale } = await cachedJSON<WpPost[]>(postsUrl(categoryId));
  return { posts: Array.isArray(data) ? data.map(toPost) : [], stale };
}
export async function fetchCategories(): Promise<GuideCategory[]> {
  const { data } = await cachedJSON<GuideCategory[]>(CATEGORIES_URL);
  return Array.isArray(data) ? data.filter((c) => c.slug !== 'uncategorized') : [];
}

/** 아이 시기 → 처음 보여 줄 분류(slug). 맞는 분류가 없으면 '전체' */
export function defaultCategorySlug(birthISO: string | undefined, todayISO: string): string | null {
  if (!birthISO) return null;
  if (birthISO > todayISO) return 'pregnancy-birth';
  const [by, bm] = birthISO.split('-').map(Number);
  const [ty, tm] = todayISO.split('-').map(Number);
  const months = (ty - by) * 12 + (tm - bm);
  return months < 12 ? 'newborn' : 'baby-health';
}

// ---------------------------------------------------------------------------
// 본문 정리(sanitize): 허용 목록에 없는 것은 모두 버린다
// ---------------------------------------------------------------------------
const ALLOWED = new Set([
  'p', 'br', 'strong', 'em', 'b', 'i', 'ul', 'ol', 'li', 'h2', 'h3', 'blockquote', 'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
]);
/** 통째로 버리는 태그(안의 글자까지) */
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'form', 'input', 'button', 'select', 'textarea', 'svg', 'math', 'link', 'meta', 'base', 'frame', 'frameset', 'video', 'audio', 'source']);
const ATTRS: Record<string, string[]> = {
  a: ['href'],
  img: ['src', 'alt', 'width', 'height'],
  th: ['colspan', 'rowspan'],
  td: ['colspan', 'rowspan'],
};

/** http(s) 주소만 통과. javascript:·data: 등은 버린다. 상대 주소는 원문 사이트 기준으로 바꾼다 */
export function safeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim(), GUIDE_ORIGIN);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

export function sanitizeHtml(html: string): string {
  const src = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const out = document.implementation.createHTMLDocument('');
  const box = out.createElement('div');

  const walk = (from: Node, to: Node) => {
    from.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE) {
        to.appendChild(out.createTextNode(n.textContent || ''));
        return;
      }
      if (n.nodeType !== Node.ELEMENT_NODE) return; // 주석 등은 버림
      const el = n as Element;
      const tag = el.tagName.toLowerCase();
      if (DROP.has(tag)) return;
      if (!ALLOWED.has(tag)) {
        walk(el, to); // 모르는 태그(div·span 등)는 껍데기만 벗기고 안의 내용은 살림
        return;
      }
      const copy = out.createElement(tag);
      for (const name of ATTRS[tag] ?? []) {
        const v = el.getAttribute(name);
        if (v == null) continue;
        if (name === 'href' || name === 'src') {
          const safe = safeUrl(v);
          if (safe) copy.setAttribute(name, safe);
        } else if (/^[\w\s.%-]{1,40}$/.test(v)) copy.setAttribute(name, v);
      }
      if (tag === 'a') {
        copy.setAttribute('target', '_blank');
        copy.setAttribute('rel', 'noreferrer noopener');
      }
      if (tag === 'img') {
        if (!copy.getAttribute('src')) return; // 주소가 안전하지 않은 그림은 통째로 버림
        copy.setAttribute('loading', 'lazy');
        copy.setAttribute('decoding', 'async');
        copy.setAttribute('referrerpolicy', 'no-referrer');
      }
      walk(el, copy);
      to.appendChild(copy);
    });
  };
  walk(src.body, box);
  return box.innerHTML;
}
