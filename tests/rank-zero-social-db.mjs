// Perfil, amizade, busca e bloqueio em um banco isolado. Precisa de @electric-sql/pglite,
// instalado em um ambiente de teste. Execute na raiz: node tests/rank-zero-social-db.mjs
import {PGlite} from '@electric-sql/pglite'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {medals} from '../src/games/rankzero/medalhas.js'
const db=new PGlite()
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;grant usage on schema auth to authenticated;grant usage on schema public to authenticated,anon;`)
for(const f of ['rank_zero','rank_zero_progress','rank_zero_support','rank_zero_medals','rank_zero_social','rank_zero_social'])await db.exec(readFileSync('supabase/migrate_'+f+'.sql','utf8'))
const uid=n=>'00000000-0000-0000-0000-0000000000'+String(n).padStart(2,'0')
const look={body:'m',skin:'#ffccaa',eyes:'#8553b5',hair:'#e4e8f7',style:0,outfit:'none',glasses:0}
async function player(n,name,hero={}){
  const level=hero.level??1
  await db.query('insert into auth.users values($1)',[uid(n)])
  await db.query('insert into public.rank_zero_players(player_id,avatar) values($1,$2)',[uid(n),{...look,name}])
  await db.query('insert into public.rank_zero_progress(player_id,storage) values($1,$2)',[uid(n),{'rank-zero:journey:v1':JSON.stringify({completed:[],victories:0,...hero,level})}])
}
const as=async(n,op,payload={})=>{
  await db.exec(`reset role;set test.uid='${n?uid(n):''}';set role authenticated`)
  try{return (await db.query('select public.rank_zero_social($1,$2::jsonb) r',[op,JSON.stringify(payload)])).rows[0].r}
  finally{await db.exec('reset role')}
}
const names=list=>list.map(p=>p.name)
const bond=async(a,name)=>(await as(a,'profile',{name})).relation
const open={cover:'vale',photo:'eu',medals:[],see:'all',ask:'all',seen:'friends',listed:true}

await player(1,'Ren',{level:14,role:'Predador',portalRank:'B',victories:11,completed:['couro','iris1','iris2','iris3','iris4','cartas','bussola','lanterna','sino','trigo','braseiros']})
await player(2,'Luna_Vale',{level:9,role:'Atirador',portalRank:'C',victories:7,completed:['couro']})
await player(3,'Kaio77');await player(4,'lunático');await player(5,'Otto')

// Conquistas saem do progresso salvo, e a lista do site é a mesma do servidor.
const me=await as(1,'me')
assert.deepEqual(me.won,['kael','vale','iris','portal1','portal10','nivel10','despertar','rankC','rankB'])
assert.deepEqual((await as(3,'me')).won,[])
await player(6,'Veterano',{level:50,role:'Mago',portalRank:'S',victories:50,completed:['couro','iris1','iris2','iris3','iris4','cartas','bussola','lanterna','sino','trigo','braseiros',...Array.from({length:14},(_,i)=>'m'+i)]})
for(let n=10;n<30;n++){await player(n,'Amigo'+n);await db.query("insert into public.rank_zero_friends values($1,$2,'friends')",[uid(n),uid(6)])}
assert.deepEqual((await as(6,'me')).won,medals.filter(m=>!m.soon).map(m=>m.id))
const site=[...readFileSync('src/games/rankzero/social.js','utf8').matchAll(/\{id:'(\w+)',name:/g)].map(m=>m[1])
await db.query('insert into public.rank_zero_supporters(player_id) values($1)',[uid(6)])
assert.deepEqual((await as(6,'me')).covers,site)
// As imagens de perfil aceitas são as do site, e cada uma tem arquivo.
const photos=[...readFileSync('src/games/rankzero/social.js','utf8').matchAll(/^  \['([\w-]+)',/gm)].map(m=>m[1])
assert.deepEqual((await db.query('select public.rank_zero_photos() r')).rows[0].r,photos)
for(const p of photos.slice(1))assert.ok(existsSync('public/rank-zero/retratos/'+p+'.webp'),p)

// Nada de e-mail ou id de conta na resposta.
for(const r of [me,await as(1,'profile',{name:'luna_vale'}),await as(1,'search',{term:'lu'}),await as(6,'list')])assert.doesNotMatch(JSON.stringify(r),/00000000-|@/)

// Salvar: só capa e medalhas que a pessoa tem.
assert.equal((await as(1,'save',{...open,cover:'nevoa',medals:['rankB','vale']})).cover,'nevoa')
assert.equal((await as(1,'save',{...open,photo:'kael'})).photo,'kael');assert.equal((await as(2,'search',{term:'ren'}))[0].photo,'kael')
await as(1,'save',{...open,cover:'nevoa',medals:['rankB','vale']})
assert.deepEqual((await as(2,'profile',{name:'Ren'})).medals,['rankB','vale'])
for(const bad of [{cover:'ceu'},{cover:'x'},{cover:null},{photo:'x'},{photo:null},{medals:['rankS']},{medals:['kael','kael']},{medals:['kael','vale','iris','rankC']},{see:'x'},{ask:null},{listed:'sim'}])
  await assert.rejects(as(1,'save',{...open,...bad}),/RZ_SOCIAL/,JSON.stringify(bad))

// Busca: pelo nome, sem a própria pessoa, sem curingas, começo do nome primeiro.
assert.deepEqual(names(await as(1,'search',{term:'LU'})),['Luna_Vale','lunático'])
assert.deepEqual(names(await as(1,'search',{term:'%%'})),[])
assert.deepEqual(names(await as(1,'search',{term:'ren'})),[])
assert.deepEqual(await as(1,'search',{term:'l'}),[])
assert.equal((await as(1,'search',{term:'amigo'})).length,10)
await as(4,'save',{...open,listed:false})
assert.deepEqual(names(await as(1,'search',{term:'lu'})),['Luna_Vale'])

// Pedido, aceite e fim da amizade.
assert.equal((await as(1,'ask',{name:'Luna_Vale'})).relation,'sent')
await as(1,'ask',{name:'Luna_Vale'})
assert.equal((await as(2,'me')).requests,1)
assert.deepEqual(names((await as(2,'list')).received),['Ren'])
await assert.rejects(as(1,'accept',{name:'Luna_Vale'}),/RZ_SOCIAL/)
assert.equal((await as(2,'accept',{name:'Ren'})).relation,'friends')
assert.ok((await as(1,'me')).won.includes('amigo1'))
assert.equal((await as(1,'profile',{name:'Luna_Vale'})).days,0)
assert.equal('days' in await as(3,'profile',{name:'Luna_Vale'}),false)
await as(2,'remove',{name:'Ren'})
assert.equal(await bond(1,'Luna_Vale'),'none')

// Recusa é silenciosa: quem pediu continua vendo "enviado", mesmo cancelando e pedindo de novo.
await as(1,'ask',{name:'Kaio77'});await as(3,'refuse',{name:'Ren'})
assert.equal(await bond(1,'Kaio77'),'sent')
assert.deepEqual(names((await as(1,'list')).sent),['Kaio77'])
await as(1,'cancel',{name:'Kaio77'});assert.equal(await bond(1,'Kaio77'),'none')
assert.equal((await as(1,'ask',{name:'Kaio77'})).relation,'sent')
assert.equal((await as(3,'list')).received.length,0)
assert.equal(await bond(3,'Ren'),'none')
// Quem recusou pode mudar de ideia.
assert.equal((await as(3,'ask',{name:'Ren'})).relation,'friends')
// Dois pedidos cruzados viram amizade.
await as(4,'ask',{name:'Otto'});assert.equal((await as(5,'ask',{name:'lunático'})).relation,'friends')

// Privacidade.
await as(2,'save',{...open,see:'friends',ask:'mutual'})
const closed=await as(1,'profile',{name:'Luna_Vale'})
assert.deepEqual(closed,{name:'Luna_Vale',relation:'none',canAsk:false,private:true})
await assert.rejects(as(1,'ask',{name:'Luna_Vale'}),/não está recebendo/)
await as(2,'ask',{name:'Kaio77'});await as(3,'accept',{name:'Luna_Vale'})
assert.equal((await as(1,'profile',{name:'Luna_Vale'})).canAsk,true)
assert.equal((await as(3,'profile',{name:'Luna_Vale'})).level,9)
await as(2,'save',{...open,see:'none'});assert.equal((await as(3,'profile',{name:'Luna_Vale'})).private,true)
await as(2,'save',{...open,ask:'none'});await assert.rejects(as(5,'ask',{name:'Luna_Vale'}),/não está recebendo/)
await as(2,'save',open)

// Bloqueio: desfaz a amizade e some para os dois lados, sem contar quem bloqueou.
await as(3,'block',{name:'Ren'})
for(const [n,name] of [[1,'Kaio77'],[3,'Ren']]){
  await assert.rejects(as(n,'profile',{name}),/não encontrado/);await assert.rejects(as(n,'ask',{name}),/não encontrado/)
  assert.equal((await as(n,'search',{term:name})).length,0)
}
assert.deepEqual((await as(1,'list')).blocked,[]);assert.deepEqual((await as(1,'list')).friends,[])
assert.deepEqual(names((await as(3,'list')).blocked),['Ren'])
await as(1,'unblock',{name:'Kaio77'});await assert.rejects(as(1,'profile',{name:'Kaio77'}),/não encontrado/)
await as(3,'unblock',{name:'Ren'});assert.equal(await bond(1,'Kaio77'),'none')

// Limites e acesso direto.
await assert.rejects(as(1,'ask',{name:'Ren'}),/é você/);await assert.rejects(as(1,'profile',{name:'Ninguem'}),/não encontrado/)
await assert.rejects(as(1,'apagar'),/inválida/);await assert.rejects(as(0,'me'),/Sessão/)
for(let n=30;n<81;n++){await player(n,'Muitos'+n);if(n<80)await as(5,'ask',{name:'Muitos'+n})}
await assert.rejects(as(5,'ask',{name:'Muitos80'}),/50 pedidos/)
await db.exec(`set test.uid='${uid(1)}';set role authenticated`)
for(const q of ['select * from public.rank_zero_cards','select * from public.rank_zero_friends','select * from public.rank_zero_blocks',`select public.rank_zero_card('${uid(1)}','${uid(2)}',true)`,`select public.rank_zero_feats('${uid(2)}')`])await assert.rejects(db.query(q),/permission denied/)
await db.exec('reset role;set role anon');await assert.rejects(db.query("select public.rank_zero_social('me')"),/permission denied/)
// Excluir a conta leva tudo junto.
await db.exec('reset role');await db.query('delete from auth.users where id=$1',[uid(5)])
assert.equal((await db.query('select count(*)::int n from public.rank_zero_friends where $1 in (from_id,to_id)',[uid(5)])).rows[0].n,0)
console.log('SOCIAL OK')
