// Base antes do bônus de criaturas e exploração. O saque e a experiência
// compartilham o mesmo multiplicador em cada instância.
export const portalXP={E:500,D:1000,C:1850,B:3000,A:5000,S:7500}

export function rzLevelCost(level){
  return level===1?100:level===2?300:level<=8?1000+250*level*(level-3):11000+3000*(level-8)+50*(level-8)*(level-9)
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
  swap('(rzArenaGift?" · +1 Poção de vida":"")+" · +"+C.xp', '(rzArenaGift?" · +1 Poção de vida":"")+" · +"+questXP')
  swap('globalThis.rzJ={player:o,log:g,','globalThis.rzJ={player:o,log:g,training(){if(o.level===2){globalThis.rzEvent("training");Wa(o,sa(2)-o.xp)}},')
  swap('j.notify("Treino concluído · fale com Otávio");', 'j.training();j.notify("Treino concluído · fale com Otávio");')
  swap('function Ar(A,t,vein){',rzMobHp.toString()+'\n'+rzPortalPayout.toString()+'\nfunction Ar(A,t,vein){')
  swap('y.hp=y.max=Math.round(y.max*y.bio.health);','y.hp=y.max=rzMobHp(y.max*y.bio.health,A,D,i);')
  swap('N=t.found.length-D,Z=Math.round(o.gold*(.03*s.length+.16*o.mini.length+.09*D+.012*N+.025*l));return{gold:o.gold+Z,xp:rankVisual.dungeonPrize(A,o.gold?Z/o.gold:0),chests:D,crystals:N}',
    'N=t.found.length-D;const award=rzPortalPayout(o,l,D,N);award.xp=rankVisual.dungeonPrize(A,(award.gold-o.gold)/o.gold);return award')
  swap('const nA=T?.(sA,X[sA.index],Z)??Z;', 'const nA=rankVisual.fieldDamage(T?.(sA,X[sA.index],Z)??Z,sA.stats.level);')
  // A mesma arena também é usada nas rupturas. Só a instância interna recebe a nova defesa.
  swap('const e=Y0[A],o=e.index,g=A==="E",s=Cn[A].light', 'const mitigate=vein?(raw,mob)=>rankVisual.dungeonDamage(raw,A,mob.boss,mob.miniBoss):raw=>raw;const e=Y0[A],o=e.index,g=A==="E",s=Cn[A].light')
  swap('Math.round((y?.(H,!0,N)??N)*fieldBrain.multiplier(H)/(1+o*.045+H.bio.grade*.012+(D>180&&["golem","knight","giant"].includes(H.bio.family)?.12:0)))',
    'Math.round(mitigate((y?.(H,!0,N)??N)*fieldBrain.multiplier(H)/(1+o*.045+H.bio.grade*.012+(D>180&&["golem","knight","giant"].includes(H.bio.family)?.12:0)),H))')
  swap('d=R1[N].map((y,F)=>','d=rankVisual.wolfPack(R1[N]).map((y,F)=>')
  swap('T=oc(y,N);return{...H,home:H,index:N,species:y,stats:T','alpha=F===R1[N].length,T=alpha?rankVisual.alphaStats(oc(y,N)):oc(y,N);return{...H,home:H,index:N,species:y,alpha,stats:T')
  swap('Uh(l,Z.flash,F=>Z.hp&&Z.attack','l.save();if(Z.alpha)l.scale(1.2,1.2);Uh(l,Z.flash,F=>Z.hp&&Z.attack')
  swap(':150):y(F))}if(Z.hp&&',':150):y(F));l.restore()}if(Z.hp&&')
  swap('const F="Nv. "+Z.stats.level;', 'l.font=Z.alpha?"bold 16px system-ui":"bold 14px system-ui";l.lineWidth=4;if(Z.alpha)l.fillStyle="#ffd16a";const F=rankVisual.fieldName(Z.species,Z.alpha)+" · Nv. "+Z.stats.level;')
  const lifted='Z.wolfMode!=="bite"?-116:Z.stats.bar'
  if(html.split(lifted).length!==3)throw Error('Altura do lobo incompatível')
  html=html.replaceAll(lifted,'Z.wolfMode!=="bite"?(Z.alpha?-139:-116):Z.stats.bar')
  for(const [name,bar,y] of [['Caranguejo','-29, -57, 58, 7',-63],['Morcego','-23, -82, 46, 6',-88]]){
    const rect='c2.fillRect('+bar+');'
    swap(rect,rect+'c2.save();c2.font="bold 14px system-ui";c2.textAlign="center";c2.strokeStyle="#151325";c2.lineWidth=3;c2.fillStyle="#fff0cc";c2.strokeText("'+name+'",0,'+y+');c2.fillText("'+name+'",0,'+y+');c2.restore();')
    swap('c2.fillText("!", 0, '+y+');','c2.fillText("!", 0, '+(y-16)+');')
  }
  return html
}
