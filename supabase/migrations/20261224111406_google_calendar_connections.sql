create table google_calendar_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  scope text not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table google_calendar_connections enable row level security;
-- No policies added: only the service-role key (used server-side in the
-- Edge Function) can read/write this table. The anon key, and therefore
-- the frontend, gets nothing.