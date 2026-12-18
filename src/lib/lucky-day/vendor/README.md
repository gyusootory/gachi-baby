# 가치택일 계산 엔진 (원본 그대로)

`gyusootory/gachi-taekil` `public/js/`의 파일을 **고치지 않고** 가져왔다(커밋 f82f12e).
계산 결과가 가치택일 웹앱과 같아야 하므로 내용은 손대지 않고, 타입은 `../index.ts`에서 붙인다.

- `lunar.js` — korean-lunar-calendar (KASI 기준, MIT)
- `engine.js` — 만세력·생기복덕·황도·건제12신·결혼/이사/계약/개업 채점 (`globalThis.Taegil`)
- `birth.js` — 출산(제왕절개) 날짜×시진 채점 (`globalThis.TaekilBirth`)

엔진을 고칠 때는 가치택일 저장소에서 먼저 고치고 다시 복사한다.
