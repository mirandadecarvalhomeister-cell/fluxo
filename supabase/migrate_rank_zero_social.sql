-- Perfil, conquistas, amizade, busca e bloqueio do Rank Zero.
-- Executar depois de migrate_rank_zero_progress.sql e migrate_rank_zero_medals.sql.
-- Pode ser executada mais de uma vez. Não muda avatar, progresso nem o validador.
-- As tabelas ficam fechadas: a página só fala com rank_zero_social, que identifica os
-- outros jogadores pelo nome do caçador e nunca devolve e-mail nem id de conta.
begin;

create table if not exists public.rank_zero_cards (
  player_id uuid primary key references public.rank_zero_players(player_id) on delete cascade,
  cover text not null default 'vale',
  photo text not null default 'eu',
  medals text[] not null default '{}',
  see text not null default 'all' check (see in ('all','friends','none')),
  ask text not null default 'all' check (ask in ('all','mutual','none')),
  seen text not null default 'friends' check (seen in ('all','friends','none')),
  listed boolean not null default true,
  updated_at timestamptz not null default now()
);
-- pending: esperando resposta. friends: amigos. refused: recusado, sem avisar quem pediu.
-- closed: recusado e depois cancelado por quem pediu.
create table if not exists public.rank_zero_friends (
  from_id uuid not null references public.rank_zero_players(player_id) on delete cascade,
  to_id uuid not null references public.rank_zero_players(player_id) on delete cascade,
  state text not null default 'pending' check (state in ('pending','friends','refused','closed')),
  created_at timestamptz not null default now(),
  primary key (from_id,to_id),
  check (from_id<>to_id)
);
create unique index if not exists rank_zero_friends_pair on public.rank_zero_friends (least(from_id,to_id),greatest(from_id,to_id));
create index if not exists rank_zero_friends_to on public.rank_zero_friends (to_id);
create table if not exists public.rank_zero_blocks (
  player_id uuid not null references public.rank_zero_players(player_id) on delete cascade,
  target_id uuid not null references public.rank_zero_players(player_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player_id,target_id),
  check (player_id<>target_id)
);
create index if not exists rank_zero_blocks_target on public.rank_zero_blocks (target_id);
alter table public.rank_zero_cards enable row level security;
alter table public.rank_zero_friends enable row level security;
alter table public.rank_zero_blocks enable row level security;
revoke all on public.rank_zero_cards,public.rank_zero_friends,public.rank_zero_blocks from public,anon,authenticated;

create or replace function public.rank_zero_friend_ids(p uuid)
returns setof uuid language sql stable security definer set search_path='' as $$
  select case when from_id=p then to_id else from_id end from public.rank_zero_friends where state='friends' and p in (from_id,to_id);
$$;

-- O que o servidor já confirmou na jornada. Números usados nas conquistas e no perfil.
create or replace function public.rank_zero_feats(p uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  hero jsonb;
  done jsonb;
  place int;
  friends int;
  feats jsonb;
  won text[];
begin
  select (storage->>'rank-zero:journey:v1')::jsonb into hero from public.rank_zero_progress where player_id=p;
  hero:=coalesce(hero,'{}');
  done:=case when jsonb_typeof(hero->'completed')='array' then hero->'completed' else '[]' end;
  place:=coalesce(array_position(array['E','D','C','B','A','S'],hero->>'portalRank'),0);
  select count(*) into friends from public.rank_zero_friend_ids(p);
  feats:=jsonb_build_object(
    'level',coalesce((hero->>'level')::int,1),'rank',hero->>'portalRank','role',hero->>'role',
    'portals',coalesce((hero->>'victories')::int,0),'quests',jsonb_array_length(done),'friends',friends,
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
    (18,'rankS',place>=6)
  ) as list(n,id,ok) where ok;
  return feats||jsonb_build_object('won',to_jsonb(won));
end $$;

-- Capas liberadas. Mantenha igual à lista covers, em social.js.
create or replace function public.rank_zero_covers(p uuid,won jsonb)
returns text[] language sql stable security definer set search_path='' as $$
  select array['vale','campos']
    ||case when won ? 'portal1' then array['portal'] else '{}'::text[] end
    ||case when won ? 'nivel10' then array['gruta'] else '{}'::text[] end
    ||case when won ? 'rankB' then array['nevoa'] else '{}'::text[] end
    ||case when exists(select 1 from public.rank_zero_supporters where player_id=p) then array['ceu'] else '{}'::text[] end;
$$;

-- Imagens de perfil, todas livres. 'eu' é o rosto do próprio caçador. Mantenha igual à lista photos, em social.js.
create or replace function public.rank_zero_photos()
returns text[] language sql immutable set search_path='' as $$
  select string_to_array('eu ren ren-f kael lia iris caio dante yara raizen raul amelia bento celina elian gael ivo levi maira nara nilo nina olavo otavio rui sora tomas goblin lobo lycan urso elfo aranha minotauro demonio cavaleiro xama colonia dragao',' ');
$$;

-- Cartão de um jogador visto por outro. Nulo quando há bloqueio de qualquer lado.
create or replace function public.rank_zero_card(me uuid,who uuid,complete boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  p public.rank_zero_players;
  c public.rank_zero_cards;
  link public.rank_zero_friends;
  relation text;
  feats jsonb;
  card jsonb;
  last date;
begin
  if exists(select 1 from public.rank_zero_blocks where (player_id,target_id) in ((me,who),(who,me))) then return null;end if;
  select * into p from public.rank_zero_players where player_id=who;
  if p.player_id is null then return null;end if;
  select * into c from public.rank_zero_cards where player_id=who;
  select * into link from public.rank_zero_friends where (from_id,to_id) in ((me,who),(who,me));
  relation:=case
    when me=who then 'me'
    when link.state='friends' then 'friends'
    when link.from_id=me and link.state in ('pending','refused') then 'sent'
    when link.to_id=me and link.state='pending' then 'received'
    else 'none' end;
  card:=jsonb_build_object('name',p.avatar->>'name','relation',relation);
  if relation='none' then
    card:=card||jsonb_build_object('canAsk',case coalesce(c.ask,'all')
      when 'all' then true
      when 'mutual' then exists(select public.rank_zero_friend_ids(me) intersect select public.rank_zero_friend_ids(who))
      else false end);
  end if;
  -- Quem pediu amizade também se mostra a quem vai responder.
  if not(relation in ('me','received') or coalesce(c.see,'all')='all' or c.see='friends' and relation='friends') then
    return card||'{"private":true}';
  end if;
  feats:=public.rank_zero_feats(who);
  card:=card||jsonb_build_object('avatar',p.avatar-'name','photo',coalesce(c.photo,'eu'),'rank',feats->'rank','level',feats->'level','role',feats->'role');
  if relation='me' or coalesce(c.seen,'friends')='all' or coalesce(c.seen,'friends')='friends' and relation='friends' then
    select (updated_at at time zone 'America/Sao_Paulo')::date into last from public.rank_zero_progress where player_id=who;
    card:=card||jsonb_build_object('days',(now() at time zone 'America/Sao_Paulo')::date-last);
  end if;
  if not complete then return card;end if;
  -- A capa e as medalhas escolhidas só valem enquanto o jogador as tiver.
  return card||jsonb_build_object(
    'portals',feats->'portals','quests',feats->'quests','friends',feats->'friends','won',feats->'won',
    'cover',case when coalesce(c.cover,'vale')=any(public.rank_zero_covers(who,feats->'won')) then coalesce(c.cover,'vale') else 'vale' end,
    'medals',(select coalesce(jsonb_agg(m order by n),'[]') from unnest(c.medals) with ordinality x(m,n) where feats->'won' ? m));
end $$;

create or replace function public.rank_zero_social(op text,payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  who uuid;
  link public.rank_zero_friends;
  c public.rank_zero_cards;
  feats jsonb;
  card jsonb;
  term text;
  picked text[];
begin
  if me is null then raise exception 'Sessão necessária';end if;
  perform 1 from public.rank_zero_players where player_id=me;
  if not found then raise exception 'RZ_SOCIAL:Crie seu caçador primeiro.';end if;

  if op in ('me','save') then
    feats:=public.rank_zero_feats(me);
    if op='save' then
      select coalesce(array_agg(value),'{}') into picked from jsonb_array_elements_text(
        case when jsonb_typeof(payload->'medals')='array' then payload->'medals' else '[]' end);
      if not coalesce(payload->>'cover'=any(public.rank_zero_covers(me,feats->'won')),false)
        then raise exception 'RZ_SOCIAL:Essa capa ainda está bloqueada.';end if;
      if not coalesce(payload->>'photo'=any(public.rank_zero_photos()),false)
        then raise exception 'RZ_SOCIAL:Essa imagem não existe.';end if;
      if cardinality(picked)>3 or cardinality(picked)<>(select count(distinct m) from unnest(picked) m)
        or exists(select 1 from unnest(picked) m where not feats->'won' ? m)
        then raise exception 'RZ_SOCIAL:Escolha até três medalhas que você já tem.';end if;
      if not coalesce(payload->>'see' in ('all','friends','none') and payload->>'ask' in ('all','mutual','none')
        and payload->>'seen' in ('all','friends','none') and jsonb_typeof(payload->'listed')='boolean',false)
        then raise exception 'RZ_SOCIAL:Opção de privacidade inválida.';end if;
      insert into public.rank_zero_cards(player_id,cover,photo,medals,see,ask,seen,listed)
        values(me,payload->>'cover',payload->>'photo',picked,payload->>'see',payload->>'ask',payload->>'seen',(payload->>'listed')::boolean)
        on conflict(player_id) do update set cover=excluded.cover,photo=excluded.photo,medals=excluded.medals,see=excluded.see,
          ask=excluded.ask,seen=excluded.seen,listed=excluded.listed,updated_at=now();
    end if;
    select * into c from public.rank_zero_cards where player_id=me;
    return public.rank_zero_card(me,me,true)||jsonb_build_object('feats',feats,
      'covers',to_jsonb(public.rank_zero_covers(me,feats->'won')),
      'see',coalesce(c.see,'all'),'ask',coalesce(c.ask,'all'),'seen',coalesce(c.seen,'friends'),'listed',coalesce(c.listed,true),
      'requests',(select count(*) from public.rank_zero_friends where to_id=me and state='pending'));
  end if;

  if op='list' then
    return jsonb_build_object(
      'friends',(select coalesce(jsonb_agg(public.rank_zero_card(me,f,false) order by lower(p.avatar->>'name')),'[]')
        from public.rank_zero_friend_ids(me) f join public.rank_zero_players p on p.player_id=f),
      'received',(select coalesce(jsonb_agg(public.rank_zero_card(me,f.from_id,false) order by f.created_at),'[]')
        from public.rank_zero_friends f where f.to_id=me and f.state='pending'),
      'sent',(select coalesce(jsonb_agg(public.rank_zero_card(me,f.to_id,false) order by f.created_at),'[]')
        from public.rank_zero_friends f where f.from_id=me and f.state in ('pending','refused')),
      'blocked',(select coalesce(jsonb_agg(jsonb_build_object('name',p.avatar->>'name') order by lower(p.avatar->>'name')),'[]')
        from public.rank_zero_blocks b join public.rank_zero_players p on p.player_id=b.target_id where b.player_id=me));
  end if;

  if op='search' then
    term:=lower(trim(coalesce(payload->>'term','')));
    if char_length(term) not between 2 and 16 then return '[]';end if;
    return (select coalesce(jsonb_agg(found.card),'[]') from (
      select public.rank_zero_card(me,p.player_id,false) card
      from public.rank_zero_players p left join public.rank_zero_cards x on x.player_id=p.player_id
      where strpos(lower(p.avatar->>'name'),term)>0 and p.player_id<>me and coalesce(x.listed,true)
        and not exists(select 1 from public.rank_zero_blocks b where (b.player_id,b.target_id) in ((me,p.player_id),(p.player_id,me)))
      order by lower(p.avatar->>'name')=term desc,starts_with(lower(p.avatar->>'name'),term) desc,lower(p.avatar->>'name')
      limit 10) found);
  end if;

  if op is null or op not in ('profile','ask','cancel','accept','refuse','remove','block','unblock') then raise exception 'Operação inválida';end if;
  select player_id into who from public.rank_zero_players where lower(avatar->>'name')=lower(payload->>'name');
  if op='unblock' then
    delete from public.rank_zero_blocks where player_id=me and target_id=who;
    return '{}';
  end if;
  card:=public.rank_zero_card(me,who,true);
  if card is null then raise exception 'RZ_SOCIAL:Caçador não encontrado.';end if;
  if op='profile' then return card;end if;
  if who=me then raise exception 'RZ_SOCIAL:Esse caçador é você.';end if;

  -- Uma alteração por vez entre as mesmas duas pessoas.
  perform pg_advisory_xact_lock(hashtextextended('rz-friends:'||least(me,who)||greatest(me,who),0));
  select * into link from public.rank_zero_friends where (from_id,to_id) in ((me,who),(who,me));
  if op='ask' then
    if link.state='friends' or link.from_id=me and link.state in ('pending','refused') then
      null;
    elsif link.to_id=me and link.state in ('pending','refused') then
      -- Os dois querem: quem tinha recusado mudou de ideia, ou respondeu pedindo também.
      update public.rank_zero_friends set state='friends' where from_id=who and to_id=me;
    elsif link.from_id=me and link.state='closed' then
      update public.rank_zero_friends set state='refused' where from_id=me and to_id=who;
    else
      if not coalesce((public.rank_zero_card(me,who,false)->>'canAsk')::boolean,false) then raise exception 'RZ_SOCIAL:Esse caçador não está recebendo pedidos.';end if;
      if (select count(*) from public.rank_zero_friends where from_id=me and state in ('pending','refused'))>=50
        then raise exception 'RZ_SOCIAL:Você já tem 50 pedidos esperando resposta.';end if;
      delete from public.rank_zero_friends where from_id=who and to_id=me;
      insert into public.rank_zero_friends(from_id,to_id) values(me,who);
    end if;
  elsif op='cancel' then
    delete from public.rank_zero_friends where from_id=me and to_id=who and state='pending';
    update public.rank_zero_friends set state='closed' where from_id=me and to_id=who and state='refused';
  elsif op='accept' then
    update public.rank_zero_friends set state='friends' where from_id=who and to_id=me and state='pending';
    if not found then raise exception 'RZ_SOCIAL:Esse pedido não está mais aberto.';end if;
  elsif op='refuse' then
    update public.rank_zero_friends set state='refused' where from_id=who and to_id=me and state='pending';
  elsif op='remove' then
    delete from public.rank_zero_friends where state='friends' and (from_id,to_id) in ((me,who),(who,me));
  elsif op='block' then
    delete from public.rank_zero_friends where (from_id,to_id) in ((me,who),(who,me));
    insert into public.rank_zero_blocks(player_id,target_id) values(me,who) on conflict do nothing;
    return '{}';
  end if;
  return public.rank_zero_card(me,who,true);
end $$;

revoke all on function public.rank_zero_friend_ids(uuid),public.rank_zero_feats(uuid),
  public.rank_zero_covers(uuid,jsonb),public.rank_zero_photos(),public.rank_zero_card(uuid,uuid,boolean),public.rank_zero_social(text,jsonb) from public,anon,authenticated;
grant execute on function public.rank_zero_social(text,jsonb) to authenticated;
commit;
