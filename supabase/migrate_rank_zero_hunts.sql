-- Medalhas de caça do Rank Zero: conta cada criatura vencida.
-- Executar depois de migrate_rank_zero_progress.sql e migrate_rank_zero_social.sql.
-- Pode ser executada mais de uma vez. Não muda o validador nem o progresso: um gatilho lê
-- só os eventos que rank_zero_sync já conferiu e gravou.
begin;

create table if not exists public.rank_zero_hunts (
  player_id uuid primary key references public.rank_zero_players(player_id) on delete cascade,
  seq bigint not null default 0,
  kills jsonb not null default '{}'
);
alter table public.rank_zero_hunts enable row level security;
revoke all on public.rank_zero_hunts from public,anon,authenticated;
-- Quem já jogava começa a contar agora.
insert into public.rank_zero_hunts(player_id,seq)
  select p.player_id,coalesce(l.seq,0) from public.rank_zero_progress p left join public.rank_zero_ledger l using(player_id)
  on conflict do nothing;

-- Metas de bronze, prata e ouro. Mantenha igual à lista hunts, em medalhas.js.
create or replace function public.rank_zero_hunt_goals()
returns jsonb language sql immutable set search_path='' as $$
  select '{"javali":[10,50,200],"lobo":[10,50,200],"urso":[10,50,200],"aguia":[10,50,200],"serpente":[10,50,200],"morcego":[10,50,200],"caranguejo":[10,50,200],"goblin":[10,50,200],"besouro":[5,25,100],"lycan":[5,25,100],"briga":[5,25,100],"mutante":[5,25,100],"golem":[5,25,100],"troll":[5,25,100],"ogro":[5,25,100],"aranha":[5,25,100],"razan":[5,25,100],"orc":[5,25,100],"lobisomem":[5,25,100],"elfo":[5,25,100],"minotauro":[5,25,100],"demonio":[5,25,100],"escorpiao":[5,25,100],"formiga":[5,25,100],"cerbero":[3,10,30],"cavaleiro":[3,10,30],"rainha":[3,10,30],"xama":[3,10,30],"gigante":[3,10,30],"dragao":[3,10,30],"vestigio":[3,10,30]}'::jsonb;
$$;

create or replace function public.rank_zero_count_hunts()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  -- Nome da família no jogo e nome da medalha.
  kinds constant jsonb:='{"javali":"javali","lobo":"lobo","urso":"urso","águia":"aguia","serpente":"serpente","goblin":"goblin","beetle":"besouro","wolf":"lobo","lycan":"lycan","briga":"briga","mutant":"mutante","golem":"golem","troll":"troll","ogre":"ogro","spider":"aranha","snake":"serpente","razan":"razan","orc":"orc","werewolf":"lobisomem","knight":"cavaleiro","elf":"elfo","bear":"urso","minotaur":"minotauro","demon":"demonio","scorpion":"escorpiao","ant":"formiga","cerberus":"cerbero","queen":"rainha","shaman":"xama","giant":"gigante","dragon":"dragao","ancient":"vestigio"}';
  -- Famílias que podem aparecer em cada Rank de portal.
  homes constant jsonb:='{"E":["goblin","beetle","wolf"],"D":["goblin","lycan","briga","mutant","golem","wolf"],"C":["troll","ogre","spider","snake","razan","orc","golem","werewolf","knight"],"B":["orc","elf","bear","minotaur","demon","scorpion","ant","troll","golem"],"A":["demon","cerberus","knight","ant","queen","minotaur","shaman","golem"],"S":["giant","dragon","demon","ant","knight","ancient"]}';
  tally public.rank_zero_hunts;
  ev jsonb; kind text; tag text; pack jsonb; family text; amount text;
begin
  if tg_op='UPDATE' and new.storage->>'rank-zero:events' is not distinct from old.storage->>'rank-zero:events' then return null;end if;
  if new.storage->>'rank-zero:events' is null then return null;end if;
  insert into public.rank_zero_hunts(player_id) values(new.player_id) on conflict do nothing;
  select * into strict tally from public.rank_zero_hunts where player_id=new.player_id for update;
  for ev in select value from jsonb_array_elements((new.storage->>'rank-zero:events')::jsonb) loop
    if (ev->>0)::bigint<=tally.seq then continue;end if;
    tally.seq:=(ev->>0)::bigint;kind:=ev->>1;tag:=ev->>2;
    pack:=case kind
      when 'kill' then jsonb_build_object(kinds->>tag,1)
      when 'bat' then '{"morcego":1}'
      when 'crab' then '{"caranguejo":1}'
      when 'rift' then '{"fugas":1}'
      when 'portal' then case when tag='S' then '{"chefeS":1}'::jsonb else '{}' end
      else '{}' end;
    -- O elenco do portal vem do jogo. Só vale com criaturas daquele Rank e no máximo
    -- as que o próprio evento declara: espécies, minichefes, chefe e cinco por bando extra.
    if kind='portal' and jsonb_typeof(ev->9)='object' then
      if not exists(select 1 from jsonb_each(ev->9) x where not coalesce(homes->tag ? x.key,false) or x.value::text !~ '^[1-9][0-9]{0,2}$') then
        if (select coalesce(sum(x.value::int),0) from jsonb_each_text(ev->9) x)<=(ev->>4)::int+(ev->>5)::int+1+5*(ev->>6)::int then
          for family,amount in select * from jsonb_each_text(ev->9) loop
            pack:=pack||jsonb_build_object(kinds->>family,coalesce((pack->>(kinds->>family))::int,0)+amount::int);
          end loop;
        end if;
      end if;
    end if;
    for family,amount in select * from jsonb_each_text(pack) loop
      tally.kills:=tally.kills||jsonb_build_object(family,coalesce((tally.kills->>family)::int,0)+amount::int);
    end loop;
  end loop;
  update public.rank_zero_hunts set seq=tally.seq,kills=tally.kills where player_id=new.player_id;
  return null;
end $$;
drop trigger if exists rank_zero_count_hunts on public.rank_zero_progress;
create trigger rank_zero_count_hunts after insert or update of storage on public.rank_zero_progress
  for each row execute function public.rank_zero_count_hunts();

-- Substitui a versão de migrate_rank_zero_social.sql. Cada nível de caça já alcançado entra em won,
-- como caca-urso-1 e caca-urso-2, para a medalha em destaque continuar válida ao subir de nível.
create or replace function public.rank_zero_feats(p uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  hero jsonb;
  done jsonb;
  kills jsonb;
  place int;
  friends int;
  feats jsonb;
  won text[];
begin
  select (storage->>'rank-zero:journey:v1')::jsonb into hero from public.rank_zero_progress where player_id=p;
  hero:=coalesce(hero,'{}');
  select h.kills into kills from public.rank_zero_hunts h where player_id=p;
  kills:=coalesce(kills,'{}');
  done:=case when jsonb_typeof(hero->'completed')='array' then hero->'completed' else '[]' end;
  place:=coalesce(array_position(array['E','D','C','B','A','S'],hero->>'portalRank'),0);
  select count(*) into friends from public.rank_zero_friend_ids(p);
  feats:=jsonb_build_object(
    'level',coalesce((hero->>'level')::int,1),'rank',hero->>'portalRank','role',hero->>'role',
    'portals',coalesce((hero->>'victories')::int,0),'quests',jsonb_array_length(done),'friends',friends,'kills',kills,
    'vale',(select count(distinct q) from jsonb_array_elements_text(done) q where q in ('cartas','bussola','lanterna','sino','trigo','braseiros')),
    'iris',(select count(distinct q) from jsonb_array_elements_text(done) q where q in ('iris1','iris2','iris3','iris4')));
  select coalesce(array_agg(id order by n),'{}') into won from (values
    (1,'kael',done ? 'couro'),
    (2,'vale',(feats->>'vale')::int=6),
    (3,'iris',(feats->>'iris')::int=4),
    (4,'missoes',(feats->>'quests')::int>=25),
    (5,'portal1',(feats->>'portals')::int>=1),
    (6,'portal10',(feats->>'portals')::int>=10),
    (7,'portal50',(feats->>'portals')::int>=50),
    (8,'amigo1',friends>=1),
    (9,'amigo5',friends>=5),
    (10,'amigo20',friends>=20),
    (11,'nivel10',(feats->>'level')::int>=10),
    (12,'nivel25',(feats->>'level')::int>=25),
    (13,'nivel50',(feats->>'level')::int>=50),
    (14,'despertar',hero->>'role' is not null),
    (15,'rankC',place>=3),
    (16,'rankB',place>=4),
    (17,'rankA',place>=5),
    (18,'rankS',place>=6),
    (19,'muralha',coalesce((kills->>'fugas')::int,0)>=10),
    (20,'chefe',coalesce((kills->>'chefeS')::int,0)>=1)
  ) as list(n,id,ok) where ok;
  return feats||jsonb_build_object('won',to_jsonb(won||array(
    select 'caca-'||g.key||'-'||t.n from jsonb_each(public.rank_zero_hunt_goals()) g
      cross join lateral jsonb_array_elements_text(g.value) with ordinality t(goal,n)
      where (kills->>g.key)::int>=t.goal::int order by g.key,t.n)));
end $$;

revoke all on function public.rank_zero_hunt_goals(),public.rank_zero_count_hunts(),public.rank_zero_feats(uuid) from public,anon,authenticated;
commit;
