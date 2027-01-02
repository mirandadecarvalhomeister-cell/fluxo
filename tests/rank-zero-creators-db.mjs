// Selo de criador e aviso de ao vivo em um banco isolado. Precisa de @electric-sql/pglite,
// instalado em um ambiente de teste. Execute na raiz: node tests/rank-zero-creators-db.mjs
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;grant usage on schema auth to authenticated;grant usage on schema public to authenticated,anon;
create table public.profiles(id text primary key,user_id text not null unique,name text not null,handle text);`)
for(const f of ['rank_zero','rank_zero_creators','rank_zero_creators'])await db.exec(readFileSync('supabase/migrate_'+f+'.sql','utf8'))
const uid=n=>'00000000-0000-0000-0000-00000000000'+n
for(const [n,name,handle] of [[1,'Ren','ren1a2b'],[2,'Luna','Luna9'],[3,null,'novo3'],[4,'Otto','dupla'],[5,'Kaio','dupla']]){
  await db.query('insert into auth.users values($1)',[uid(n)])
  await db.query('insert into public.profiles values($1,$1,$2,$3)',[uid(n),name||'x',handle])
  if(name)await db.query('insert into public.rank_zero_players(player_id,avatar) values($1,$2)',[uid(n),{name}])
}
const admin=async(who,give=true)=>(await db.query('select public.rank_zero_creator($1,$2) r',[who,give])).rows[0].r
const as=async(n,sql,args=[],role='authenticated')=>{
  await db.exec(`set test.uid='${n?uid(n):''}';set role ${role}`)
  try{return (await db.query(sql,args)).rows[0]?.r}finally{await db.exec('reset role')}
}
const live=(n,go=null)=>as(n,'select public.rank_zero_live($1) r',[go])
const seals=(n,names)=>as(n,'select public.rank_zero_seals($1) r',[names])

// Dar o selo pelo @ ou pelo nome do caçador, sem repetir, e para quem ainda não criou personagem.
assert.match(await admin('@REN1a2b'),/ativo.*caçador Ren/);await admin('@ren1a2b');await admin('luna');assert.match(await admin('@novo3'),/ainda sem caçador/)
assert.equal((await db.query('select count(*)::int n from public.rank_zero_creators')).rows[0].n,3)
for(const who of ['@ninguem','Ninguem','','@',null])await assert.rejects(admin(who),/Ninguém encontrado/)
await assert.rejects(admin('@dupla'),/Mais de uma conta/)

// Ao vivo só vale para criador, e vence sem renovação.
assert.equal(await live(1),true);assert.equal(await live(4),false);assert.equal(await live(4,true),false);assert.equal(await live(0,true),false)
await live(1,true)
assert.deepEqual(await seals(4,['ren','Luna','Otto','fora']),{Ren:true,Luna:false})
assert.deepEqual(await seals(4,[]),{});assert.deepEqual(await seals(0,['Ren']),{})
await db.exec("update public.rank_zero_creators set live_until=now()-interval '1 second'")
assert.deepEqual(await seals(4,['Ren']),{Ren:false})
await live(1,true);await live(1,false);assert.deepEqual(await seals(4,['Ren']),{Ren:false})

// Tirar o selo. Jogador não dá selo a ninguém nem lê a tabela.
await admin('@ren1a2b',false);assert.equal(await live(1,true),false);assert.deepEqual(await seals(4,['Ren','Luna']),{Luna:false})
await assert.rejects(as(4,"select public.rank_zero_creator('Otto') r"),/permission denied/)
await assert.rejects(as(4,'select * from public.rank_zero_creators'),/permission denied/)
await assert.rejects(as(4,'select public.rank_zero_live(true) r',[],'anon'),/permission denied/)
await assert.rejects(as(4,"select public.rank_zero_seals('{Ren}') r",[],'anon'),/permission denied/)
console.log('Criadores OK · selo por @ ou nome, ao vivo com prazo e acesso fechado')
