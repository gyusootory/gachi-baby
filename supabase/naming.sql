-- ══════════════════════════════════════════════════════════════
-- 가치육아 통합앱 · 작명·공지 테이블 (메인 프로젝트 hpwcvfscxeuupkhgzxke 전용)
-- 기존 가치작명소 프로젝트(구 프로젝트)의 hanja_extra·report_done을 대체한다.
-- Supabase → SQL Editor → 아래 전체를 붙여넣고 Run (여러 번 실행해도 안전)
-- 관리자 이메일: 아래 'admin@example.com'을 모두 실제 관리자 이메일(메인 프로젝트 Auth 계정 하나)로 바꾼 뒤 실행
--   (공개 저장소라 실제 이메일은 적지 않는다 — baby_events.sql과 같은 방식)
-- ══════════════════════════════════════════════════════════════

-- 1) 관리자 추가 한자 — 앱은 공개 읽기, 관리자만 쓰기
create table if not exists public.hanja_extra (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ch text not null check (char_length(ch) between 1 and 2),
  eum text not null check (char_length(eum) between 1 and 10),
  hun text not null check (char_length(hun) between 1 and 40),
  strokes smallint not null check (strokes between 1 and 64),
  elem text not null check (char_length(elem) between 1 and 4),
  radical smallint check (radical is null or radical between 1 and 214),
  meaning text check (meaning is null or char_length(meaning) <= 100),
  notice boolean not null default true
);
create index if not exists hanja_extra_created_at_idx on public.hanja_extra (created_at asc);
alter table public.hanja_extra enable row level security;

drop policy if exists "hanja_extra public read" on public.hanja_extra;
create policy "hanja_extra public read" on public.hanja_extra
  for select to anon, authenticated using (true);

drop policy if exists "hanja_extra admin write" on public.hanja_extra;
create policy "hanja_extra admin write" on public.hanja_extra
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com')
  with check ((auth.jwt() ->> 'email') = 'admin@example.com');

grant select on public.hanja_extra to anon, authenticated;
grant insert, update, delete on public.hanja_extra to authenticated;
grant usage, select on sequence public.hanja_extra_id_seq to authenticated;

-- 2) 없는 한자 제보 — 앱은 익명 INSERT만, 읽기·처리 상태 변경은 관리자만
create table if not exists public.naming_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  eum text not null default '' check (char_length(eum) <= 2),
  hanja text not null default '' check (char_length(hanja) <= 2),
  hun text not null default '' check (char_length(hun) <= 12),
  src text not null default '' check (char_length(src) <= 20),
  forced boolean not null default false,
  status text not null default 'open' check (status in ('open','done','impossible')),
  handled_at timestamptz,
  check (eum <> '' or hanja <> '')
);
create index if not exists naming_reports_created_at_idx on public.naming_reports (created_at desc);
alter table public.naming_reports enable row level security;

drop policy if exists "naming_reports anon insert" on public.naming_reports;
create policy "naming_reports anon insert" on public.naming_reports
  for insert to anon, authenticated
  with check (status = 'open' and handled_at is null);

drop policy if exists "naming_reports admin read" on public.naming_reports;
create policy "naming_reports admin read" on public.naming_reports
  for select to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com');

drop policy if exists "naming_reports admin update" on public.naming_reports;
create policy "naming_reports admin update" on public.naming_reports
  for update to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com')
  with check ((auth.jwt() ->> 'email') = 'admin@example.com');

drop policy if exists "naming_reports admin delete" on public.naming_reports;
create policy "naming_reports admin delete" on public.naming_reports
  for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com');

grant insert on public.naming_reports to anon, authenticated;
grant select, update, delete on public.naming_reports to authenticated;
grant usage, select on sequence public.naming_reports_id_seq to anon, authenticated;

-- 3) 사용자 의견 — 앱은 익명 INSERT만, 읽기는 관리자만
create table if not exists public.naming_feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  msg text not null check (char_length(msg) between 1 and 500),
  tab text not null default '' check (char_length(tab) <= 20),
  device text not null default '' check (device in ('', 'mobile', 'pc'))
);
create index if not exists naming_feedback_created_at_idx on public.naming_feedback (created_at desc);
alter table public.naming_feedback enable row level security;

drop policy if exists "naming_feedback anon insert" on public.naming_feedback;
create policy "naming_feedback anon insert" on public.naming_feedback
  for insert to anon, authenticated with check (true);

drop policy if exists "naming_feedback admin read" on public.naming_feedback;
create policy "naming_feedback admin read" on public.naming_feedback
  for select to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com');

drop policy if exists "naming_feedback admin delete" on public.naming_feedback;
create policy "naming_feedback admin delete" on public.naming_feedback
  for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com');

grant insert on public.naming_feedback to anon, authenticated;
grant select, delete on public.naming_feedback to authenticated;
grant usage, select on sequence public.naming_feedback_id_seq to anon, authenticated;

-- 4) 공통 공지 — 앱은 공개 읽기, 관리자만 쓰기 (운영 탭)
create table if not exists public.app_notices (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  title text not null check (char_length(title) between 1 and 80),
  body text not null default '' check (char_length(body) <= 500),
  enabled boolean not null default true,
  modules text[] not null default array['baby','naming','luckyday']
    check (modules <@ array['baby','naming','luckyday']::text[]),
  starts_at timestamptz,
  ends_at timestamptz,
  check (starts_at is null or ends_at is null or starts_at <= ends_at)
);
create index if not exists app_notices_enabled_idx on public.app_notices (enabled, created_at desc);
alter table public.app_notices enable row level security;

drop policy if exists "app_notices public read" on public.app_notices;
create policy "app_notices public read" on public.app_notices
  for select to anon, authenticated using (true);

drop policy if exists "app_notices admin write" on public.app_notices;
create policy "app_notices admin write" on public.app_notices
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@example.com')
  with check ((auth.jwt() ->> 'email') = 'admin@example.com');

grant select on public.app_notices to anon, authenticated;
grant insert, update, delete on public.app_notices to authenticated;
grant usage, select on sequence public.app_notices_id_seq to authenticated;
