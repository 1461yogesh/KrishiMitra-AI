-- Run once in a dedicated Supabase project. The FastAPI service owns access checks.
create table if not exists public.km_records (
  id text primary key,
  owner_id text not null,
  kind text not null,
  body jsonb not null,
  rev integer not null default 1,
  created bigint not null
);
create index if not exists km_owner_kind on public.km_records(owner_id,kind,created desc);
create index if not exists km_kind on public.km_records(kind,created desc);
alter table public.km_records enable row level security;
revoke all on public.km_records from public, anon, authenticated;
grant select, insert, update, delete on public.km_records to service_role;
