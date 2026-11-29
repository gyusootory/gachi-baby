# 👶 가치육아 (gachi-baby)

> 우리 아이 날짜로, 잊지 않게.

아이 **생년월일 하나**만 입력하면 0~7세(84개월) 동안 해야 할 **행정·지원금·건강·보육·발달** 일정 86개가 우리 아이 날짜로 계산되고, 홈 화면에서 **오늘 당장 할 일 3개**만 보여주는 로그인 없는 웹앱입니다.

- 라이브: https://gachi-baby.web.app
- 스택: React 18 + Vite + TypeScript + Tailwind CSS v4
- 데이터: 정적 JSON 번들(서버 DB 없음), 기기 localStorage 저장
- 테스트: Vitest 25개 (날짜 엔진·상태·Top3·ICS·데이터 무결성)

## 핵심 기능

| 기능 | 설명 |
|---|---|
| 3스텝 온보딩 | 태명(선택) → 생년월일/출생예정일 → 출생 주수·지역·출생 순위(선택) |
| 홈 Top 3 | 지금 할 수 있는 일을 점수식(긴급도·금액·되돌릴 수 없음·연계)으로 정렬 |
| 놓친 마감 | 기한이 지난 항목을 따로 경고 (되돌릴 수 없는 항목 우선) |
| 84개월 타임라인 | 월 단위 아코디언, 5대 카테고리 필터, 상태 배지, 지난 일 접기 |
| 상세 모달 | 기간·이유·준비물 체크·공식 링크·지도·출처(FACT_LEDGER)·이어지는 단계 |
| 완료 체크 | localStorage 영속, 완료 취소 가능 |
| 아이 정보 수정 | 설정에서 생년월일·주수·지역·순위 변경 시 전체 일정 재계산 |
| .ics 내보내기 | 카테고리·알람(D-7/D-1/당일 09:00) 선택, VALARM 포함, 75옥텟 폴딩 |
| 위젯 | iOS 캘린더 위젯 안내 + Scriptable 코드/JSON 원클릭 복사 |
| PWA | 홈 화면 설치, 오프라인 캐시, 다크 모드 |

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
npm test         # Vitest 25개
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

## 데이터 정책

- 금액·기한·접종 월령은 `data/events.json` + `data/facts.json`(FACT_LEDGER)에 있는 값만 사용합니다.
- 모든 카드에 `src`(출처 ID)와 `verifiedAt`이 있어야 렌더합니다.
- 지자체 지원금은 남양주시(V18·V19)만 금액을 표시하고, 다른 지역은 금액 없이 확인 링크만 보여줍니다.
- 2027-07-01 개편안은 `tentative`로 표시하고 금액을 강조하지 않습니다.
- 의료 카드에는 고정 문구: “이 정보는 참고용이며, 최종 판단은 의료진과 상담하세요.”
- 로그인·본인인증·광고·결제·구독이 없습니다. 아이 정보는 기기에서만 저장됩니다.

## 구조

```
data/events.json       이벤트 86개 (5개 카테고리)
data/facts.json        FACT_LEDGER 41건
src/lib/date.ts        날짜 계산
src/lib/engine.ts      상태·점수·Top3·그룹
src/lib/ics.ts         .ics 생성 (VALARM·폴딩)
src/lib/store.tsx      localStorage 상태
src/pages/             온보딩·홈·타임라인·캘린더·설정·정보
src/components/        카드·상세 모달·위젯 모달
tests/engine.test.ts   25개 테스트
```
