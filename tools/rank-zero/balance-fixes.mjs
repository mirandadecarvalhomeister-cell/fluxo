// Base antes do bônus de criaturas e exploração. O saque e a experiência
// compartilham o mesmo multiplicador em cada instância.
export const portalXP={E:500,D:1000,C:1850,B:3000,A:5000,S:7500}

export function rzLevelCost(level){
  const extra=Math.max(0,level-20)
  return level===1?100:level===2?300:1000+200*(level-3)+12*extra*extra
}

export function rzMobHp(value,rank,leader,mini){
  // No B a composição passa a comportar mais criaturas e dois minichefes.
  const scale=rank!=='B'?1:!leader?.74:mini?.86:.9
  return Math.round(value*scale)
}

export function rzPortalPayout(spec,groups,chests,crystals){
  const factor=1+.03*spec.species.length+.16*spec.mini.length+.09*chests+.012*crystals+.025*groups
  return {gold:Math.round(spec.gold*factor),xp:Math.round(spec.xp*factor),chests,crystals}
}

export function balanceFixes(html){
  const swap=(a,b)=>{
    const pos=html.indexOf(a)
    if(pos<0||html.indexOf(a,pos+1)>=0)throw Error('Balanceamento incompatível em '+a)
    html=html.slice(0,pos)+b+html.slice(pos+a.length)
  }
  const rows=['500,gold:250','1200,gold:600','3e3,gold:1500','7e3,gold:3500','15e3,gold:7500','35e3,gold:18e3']
  Object.values(portalXP).forEach((xp,i)=>swap('xp:'+rows[i]+',species:', 'xp:'+xp+',gold:'+Math.round(xp*.32)+',species:'))
  swap('function sa(A){return 100+(A-1)*50}',rzLevelCost.toString()+'\nfunction sa(A){return rzLevelCost(A)}')
  // Entrega do couro e último exercício da Arena completam o XP restante.
  swap('const E=A.level,I=MC(A,C);', 'const E=A.level,questXP=C.id==="couro"&&E===1?sa(E)-A.xp:C.id==="arena"&&E===2?sa(E)-A.xp:C.xp,I=MC(A,{...C,xp:questXP});')
  swap('" · +"+C.xp+" XP"', '" · +"+questXP+" XP"')
  swap('globalThis.rzJ={player:o,log:g,','globalThis.rzJ={player:o,log:g,training(){if(o.level===2){globalThis.rzEvent("training");Wa(o,sa(2)-o.xp)}},')
  swap('j.notify("Treino concluído · fale com Otávio");', 'j.training();j.notify("Treino concluído · fale com Otávio");')
  swap('function Ar(A,t,vein){',rzMobHp.toString()+'\n'+rzPortalPayout.toString()+'\nfunction Ar(A,t,vein){')
  swap('y.hp=y.max=Math.round(y.max*y.bio.health);','y.hp=y.max=rzMobHp(y.max*y.bio.health,A,D,i);')
  swap('N=t.found.length-D,Z=Math.round(o.gold*(.03*s.length+.16*o.mini.length+.09*D+.012*N+.025*l));return{gold:o.gold+Z,xp:o.xp+Z*2,chests:D,crystals:N}',
    'N=t.found.length-D;return rzPortalPayout(o,l,D,N)')
  return html
}
