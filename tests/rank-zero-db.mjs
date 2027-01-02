import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;`)
const sql=readFileSync('supabase/migrate_rank_zero.sql','utf8')
await db.exec(sql);await db.exec(sql)
const uid=n=>'00000000-0000-0000-0000-00000000000'+n
const login=n=>db.exec(`reset role;insert into auth.users values ('${uid(n)}') on conflict do nothing;set test.uid='${uid(n)}';set role authenticated;`)
const rpc=async(op,p={})=>(await db.query('select public.rank_zero_account($1,$2::jsonb) as r',[op,JSON.stringify(p)])).rows[0].r
// O perfil lido na próxima sessão precisa reproduzir todas as escolhas.
await login(1)
for(const [body,end] of [['m',13],['f',10]]){
  for(let style=0;style<=end;style++){
    if(style>=5&&style<=9)continue
    const visual={name:'AtelieQA',body,skin:'#955838',eyes:'#339677',hair:'#e4e8f7',style,glasses:style%4,outfit:'none'}
    assert.deepEqual((await rpc('save',visual)).avatar,visual)
    assert.deepEqual((await rpc('read')).avatar,visual)
  }
}
const a={name:'Kira',body:'f',skin:'#ffccaa',hair:'#ededed',eyes:'#8553b5',style:0,outfit:'none'}
await login(1)
assert.equal((await rpc('save',a)).crystal,0)
await assert.rejects(rpc('save',{...a,style:8}))
// Cortes livres novos: 10 a 13 no corpo masculino e 10 no feminino.
for(const [body,last] of [['m',13],['f',10]]){
  for(let style=10;style<=last;style++)assert.equal((await rpc('save',{...a,body,style})).avatar.style,style)
  for(const style of [last+4,99,-1])await assert.rejects(rpc('save',{...a,body,style}))
}
// Cortes de apoiador: exigem a titularidade e o nível, sem afetar quem não tem.
await db.exec('reset role');await db.exec(readFileSync('supabase/migrate_rank_zero_support.sql','utf8'));await db.exec(readFileSync('supabase/migrate_rank_zero_medals.sql','utf8'));await login(1)
for(const tier of [0,1,2,3]){
  if(tier)await db.exec(`reset role;insert into public.rank_zero_supporters(player_id,tier) values('${uid(1)}',${tier}) on conflict(player_id) do update set tier=${tier};set role authenticated;`)
  for(const [body,first] of [['m',14],['f',11]])for(let i=0;i<3;i++){
    const save=rpc('save',{...a,body,style:first+i})
    if(i<tier)assert.equal((await save).avatar.style,first+i)
    else await assert.rejects(save,/Cosmético bloqueado/)
  }
}
// Traje de verão: qualquer pacote salva, nos dois corpos. Sem pacote, o servidor recusa.
await db.exec(`reset role;update public.rank_zero_supporters set tier=1;set role authenticated;`)
for(const body of ['m','f'])assert.equal((await rpc('save',{...a,body,outfit:'verao'})).avatar.outfit,'verao')
await assert.rejects(rpc('save',{...a,outfit:'sombrio'}),/Cosmético bloqueado/)
await db.exec('reset role;delete from public.rank_zero_supporters;set role authenticated;')
await assert.rejects(rpc('save',{...a,outfit:'verao'}),/Cosmético bloqueado/)
await assert.rejects(rpc('save',{...a,style:11}),/Cosmético bloqueado/)
// Óculos são livres. Perfil salvo sem o campo fica sem óculos.
assert.equal((await rpc('save',a)).avatar.glasses,0)
for(const glasses of [1,2,3,0])assert.equal((await rpc('save',{...a,glasses})).avatar.glasses,glasses)
for(const glasses of [4,-1,'1.5','grande'])await assert.rejects(rpc('save',{...a,glasses}))
await assert.rejects(rpc('save',{...a,body:'m',style:9}))
await assert.rejects(rpc('buy',{item:'hair:10'}))
await rpc('save',a)
await assert.rejects(rpc('buy',{item:'hair:8'}))
await assert.rejects(db.exec('update public.rank_zero_players set crystal=1000'))
await db.exec('reset role;update public.rank_zero_players set crystal=320;set role authenticated;')
assert.equal((await rpc('buy',{item:'hair:8'})).crystal,240)
await assert.rejects(rpc('buy',{item:'hair:8'}))
assert.equal((await rpc('save',{...a,style:8})).avatar.style,8)
await login(2)
assert.equal((await rpc('read')).avatar,null)
await assert.rejects(rpc('save',{...a,name:'kira'}))
assert.equal((await rpc('save',{...a,name:'Luna'})).crystal,0)
await login(1)
assert.equal((await rpc('read')).crystal,240)
console.log('SQL OK')
import {progressClient} from '../src/games/rankzero/sync.js'
const migration=readFileSync('supabase/migrate_rank_zero_progress.sql','utf8')
await db.exec('reset role');await db.exec(migration);await db.exec(migration);await login(1)
const key='rank-zero:journey:v1'
function journey(gold,n=25){
  const events=[]
  for(let k=0;k<n;k++)events.push([2*k+1,'kill','urso',0,k,0],[2*k+2,'loot',k,0])
  return {[key]:JSON.stringify({version:1,level:2,xp:6*n-100,victories:0,completed:[],active:{},attributes:{},position:{x:11,y:42},gold}),'rank-zero:events':JSON.stringify(events)}
}
const balance=s=>JSON.parse(s.storage[key]).gold
let lose=false
async function sync(_,a){
  try{
    const data=(await db.query('select public.rank_zero_sync($1,$2,$3,$4,$5::jsonb) as r',[a.account_id,a.op,a.expected,a.token,JSON.stringify(a.payload)])).rows[0].r
    if(lose){lose=false;throw Error('Rede indisponível')}
    return {data}
  }catch(error){return {error}}
}
function device(storage={}){
  const cache=new Map()
  return progressClient({rpc:sync,local:id=>cache.get(id)||{storage,owned:[]},commit:(id,v)=>cache.set(id,v)})
}
const first=device(),second=device(),id=uid(1)
const initial=await first.download(id)
const save=storage=>sync('',{account_id:id,op:'save',expected:0,token:crypto.randomUUID(),payload:{storage}})
assert.match((await save(journey(99999))).error.message,/RZ_ECONOMY/)
assert.match((await save({...journey(275),'rank-zero:events':'[]'})).error.message,/RZ_ECONOMY/)
const start=first.session(id,initial,()=>{})
start.write(journey(275))
await start.flush();await start.dispose()
assert.equal(balance(await first.download(id)),275)
const pending=await second.download(id)
assert.equal(balance(pending),275)
const bought=await first.buy(id,'hair:5')
assert.equal(balance(bought),25)
assert.deepEqual(bought.owned,['hair:5'])
await assert.rejects(first.buy(id,'hair:5'))
await assert.rejects(first.buy(id,'hair:7'))
const old=second.session(id,pending,()=>{})
old.write(journey(1200))
await assert.rejects(old.flush(),/Outra sessão/)
await old.dispose()
const live=first.session(id,bought,()=>{})
live.write(journey(36,26))
lose=true
await assert.rejects(live.flush())
live.write(journey(47,27))
await live.flush()
await live.dispose()
const third=device()
assert.equal(balance(await third.download(id)),47)
assert.deepEqual((await third.download(id)).owned,['hair:5'])
const last=await third.download(id)
const claim=(event,patch,base=last)=>{
  const storage={...base.storage}
  storage[key]=JSON.stringify({...JSON.parse(storage[key]),...patch})
  const log=JSON.parse(storage['rank-zero:events'])
  log.push([log.length+1,...event])
  storage['rank-zero:events']=JSON.stringify(log)
  return sync('',{account_id:id,op:'save',expected:base.revision,token:crypto.randomUUID(),payload:{storage}})
}
assert.match((await claim(['loot',26,0],{gold:58})).error.message,/RZ_ECONOMY/)
assert.match((await claim(['quest','vigia'],{gold:102,xp:92,completed:['vigia']})).error.message,/RZ_ECONOMY/)
assert.match((await claim(['portal','S','fake',4,1,1,0,0],{})).error.message,/RZ_ECONOMY/)
const turnIn=await claim(['quest','couro'],{gold:87,xp:112,completed:['couro']})
assert.equal(balance(turnIn.data),87)
assert.match((await claim(['quest','couro'],{gold:127,xp:162},turnIn.data)).error.message,/RZ_ECONOMY/)
const weapon=await claim(['spend','bow'],{gold:47,weapons:['bow']},turnIn.data)
assert.equal(balance(weapon.data),47)
assert.match((await claim(['death',42],{gold:0},weapon.data)).error.message,/RZ_ECONOMY/)
assert.match((await claim(['death',47],{gold:1},weapon.data)).error.message,/RZ_ECONOMY/)
const down=await claim(['death',47],{gold:0,potions:0,tonics:0,elixirs:0,backToBed:true},weapon.data)
assert.equal(balance(down.data),0)
assert.deepEqual(JSON.parse(down.data.storage[key]).weapons,['bow'])
const expand=async(k,n)=>(await db.query('select public.rank_zero_expand_vault($1,$2) as r',[k,n])).rows[0].r
assert.match((await claim(['vault','gold',-1],{gold:1},down.data)).error.message,/RZ_ECONOMY/)
assert.match((await claim(['vault','potions',11],{vault:{potions:11}},down.data)).error.message,/RZ_ECONOMY/)
assert.equal((await expand('items',1)).crystal,190)
await assert.rejects(expand('items',1))
await assert.rejects(expand('gold',2))
assert.equal((await expand('gold',1)).crystal,140)
const bagged=await claim(['vault','potions',11],{vault:{potions:11}},down.data)
assert.equal(balance(bagged.data),0)
const returned=await claim(['vault','potions',-11],{vault:{},potions:11},bagged.data)
assert.equal(JSON.parse(returned.data.storage[key]).potions,11)
await login(2)
await assert.rejects(first.download(id))
assert.deepEqual((await third.download(uid(2))).storage,{})
const intro=device(),startId=uid(2),fresh=await intro.download(startId)
const training=intro.session(startId,fresh,()=>{})
const log=[[1,'kill','urso',0,17,20],[2,'loot',17,20],[3,'quest','couro']]
function stage(level,xp){
  training.write({[key]:JSON.stringify({version:1,level,xp,victories:0,completed:['couro'],active:{arena:0},attributes:{},position:{x:11,y:42},gold:51,rzArena:{done:level===3}}),'rank-zero:events':JSON.stringify(log)})
}
stage(2,0)
await training.flush()
log.push([4,'training'])
stage(3,0)
await training.flush()
await training.dispose()
assert.equal(JSON.parse((await device().download(startId)).storage[key]).level,3)
await assert.rejects(db.exec('update public.rank_zero_progress set revision=0'))
console.log('Sincronização OK · migração, compra, reconexão, conflito e isolamento entre contas')
await db.exec('reset role')
await db.exec(readFileSync('supabase/migrate_rank_zero_levels.sql','utf8'))
const validate=(old,next,events)=>db.query('select public.rank_zero_validate($1,$2,$3)',[uid(2),JSON.stringify({[key]:JSON.stringify(old)}),JSON.stringify({[key]:JSON.stringify(next),'rank-zero:events':JSON.stringify(events)})])
let n=4
const pack={level:3,xp:0,gold:1400,potions:5,materials:{wolfFang:5},victories:0,completed:['couro']}
const safe={...pack,gold:400,potions:0,materials:{wolfFang:0},vault:{gold:1000,potions:5,wolfFang:5}}
await assert.rejects(validate(pack,{...pack,gold:399,vault:{gold:1001}},[[5,'vault','gold',1001]]),/RZ_ECONOMY/)
await assert.rejects(validate(pack,{...safe,gold:1400},[[5,'vault','gold',1000],[6,'vault','potions',5],[7,'vault','wolfFang',5]]),/RZ_ECONOMY/)
await validate(pack,safe,[[++n,'vault','gold',1000],[++n,'vault','potions',5],[++n,'vault','wolfFang',5]])
const home={...safe,gold:0,backToBed:true}
await validate(safe,home,[[++n,'death',400]])
await validate(home,{...pack,gold:1000,vault:{}},[[++n,'vault','gold',-1000],[++n,'vault','potions',-5],[++n,'vault','wolfFang',-5]])
console.log('Cofre OK · lotação, morte e retirada')
for(const [level,cost] of [[3,1000],[4,2000],[5,3500],[6,5500],[7,8000],[8,11000],[9,14000],[10,17100]]){
  const prev={level,xp:cost-4,gold:51,victories:0,completed:['couro']}
  const event=[[++n,'crab']]
  await assert.rejects(validate(prev,{...prev,level:level+1,xp:1,gold:57},event),/RZ_ECONOMY/)
  await validate(prev,{...prev,level:level+1,xp:0,gold:57},event)
}
const veteran={level:3,xp:0,gold:0,role:'Lutador',completed:['couro','arena','operacoes'],victories:0}
await validate(veteran,{...veteran,xp:10,completed:[...veteran.completed,'arma'],weapons:['longsword'],rzMundo:{kit:true,pick:true}},[[++n,'classGift','Lutador'],[++n,'spend','longsword'],[++n,'quest','arma'],[++n,'pickGift'],[++n,'spend','pick']])
console.log('Curva de XP e arma de classe com picareta OK')
// Só um em cada três animais deixa saque. O abate sem saque paga XP e não soma ouro ao próximo do mesmo lugar.
const hunter={level:3,xp:0,gold:0,role:'Lutador',completed:['couro'],victories:0}
const bears=(x,y)=>[[++n,'kill','urso',0,x,y],[++n,'kill','urso',0,500,600],[++n,'loot',500,600]]
await assert.rejects(validate(hunter,{...hunter,xp:12,gold:11},bears(500,600)),/RZ_ECONOMY/);n-=3
await validate(hunter,{...hunter,xp:12,gold:11},bears('-','-'))
console.log('Saque de um em cada três animais OK')
await db.query('update public.rank_zero_ledger set credits=90 where player_id=$1',[uid(2)])
const gateHero={...veteran,rifts:{gates:[{rank:'E',book:{seed:42}}]}}
const victory=[[++n,'portal','E','42',4,1,10,10,0]]
const cleared={...gateHero,gold:389,victories:1}
await assert.rejects(validate(gateHero,{...cleared,xp:675},victory),/RZ_ECONOMY/)
await validate(gateHero,{...cleared,xp:225},victory)
console.log('Masmorra E com exploração máxima OK')
// Missões novas dos moradores, com a mesma tabela do jogo.
await db.query('update public.rank_zero_ledger set credits=90 where player_id=$1',[uid(2)])
const rookie={level:8,xp:0,gold:0,role:'Mago',completed:['couro','portal1'],victories:1}
let turn=rookie
for(const [quest,xp,gold] of [['cartas',40,20],['bussola',40,30],['lanterna',50,45],['sino',60,60],['trigo',70,70],['braseiros',90,90]]){
  const done={...turn,xp:turn.xp+xp,gold:turn.gold+gold,completed:[...turn.completed,quest]}
  await assert.rejects(validate(turn,{...done,gold:done.gold+1},[[n+1,'quest',quest]]),/RZ_ECONOMY/)
  await validate(turn,done,[[++n,'quest',quest]])
  turn=done
}
console.log('Missões dos moradores OK')
// Um caçador Rank E pode vencer um portal Rank D depois do aviso, mas a vitória não pula Rank.
await db.query('update public.rank_zero_ledger set credits=90 where player_id=$1',[uid(2)])
const brave={level:10,xp:0,gold:0,role:'Mago',completed:['couro'],victories:0,portalRank:'E',rifts:{gates:[{rank:'D',book:{seed:77}}]}}
const upset=[[++n,'portal','D','77',4,1,0,0,0]]
await assert.rejects(validate(brave,{...brave,xp:1882,gold:410,victories:1,portalRank:'D'},upset),/RZ_ECONOMY/)
await validate(brave,{...brave,xp:1882,gold:410,victories:1},upset)
console.log('Portal de Rank maior OK')

const support=readFileSync('supabase/migrate_rank_zero_support.sql','utf8')
await db.exec(support)
await db.exec(support)
const badge=async()=> (await db.query('select public.rank_zero_supporter() as enabled')).rows[0].enabled
await login(1)
assert.equal(await badge(),false)
await assert.rejects(db.query('insert into public.rank_zero_supporters(player_id) values ($1)',[uid(1)]))
await db.exec('reset role')
await db.query('insert into public.rank_zero_supporters(player_id) values ($1)',[uid(1)])
await login(1)
assert.equal(await badge(),true)
await login(2)
assert.equal(await badge(),false)
await assert.rejects(db.exec('select * from public.rank_zero_supporters'))
console.log('Apoio isolado por conta OK')
const plans=readFileSync('supabase/migrate_rank_zero_subscriptions.sql','utf8')
await db.exec('reset role');await db.exec(plans);await db.exec(plans)
const one=async(q,v)=>(await db.query('select public.'+q+' as r',v)).rows[0].r
const settle=(n,sub,status,paid=false)=>one('rank_zero_support_sync($1,false,$2,$3,$4,now(),false,$5)',[uid(n),'cus_'+n,sub,status,paid])
await login(2)
await assert.rejects(settle(2,'sub_x','active',true))
await assert.rejects(one('rank_zero_support_read($1,false)',[uid(1)]))
await assert.rejects(db.exec('select * from public.rank_zero_subscriptions'))
await assert.rejects(db.exec('select * from public.rank_zero_support_testers'))
await db.exec('reset role');await db.query('insert into public.rank_zero_support_testers values ($1)',[uid(2)])
await db.exec('set role service_role')
assert.deepEqual(await Promise.all([1,2].map(n=>one('rank_zero_support_read($1,false)',[uid(n)]).then(r=>r.tester))),[false,true])
assert.equal(await one('rank_zero_support_customer($1,false,$2)',[uid(2),'cus_2']),'cus_2')
assert.equal(await one('rank_zero_support_customer($1,false,$2)',[uid(2),'cus_outro']),'cus_2')
assert.equal(await settle(2,'sub_a','incomplete'),true)
assert.equal((await one('rank_zero_support_read($1,false)',[uid(2)])).supporter,false)
await settle(2,'sub_a','active',true)
await settle(2,'sub_b','active',true)
await settle(2,'sub_a','canceled')
const plan=await one('rank_zero_support_read($1,false)',[uid(2)])
assert.equal(plan.status,'active');assert.equal(plan.supporter,true)
await settle(2,'sub_b','canceled')
assert.deepEqual(await one('rank_zero_support_read($1,false)',[uid(2)]).then(r=>[r.status,r.supporter]),['canceled',true])
assert.equal((await one('rank_zero_support_read($1,true)',[uid(2)])).customer,null)
assert.equal(await settle(9,'sub_z','active',true),false)
const medals=readFileSync('supabase/migrate_rank_zero_medals.sql','utf8')
await db.exec('reset role');await db.exec(medals);await db.exec(medals)
await login(2)
assert.equal(await one('rank_zero_medal()',[]),1)
await assert.rejects(one('rank_zero_support_award($1,3)',[uid(2)]))
await db.exec('reset role;set role service_role')
for(const tier of [3,2,4])await one('rank_zero_support_award($1,$2)',[uid(2),tier])
await login(2)
assert.equal(await one('rank_zero_medal()',[]),3)
await login(3)
assert.equal(await one('rank_zero_medal()',[]),0)
console.log('Assinatura e medalhas de apoio OK')
const population=readFileSync('supabase/migrate_rank_zero_population.sql','utf8')
await db.exec('reset role');await db.exec(population);await db.exec(population)
const total=Number((await db.query('select count(*)::int as n from public.rank_zero_players')).rows[0].n)
await login(1)
assert(total>=2)
assert.equal((await db.query('select public.rank_zero_population() as n')).rows[0].n,total)
await assert.rejects(db.exec('select * from public.rank_zero_players'))
await db.exec('reset role;set role anon')
await assert.rejects(db.query('select public.rank_zero_population()'))
await db.exec('reset role')
console.log('Contagem de jogadores OK')
await db.close()
