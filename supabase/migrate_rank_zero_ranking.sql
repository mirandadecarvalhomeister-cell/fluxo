-- Ranking geral, semanal e mensal do Rank Zero, coroa de louros e medalhas do mês.
-- Executar depois de migrate_rank_zero_progress.sql (tabelas e validador) e migrate_rank_zero_social.sql.
-- Pode ser executada mais de uma vez. Só lê o que o validador já confirmou.
begin;

-- Os três primeiros em pontos de caçada entre dois dias, sem quem está em revisão.
create or replace function public.rank_zero_top3(since date,until date)
returns table(player_id uuid,pos bigint) language sql stable set search_path='' as $$
  select t.player_id,t.pos from (
    select p.player_id,row_number() over(order by sum(p.points) desc,max(p.scored_at),p.player_id) pos
    from public.rank_zero_points p join public.rank_zero_standing s on s.player_id=p.player_id and s.held is null
    where p.day>=since and p.day<until group by p.player_id having sum(p.points)>0) t
  where t.pos<=3;
$$;

-- period: geral (nível e XP total), semana (desde segunda) ou mes (desde o dia 1), em Brasília.
create or replace function public.rank_zero_board(period text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  today date:=(now() at time zone 'America/Sao_Paulo')::date;
  week date:=date_trunc('week',today::timestamp)::date;
  since date;
  until date;
  answer jsonb;
begin
  if me is null then raise exception 'Sessão necessária';end if;
  case period
    when 'geral' then null;
    when 'semana' then since:=week;until:=week+7;
    when 'mes' then since:=date_trunc('month',today::timestamp)::date;until:=(since+interval '1 month')::date;
    else raise exception 'Ranking inválido';
  end case;
  with score as (
    select s.player_id,s.total value,s.reached_at at from public.rank_zero_standing s where period='geral' and s.held is null and s.total>0
    union all
    select p.player_id,sum(p.points),max(p.scored_at) from public.rank_zero_points p
      join public.rank_zero_standing s on s.player_id=p.player_id and s.held is null
      where period<>'geral' and p.day>=since and p.day<until group by p.player_id having sum(p.points)>0
  ), list as (
    select player_id,value,row_number() over(order by value desc,at,player_id) pos,lag(value) over(order by value desc,at,player_id) above from score
  ), champions as (
    select * from public.rank_zero_top3(week-7,week)
  ), shown as (
    select l.*,s.level,s.rank,h.avatar,c.photo,w.pos laurel,
      -- Perfil fechado, fora da busca ou com bloqueio aparece sem nome para os outros.
      l.player_id<>me and (not coalesce(c.listed,true) or coalesce(c.see,'all')='none'
        or c.see='friends' and not exists(select 1 from public.rank_zero_friend_ids(me) f where f=l.player_id)
        or exists(select 1 from public.rank_zero_blocks b where (b.player_id,b.target_id) in ((me,l.player_id),(l.player_id,me)))) hidden
    from list l join public.rank_zero_standing s using(player_id) join public.rank_zero_players h using(player_id)
      left join public.rank_zero_cards c using(player_id) left join champions w using(player_id)
    where l.pos<=100 or l.player_id=me
  ), lines as (
    select player_id,pos,above,value,jsonb_build_object('pos',pos,'value',value,'level',level,'rank',(array['E','D','C','B','A','S'])[rank],'laurel',laurel,'me',player_id=me)
      ||case when hidden then '{"hidden":true}'::jsonb
        else jsonb_build_object('name',avatar->>'name','avatar',avatar-'name','photo',coalesce(photo,'eu')) end line
    from shown
  )
  select jsonb_build_object(
    'rows',(select coalesce(jsonb_agg(line order by pos),'[]') from lines where pos<=100),
    'me',(select line||jsonb_build_object('need',above-value+1) from lines where player_id=me),
    'held',coalesce((select held is not null from public.rank_zero_standing where player_id=me),false),
    'ends',until::timestamp at time zone 'America/Sao_Paulo') into answer;
  return answer;
end $$;

-- Prêmios visuais de um jogador: coroa da semana passada, pódio geral e medalhas dos meses já fechados.
create or replace function public.rank_zero_honors_of(uid uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  with clock as (select (now() at time zone 'America/Sao_Paulo')::date today)
  select jsonb_build_object(
    'laurel',(select t.pos from clock,public.rank_zero_top3(date_trunc('week',today::timestamp)::date-7,date_trunc('week',today::timestamp)::date) t where t.player_id=uid),
    'podium',(select pos from (select player_id,row_number() over(order by total desc,reached_at,player_id) pos
      from public.rank_zero_standing where held is null and total>0 order by total desc,reached_at,player_id limit 3) g where player_id=uid),
    'medals',(select coalesce(jsonb_agg(jsonb_build_object('month',to_char(m,'YYYY-MM'),'pos',t.pos) order by m desc),'[]')
      from (select distinct date_trunc('month',day::timestamp)::date m from public.rank_zero_points,clock
        where player_id=uid and points>0 and day<date_trunc('month',today::timestamp)::date) months
      cross join lateral public.rank_zero_top3(m,(m+interval '1 month')::date) t where t.player_id=uid));
$$;
create or replace function public.rank_zero_honors()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Sessão necessária';end if;
  return public.rank_zero_honors_of(auth.uid());
end $$;

-- Revisão, só pelo painel do Supabase. Sem argumentos, lista quem espera.
-- select * from public.rank_zero_review('Nome',true) devolve ao ranking; com false, mantém fora.
create or replace function public.rank_zero_review(who text default null,release boolean default null)
returns table(name text,reason text,level integer,total bigint,wins integer) language plpgsql set search_path='' as $$
begin
  if who is not null and release is not null then
    update public.rank_zero_standing s set held=case when release then null else 'Recusado na revisão' end,
      cleared_on=case when release then (now() at time zone 'America/Sao_Paulo')::date end
      from public.rank_zero_players p where p.player_id=s.player_id and lower(p.avatar->>'name')=lower(who);
  end if;
  return query select p.avatar->>'name',s.held,s.level,s.total,s.wins from public.rank_zero_standing s
    join public.rank_zero_players p using(player_id) where s.held is not null or lower(p.avatar->>'name')=lower(who) order by s.total desc;
end $$;

revoke all on function public.rank_zero_top3(date,date),public.rank_zero_board(text),public.rank_zero_honors_of(uuid),
  public.rank_zero_honors(),public.rank_zero_review(text,boolean) from public,anon,authenticated;
grant execute on function public.rank_zero_board(text),public.rank_zero_honors() to authenticated;
commit;
