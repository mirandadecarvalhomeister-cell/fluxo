/** Events are committed with the journey, never with its intermediate backup. */
export function economy(html) {
  function patch(from,to){
    if(html.split(from).length!==2)throw Error('Economia: '+from)
    html=html.replace(from,()=>to)
  }
  patch('<head>',`<head><script>
  (()=>{
    const key="rank-zero:events",active=!!window.fluxoAvatar;
    const log=active?JSON.parse(localStorage.getItem(key)||"[]"):[];
    let dirty=false;
    window.rzEvent=(...event)=>{
      if(!active)return;
      log.push([(log.at(-1)?.[0]||0)+1,...event]);
      if(log.length>512)log.shift();
      dirty=true;
    };
    // Com a conta conectada, só valem os portais abertos pelo servidor (fluxoPortais).
    // Cada vitória gasta um código do Rank. Os já usados saem pela própria lista de eventos.
    const open=rank=>(window.fluxoPortais?.[rank]??[]).filter(id=>!log.some(e=>(e[1]==="portal"||e[1]==="rift")&&e[3]===id));
    window.rzPortal={
      ready:rank=>!active||!window.fluxoPortais||open(rank).length>0,
      take:(rank,own)=>active&&window.fluxoPortais?open(rank)[0]??own:own,
      paid:true,
      rift(gate,own,notify){
        this.paid=this.ready(gate.rank);
        if(this.paid)window.rzEvent("rift",gate.rank,this.take(gate.rank,own));
        else notify("Fuga contida sem contato com o Fluxo · sem recompensa");
      }
    };
    window.rzCommitEvents=()=>{if(dirty){localStorage.setItem(key,JSON.stringify(log));dirty=false}};
  })()
  </script>`)
  patch('storage.setItem(key,raw)','globalThis.rzCommitEvents();storage.setItem(key,raw)')
  patch('d?.(sA.stats.xp,sA)','globalThis.rzEvent("kill",sA.species,sA.index,sA.x,sA.y),d?.(sA.stats.xp,sA)')
  patch('gold+=a.gold;items+=a.items','if(a.gold)globalThis.rzEvent("loot",a.x,a.y);gold+=a.gold;items+=a.items')
  patch('player.gold += 5;', 'globalThis.rzEvent("bat",gates.indexOf(current));player.gold += 5;')
  patch('player.gold += 6;', 'globalThis.rzEvent("crab");player.gold += 6;')
  patch('A.completed.add(t.id),A.unspent+=e','globalThis.rzEvent("quest",t.id),A.completed.add(t.id),A.unspent+=e')
  patch('M+=a.complete(R)','M+=((value)=>{if(value)globalThis.rzEvent("hunt",R);return value})(a.complete(R))')
  patch('const award=rzPortalPayout(o,l,D,N)','globalThis.rzEvent("portal",A,rzPortal.take(A,String(t.forgeId??t.seed)),o.species.length,o.mini.length,l,D,N);const award=rzPortalPayout(o,l,D,N)')
  patch('K.done&&(b(X),t(Math.round(Y0[X.rank].gold','K.done&&(rzPortal.rift(X,String(X.book?.forgeId??X.book?.seed??(X.x+"_"+X.y+"_"+X.age)),A),b(X),rzPortal.paid&&t(Math.round(Y0[X.rank].gold')
  patch('rankVisual.portalBlocked(globalThis.rzJ?.player,A))return!1;','rankVisual.portalBlocked(globalThis.rzJ?.player,A))return!1;if(d&&!rzPortal.ready(d.rank)){A("Sem contato com o Fluxo · o portal abre quando a conexão voltar");return!1}')
  for(const [token,item] of [
    ['A.gold-=e}else if(t!=="lunar")','t'],['A.gold-=Y1','"lunar"'],['A.gold-=e.cost','o'],
    ['A.gold-=fB','"guild"'],['player.gold -= fee;','"boat"'],['p.gold -= pickPrice;','"pick"']
  ])patch(token,'globalThis.rzEvent("spend",'+item+'),'+token)
  patch("p.gold += gold2;",'globalThis.rzEvent("classGift",p.role);p.gold += gold2;')
  patch("p.gold -= c2.gold;",'if(c2.gold===35)globalThis.rzEvent("spend","botas");p.gold -= c2.gold;')
  patch('if (!m.pick) p.gold += pickPrice;', 'if (!m.pick){globalThis.rzEvent("pickGift");p.gold += pickPrice;}')
  patch('&& !m.pick) p.gold += pickPrice;', '&& !m.pick){globalThis.rzEvent("pickGift");p.gold += pickPrice;}')
  return html
}
