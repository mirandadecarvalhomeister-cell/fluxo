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
  if op in ('save','buy','import') then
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
        if op='import' then
          if p.revision<>0 then raise exception 'RZ_CONFLICT'; end if;
          select coalesce(array_agg(distinct value),'{}') into p.owned
            from jsonb_array_elements_text(payload->'owned') where value in ('hair:5','hair:6','hair:7');
        end if;
      end if;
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
