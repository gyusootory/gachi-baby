# 가치작명소 엔진 (원본 그대로)

- 출처: gyusootory/gachi-naming `docs/index.html` 의 성명학 엔진 스크립트(최신 커밋 6b12e6d · 엔진은 317b7ab와 동일)
- `engine.js`: 사주·오행·음양·81수리·발음오행·점수 계산. 한 글자도 고치지 않았다.
- `../data/core.json`: 엄선 한자 575자 + 성씨 115개 (`HANJA`, `SURNAMES`)
- `../data/ext.json`: 인명용 확장 사전 6,846자 (`hanja-ext.js`의 `HANJA_EXT`) — '이름 풀이'에서만 따로 내려받음
- 관리자 전용 사전(`hanja-dict.js`)과 통계 수집 코드는 옮기지 않았다(가치육아는 이름·생일을 서버로 보내지 않음).
