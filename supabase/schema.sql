-- MR1 — جداول المزامنة (اختياري)
-- نفّذ الملف ده في Supabase SQL Editor لو عايز تزامن ملفات المواقع والسجل بين الأجهزة.

create table if not exists public.mr1_profiles (
  id text primary key,
  name text not null,
  url_pattern text,
  data jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists public.mr1_runs (
  id text primary key,
  ts bigint not null,
  site text,
  url text,
  question text,
  answer text,
  mode text,
  status text,
  note text,
  created_at timestamptz default now()
);

create index if not exists mr1_runs_ts_idx on public.mr1_runs (ts desc);

alter table public.mr1_profiles enable row level security;
alter table public.mr1_runs enable row level security;

-- ⚠️ سياسات مفتوحة للـ anon key — للاستخدام الشخصي فقط.
-- لو المشروع هيتشارك، اقفل السياسات دي واستخدم auth.uid() في الفلترة.
drop policy if exists "mr1 profiles open" on public.mr1_profiles;
create policy "mr1 profiles open" on public.mr1_profiles for all using (true) with check (true);

drop policy if exists "mr1 runs open" on public.mr1_runs;
create policy "mr1 runs open" on public.mr1_runs for all using (true) with check (true);
