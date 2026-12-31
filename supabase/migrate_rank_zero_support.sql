-- Executar no SQL Editor como administrador do projeto.
begin;

create table if not exists public.rank_zero_supporters (
  player_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table public.rank_zero_supporters enable row level security;
revoke all on table public.rank_zero_supporters from public, anon, authenticated, service_role;

create or replace function public.rank_zero_supporter()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rank_zero_supporters
    where player_id = auth.uid()
  );
$$;

revoke all on function public.rank_zero_supporter() from public, anon, authenticated, service_role;
grant execute on function public.rank_zero_supporter() to authenticated;

commit;
