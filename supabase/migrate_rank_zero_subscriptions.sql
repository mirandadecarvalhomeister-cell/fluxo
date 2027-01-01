-- Executar no SQL Editor como administrador, depois de migrate_rank_zero_support.sql.
begin;

create table if not exists public.rank_zero_subscriptions (
  player_id uuid not null references auth.users(id) on delete cascade,
  livemode boolean not null,
  customer text not null unique,
  subscription text unique,
  status text,
  period_end timestamptz,
  ending boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (player_id, livemode)
);
alter table public.rank_zero_subscriptions enable row level security;
revoke all on table public.rank_zero_subscriptions from public, anon, authenticated, service_role;

-- Contas que podem assinar no modo de teste, em que nenhum valor é cobrado.
create table if not exists public.rank_zero_support_testers (
  player_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.rank_zero_support_testers enable row level security;
revoke all on table public.rank_zero_support_testers from public, anon, authenticated, service_role;

-- Segredo do webhook criado por rank-zero-preparar. Só o servidor lê ou grava.
create table if not exists public.rank_zero_stripe_secrets (
  livemode boolean primary key,
  secret text not null
);
alter table public.rank_zero_stripe_secrets enable row level security;
revoke all on table public.rank_zero_stripe_secrets from public, anon, authenticated, service_role;

create or replace function public.rank_zero_stripe_secret(p_livemode boolean, p_secret text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_secret is not null then
    insert into public.rank_zero_stripe_secrets values (p_livemode, p_secret)
    on conflict (livemode) do update set secret = excluded.secret;
  end if;
  return (select secret from public.rank_zero_stripe_secrets where livemode = p_livemode);
end;
$$;
revoke all on function public.rank_zero_stripe_secret(boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.rank_zero_stripe_secret(boolean, text) to service_role;

create or replace function public.rank_zero_support_read(p_player uuid, p_livemode boolean)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'supporter', exists (select 1 from public.rank_zero_supporters where player_id = p_player),
    'tester', exists (select 1 from public.rank_zero_support_testers where player_id = p_player),
    'customer', s.customer,
    'status', s.status,
    'until', s.period_end,
    'ending', coalesce(s.ending, false)
  )
  from (select 1) as one
  left join public.rank_zero_subscriptions s on s.player_id = p_player and s.livemode = p_livemode;
$$;

-- Guarda o cliente do Stripe uma única vez por conta e devolve o que ficou valendo.
create or replace function public.rank_zero_support_customer(p_player uuid, p_livemode boolean, p_customer text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.rank_zero_subscriptions (player_id, livemode, customer)
  values (p_player, p_livemode, p_customer)
  on conflict (player_id, livemode) do nothing;
  return (select customer from public.rank_zero_subscriptions
          where player_id = p_player and livemode = p_livemode);
end;
$$;

-- Devolve false quando a conta não existe mais, para que a assinatura seja encerrada.
create or replace function public.rank_zero_support_sync(
  p_player uuid, p_livemode boolean, p_customer text, p_subscription text,
  p_status text, p_period_end timestamptz, p_ending boolean, p_paid boolean
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  perform 1 from auth.users where id = p_player for key share;
  if not found then return false; end if;

  insert into public.rank_zero_subscriptions as s
    (player_id, livemode, customer, subscription, status, period_end, ending)
  values (p_player, p_livemode, p_customer, p_subscription, p_status, p_period_end, p_ending)
  on conflict (player_id, livemode) do update
    set customer = excluded.customer, subscription = excluded.subscription, status = excluded.status,
        period_end = excluded.period_end, ending = excluded.ending, updated_at = now()
    -- O fim de uma assinatura antiga não apaga a que está valendo.
    where s.subscription is null or s.subscription = excluded.subscription
       or excluded.status not in ('canceled', 'incomplete_expired');

  if p_paid then
    insert into public.rank_zero_supporters (player_id) values (p_player)
    on conflict (player_id) do nothing;
  end if;
  return true;
end;
$$;

revoke all on function public.rank_zero_support_read(uuid, boolean) from public, anon, authenticated, service_role;
revoke all on function public.rank_zero_support_customer(uuid, boolean, text) from public, anon, authenticated, service_role;
revoke all on function public.rank_zero_support_sync(uuid, boolean, text, text, text, timestamptz, boolean, boolean) from public, anon, authenticated, service_role;
grant execute on function public.rank_zero_support_read(uuid, boolean) to service_role;
grant execute on function public.rank_zero_support_customer(uuid, boolean, text) to service_role;
grant execute on function public.rank_zero_support_sync(uuid, boolean, text, text, text, timestamptz, boolean, boolean) to service_role;

commit;
