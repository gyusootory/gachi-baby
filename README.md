# 👶 가치육아 (gachi-baby)

> 우리 아이 날짜로, 잊지 않게.

아이 **생년월일 하나**만 입력하면 0~7세(84개월) 동안 해야 할 **지원금·행정·건강·보육** 일정 86개가 우리 아이 날짜로 계산되고, 홈 화면에서 **오늘 당장 할 일 5개**만 보여주는 로그인 없는 웹앱입니다.

- 라이브: https://gachi-baby.web.app
- 스택: React 18 + Vite + TypeScript + Tailwind CSS v4
- 데이터: 정적 JSON 번들(서버 DB 없음), 기기 localStorage 저장
- 테스트: Vitest 275개 · 14개 파일 (7탭 v10.2 · 작명 최신판 v10.1 · 길일·작명·가이드 v10 · 날짜 엔진·상태·정렬·캘린더 그리드·캘린더 파일·데이터 무결성·다자녀 마이그레이션·캐릭터 매핑·아이 정보 폼·부모의 역할 53단계·앱 아이콘/공유 이미지·관리자 통계·검색 가이드 페이지·전 기간 전수 점검)
- 관리자: https://gachi-baby.web.app/admin (방문자·순 방문자·주 사용 기능·유입 경로 통계)

## 핵심 기능

| 기능 | 설명 |
|---|---|
| 가치 패밀리 (v10) | 하단 4탭(홈·길일찾기·작명·가이드) + 홈 4열 런처. 길일찾기(가치택일 엔진 오프라인 이식: 출산(제왕절개)·결혼·이사·개업·계약), 아기 작명(가치작명소 엔진·한자 사전은 별도 청크), 육아 가이드(베이비트렌드 글, 10분 캐시·오프라인 안내·sanitize). 프로필은 읽기만, 예정일 반영은 확인 버튼으로만 |
| 하단 7탭 (v10.2) | 원래 탭(홈·타임라인·캘린더·정보)을 모두 되살리고 길일·작명·가이드를 더한 7탭. 홈의 ‘가치 패밀리’ 안내 영역은 제거. 원본 v9.7.3과 화면별 버튼·링크를 자동 대조해 빠진 기능 0개 확인 |
| 아기 작명 최신판 (v10.1) | 가치작명소 최신본(6b12e6d) 기능 전부: 이름 추천·한자 찾기·이름 비교·저장 4탭, 무관 성별, 음력·윤달, 경도 보정, 항렬자, 외자, 이름 분위기 6가지·첫/끝 글자·흔한 정도, 새 이름 조합, 부모 사주 함께 고려, 상세 감명(오행 보완·81수리 시기별·점수 구성·같은 소리 다른 한자), 공유·복사, 가족 투표 링크(투표는 가치작명소 화면에서). 원본과 같은 입력이면 같은 순위가 나오는지 브라우저로 대조함. 기본 테마 라이트·다크 밝게·시각 입력은 시·분 셀렉트(아이폰 넘침 해결) |
| 베이비트렌드 톤 (v10) | `src/styles/babytrend.css` — 크림 `#FAF7F1`·파인그린 `#1E5349`·테라코타 `#C4603F`, 다크 `#12211D`, 제목 서체 경기천년제목체 |
| 3스텝 온보딩 | 태명(선택) → 생년월일/출생예정일 → 출생 주수·지역·출생 순위(선택) |
| 다자녀 (v7) | 첫째·둘째·셋째… 한 기기에 여러 아이 등록, 상단 칩으로 원탭 전환, 아이마다 완료 체크·캘린더 파일 따로 |
| 시기별 성장 (v8) | 임신 주차별(4~42주)·월령·연령별 평균 크기와 발육 스토리텔링, 홈 시기 카드→상세 시트 |
| 부모의 역할 (v9.2) | 상세 시트에 그 시기 부모가 챙길 일 2~3가지 카드 — 출산 전 39단계·출산 후 14단계 모두 |
| 아이 정보 수정 (v9.1) | 홈 동그란 아기 아이콘을 누르면 지금 보는 아이의 정보 수정 시트(이름·예정일/생년월일·성별·출생 주수·지역·출생 순위). 설정과 같은 입력 칸을 쓴다 |
| 시기별 캐릭터 (v9) | 임신 4~42주 + 출생 후 아들/딸 0개월~만 7세 3D 클레이 캐릭터 83종(`public/characters`). 홈 진행률 링·시기 카드·성장 시트에 지금 시기 캐릭터가 보이고, 아이 정보에서 성별(아직 몰라요·아들·딸)을 고른다 |
| 홈 요약 | 3칸(이번 주 마감·받을 돈·놓친 마감)을 누르면 해당 내역 전체를 바텀시트로 |
| 홈 Top 5 | 점수식(긴급도·금액·되돌릴 수 없음·연계)으로 정렬, 더보기로 5개씩 |
| 84개월 타임라인 | 월 단위 아코디언, 4개 카테고리 필터, 행에서 바로 완료 체크 |
| 월간 달력 | 월 이동, 날짜별 카테고리 점, 날짜를 누르면 그날 일정·완료 토글 |
| 캘린더에 등록하기 | 카테고리·알림(7일 전/하루 전/당일 아침) 선택해 기기 캘린더 앱으로 |
| 상세 모달 | 기간·이유·준비물 체크·공식 링크·지도·출처(FACT_LEDGER)·이어지는 단계 |
| 설정 2탭 | 아이 정보 / 기기 정보(위젯·화면·데이터) |
| 위젯 | 웹앱 한계 안내 + Scriptable 코드/데이터 원클릭 복사 |
| PWA | 홈 화면 설치, 오프라인 캐시, 다크 모드 |
| 관리자 통계 (v9.5) | `/admin` — 일별·주별·월별 순 방문자/방문 수/신규, 기간 직접 선택·지난 기간 대비, 주 사용 기능, 화면별 이용, 이용 흐름, 유입 경로(검색어·글 주소·홍보 링크), 시간대·요일, 많이 완료한 일정, 기기·실행 방식, CSV |

## 계산 규칙 (요약)

- `addMonths`는 일(day) 유지·말일 보정 (`2027-01-31 +1M = 2027-02-28`)
- `resolve(offset, birth)` = `+ y*12+m 개월` → `+ d일` → `+ plusDays` → `- minusDays`
- 기간 끝(`to`)도 그날 포함, 별도 월말 해석 없음
- 미숙아(37주 미만) 교정연령은 24개월 미만에서만, 건강검진 차수·기간은 생활연령
- Top3 점수 = `0.4*긴급도 + 0.25*금액 + 0.25*되돌릴 수 없음 + 0.1*연계`

토리(2027-02-02) 기준 스냅샷: 로타 1차 마감 2027-05-17, 검진 2차 2027-06-02~2027-08-02, 취학통지 2033-12-03~12-20, 초등 입학 2034-03-02.

## 개발

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest 168개
npm run build    # dist/
```

## 배포

Firebase Hosting `gachi-naming` 프로젝트의 `gachi-baby` 사이트로 배포합니다.

```bash
firebase deploy --only hosting:gachi-baby --project gachi-naming
```

`main` 브랜치에 푸시하면 `.github/workflows/firebase-deploy.yml`이 테스트·빌드 후 자동 배포합니다.

필요한 GitHub Secret은 두 개입니다.

| 이름 | 값 |
|---|---|
| `FIREBASE_SA_B64` | Firebase 서비스 계정 JSON을 base64로 인코딩한 한 줄 (`base64 -w0 service-account.json`) — 워크플로가 디코드해 `GOOGLE_APPLICATION_CREDENTIALS`로 씁니다 |
| (자동) `GITHUB_TOKEN` | GitHub이 제공 |

> 서비스 계정 키를 바꿀 때는 `base64 -w0 새키.json` 결과를 `FIREBASE_SA_B64`에 저장하세요.
> (GitHub 웹에서 보안상 2단계 인증이 필요할 수 있습니다.)

`.github/workflows/firebase-deploy.yml`은 같은 내용을 **JSON 형식**(YAML 1.2의 부분집합)으로 담고 있습니다.
GitHub이 그대로 읽어 실행하며, 블록 YAML로 바꾸고 싶다면 웹 편집기에서 자유롭게 바꿔도 됩니다.

## 코드 규칙

- `tsconfig.json`에 `noUnusedLocals`·`noUnusedParameters`가 켜져 있어, 쓰지 않는 변수·import는 `npm run build`에서 막힙니다.
- 시기별 그림은 `public/characters`의 3D 클레이 캐릭터만 씁니다. v8의 코드 드로잉 아이콘(`BabyStageIcon`)은 v9에서 걷어냈습니다.
- 앱 아이콘(`icon-*-v7.png`·`apple-touch-icon-v7.png`·`favicon-*-v7.png`)과 공유 이미지(`og-image-v8.png`)는 크림 배경 + 3D 캐릭터(`boy_12m`)로 만듭니다(v10). 생성 스크립트는 `scripts/brand/`에 있습니다: `cutout.py`(드라이브 2048px 원본 → `source/boy_12m_cutout.webp`) → `make_icons.py`(아이콘 6종) · `shot_home.mjs`(새 홈 화면 캡처, `vite preview` 필요) → `make_og.mjs`(`og-image.html`을 1200×630으로 촬영). 온보딩 로고도 `icon-192-v7.png`를 씁니다. 그림을 바꿀 때는 파일명 버전을 올리고 `index.html`·`admin.html`·`manifest.webmanifest`·`public/sw.js`·정적 가이드 4장을 함께 고칩니다.
- 화면에 쓰지 않는 데이터 필드는 두지 않습니다. 시기 카드 문구는 `tag`·`line`·`story`·`points`·`parentRole`에만 있습니다.
- 완료 체크는 `src/lib/useToggleCheck.ts` 하나를 홈·타임라인·캘린더·상세 시트가 함께 씁니다(문구·저장 규칙이 갈라지지 않게).
- 날짜 입력은 `DateSelect`(`년·월·일` 세 칸) 하나만 씁니다. 온보딩·설정·아이 정보 시트가 같은 부품을 씁니다.

## 데이터 정책

- 금액·기한·접종 월령은 `data/events.json` + `data/facts.json`(FACT_LEDGER)에 있는 값만 사용합니다.
- 모든 카드에 `src`(출처 ID)와 `verifiedAt`이 있어야 렌더합니다.
- 지자체 지원금은 남양주시(V18·V19)만 금액을 표시하고, 다른 지역은 금액 없이 확인 링크만 보여줍니다.
- 2027-07-01 개편안은 `tentative`로 표시하고 금액을 강조하지 않습니다.
- 의료 카드에는 고정 문구: “이 정보는 참고용이며, 최종 판단은 의료진과 상담하세요.”
- 로그인·본인인증·광고·결제·구독이 없습니다. 아이 정보는 기기에서만 저장됩니다.
- 익명 이용 통계(v9.5)는 기록 이름·무작위 방문자 ID·기기·유입 경로·일정 ID만 보냅니다. 아이 이름·생년월일·성별·지역·출생 순위는 보내지 않습니다(`tests/v95.test.ts`가 확인).

## 구조

```
data/events.json       이벤트 86개 (4개 카테고리)
data/facts.json        FACT_LEDGER 41건
src/lib/date.ts        날짜 계산
src/lib/engine.ts      상태·점수·Top3·그룹
src/lib/ics.ts         .ics 생성 (VALARM·폴딩)
src/lib/store.tsx      localStorage 상태
src/pages/             온보딩·홈·타임라인·캘린더·설정·정보
src/components/        카드·상세 모달·위젯 모달·아이 정보 시트
src/lib/analytics.ts   익명 이용 통계 수집 (개인정보 없음)
src/admin/             관리자 화면 (admin.html → main.ts · stats.ts 계산)
supabase/baby_events.sql  통계 표 만들기 SQL
tests/*.test.ts        275개 테스트 (engine·v6·v6.1·v7·v8·v9·v9.1·v9.2·v9.4·v9.5·v9.7·v10·v10.1·audit)
```

## 관리자 통계 (v9.5)

가치작명소·가치택일 관리자와 같은 구조입니다. 앱이 Supabase `baby_events` 표에 익명 기록을 한 줄씩 남기고, `/admin`에서 관리자 로그인 후 브라우저가 계산해 보여 줍니다.

**처음 한 번만 설정**
1. 가치택일이 쓰는 Supabase 프로젝트(gachi-taekil) → **SQL Editor**에 `supabase/baby_events.sql` 전체를 붙여넣습니다.
2. 맨 아래 `admin@example.com`을 관리자 이메일로 바꾸고 **Run**.
3. `https://gachi-baby.web.app/admin`에서 가치택일 관리자와 같은 계정으로 로그인합니다.

- 설정 전에도 `/admin?demo`로 예시 데이터 화면을 볼 수 있습니다.
- 관리자 화면 아래 **‘이 기기의 방문은 통계에서 빼기’**를 누르면 내 휴대폰·PC 방문이 섞이지 않습니다.
- 실제 주소(https)에서만 기록합니다. 로컬 개발·Firebase 미리보기 주소·자동화 브라우저·관리자 화면은 기록하지 않습니다.
- 기록 종류를 늘릴 때는 `src/lib/analytics.ts`의 `EVENT_LABEL`에 이름표를 함께 추가합니다.


## 검색 노출 SEO·GEO (v9.7)

- `public/robots.txt`·`public/sitemap.xml` — 모든 봇 허용, 관리자 화면 제외
- 정적 가이드 `public/guide.html`·`benefits.html`·`vaccines.html`·`faq.html` (+`guide.css`) — 앱 번들 없이 바로 읽히는 HTML. 수치는 `data/facts.json` 기준
- `index.html` — canonical, 구글 서치콘솔 인증, 네이버 인증 자리(주석), SoftwareApplication·FAQPage JSON-LD, `<noscript>` 요약
- 서비스워커는 `*.html`(index 제외)·`.xml`·`.txt`·`.css`를 가로채지 않는다
