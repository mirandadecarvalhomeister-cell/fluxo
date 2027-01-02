-- Correio do Rank Zero: mensagens e presentes, resgatados uma única vez por conta.
-- Executar depois de migrate_rank_zero_medals.sql e antes de repetir migrate_rank_zero.sql.
-- Pode ser executada mais de uma vez. Não muda saldo, jornada nem o validador.
begin;

-- Presentes possíveis. Mantenha igual à tabela de web/correio.mjs, no jogo.
-- Skins, cortes e Crystal entram na conta. Os demais vão para a mochila do personagem.
create or replace function public.rank_zero_mail_valid(items jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare i jsonb;
begin
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>12 then return false;end if;
  for i in select value from jsonb_array_elements(items) loop
    if not coalesce(jsonb_typeof(i->'n')='number' and i->>'n' ~ '^[1-9][0-9]{0,3}$' and (
      i->>'id' in ('skin:verao','skin:sombrio','hair:8','hair:9') and i->>'n'='1'
      or i->>'id' in ('crystal','potions','tonics','elixirs','ration','crystals','iron','manaCrystal','silk','horn','emberCore',
        'eagleFeather','obsidian','ogreBone','bearHide','wolfFang','boarTusk','snakeScale','solarGold','voidEye','batWing','crabShell')),false)
    then return false;end if;
  end loop;
  return (select count(*)=count(distinct value->>'id') from jsonb_array_elements(items));
end $$;

create table if not exists public.rank_zero_mail (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references auth.users(id) on delete cascade,
  -- Um mesmo envio nunca chega duas vezes à mesma conta.
  source text not null,
  title text not null check (char_length(title) between 1 and 80),
  body text not null default '' check (char_length(body)<=1000),
  items jsonb not null default '[]' check (public.rank_zero_mail_valid(items)),
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  claimed_at timestamptz,
  unique (player_id,source)
);
alter table public.rank_zero_mail enable row level security;
revoke all on public.rank_zero_mail from public,anon,authenticated,service_role;

create or replace function public.rank_zero_mail(op text,payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  p public.rank_zero_players;
  m public.rank_zero_mail;
  i jsonb;
  item text:=payload->>'item';
begin
  if uid is null then raise exception 'Sessão necessária';end if;
  -- A trava na conta deixa um resgate ou compra por vez.
  select * into p from public.rank_zero_players where player_id=uid for update;
  if op='read' then
    update public.rank_zero_mail set read_at=now() where player_id=uid and id=(payload->>'id')::uuid and read_at is null;
  elsif op='claim' then
    if p.player_id is null then raise exception 'Crie seu caçador primeiro';end if;
    -- Sem id, resgata tudo. Repetir o pedido não entrega de novo.
    for m in update public.rank_zero_mail set claimed_at=now(),read_at=coalesce(read_at,now())
      where player_id=uid and claimed_at is null and items<>'[]' and (not payload ? 'id' or id=(payload->>'id')::uuid) returning *
    loop
      for i in select value from jsonb_array_elements(m.items) loop
        if i->>'id'='crystal' then p.crystal:=p.crystal+(i->>'n')::int;
        elsif i->>'id' ~ '^(skin|hair):' and not i->>'id'=any(p.owned) then p.owned:=array_append(p.owned,i->>'id');end if;
      end loop;
    end loop;
    update public.rank_zero_players set crystal=p.crystal,owned=p.owned,updated_at=now() where player_id=uid;
  elsif op='buy' then
    if exists(select 1 from public.rank_zero_mail x where x.player_id=uid and x.claimed_at is null and x.items @> jsonb_build_array(jsonb_build_object('id',item)))
      then raise exception 'Esse item já está no correio';end if;
    -- rank_zero_account confere preço, saldo e posse. O item comprado sai da conta e espera no correio.
    perform public.rank_zero_account('buy',jsonb_build_object('item',item));
    update public.rank_zero_players set owned=array_remove(owned,item) where player_id=uid returning * into p;
    insert into public.rank_zero_mail(player_id,source,title,body,items) values(uid,'compra:'||item||':'||gen_random_uuid(),
      'Sua compra chegou','Obrigado pela compra! Resgate para guardar na sua conta.',jsonb_build_array(jsonb_build_object('id',item,'n',1)));
  elsif op is distinct from 'list' then raise exception 'Operação inválida';
  end if;
  return jsonb_build_object('crystal',coalesce(p.crystal,0),'owned',coalesce(p.owned,'{}'),
    'mail',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'body',x.body,'items',x.items,
        'sent',x.sent_at,'read',x.read_at is not null,'claimed',x.claimed_at is not null) order by x.sent_at desc,x.id),'[]')
      from (select * from public.rank_zero_mail where player_id=uid
        order by (claimed_at is null and items<>'[]') desc,sent_at desc limit 100) x));
end $$;
revoke all on function public.rank_zero_mail_valid(jsonb),public.rank_zero_mail(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.rank_zero_mail(text,jsonb) to authenticated;

-- Envio pelo administrador, só no SQL Editor. names são nomes de caçador; array['*'] envia a todos os que já existem.
-- Repetir o mesmo code não entrega de novo a quem já recebeu. Devolve quantas contas receberam agora.
create or replace function public.rank_zero_gift(code text,names text[],title text,body text default '',items jsonb default '[]')
returns integer language plpgsql set search_path='' as $$
declare total int;missing text;
begin
  if coalesce(trim(code),'')='' or cardinality(names) is null or cardinality(names)=0 then raise exception 'Informe o código e os jogadores';end if;
  if not public.rank_zero_mail_valid(items) then raise exception 'Presente inválido';end if;
  if names<>array['*'] then
    select string_agg(n,', ') into missing from unnest(names) n
      where not exists(select 1 from public.rank_zero_players p where lower(p.avatar->>'name')=lower(n));
    if missing is not null then raise exception 'Jogador não encontrado: %',missing;end if;
  end if;
  insert into public.rank_zero_mail(player_id,source,title,body,items)
    select p.player_id,'presente:'||code,rank_zero_gift.title,coalesce(rank_zero_gift.body,''),rank_zero_gift.items from public.rank_zero_players p
    where names=array['*'] or exists(select 1 from unnest(names) n where lower(n)=lower(p.avatar->>'name'))
  on conflict (player_id,source) do nothing;
  get diagnostics total=row_count;
  return total;
end $$;
revoke all on function public.rank_zero_gift(text,text[],text,text,jsonb) from public,anon,authenticated,service_role;

-- A skin Clima de Verão dos pacotes chega pelo correio. Retirar o apoio também retira a skin,
-- a não ser que ela tenha vindo de outro presente.
create or replace function public.rank_zero_support_mail()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    insert into public.rank_zero_mail(player_id,source,title,body,items) values(new.player_id,'apoio:verao','Obrigado pelo seu apoio!',
      'A skin Clima de Verão é sua para sempre, mesmo depois do fim da assinatura.','[{"id":"skin:verao","n":1}]')
      on conflict (player_id,source) do nothing;
    return new;
  end if;
  delete from public.rank_zero_mail where player_id=old.player_id and source='apoio:verao';
  update public.rank_zero_players set owned=array_remove(owned,'skin:verao') where player_id=old.player_id
    and not exists(select 1 from public.rank_zero_mail m where m.player_id=old.player_id and m.claimed_at is not null and m.items @> '[{"id":"skin:verao"}]');
  return old;
end $$;
revoke all on function public.rank_zero_support_mail() from public,anon,authenticated,service_role;
drop trigger if exists rank_zero_support_mail on public.rank_zero_supporters;
create trigger rank_zero_support_mail after insert or delete on public.rank_zero_supporters
  for each row execute function public.rank_zero_support_mail();

-- Quem já tem um pacote recebe a mensagem. Para quem está usando a skin, ela fica já resgatada.
insert into public.rank_zero_mail(player_id,source,title,body,items)
  select player_id,'apoio:verao','Obrigado pelo seu apoio!','A skin Clima de Verão é sua para sempre, mesmo depois do fim da assinatura.','[{"id":"skin:verao","n":1}]'
  from public.rank_zero_supporters
on conflict (player_id,source) do nothing;
with used as (
  update public.rank_zero_mail m set claimed_at=now(),read_at=coalesce(m.read_at,now()) from public.rank_zero_players p
  where p.player_id=m.player_id and p.avatar->>'outfit'='verao' and m.source='apoio:verao' and m.claimed_at is null returning m.player_id
)
update public.rank_zero_players p set owned=array_append(p.owned,'skin:verao') from used where used.player_id=p.player_id and not 'skin:verao'=any(p.owned);
commit;
