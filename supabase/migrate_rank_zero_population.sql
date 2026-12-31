-- Quantos jogadores o Rank Zero tem. O jogo usa este número para decidir se o
-- portal que ninguém abriu fecha sozinho (menos de 100) ou rompe (100 ou mais).
-- Devolve só o total, sem nenhum dado de conta. Pode ser executada mais de uma vez.
begin;

create or replace function public.rank_zero_population()
returns integer
language sql stable security definer
set search_path = ''
as $$
  select count(*)::integer from public.rank_zero_players;
$$;

revoke all on function public.rank_zero_population() from public, anon, authenticated, service_role;
grant execute on function public.rank_zero_population() to authenticated;

commit;
