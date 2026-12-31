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
create or replace function public.rank_zero_validate(uid uuid,before_doc jsonb,doc jsonb)
returns void language plpgsql set search_path='' as $$
declare
 slot constant text:='rank-zero:journey:v1';
 prior jsonb:=(before_doc->>slot)::jsonb;
 hero jsonb:=(doc->>slot)::jsonb;
 events jsonb:=coalesce((doc->>'rank-zero:events')::jsonb,'[]');
 farm constant jsonb:='[[2,9,30,16,14,10],[3,11,35,19,16,12],[4,11,38,20,18,13],[5,13,44,23,20,15],[3,11,36,19,17,12],[4,12,40,21,19,13],[6,13,45,24,21,15],[2,10,33,18,15,11],[5,12,41,22,19,14],[6,13,44,24,21,15],[5,12,40,22,19,13],[5,13,43,23,20,14],[1,6,19,10,9,6],[1,7,23,12,11,8],[1,6,19,10,9,6],[1,7,23,12,11,8],[1,6,19,10,9,6],[1,7,23,12,11,8],[2,9,31,17,14,10],[2,9,28,15,13,9],[2,9,30,16,14,10],[3,11,35,19,17,12],[4,11,37,20,17,12],[5,12,41,22,19,14],[6,14,46,25,22,15],[6,13,45,24,21,15],[6,14,45,24,21,15],[1,7,24,13,11,8],[1,8,25,13,12,8],[1,7,23,12,11,8],[1,7,25,13,12,8],[7,15,49,26,23,16],[8,16,52,28,24,17],[9,17,57,30,26,19],[9,17,58,31,27,19],[11,19,62,33,29,21],[12,20,66,35,31,22],[13,21,70,37,33,23],[13,21,70,38,33,23],[14,21,70,38,33,23],[12,21,69,37,32,23],[15,21,70,38,33,23],[7,15,49,26,23,16],[7,15,50,27,23,17],[8,16,55,29,25,18],[9,17,58,31,27,19],[10,18,61,33,29,20],[11,19,65,34,30,22],[12,21,69,37,32,23],[13,21,70,38,33,23],[14,21,70,38,33,23],[12,20,66,35,31,22],[14,21,70,38,33,23],[7,15,51,27,24,17],[8,16,53,28,25,18],[9,17,57,31,27,19],[10,18,60,32,28,20],[11,19,64,34,30,21],[12,20,68,36,32,23],[13,21,70,38,33,23],[14,21,70,38,33,23],[14,21,70,38,33,23],[8,16,52,28,24,17],[10,18,60,32,28,20],[10,18,61,32,28,20],[13,21,70,37,33,23],[7,15,50,27,23,17],[10,18,60,32,28,20],[10,19,62,33,29,21],[13,21,70,38,33,23],[11,19,64,34,30,21],[14,21,70,38,33,23],[11,20,65,35,30,22],[15,21,70,38,33,23]]';
 money bigint:=coalesce((prior->>'gold')::bigint,0);
 xp bigint:=coalesce((prior->>'xp')::bigint,0);
 lvl int:=coalesce((prior->>'level')::int,1);
 completed jsonb:=coalesce(prior->'completed','[]');
 wins int:=coalesce((prior->>'victories')::int,0);
 wallet public.rank_zero_ledger;
 ev jsonb; kind text; tag text; receipt text; pos text; pack jsonb;
 mat text; need int; cost int; i int; idx int; base int; ex int; reward int; factor float8;
 now_at timestamptz:=clock_timestamp();
begin
 if hero is null then
   if events<>'[]'::jsonb then raise exception 'RZ_ECONOMY';end if;
   return;
 end if;
 if jsonb_typeof(events)<>'array' or jsonb_array_length(events)>512 then raise exception 'RZ_ECONOMY'; end if;
 insert into public.rank_zero_ledger(player_id) values(uid) on conflict do nothing;
 select * into strict wallet from public.rank_zero_ledger where player_id=uid for update;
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
     xp:=xp+19+5*tag::int;money:=money+5;wallet.credits:=wallet.credits-1;
   when 'crab' then
     xp:=xp+24;money:=money+6;wallet.credits:=wallet.credits-1;
   when 'hunt' then
     if tag::int not between 0 and 73 or tag is null or not exists(
       select 1 from jsonb_array_elements(events) z where z->>1='kill' and z->>3=tag and (z->>0)::bigint=wallet.seq-1
     ) then raise exception 'RZ_ECONOMY';end if;
     money:=money+case when tag::int>=18 then 28 else 12 end;
     wallet.credits:=wallet.credits-3;
   when 'training' then
     if lvl<>2 or xp>=300 or not (completed ? 'couro')
        or (hero#>>'{rzArena,done}') is distinct from 'true' or prior#>>'{rzArena,done}'='true'
        then raise exception 'RZ_ECONOMY';end if;
     receipt:='training:arena';
     xp:=300;
   when 'quest' then
     reward:=('{"couro":50,"arena":20,"operacoes":10,"jardim":20,"entrega":30,"campos":40,"bosque":50,"pedra":50,"escarpa":60,"raizes":70,"resgate":80,"alianca":100,"entalhe":20,"vigia":30,"penas":40,"antidoto":50,"ecos":40}'::jsonb->>tag)::int;
     if reward is null or completed ? tag or not (hero->'completed' ? tag) then raise exception 'RZ_ECONOMY';end if;
     mat:='{"couro":"urso","entalhe":"javali","vigia":"lobo","penas":"águia","antidoto":"serpente","ecos":"bat"}'::jsonb->>tag;
     need:=('{"couro":1,"entalhe":2,"vigia":3,"penas":3,"antidoto":4,"ecos":2}'::jsonb->>tag)::int;
     if mat is not null and coalesce((wallet.loot->>mat)::int,0)<need then raise exception 'RZ_ECONOMY';end if;
     completed:=completed||jsonb_build_array(tag);
     receipt:='quest:'||tag;
     money:=money+coalesce(('{"couro":40,"entalhe":34,"vigia":55,"penas":72,"antidoto":96,"ecos":80}'::jsonb->>tag)::int,0);
     if tag='couro' and lvl=1 and xp<100 then xp:=100;
     elsif tag='arena' and lvl=2 and xp<300 then xp:=300;
     else xp:=xp+reward;end if;
     wallet.credits:=wallet.credits-2;
   when 'portal','rift' then
     idx:=array_position(array['E','D','C','B','A','S'],tag);
     if idx is null or coalesce(length(ev->>3),0) not between 1 and 120 then raise exception 'RZ_ECONOMY';end if;
     receipt:='gate:'||tag||':'||(ev->>3);
     if kind='portal' then
       if not exists (
          select 1 from jsonb_array_elements(prior#>'{rifts,gates}') gate
          where gate->>'rank'=tag and coalesce(gate#>>'{book,forgeId}',gate#>>'{book,seed}')=ev->>3
       ) or prior->>'role' is null then raise exception 'RZ_ECONOMY';end if;
       if idx>coalesce(array_position(array['E','D','C','B','A','S'],prior->>'portalRank'),1)
         or not coalesce((ev->>4)::int between 1 and 64 and (ev->>5)::int between 0 and 12
           and (ev->>6)::int between 0 and 200 and (ev->>7)::int between 0 and 40 and (ev->>8)::int between 0 and 80,false)
         then raise exception 'RZ_ECONOMY';end if;
       factor:=1+.03::float8*(ev->>4)::int+.16::float8*(ev->>5)::int+.09::float8*(ev->>7)::int+.012::float8*(ev->>8)::int+.025::float8*(ev->>6)::int;
       wins:=wins+1;
       wallet.credits:=wallet.credits-40;
     else
       if not exists(select 1 from jsonb_array_elements(prior#>'{rifts,gates}') gate where gate->>'rank'=tag) then raise exception 'RZ_ECONOMY';end if;
       factor:=.08;wallet.credits:=wallet.credits-6;
     end if;
     money:=money+floor((array[160,320,592,960,1600,2400])[idx]*factor+.5)::int;
     xp:=xp+floor((array[500,1000,1850,3000,5000,7500])[idx]*factor+.5)::int;
   when 'spend' then
     cost:=('{"quebrada":40,"faca":40,"bow":40,"varinha":40,"longsword":90,"axe":110,"staff":80,"daggers":75,"crossbow":120,"grimoire":110,"lunar":250,"potions":15,"elixirs":25,"ration":6,"guild":1200,"boat":10,"torso":60,"capa":40,"pernas":50,"botas":35,"bracos":30,"cut":30,"dye":20}'::jsonb->>tag)::int;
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
   ex:=greatest(0,lvl-20);
   base:=case lvl when 1 then 100 when 2 then 300 else 1000+200*(lvl-3)+12*ex*ex end;
   exit when xp<base;
   xp:=xp-base;lvl:=lvl+1;
 end loop;
 if hero->>'portalRank' is not null and coalesce(array_position(array['E','D','C','B','A','S'],hero->>'portalRank'),99)>
    (select count(*) from unnest(array[0,2,5,9,14,21]) threshold where threshold<=wins)
 then raise exception 'RZ_ECONOMY';end if;
 if hero->'level' is distinct from to_jsonb(lvl) or hero->'xp' is distinct from to_jsonb(xp)
    or hero->'gold' is distinct from to_jsonb(money) or hero->'completed' is distinct from completed
    or hero->'victories' is distinct from to_jsonb(wins)
    or coalesce((events->-1->>0)::bigint,0)<>wallet.seq then raise exception 'RZ_ECONOMY';end if;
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
  return jsonb_build_object('revision',p.revision,'storage',p.storage,'owned',p.owned,'updated',p.updated_at,'lastWrite',p.last_write);
end $$;
revoke all on function public.rank_zero_sync(uuid,text,bigint,uuid,jsonb) from public,anon;
grant execute on function public.rank_zero_sync(uuid,text,bigint,uuid,jsonb) to authenticated;
commit;
