import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;`)
const sql=readFileSync('supabase/migrate_rank_zero.sql','utf8')
await db.exec(sql);await db.exec(sql)
const uid=n=>'00000000-0000-0000-0000-00000000000'+n
const login=n=>db.exec(`reset role;insert into auth.users values ('${uid(n)}') on conflict do nothing;set test.uid='${uid(n)}';set role authenticated;`)
const rpc=async(op,p={})=>(await db.query('select public.rank_zero_account($1,$2::jsonb) as r',[op,JSON.stringify(p)])).rows[0].r
const a={name:'Kira',body:'f',skin:'#ffccaa',hair:'#ededed',eyes:'#8553b5',style:0,outfit:'none'}
await login(1)
assert.equal((await rpc('save',a)).crystal,0)
await assert.rejects(rpc('save',{...a,style:8}))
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
const journey=gold=>({[key]:JSON.stringify({version:1,level:8,completed:['kael'],active:{},attributes:{},position:{x:11,y:42},gold})})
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
const first=device(journey(750)),second=device(),id=uid(1)
assert.equal(balance(await first.download(id)),750)
const pending=await second.download(id)
assert.equal(balance(pending),750)
const bought=await first.buy(id,'hair:5')
assert.equal(balance(bought),500)
assert.deepEqual(bought.owned,['hair:5'])
await assert.rejects(first.buy(id,'hair:5'))
await assert.rejects(first.buy(id,'hair:7'))
const old=second.session(id,pending,()=>{})
old.write(journey(1200))
await assert.rejects(old.flush(),/Outra sessão/)
await old.dispose()
const live=first.session(id,bought,()=>{})
live.write(journey(510))
lose=true
await assert.rejects(live.flush())
live.write(journey(555))
await live.flush()
await live.dispose()
const third=device()
assert.equal(balance(await third.download(id)),555)
assert.deepEqual((await third.download(id)).owned,['hair:5'])
await login(2)
await assert.rejects(first.download(id))
assert.deepEqual((await third.download(uid(2))).storage,{})
await assert.rejects(db.exec('update public.rank_zero_progress set revision=0'))
console.log('Sincronização OK · migração, compra, reconexão, conflito e isolamento entre contas')
await db.close()
