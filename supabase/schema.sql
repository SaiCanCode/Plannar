-- PLANNAR database schema (Supabase / PostgreSQL)
-- Safe to run more than once: every statement is idempotent.
-- How to use: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  due_date date,
  due_time time,
  completed boolean not null default false,
  completed_at timestamptz,
  priority text not null default 'medium',
  category text not null default '',
  goal_id uuid,
  "order" integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  target_date date,
  progress integer not null default 0,
  status text not null default 'active',
  "order" integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  start timestamptz not null,
  "end" timestamptz,
  color text not null default 'accent',
  all_day boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  author text not null default '',
  cover_url text,
  total_pages integer,
  pages_read integer not null default 0,
  status text not null default 'reading',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  count integer not null default 0,
  streak integer not null default 0,
  saved_days integer not null default 0,
  last_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind)
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null default current_date,
  content text not null default '',
  mood integer,
  sleep_hours numeric,
  water_glasses integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric(12, 2) not null default 0,
  category text not null default 'Other',
  spent_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text not null,
  exercise_name text not null,
  category text not null default '',
  duration_min integer not null default 0,
  calories numeric(8, 1) not null default 0,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  height_cm numeric(5, 1),
  weight_kg numeric(5, 1),
  age integer,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security: every row belongs to auth.uid() and nobody else.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'tasks', 'goals', 'schedule_blocks', 'books', 'habits',
    'journal_entries', 'expenses', 'exercise_logs', 'user_profiles'
  ]
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "plannar_owner_all" on public.%I;', t);
    execute format(
      'create policy "plannar_owner_all" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);',
      t
    );
  end loop;
end $$;

-- Helpful indexes for the dashboard queries.
create index if not exists tasks_user_created_idx on public.tasks (user_id, created_at desc);
create index if not exists goals_user_created_idx on public.goals (user_id, created_at desc);
create index if not exists books_user_created_idx on public.books (user_id, created_at desc);
create index if not exists expenses_user_spent_idx on public.expenses (user_id, spent_at desc);
create index if not exists journal_user_date_idx on public.journal_entries (user_id, entry_date desc);
create index if not exists exercise_logs_user_logged_idx on public.exercise_logs (user_id, logged_at desc);
