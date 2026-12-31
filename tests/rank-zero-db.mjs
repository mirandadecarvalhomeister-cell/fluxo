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
await db.close()
