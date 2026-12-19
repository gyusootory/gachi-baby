-- ══════════════════════════════════════════════════════════════
-- 가치육아 통합앱 · 구 가치작명소 데이터 1회 이관 안내
--
-- 옮기는 곳: 구 가치작명소 프로젝트(ref: xwlmclwozhhyoomhmwza)  →  메인 프로젝트(ref: hpwcvfscxeuupkhgzxke)
-- 키는 이 파일에 적지 않는다. 두 프로젝트의 Supabase 대시보드 SQL Editor에서 사람이 직접 실행한다.
--
-- 순서
--   0) 메인 프로젝트에서 supabase/naming.sql 을 먼저 실행한다(표 4개 생성).
--   1) 구 프로젝트 SQL Editor에서 아래 [1단계] 쿼리 Run → 결과 stmt 열 전체 복사
--      → 메인 프로젝트 SQL Editor에 붙여넣고 Run  (관리자 추가 한자 hanja_extra)
--      (또는 구 프로젝트 Table Editor → CSV 내보내기 → 메인 Table Editor → Import CSV, id 열 제외)
--   2) (필요하면) 구 프로젝트에서 [2단계] 쿼리 Run → stmt 복사 → 메인에서 Run  (제보 처리 기록 report_done → naming_reports)
--   3) 메인 프로젝트에서 [확인] 쿼리로 건수를 구 프로젝트와 비교한다.
--
-- 주의
--   - 구 가치작명소 통계 표(events)는 옮기지 않는다. 통합앱 통계는 메인 baby_events에 새로 쌓인다.
--   - 여러 번 실행하면 같은 행이 또 들어간다. 1·2단계는 한 번만 실행한다.
--   - 이관 뒤 앱·관리자 화면은 메인 프로젝트 하나만 읽는다.
-- ══════════════════════════════════════════════════════════════

-- [1단계] 구 프로젝트에서 실행 — hanja_extra INSERT 문 만들기
select format(
  'insert into public.hanja_extra (ch, eum, hun, strokes, elem, radical, meaning, notice, created_at) values (%L, %L, %L, %s, %L, %L, %L, %s, %L);',
  ch, eum, hun, strokes, elem, radical, meaning, notice, created_at
) as stmt
from public.hanja_extra
order by created_at asc;

-- [2단계] 구 프로젝트에서 실행 — report_done → naming_reports INSERT 문 만들기
--   key 형식: '음|한자' = 처리 완료(done), 'x:음|한자' = 처리 불가(impossible)
select format(
  $f$insert into public.naming_reports (eum, hanja, hun, src, forced, status, handled_at) values (%L, %L, '', '', false, %L, now());$f$,
  case when key like 'x:%' then split_part(substr(key, 3), '|', 1) else split_part(key, '|', 1) end,
  case when key like 'x:%' then split_part(substr(key, 3), '|', 2) else split_part(key, '|', 2) end,
  case when key like 'x:%' then 'impossible' else 'done' end
) as stmt
from public.report_done
where char_length(case when key like 'x:%' then split_part(substr(key, 3), '|', 1) else split_part(key, '|', 1) end) <= 2
  and char_length(case when key like 'x:%' then split_part(substr(key, 3), '|', 2) else split_part(key, '|', 2) end) <= 2
  and (
    (case when key like 'x:%' then split_part(substr(key, 3), '|', 1) else split_part(key, '|', 1) end) <> ''
    or (case when key like 'x:%' then split_part(substr(key, 3), '|', 2) else split_part(key, '|', 2) end) <> ''
  )
order by key;

-- [확인] 메인 프로젝트에서 실행 — 구 프로젝트 건수와 같은지 비교
-- select count(*) from public.hanja_extra;
-- select status, count(*) from public.naming_reports group by status;
