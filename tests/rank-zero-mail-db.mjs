// Correio em um banco isolado: resgate único, compra, pacote de apoio e envio. Precisa de @electric-sql/pglite,
// instalado em um ambiente de teste. Execute na raiz: node tests/rank-zero-mail-db.mjs
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite(),run=f=>db.exec(readFileSync('supabase/migrate_'+f+'.sql','utf8'))
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;grant usage on schema auth to authenticated;grant usage on schema public to authenticated,anon;`)
for(const f of ['rank_zero','rank_zero_progress','rank_zero_support','rank_zero_medals'])await run(f)
const uid=n=>'00000000-0000-0000-0000-0000000000'+String(n).padStart(2,'0')
const look={body:'m',skin:'#ffccaa',eyes:'#8553b5',hair:'#e4e8f7',style:0,outfit:'none',glasses:0}
const user=n=>db.query('insert into auth.users values($1)',[uid(n)])
async function player(n,name,more={}){await user(n);await db.query('insert into public.rank_zero_players(player_id,avatar,crystal) values($1,$2,500)',[uid(n),{...look,name,...more}])}
const call=fn=>async(n,op,payload={})=>{
  await db.exec(`reset role;set test.uid='${n?uid(n):''}';set role authenticated`)
  try{return (await db.query(`select public.${fn}($1,$2::jsonb) r`,[op,JSON.stringify(payload)])).rows[0].r}
  finally{await db.exec('reset role')}
}
const mail=call('rank_zero_mail'),account=call('rank_zero_account')
const gift=async(...a)=>(await db.query('select public.rank_zero_gift($1,$2,$3,$4,$5::jsonb) n',[...a.slice(0,4),JSON.stringify(a[4]??[])])).rows[0].n

// Apoiadores de antes da migração: quem usa a skin não perde nada, e os outros resgatam.
await player(1,'Ren',{outfit:'verao'});await player(2,'Luna');await player(3,'Kaio');await user(4)
for(const n of [1,2,4])await db.query('insert into public.rank_zero_supporters(player_id) values($1)',[uid(n)])
await run('rank_zero_mail');await run('rank_zero_mail');await run('rank_zero')
let box=await mail(1,'list')
assert.deepEqual([box.owned,box.mail.length,box.mail[0].claimed],[['skin:verao'],1,true])
box=await mail(2,'list')
assert.deepEqual([box.owned,box.mail.length,box.mail[0].claimed],[[],1,false])
assert.deepEqual((await mail(3,'list')).mail,[])
// Apoiador que ainda não criou o caçador vê a mensagem e só resgata depois de criar.
assert.equal((await mail(4,'list')).mail.length,1)
await assert.rejects(mail(4,'claim'),/Crie seu caçador/)

// Um presente só pode ser resgatado uma vez, mesmo repetindo o pedido.
const pack=[{id:'skin:sombrio',n:1},{id:'crystal',n:30},{id:'potions',n:5}]
assert.equal(await gift('natal',['kaio'],'Feliz Natal','Um presente para você.',pack),1)
assert.equal(await gift('natal',['Kaio','Luna'],'Feliz Natal','Um presente para você.',pack),1,'o mesmo código não chega de novo')
let id=(await mail(3,'list')).mail[0].id
await assert.rejects(account(3,'save',{...look,name:'Kaio',outfit:'sombrio'}),/bloqueado/)
await mail(2,'claim',{id});assert.equal((await mail(3,'list')).mail[0].claimed,false,'outra conta não resgata')
box=await mail(3,'claim',{id})
assert.deepEqual([box.crystal,box.owned,box.mail[0].claimed],[530,['skin:sombrio'],true])
box=await mail(3,'claim',{id});await mail(3,'claim')
assert.deepEqual([(await mail(3,'list')).crystal,box.owned],[530,['skin:sombrio']])
assert.equal((await account(3,'save',{...look,name:'Kaio',outfit:'sombrio'})).avatar.outfit,'sombrio')
// Resgatar tudo.
box=await mail(2,'claim')
assert.deepEqual([box.crystal,[...box.owned].sort(),box.mail.every(m=>m.claimed)],[530,['skin:sombrio','skin:verao'],true])

// Mensagem sem presente: só leitura. Envio a todos alcança quem já tem caçador.
assert.equal(await gift('aviso',['*'],'Novidades','Leia o diário.'),3)
id=(await mail(3,'list')).mail[0].id
assert.equal((await mail(3,'claim')).mail.find(m=>m.id===id).claimed,false)
assert.equal((await mail(3,'read',{id})).mail.find(m=>m.id===id).read,true)

// Compra com Crystal: espera no correio e não pode ser paga duas vezes.
box=await mail(3,'buy',{item:'hair:8'})
assert.deepEqual([box.crystal,box.owned.includes('hair:8'),box.mail[0].items],[450,false,[{id:'hair:8',n:1}]])
await assert.rejects(mail(3,'buy',{item:'hair:8'}),/já está no correio/)
assert.ok((await mail(3,'claim')).owned.includes('hair:8'))
await assert.rejects(mail(3,'buy',{item:'hair:8'}),/Compra indisponível/)
await assert.rejects(mail(3,'buy',{item:'skin:verao'}),/Compra indisponível/)
assert.equal((await mail(3,'list')).crystal,450)

// Skin de presente para quem não é apoiador.
await gift('verao',['Kaio'],'Skin','',[{id:'skin:verao',n:1}]);await mail(3,'claim')
assert.equal((await account(3,'save',{...look,name:'Kaio',outfit:'verao'})).avatar.outfit,'verao')
// Pacote novo envia a skin. Retirar o apoio retira a skin do pacote, não a de presente.
await player(5,'Otto')
for(const n of [3,5])await db.query('insert into public.rank_zero_supporters(player_id) values($1)',[uid(n)])
assert.equal((await mail(5,'claim')).owned[0],'skin:verao')
for(const n of [3,5])await db.query('delete from public.rank_zero_supporters where player_id=$1',[uid(n)])
assert.deepEqual((await mail(5,'list')).owned,[])
assert.ok((await mail(3,'list')).owned.includes('skin:verao'))
// Apagar a conta leva as mensagens junto, também com apoio ativo.
await db.query('delete from auth.users where id=$1',[uid(1)])
assert.equal((await db.query('select count(*)::int n from public.rank_zero_mail where player_id=$1',[uid(1)])).rows[0].n,0)

// Envio errado falha inteiro, e o jogador não envia nem mexe na tabela.
await assert.rejects(gift('x',['Ninguém'],'Oi',''),/não encontrado: Ninguém/)
await assert.rejects(gift('',['*'],'Oi',''));await assert.rejects(gift('x',[],'Oi',''))
for(const items of [[{id:'gold',n:1}],[{id:'potions',n:0}],[{id:'potions',n:1.5}],[{id:'skin:verao',n:2}],[{id:'potions'}],[{id:'potions',n:1},{id:'potions',n:1}],{}])await assert.rejects(gift('x',['*'],'Oi','',items),/Presente inválido/)
await assert.rejects(mail(0,'list'),/Sessão/);await assert.rejects(mail(3,'outra'),/inválida/)
await db.exec(`set test.uid='${uid(3)}';set role authenticated`)
await assert.rejects(db.query(`select public.rank_zero_gift('y',array['*'],'Oi')`),/permission denied/)
for(const q of ['select * from public.rank_zero_mail','update public.rank_zero_mail set claimed_at=null'])await assert.rejects(db.query(q),/permission denied/)
await db.exec('reset role')
// A tabela de presentes do jogo é a mesma do banco.
if(process.argv[2]){
  const {presentes}=await import(process.argv[2])
  for(const k of Object.keys(presentes))assert.ok((await db.query('select public.rank_zero_mail_valid($1::jsonb) ok',[JSON.stringify([{id:k,n:1}])])).rows[0].ok,k)
  const sql=readFileSync('supabase/migrate_rank_zero_mail.sql','utf8').split('create table')[0]
  for(const [,k] of sql.matchAll(/'([a-z]\w*(?::\w+)?)'/g))if(!['array','number','id','n','plpgsql'].includes(k))assert.ok(presentes[k],k)
}
await db.close()
console.log('Correio OK · resgate único, compra, pacote de apoio e envio')
