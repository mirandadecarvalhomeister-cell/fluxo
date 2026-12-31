import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runBack} from '../tools/rank-zero/run-back.mjs'

const source = readFileSync(new URL('../public/rank-zero/game.html', import.meta.url), 'utf8')
const html = source.includes('function rzBackWeight(') ? source : runBack(source)
assert(/const rawStance=MA\?\.base\?\?(rzSprint\(|rankVisual\.passoBase\(rzSprint,)WA\/1e3,m,b,I,r\);/.test(html))
const code = html.slice(html.indexOf('const oa=2.7,'), html.indexOf('const R0={Lutador:'))
const {run,idle,weight} = Function(code+';return {run:rzSprint,idle:Sa,weight:rzBackWeight}')()
const north = -3*Math.PI/4, south = Math.PI/4
const distance = (a,b) => Math.hypot(...a.map((v,i)=>v-b[i]))
let widest = 0, original = 0
for(let i=0;i<240;i++){
  const t=i/240, back=run(0,t,1,0,north).bones, front=run(0,t,1,0,south).bones
  assert.deepEqual(run(0,t,0,0,north),idle(0,t,0))
  assert.deepEqual(run(0,t,1,0,south),run(0,t,1,0,0))
  for(const k of [9,21]){
    assert(Math.abs(back[k+1].end[1])<.045)
    assert(Math.abs(back[k].start[1])<.094)
    assert(Math.abs(back[k].end[1])<.079)
    assert(back[k].end[1]*back[k].start[1]>0)
    // O ciclo de apoio, a elevação e a passada permanecem os mesmos.
    for(const axis of [0,2])assert(Math.abs(back[k+1].end[axis]-front[k+1].end[axis])<.007)
  }
  for(const angle of [north,north+Math.PI/4,north-Math.PI/4,south]){
    for(const blend of [.25,.75,1]){
      const pose=run(0,t,blend,.5,angle).bones
      for(const k of [9,10,21,22]){
        assert(Math.abs(distance(pose[k].start,pose[k].end)-.46)<1e-6)
        assert.deepEqual(pose[k].end,pose[k+1].start)
      }
    }
  }
  widest=Math.max(widest,back[21].end[1]-back[9].end[1])
  original=Math.max(original,front[21].end[1]-front[9].end[1])
}
assert.equal(weight(north,1),1)
assert.equal(weight(south,1),0)
assert(widest<.13&&widest<original*.5)
console.log('Corrida de costas OK · 240 fases, joelhos de '+Math.round(original*100)+' para '+Math.round(widest*100)+' cm de abertura máxima')
