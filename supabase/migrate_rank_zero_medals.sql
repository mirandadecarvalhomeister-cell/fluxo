-- Executar após migrate_rank_zero_subscriptions.sql.
begin;
alter table public.rank_zero_supporters
  add column if not exists tier smallint not null default 1 check(tier between 1 and 3);

-- Benefícios permanentes. O número de cortes reservados corresponde ao maior tier pago.
create or replace function public.rank_zero_support_award(p_player uuid,p_tier integer)
returns void language sql security definer set search_path = '' as $$
  update public.rank_zero_supporters set tier=greatest(tier,p_tier)
  where player_id=p_player and p_tier between 1 and 3;
$$;
revoke all on function public.rank_zero_support_award(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.rank_zero_support_award(uuid,integer) to service_role;

create or replace function public.rank_zero_medal()
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select tier from public.rank_zero_supporters where player_id=auth.uid()),0);
$$;
revoke all on function public.rank_zero_medal() from public,anon,authenticated,service_role;
grant execute on function public.rank_zero_medal() to authenticated;
commit;
