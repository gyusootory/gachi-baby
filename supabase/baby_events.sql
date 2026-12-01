-- =====================================================================
-- 가치육아 방문 통계 표 만들기 (가치택일과 같은 Supabase 프로젝트 gachi-taekil 에서 실행)
-- Supabase → SQL Editor → 아래 전체를 붙여넣고 → 맨 아래 'admin@example.com'을
-- 관리자 이메일로 바꾼 뒤 → Run
-- 여러 번 실행해도 안전합니다 (이미 있으면 건너뜀).
-- =====================================================================

-- 1) 기록 표: 방문·화면 이동·기능 사용을 한 줄씩 저장
--    개인정보(아이 이름·생년월일·지역 등)는 앱이 보내지 않습니다.
create table if not exists public.baby_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  event       text not null check (char_length(event) between 1 and 40),
  visitor     text not null check (char_length(visitor) <= 64),
  session     text check (char_length(session) <= 64),
  device      text check (device in ('mobile', 'desktop')),
  app_mode    text check (app_mode in ('web', 'app')),
  referrer    text check (char_length(referrer) <= 200),
  meta        jsonb not null default '{}'::jsonb check (pg_column_size(meta) < 2000)
);
create index if not exists baby_events_created_at_idx on public.baby_events (created_at desc);

-- 2) 보안 규칙(RLS): 누구나 '기록'만 할 수 있고, '조회'는 관리자 이메일로 로그인한 사람만
alter table public.baby_events enable row level security;

drop policy if exists "anyone can insert" on public.baby_events;
create policy "anyone can insert" on public.baby_events
  for insert to anon, authenticated with check (true);

drop policy if exists "admin can read" on public.baby_events;
create policy "admin can read" on public.baby_events
  for select to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com');   -- ← 관리자 이메일로 바꾸기

grant insert on public.baby_events to anon, authenticated;
grant select on public.baby_events to authenticated;

-- 3) (선택) Supabase 표 화면에서 한국 시간으로 보기: Table Editor → baby_events_kst
create or replace view public.baby_events_kst with (security_invoker = true) as
select id, (created_at at time zone 'Asia/Seoul') as kst_time, event, device, app_mode, referrer, meta, visitor, session, created_at
from public.baby_events
order by id desc;
grant select on public.baby_events_kst to authenticated;
