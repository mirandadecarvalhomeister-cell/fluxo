-- Executar no projeto Supabase do Fluxo. Não concede saldo de produção.
begin;
create table if not exists public.rank_zero_players(
  player_id uuid primary key references auth.users(id) on delete cascade,
  avatar jsonb not null,
  crystal integer not null default 0 check (crystal>=0),
  owned text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create unique index if not exists rank_zero_unique_name on public.rank_zero_players(lower(avatar->>'name'));
alter table public.rank_zero_players enable row level security;
revoke all on public.rank_zero_players from public, anon, authenticated;

create or replace function public.rank_zero_account(op text, payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid:=auth.uid();
  p public.rank_zero_players;
  item text:=payload->>'item';
  cost integer;
  avatar_data jsonb;
  need integer;
begin
  if uid is null then raise exception 'Sessão necessária'; end if;
  select * into p from public.rank_zero_players where player_id=uid for update;
  if op='save' then
    if not coalesce(
      payload->>'name' ~ '^[[:alnum:]_]{3,16}$' and
      payload->>'body' in ('m','f') and
      payload->>'skin' ~ '^#[a-fA-F0-9]{6}$' and
      payload->>'hair' ~ '^#[a-fA-F0-9]{6}$' and
      payload->>'eyes' ~ '^#[a-fA-F0-9]{6}$' and
      payload->>'style' ~ case payload->>'body' when 'm' then '^([0-9]|1[0-6])$' else '^([0-9]|1[0-3])$' end and
      coalesce(payload->>'glasses','0') ~ '^[0-3]$' and
      payload->>'outfit' in ('none','sombrio','verao'),false)
      then raise exception 'Perfil inválido'; end if;
    if (payload->>'style')::int in (8,9) and not ('hair:'||(payload->>'style'))=any(coalesce(p.owned,'{}'))
      or payload->>'outfit'='sombrio' and not 'skin:sombrio'=any(coalesce(p.owned,'{}'))
      then raise exception 'Cosmético bloqueado'; end if;
    -- Cortes de apoiador: 14 a 16 no corpo masculino e 11 a 13 no feminino, pelo maior pacote pago.
    need:=(payload->>'style')::int-case payload->>'body' when 'm' then 13 else 10 end;
    if need>0 then
      if not exists(select 1 from public.rank_zero_supporters s where s.player_id=uid and s.tier>=need)
        then raise exception 'Cosmético bloqueado'; end if;
    end if;
    -- Traje de verão: resgatado no correio ou de qualquer pacote pago.
    if payload->>'outfit'='verao' and not 'skin:verao'=any(coalesce(p.owned,'{}')) then
      if not exists(select 1 from public.rank_zero_supporters s where s.player_id=uid)
        then raise exception 'Cosmético bloqueado'; end if;
    end if;
    avatar_data:=jsonb_build_object('name',payload->>'name','body',payload->>'body',
      'skin',payload->>'skin','eyes',payload->>'eyes','hair',payload->>'hair',
      'style',(payload->>'style')::int,'outfit',payload->>'outfit',
      'glasses',coalesce(payload->>'glasses','0')::int);
    -- Corte comprado ou de apoiador: guarda o livre de antes, que continua na mochila do jogo.
    if need>0 or (payload->>'style')::int between 5 and 9 then
      avatar_data:=avatar_data||jsonb_build_object('start',case
        when p.avatar->>'body' is distinct from payload->>'body' then 0
        when p.avatar ? 'start' then (p.avatar->>'start')::int
        when (p.avatar->>'style')::int between 5 and 9 or (p.avatar->>'style')::int>case p.avatar->>'body' when 'm' then 13 else 10 end then 0
        else (p.avatar->>'style')::int end);
    end if;
    insert into public.rank_zero_players(player_id,avatar) values(uid,avatar_data)
      on conflict(player_id) do update set avatar=excluded.avatar,updated_at=now() returning * into p;
  elsif op='buy' then
    cost:=case item when 'hair:8' then 80 when 'hair:9' then 120 when 'skin:sombrio' then 200 end;
    if cost is null or p.player_id is null or p.crystal<cost or item=any(p.owned)
      then raise exception 'Compra indisponível'; end if;
    update public.rank_zero_players set crystal=crystal-cost,owned=array_append(owned,item),updated_at=now()
      where player_id=uid returning * into p;
  elsif op is distinct from 'read' then raise exception 'Operação inválida';
  end if;
  return jsonb_build_object('avatar',p.avatar,'crystal',coalesce(p.crystal,0),'owned',coalesce(p.owned,'{}'));
end $$;
revoke all on function public.rank_zero_account(text,jsonb) from public,anon;
grant execute on function public.rank_zero_account(text,jsonb) to authenticated;
commit;
