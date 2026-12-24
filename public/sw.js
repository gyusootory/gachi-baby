// 가치육아 오프라인 캐시 — 네트워크 우선, 실패하면 캐시
// v9.7.3: 전수 점검 — 월말생 타임라인 월 묶음, 미숙아 예정일 전 마이너스 교정연령, 예정일 지난 아이의 '출생을 기다리는 중' 문구를 고쳤다.
// v9.7.2: 임신 주수 표기를 병원·산모수첩과 같은 '33주 1일' 방식으로 바꿨다(주가 바뀌는 날 하루 어긋나던 문제).
// v9.7.1: 네이버 서치어드바이저 인증 태그 추가.
// v9.7: 검색용 정적 가이드(guide·benefits·vaccines·faq.html)와 robots.txt·sitemap.xml을 추가했다 —
//       이 파일들은 서비스워커가 가로채지 않고 항상 서버에서 그대로 받는다.
// v9.6: 관리자 화면 아이콘을 실서비스와 같은 세트(-v6)로 맞추고, 거주 지역 목록을 가나다순·기본값 서울특별시로 바꿨다.
// v10.7.6: v10.7.4·v10.7.5에서 빠진 캐시 키 올림 — 설치된 앱도 새 공유 문구·og-image-v10을 받게.
// v10.7.4: 공유 문구·공유 이미지를 작명·길일찾기·육아 일정 통합 앱으로 바꿨다(og-image-v10 — 칩 '무료 작명', 카카오톡 캐시 회피).
// v10: 아이콘 -v7·공유 이미지 og-image-v8(크림 배경, 파란색 제거)로 교체.
// v10: 가치 패밀리(길일찾기·아기 작명·육아 가이드) 통합 + 베이비트렌드 톤 — 새 화면·청크를 받도록 캐시 이름을 바꾼다.
// v9.5: 관리자 화면(/admin) 추가 — 관리자 화면은 캐시하지 않고, 앱 껍데기(index.html) 자리에 섞이지 않게 한다.
// v9.4: 앱 아이콘·파비콘·공유 이미지를 3D 클레이 캐릭터로 바꿨다(-v6 아이콘, og-image-v7) —
//       캐시 키를 올려 옛 플랫 아이콘이 남지 않게 비운다.
// v9.3: 설정 생년월일 연도 칸이 모바일에서 잘리지 않게 고쳤다 — 캐시 키를 올려
//       옛 화면(연도가 잘리던 버전)이 남지 않게 비운다.
// v9.2: 시기별 상세 시트에 '이 시기 부모의 역할' 카드를 더했다.
// v9.1: 홈 동그란 아기 아이콘을 누르면 아이 정보 수정 시트가 열린다.
// v9: 시기별 3D 클레이 캐릭터 83종(public/characters) — 한 번 본 캐릭터는 오프라인에서도 그대로 보인다.
const CACHE = 'gachi-baby-v10.7.10-2026-12-24';
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-192-v7.png',
  '/icon-512-v7.png',
  '/favicon-32-v7.png',
  '/apple-touch-icon-v7.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // 지금 쓰는 v9.7.3 키만 남기고 이전 버전 캐시는 모두 지운다
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 관리자 화면은 서비스워커를 거치지 않는다 (항상 최신 · 앱 캐시와 분리)
  if (url.pathname.startsWith('/admin')) return;
  // 검색용 정적 파일(가이드 *.html, robots.txt, sitemap.xml, guide.css)도 거치지 않는다 —
  // 앱 껍데기(index.html) 캐시에 섞이거나 SPA 화면으로 바뀌지 않게
  if (/\.(html|xml|txt|css)$/.test(url.pathname) && url.pathname !== '/index.html') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      // 화면 껍데기는 항상 네트워크에서 새로 받는다(배포 직후 옛 화면이 남지 않게)
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/index.html', copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req)
          .then((res) => {
            if (
              res.ok &&
              (url.pathname.startsWith('/assets/') ||
                url.pathname.startsWith('/characters/') ||
                url.pathname.endsWith('.png'))
            ) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
            }
            return res;
          })
          .catch(() => Response.error())
    )
  );
});
