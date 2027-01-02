-- Selo de criador de conteúdo e aviso de ao vivo do Rank Zero.
-- Executar depois de migrate_rank_zero.sql. Pode ser executada mais de uma vez.
-- Não muda avatar, progresso, validador nem as funções do perfil e do ranking.
begin;

create table if not exists public.rank_zero_creators (
  player_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  -- Enquanto joga ao vivo, a página renova este prazo. Sem renovação, o aviso apaga sozinho.
  live_until timestamptz
);
alter table public.rank_zero_creators enable row level security;
revoke all on public.rank_zero_creators from public,anon,authenticated,service_role;

-- Só o administrador, no SQL Editor. Aceita o @ do Fluxo ou o nome do caçador. false tira o selo.
create or replace function public.rank_zero_creator(who text,give boolean default true)
returns text language plpgsql set search_path='' as $$
declare ids uuid[];label text;term text:=lower(trim(coalesce(who,'')));
begin
  if starts_with(term,'@') then
    select array_agg(u.id) into ids from public.profiles p join auth.users u on u.id::text=p.user_id
      where lower(ltrim(p.handle,'@'))=substr(term,2);
  else
    select array_agg(player_id) into ids from public.rank_zero_players where lower(avatar->>'name')=term;
  end if;
  if ids is null then raise exception 'Ninguém encontrado com %',who;end if;
  if cardinality(ids)>1 then raise exception 'Mais de uma conta usa %. Use o nome do caçador.',who;end if;
  select coalesce('caçador '||(avatar->>'name'),'ainda sem caçador') into label from public.rank_zero_players where player_id=ids[1];
  label:=who||' ('||coalesce(label,'ainda sem caçador')||')';
  if coalesce(give,false) then
    insert into public.rank_zero_creators(player_id) values(ids[1]) on conflict do nothing;
    return 'Selo de criador ativo: '||label;
  end if;
  delete from public.rank_zero_creators where player_id=ids[1];
  return 'Sem selo de criador: '||label;
end $$;
revoke all on function public.rank_zero_creator(text,boolean) from public,anon,authenticated,service_role;

-- Própria conta. Sem valor, só consulta. Devolve se tem o selo; quem não tem não fica ao vivo.
create or replace function public.rank_zero_live(go boolean default null)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if go is not null then
    update public.rank_zero_creators set live_until=case when go then now()+interval '3 minutes' end where player_id=auth.uid();
  end if;
  return exists(select 1 from public.rank_zero_creators where player_id=auth.uid());
end $$;

-- Entre os nomes que a página já mostra, quais são de criadores e quem está ao vivo.
create or replace function public.rank_zero_seals(names text[])
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(p.avatar->>'name',coalesce(c.live_until>now(),false)),'{}')
  from public.rank_zero_creators c join public.rank_zero_players p on p.player_id=c.player_id
  where auth.uid() is not null and cardinality(names)<=200
    and lower(p.avatar->>'name') in (select lower(n) from unnest(names) n);
$$;
revoke all on function public.rank_zero_live(boolean),public.rank_zero_seals(text[]) from public,anon,authenticated,service_role;
grant execute on function public.rank_zero_live(boolean),public.rank_zero_seals(text[]) to authenticated;

commit;
