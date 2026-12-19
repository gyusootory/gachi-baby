/**
 * 라우트별 제목·설명·대표 주소(canonical)·og:url — 화면을 옮길 때 문서 머리 정보를 바꾼다(순수 함수 + 적용 함수).
 * index.html의 정적 값은 루트 기본값 그대로 두고, 런타임에만 갱신한다.
 */
export interface RouteMeta {
  path: string;
  title: string;
  description: string;
}

const ORIGIN = 'https://gachi-baby.web.app';
const ROOT_DESC =
  '아이 생년월일만 넣으면 출산지원금·부모급여·첫만남이용권 신청부터 국가예방접종 일정, 영유아 건강검진까지 0~7세 육아 타임라인을 날짜로 챙겨 드려요. 무료·회원가입 없음.';

export const ROUTE_META: Record<string, RouteMeta> = {
  '/': { path: '/', title: '가치육아 — 우리 아이 날짜로, 잊지 않게', description: ROOT_DESC },
  '/home': {
    path: '/home',
    title: '내 가치육아 홈 — 가치육아',
    description: '아이의 출산·육아 지원금과 예방접종, 지금 당장 할 일을 날짜로 챙겨 보세요.',
  },
  '/timeline': {
    path: '/timeline',
    title: '전체 일정 — 가치육아',
    description: '0~7세 지원금·행정·건강·보육 일정 86개를 시기와 상태별로 한눈에 확인해요.',
  },
  '/calendar': {
    path: '/calendar',
    title: '캘린더 — 가치육아',
    description: '육아 일정과 저장한 길일을 달력에서 함께 보고, 휴대폰 캘린더(.ics)로 등록해요.',
  },
  '/settings': {
    path: '/settings',
    title: '설정 — 가치육아',
    description: '아이 정보·가족 정보·테마·앱 정보(공식 출처 41건)를 설정하고 데이터를 관리해요.',
  },
  '/lucky-day': {
    path: '/lucky-day',
    title: '길일찾기 — 가치육아',
    description: '출산·결혼·이사·개업 길일을 날짜×시각 점수표와 점수 달력으로 찾아보세요. 가족 공유 링크까지 무료예요.',
  },
  '/naming': {
    path: '/naming',
    title: '아기 작명 — 가치육아',
    description: '생년월일 사주에 맞는 아기 이름을 추천하고 한자 찾기·이름 비교·상세 감명까지 무료로 확인해요. 입력값은 이 기기에만 저장돼요.',
  },
};

/** 쿼리·해시·끝 슬래시를 떼고 메타를 찾는다. /about은 설정, 모르는 경로는 루트 */
export function routeMeta(pathname: string): RouteMeta & { canonical: string } {
  let p = String(pathname || '/').split(/[?#]/)[0] || '/';
  if (p.length > 1) p = p.replace(/\/+$/, '') || '/';
  if (p === '/about') p = '/settings';
  const m = ROUTE_META[p] ?? ROUTE_META['/'];
  return { ...m, canonical: ORIGIN + m.path };
}

function setAttr(doc: Document, selector: string, attr: string, value: string) {
  const el = doc.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

/** 문서 머리 정보 갱신 — og:image·아이콘·theme-color는 건드리지 않는다. 요소가 없으면 조용히 넘어간다 */
export function applyRouteMeta(pathname: string, doc: Document = document): void {
  const m = routeMeta(pathname);
  doc.title = m.title;
  setAttr(doc, 'meta[name="description"]', 'content', m.description);
  setAttr(doc, 'link[rel="canonical"]', 'href', m.canonical);
  setAttr(doc, 'meta[property="og:url"]', 'content', m.canonical);
  setAttr(doc, 'meta[property="og:title"]', 'content', m.title);
  setAttr(doc, 'meta[property="og:description"]', 'content', m.description);
  setAttr(doc, 'meta[name="twitter:title"]', 'content', m.title);
  setAttr(doc, 'meta[name="twitter:description"]', 'content', m.description);
}
