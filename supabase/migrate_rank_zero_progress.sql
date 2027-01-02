-- Aplicar depois de migrate_rank_zero.sql. Um único documento por conta.
begin;
create table if not exists public.rank_zero_progress (
  player_id uuid primary key references public.rank_zero_players(player_id) on delete cascade,
  revision bigint not null default 0,
  storage jsonb not null default '{}',
  previous_storage jsonb,
  owned text[] not null default '{}',
  last_write uuid,
  updated_at timestamptz not null default now()
);
alter table public.rank_zero_progress enable row level security;
revoke all on public.rank_zero_progress from public,anon,authenticated;

-- Regras privadas do jogo individual. Executar junto com rank_zero_sync.
create table if not exists public.rank_zero_ledger (
 player_id uuid primary key references public.rank_zero_players on delete cascade,
 seq bigint not null default 0,
 loot jsonb not null default '{}',
 credits numeric not null default 45,
 checked_at timestamptz not null default clock_timestamp()
);
create table if not exists public.rank_zero_receipts (
 player_id uuid references public.rank_zero_players on delete cascade,
 source text not null, paid_at timestamptz not null default clock_timestamp(),
 primary key(player_id,source)
);
alter table public.rank_zero_ledger enable row level security;
alter table public.rank_zero_receipts enable row level security;
revoke all on public.rank_zero_ledger,public.rank_zero_receipts from public,anon,authenticated;
-- Portais abertos pelo servidor. Cada vitória ou fuga contida gasta um deles.
create table if not exists public.rank_zero_gates (
 id uuid primary key default gen_random_uuid(),
 player_id uuid not null references public.rank_zero_players on delete cascade,
 rank text not null check (rank in ('E','D','C','B','A','S')),
 opened_at timestamptz not null default clock_timestamp()
);
create index if not exists rank_zero_gates_player on public.rank_zero_gates(player_id,rank);
-- Posição confirmada do jogador. held guarda o motivo enquanto a pontuação espera revisão.
create table if not exists public.rank_zero_standing (
 player_id uuid primary key references public.rank_zero_players on delete cascade,
 rank integer not null default 1, clear boolean not null default false,
 level integer not null default 1, total bigint not null default 0, wins integer not null default 0,
 reached_at timestamptz not null default clock_timestamp(),
 bank numeric not null default 120, bank_at timestamptz not null default clock_timestamp(),
 held text, cleared_on date
);
create index if not exists rank_zero_standing_total on public.rank_zero_standing(total desc,reached_at);
-- Pontos de caçada por dia, no horário de Brasília. Somam o ranking semanal e o mensal.
create table if not exists public.rank_zero_points (
 player_id uuid not null references public.rank_zero_players on delete cascade,
 day date not null, points integer not null default 0, wins integer not null default 0,
 quests integer not null default 0, hunts integer not null default 0, kills integer not null default 0,
 minutes integer not null default 0, scored_at timestamptz not null default clock_timestamp(),
 primary key(player_id,day)
);
create index if not exists rank_zero_points_day on public.rank_zero_points(day);
alter table public.rank_zero_gates enable row level security;
alter table public.rank_zero_standing enable row level security;
alter table public.rank_zero_points enable row level security;
revoke all on public.rank_zero_gates,public.rank_zero_standing,public.rank_zero_points from public,anon,authenticated;
-- Mantém dois portais abertos por Rank e devolve os códigos ao jogo.
create or replace function public.rank_zero_open_gates(uid uuid)
returns jsonb language plpgsql set search_path='' as $$
begin
 insert into public.rank_zero_gates(player_id,rank)
   select uid,r from unnest(array['E','D','C','B','A','S']) r cross join generate_series(1,2) n
   where n>(select count(*) from public.rank_zero_gates g where g.player_id=uid and g.rank=r);
 return (select jsonb_object_agg(rank,ids) from (select rank,jsonb_agg(id order by opened_at,id) ids
   from public.rank_zero_gates where player_id=uid group by rank) g);
end $$;
revoke all on function public.rank_zero_open_gates(uuid) from public,anon,authenticated;
create or replace function public.rank_zero_expand_vault(kind text,stage integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 p public.rank_zero_players;
 prefix text:='vault:'||kind||':';
begin
 select * into strict p from public.rank_zero_players where player_id=auth.uid() for update;
 if kind is null or kind not in ('items','gold') or stage is distinct from
   (select 1+count(*) from unnest(p.owned) t where starts_with(t,prefix))
   or p.crystal<50 or (prefix||stage::text)=any(p.owned)
 then raise exception 'Expansão indisponível';end if;
 update public.rank_zero_players set crystal=crystal-50,
   owned=array_append(owned,prefix||stage::text),updated_at=now()
 where player_id=p.player_id returning * into p;
 return jsonb_build_object('owned',p.owned,'crystal',p.crystal);
end $$;
revoke all on function public.rank_zero_expand_vault(text,integer) from public,anon;
grant execute on function public.rank_zero_expand_vault(text,integer) to authenticated;
create or replace function public.rank_zero_validate(uid uuid,before_doc jsonb,doc jsonb)
returns void language plpgsql set search_path='' as $$
declare
 slot constant text:='rank-zero:journey:v1';
 prior jsonb:=(before_doc->>slot)::jsonb;
 hero jsonb:=(doc->>slot)::jsonb;
 events jsonb:=coalesce((doc->>'rank-zero:events')::jsonb,'[]');
 farm constant jsonb:='[[2,2,6,3,3,2],[3,2,7,4,4,2],[4,3,8,4,4,3],[5,3,9,4,4,3],[3,2,7,4,4,2],[4,3,8,4,4,3],[6,3,9,4,4,3],[2,2,7,3,3,2],[5,3,8,4,4,3],[6,3,9,4,4,3],[5,3,8,4,4,3],[5,3,9,4,4,3],[1,1,4,2,2,1],[1,2,5,2,2,2],[1,1,4,2,2,1],[1,2,5,2,2,2],[1,1,4,2,2,1],[1,2,5,2,2,2],[2,2,6,3,3,2],[2,2,6,3,3,2],[2,2,6,3,3,2],[3,2,7,4,4,2],[4,2,7,4,4,2],[5,3,8,4,4,3],[6,3,9,5,5,3],[6,3,9,4,4,3],[6,3,9,5,5,3],[1,2,5,2,2,2],[1,2,5,3,3,2],[1,2,5,2,2,2],[1,2,5,2,2,2],[7,3,10,5,5,3],[8,3,10,5,5,3],[9,4,11,6,6,4],[9,4,12,6,6,4],[11,4,12,6,6,4],[12,4,13,7,7,4],[13,5,14,7,7,5],[13,5,14,7,7,5],[14,5,14,7,7,5],[12,5,14,7,7,5],[15,5,14,7,7,5],[7,3,10,5,5,3],[7,3,10,5,5,3],[8,4,11,5,5,4],[9,4,12,6,6,4],[10,4,12,6,6,4],[11,4,13,6,6,4],[12,5,14,7,7,5],[13,5,14,7,7,5],[14,5,14,7,7,5],[12,4,13,7,7,4],[14,5,14,7,7,5],[7,3,10,5,5,3],[8,4,11,5,5,4],[9,4,11,6,6,4],[10,4,12,6,6,4],[11,4,13,6,6,4],[12,5,14,7,7,5],[13,5,14,7,7,5],[14,5,14,7,7,5],[14,5,14,7,7,5],[8,3,10,5,5,3],[10,4,12,6,6,4],[10,4,12,6,6,4],[13,5,14,7,7,5],[7,3,10,5,5,3],[10,4,12,6,6,4],[10,4,12,6,6,4],[13,5,14,7,7,5],[11,4,13,6,6,4],[14,5,14,7,7,5],[11,4,13,7,7,4],[15,5,14,7,7,5]]';
 vault jsonb:=coalesce(prior->'vault','{}');
 amount int; stored int; slots bigint; ceiling_gold bigint;
 money bigint:=coalesce((prior->>'gold')::bigint,0);
 xp bigint:=coalesce((prior->>'xp')::bigint,0);
 lvl int:=coalesce((prior->>'level')::int,1);
 completed jsonb:=coalesce(prior->'completed','[]');
 wins int:=coalesce((prior->>'victories')::int,0);
 wallet public.rank_zero_ledger;
 place public.rank_zero_standing;
 today public.rank_zero_points;
 letters constant text[]:=array['E','D','C','B','A','S'];
 total_xp bigint;
 ev jsonb; kind text; tag text; receipt text; pos text; pack jsonb;
 mat text; need int; cost int; i int; idx int; base int; reward int; factor float8;
 now_at timestamptz:=clock_timestamp();
begin
 if hero is null then
   if events<>'[]'::jsonb then raise exception 'RZ_ECONOMY';end if;
   return;
 end if;
 if jsonb_typeof(events)<>'array' or jsonb_array_length(events)>512 then raise exception 'RZ_ECONOMY'; end if;
 insert into public.rank_zero_ledger(player_id) values(uid) on conflict do nothing;
 select * into strict wallet from public.rank_zero_ledger where player_id=uid for update;
 insert into public.rank_zero_standing(player_id,rank,clear) values(uid,coalesce(array_position(letters,prior->>'portalRank'),1),coalesce((prior->>'rankClear')::boolean,false)) on conflict do nothing;
 select * into strict place from public.rank_zero_standing where player_id=uid for update;
 -- Uma vitória gasta o tempo mínimo daquele Rank. O saldo junta tempo real, até uma hora.
 place.bank:=least(3600,place.bank+extract(epoch from now_at-place.bank_at));place.bank_at:=now_at;
 insert into public.rank_zero_points(player_id,day) select uid,(now_at at time zone 'America/Sao_Paulo')::date where events<>'[]'::jsonb on conflict do nothing;
 select * into today from public.rank_zero_points where player_id=uid and day=(now_at at time zone 'America/Sao_Paulo')::date for update;
 wallet.credits:=least(90,wallet.credits+extract(epoch from now_at-wallet.checked_at)*2);
 for ev in select value from jsonb_array_elements(events) loop
   if (ev->>0)::bigint<=wallet.seq then continue; end if;
   if (ev->>0)::bigint is distinct from wallet.seq+1 then raise exception 'RZ_ECONOMY'; end if;
   wallet.seq:=wallet.seq+1;
   kind:=ev->>1; tag:=ev->>2; receipt:=null;
   case kind
   when 'kill' then
     i:=(ev->>3)::int;
     idx:=array_position(array['javali','urso','lobo','águia','serpente'],tag);
     if i is null or i<0 or i>=jsonb_array_length(farm) or idx is null then raise exception 'RZ_ECONOMY'; end if;
     pack:=farm->i;
     xp:=xp+(pack->>idx)::int;
     pos:=(ev->>4)||','||(ev->>5);
     if pos is null or length(pos)>70 then raise exception 'RZ_ECONOMY';end if;
     reward:=(array[3,10,6,5,4])[idx]+(pack->>0)::int-1;
     wallet.loot:=jsonb_set(wallet.loot,array[pos],to_jsonb(coalesce((wallet.loot->>pos)::int,0)+reward));
     today.kills:=today.kills+1;
     mat:=tag||':'||pos;
     wallet.loot:=jsonb_set(wallet.loot,array[mat],to_jsonb(coalesce((wallet.loot->>mat)::int,0)+1));
     wallet.credits:=wallet.credits-1;
   when 'loot' then
     pos:=tag||','||(ev->>3);
     if not coalesce(wallet.loot ? pos,false) then raise exception 'RZ_ECONOMY';end if;
     money:=money+(wallet.loot->>pos)::int;
     wallet.loot:=wallet.loot-pos;
     foreach mat in array array['urso','javali','lobo','águia','serpente'] loop
       if wallet.loot ? (mat||':'||pos) then
         wallet.loot:=jsonb_set(wallet.loot,array[mat],to_jsonb(coalesce((wallet.loot->>mat)::int,0)+(wallet.loot->>(mat||':'||pos))::int))-(mat||':'||pos);
       end if;
     end loop;
   when 'bat' then
     if tag is null or tag not in ('0','1','2') then raise exception 'RZ_ECONOMY';end if;
     wallet.loot:=jsonb_set(wallet.loot,'{bat}',to_jsonb(coalesce((wallet.loot->>'bat')::int,0)+1));
     today.kills:=today.kills+1;
     xp:=xp+3+tag::int;money:=money+5;wallet.credits:=wallet.credits-1;
   when 'crab' then
     today.kills:=today.kills+1;
     xp:=xp+4;money:=money+6;wallet.credits:=wallet.credits-1;
   when 'hunt' then
     if tag::int not between 0 and 73 or tag is null or not exists(
       select 1 from jsonb_array_elements(events) z where z->>1='kill' and z->>3=tag and (z->>0)::bigint=wallet.seq-1
     ) then raise exception 'RZ_ECONOMY';end if;
     money:=money+case when tag::int>=18 then 28 else 12 end;
     today.hunts:=today.hunts+1;
     if today.hunts<=10 then today.points:=today.points+5;end if;
     wallet.credits:=wallet.credits-3;
   when 'training' then
     if lvl<>2 or xp>=300 or not (completed ? 'couro')
        or (hero#>>'{rzArena,done}') is distinct from 'true' or prior#>>'{rzArena,done}'='true'
        then raise exception 'RZ_ECONOMY';end if;
     receipt:='training:arena';
     xp:=300;
   when 'classGift' then
     reward:=('{"Lutador":90,"Predador":75,"Mago":110,"Atirador":100}'::jsonb->>tag)::int;
     if reward is null or hero->>'role' is distinct from tag or not (completed ? 'operacoes') then raise exception 'RZ_ECONOMY';end if;
     receipt:='gift:weapon';money:=money+reward;
   when 'pickGift' then
     if hero#>>'{rzMundo,kit}' is distinct from 'true' or not (hero->'completed' ? 'arma') then raise exception 'RZ_ECONOMY';end if;
     receipt:='gift:pick';money:=money+30;
   when 'quest' then
     reward:=('{"couro":50,"arena":20,"operacoes":10,"arma":10,"portal1":20,"iris1":30,"iris2":40,"iris3":50,"iris4":60,"jardim":20,"entrega":30,"campos":40,"bosque":50,"pedra":50,"escarpa":60,"raizes":70,"resgate":80,"alianca":100,"entalhe":20,"vigia":30,"penas":40,"antidoto":50,"ecos":40,"cartas":40,"bussola":40,"lanterna":50,"sino":60,"trigo":70,"braseiros":90}'::jsonb->>tag)::int;
     if reward is null or completed ? tag or not (hero->'completed' ? tag) then raise exception 'RZ_ECONOMY';end if;
     mat:='{"couro":"urso","entalhe":"javali","vigia":"lobo","penas":"águia","antidoto":"serpente","ecos":"bat"}'::jsonb->>tag;
     need:=('{"couro":1,"entalhe":2,"vigia":3,"penas":3,"antidoto":4,"ecos":2}'::jsonb->>tag)::int;
     if mat is not null and coalesce((wallet.loot->>mat)::int,0)<need then raise exception 'RZ_ECONOMY';end if;
     completed:=completed||jsonb_build_array(tag);
     receipt:='quest:'||tag;
     money:=money+coalesce(('{"couro":40,"portal1":80,"iris1":60,"iris2":80,"iris3":110,"iris4":140,"entalhe":34,"vigia":55,"penas":72,"antidoto":96,"ecos":80,"cartas":20,"bussola":30,"lanterna":45,"sino":60,"trigo":70,"braseiros":90}'::jsonb->>tag)::int,0);
     if tag='couro' and lvl=1 and xp<100 then xp:=100;
     elsif tag='arena' and lvl=2 and xp<300 then xp:=300;
     else xp:=xp+reward;end if;
     today.quests:=today.quests+1;
     if today.quests<=10 then today.points:=today.points+30;end if;
     wallet.credits:=wallet.credits-2;
   when 'portal','rift' then
     idx:=array_position(letters,tag);
     if idx is null or coalesce(length(ev->>3),0) not between 1 and 120 then raise exception 'RZ_ECONOMY';end if;
     receipt:='gate:'||tag||':'||(ev->>3);
     -- Só vale portal aberto pelo servidor para esta conta, uma vez e depois do tempo mínimo.
     need:=(array[30,45,60,90,120,150])[idx]/case when kind='rift' then 2 else 1 end;
     delete from public.rank_zero_gates where player_id=uid and rank=tag and id::text=ev->>3
       and opened_at<=now_at-make_interval(secs=>need);
     if not found or place.bank<need then raise exception 'RZ_ECONOMY';end if;
     place.bank:=place.bank-need;
     today.minutes:=today.minutes+(array[2,3,4,6,9,12])[idx];
     -- Portal abaixo do Rank do jogador vale metade a cada Rank.
     today.points:=today.points+(case when kind='rift' then 60 else 100 end>>greatest(0,place.rank-idx));
     if kind='portal' then
       if prior->>'role' is null then raise exception 'RZ_ECONOMY';end if;
       -- O jogo avisa e deixa entrar em portal de Rank maior. Cada Rank acima consome mais crédito.
       i:=greatest(0,idx-place.rank);
       if i>=3 and place.cleared_on is distinct from today.day then place.held:=coalesce(place.held,'Portal '||tag||' vencido no Rank '||letters[place.rank]);end if;
       if not coalesce((ev->>4)::int between 1 and 64 and (ev->>5)::int between 0 and 12
           and (ev->>6)::int between 0 and 200 and (ev->>7)::int between 0 and 40 and (ev->>8)::int between 0 and 80,false)
         then raise exception 'RZ_ECONOMY';end if;
       factor:=1+.03::float8*(ev->>4)::int+.16::float8*(ev->>5)::int+.09::float8*(ev->>7)::int+.012::float8*(ev->>8)::int+.025::float8*(ev->>6)::int;
       wins:=wins+1;today.wins:=today.wins+1;
       -- Mesma regra de rzPortalRank, no jogo: sobe um Rank por vez, com vitória no Rank atual.
       if idx=place.rank then place.clear:=true;end if;
       if place.clear and place.rank<6 and wins>=(array[0,2,5,9,14,21])[place.rank+1] then place.rank:=place.rank+1;place.clear:=false;end if;
       wallet.credits:=wallet.credits-40-6*i;
     else
       factor:=.08;wallet.credits:=wallet.credits-6;
     end if;
     base:=(array[160,320,592,960,1600,2400])[idx];
     reward:=floor(base*factor+.5)::int;
     money:=money+reward;
     xp:=xp+case when kind='rift' then (array[240,2640,6480,10920,15960,21600])[idx]
       else floor((array[150,1650,4050,6825,9975,13500])[idx]*(1+least(.5::float8,greatest(0::float8,(reward-base)::float8/base)*.5))+.5)::int end;
   when 'vault' then
     if slots is null then
       select 10*(1+count(*) filter(where starts_with(t,'vault:items:'))),
              1000*(1+count(*) filter(where starts_with(t,'vault:gold:')))
         into slots,ceiling_gold from public.rank_zero_players p cross join lateral unnest(p.owned) t where p.player_id=uid;
     end if;
     if tag is null or tag !~ '^[a-zA-Z][a-zA-Z0-9]*$|^relic_[[:alpha:] -]+$'
       or tag in ('constructor','prototype') or length(tag)>64
       or jsonb_typeof(ev->3) is distinct from 'number' or ev->>3 !~ '^-?[0-9]{1,9}$'
     then raise exception 'RZ_ECONOMY';end if;
     amount:=(ev->>3)::int;
     stored:=coalesce((vault->>tag)::int,0)+amount;
     if amount=0 or stored<0 then raise exception 'RZ_ECONOMY';end if;
     vault:=case when stored=0 then vault-tag else jsonb_set(vault,array[tag],to_jsonb(stored)) end;
     if tag='gold' then
       money:=money-amount;
       if stored>ceiling_gold or money<0 then raise exception 'RZ_ECONOMY';end if;
     elsif (select sum(value::int) from jsonb_each_text(vault-'gold'))>slots then
       raise exception 'RZ_ECONOMY';
     end if;
   when 'death' then
     -- O valor perdido precisa coincidir com o saldo calculado no servidor.
     if tag is distinct from money::text then raise exception 'RZ_ECONOMY';end if;
     money:=0;
   when 'spend' then
     cost:=('{"quebrada":40,"faca":40,"bow":40,"huntbow":100,"pick":30,"varinha":40,"longsword":90,"axe":110,"staff":80,"daggers":75,"crossbow":120,"grimoire":110,"lunar":250,"potions":15,"elixirs":25,"ration":6,"guild":1200,"boat":10,"torso":60,"capa":40,"pernas":50,"botas":35,"bracos":30,"cut":30,"dye":20,"guardiao:torso":120,"guardiao:capa":70,"guardiao:ombros":90,"guardiao:bracos":90,"guardiao:cintura":60,"guardiao:pernas":50,"guardiao:botas":60,"guardiao:espada":60,"estilo:refaz":1000,"estilo:troca":5000}'::jsonb->>tag)::int;
     if cost is null or money<cost then raise exception 'RZ_ECONOMY';end if;
     money:=money-cost;
   else raise exception 'RZ_ECONOMY';
   end case;
   if wallet.credits<0 then raise exception 'RZ_ECONOMY';end if;
   if receipt is not null then
     insert into public.rank_zero_receipts(player_id,source) values(uid,receipt) on conflict do nothing;
     if not found then raise exception 'RZ_ECONOMY';end if;
   end if;
 end loop;
 loop
   base:=case when lvl=1 then 100 when lvl=2 then 300 when lvl<=8 then 1000+250*lvl*(lvl-3) else 11000+3000*(lvl-8)+50*(lvl-8)*(lvl-9) end;
   exit when xp<base;
   xp:=xp-base;lvl:=lvl+1;
 end loop;
 if completed ? 'operacoes' and not (completed ? 'arma') and hero->'completed' ? 'arma'
    and (hero->'weapons') ?| (case hero->>'role' when 'Lutador' then array['longsword'] when 'Predador' then array['daggers'] when 'Mago' then array['staff','grimoire'] when 'Atirador' then array['huntbow'] end)
 then completed:=completed||'["arma"]'::jsonb;end if;
 -- Migração de personagens que já tinham equipamento ou vitórias antes do tutorial.
 if prior is not null and prior->'rzMundo' is null and wins>0 and hero->'completed' ? 'portal1' and not (completed ? 'portal1') then
   completed:=completed||'["portal1"]'::jsonb;
 end if;
 if vault is distinct from coalesce(hero->'vault','{}') then raise exception 'RZ_ECONOMY';end if;
 if hero->>'portalRank' is not null and coalesce(array_position(letters,hero->>'portalRank'),99)>place.rank then raise exception 'RZ_ECONOMY';end if;
 if hero->'level' is distinct from to_jsonb(lvl) or hero->'xp' is distinct from to_jsonb(xp)
    or hero->'gold' is distinct from to_jsonb(money) or hero->'completed' is distinct from completed
    or hero->'victories' is distinct from to_jsonb(wins)
    or coalesce((events->-1->>0)::bigint,0)<>wallet.seq then raise exception 'RZ_ECONOMY';end if;
 place.wins:=wins;
 total_xp:=xp+coalesce((select sum(case when n=1 then 100 when n=2 then 300 when n<=8 then 1000+250*n*(n-3) else 11000+3000*(n-8)+50*(n-8)*(n-9) end) from generate_series(1,lvl-1) n),0);
 if place.total is distinct from total_xp then place.reached_at:=now_at;end if;
 -- Ritmo fora do comum não perde progresso: só sai do ranking até alguém revisar.
 if place.held is null and place.cleared_on is distinct from today.day then
   place.held:=case when today.minutes>840 or today.wins>150 then 'Portais demais em um dia'
     when today.kills>6000 then 'Abates demais em um dia' when today.quests>24 then 'Missões demais em um dia' end;
 end if;
 update public.rank_zero_standing set rank=place.rank,clear=place.clear,level=lvl,total=total_xp,wins=place.wins,
   reached_at=place.reached_at,bank=place.bank,bank_at=place.bank_at,held=place.held where player_id=uid;
 update public.rank_zero_points set points=today.points,wins=today.wins,quests=today.quests,hunts=today.hunts,kills=today.kills,minutes=today.minutes,
   scored_at=case when points<today.points then now_at else scored_at end where player_id=uid and day=today.day;
 update public.rank_zero_ledger set seq=wallet.seq,credits=wallet.credits,checked_at=now_at,loot=wallet.loot where player_id=uid;
end $$;
revoke all on function public.rank_zero_validate(uuid,jsonb,jsonb) from public,anon,authenticated;

create or replace function public.rank_zero_sync(
  account_id uuid, op text, expected bigint default null, token uuid default null, payload jsonb default '{}'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid:=auth.uid();
  p public.rank_zero_progress;
  slot constant text:='rank-zero:journey:v1';
  doc jsonb;
  save jsonb;
  item text:=payload->>'item';
  cost int;
  k text;
begin
  if uid is null or uid is distinct from account_id then raise exception 'Sessão necessária'; end if;
  insert into public.rank_zero_progress(player_id) values(uid) on conflict do nothing;
  select * into strict p from public.rank_zero_progress where player_id=uid for update;
  if op in ('save','buy') then
    if token is null then raise exception 'Operação sem identificador'; end if;
    if token=p.last_write then
      null; -- Resposta perdida, sem repetir o débito.
    elsif expected is distinct from p.revision then
      raise exception 'RZ_CONFLICT';
    else
      if op='buy' then
        cost:=case item when 'hair:5' then 250 when 'hair:6' then 500 when 'hair:7' then 900 end;
        if cost is null or item=any(p.owned) or not (p.storage ? slot) then raise exception 'Compra inválida'; end if;
        doc:=p.storage;
        foreach k in array array[slot,slot||':backup'] loop
          if doc ? k then
            save:=(doc->>k)::jsonb;
            if k=slot and (save->>'gold')::bigint<cost then raise exception 'Ouro insuficiente'; end if;
            save:=jsonb_set(save,'{gold}',to_jsonb(greatest(0,(save->>'gold')::bigint-cost)));
            doc:=jsonb_set(doc,array[k],to_jsonb(save::text));
          end if;
        end loop;
        p.owned:=array_append(p.owned,item);
      else
        doc:=payload->'storage';
        if jsonb_typeof(doc) is distinct from 'object' or octet_length(doc::text)>1048576
          or (p.storage ? slot and not doc ? slot) then raise exception 'Progresso inválido'; end if;
        for k in select jsonb_object_keys(doc) loop
          if jsonb_typeof(doc->k)<>'string' or (k not like 'rank-zero:%' and k<>'rank-zero.sunrise') then raise exception 'Chave inválida'; end if;
          if k=slot or k=slot||':backup' then
            save:=(doc->>k)::jsonb;
            if not coalesce(save->'version'='1'::jsonb and jsonb_typeof(save->'gold')='number'
              and save->>'gold' ~ '^[0-9]{1,15}$' and jsonb_typeof(save->'completed')='array'
              and jsonb_typeof(save->'active')='object' and jsonb_typeof(save->'attributes')='object'
              and jsonb_typeof(save#>'{position,x}')='number' and jsonb_typeof(save#>'{position,y}')='number',false)
              then raise exception 'Jornada inválida'; end if;
          end if;
        end loop;

      end if;
      if op='save' then perform public.rank_zero_validate(uid,p.storage,doc); end if;
      update public.rank_zero_progress set storage=doc,previous_storage=p.storage,owned=p.owned,
        revision=p.revision+1,last_write=token,updated_at=clock_timestamp()
        where player_id=uid returning * into p;
    end if;
  elsif op is distinct from 'read' then raise exception 'Operação inválida'; end if;
  return jsonb_build_object('revision',p.revision,'storage',p.storage,'owned',p.owned,'updated',p.updated_at,'lastWrite',p.last_write,'portals',public.rank_zero_open_gates(uid));
end $$;
revoke all on function public.rank_zero_sync(uuid,text,bigint,uuid,jsonb) from public,anon;
grant execute on function public.rank_zero_sync(uuid,text,bigint,uuid,jsonb) to authenticated;
commit;
