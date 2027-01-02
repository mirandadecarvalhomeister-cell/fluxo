// A cópia local é também a fila de envio. Uma revisão antiga nunca vence outra por horário.
export function progressClient({rpc,local,commit,uuid=()=>crypto.randomUUID()}){
  async function call(id,op,state={},payload={},token=null){
    const {data,error}=await rpc('rank_zero_sync',{account_id:id,op,expected:state.revision??0,token,payload});
    if(error){
      if(error.message?.includes('RZ_ECONOMY'))throw Object.assign(Error('O servidor recusou uma recompensa. Reabra o jogo para restaurar o último saldo confirmado.'),{conflict:true});
      if(error.message?.includes('RZ_CONFLICT'))throw Object.assign(Error('Outra sessão salvou antes. Reabra o jogo para baixar a partida da conta.'),{conflict:true});
      throw Error('Não foi possível sincronizar com o Fluxo. Verifique a conexão e tente novamente.');
    }
    return data;
  }
  function document(storage){
    return Object.fromEntries(Object.entries(storage).filter(([key])=>(key.startsWith('rank-zero:')||key==='rank-zero.sunrise')&&!['rank-zero:audio','rank-zero:bag-tab','rank-zero:debug'].includes(key)));
  }
  function store(id,cloud,prior){
    const storage={...prior.storage};
    for(const k of Object.keys(document(storage)))delete storage[k];
    const next={...cloud,storage:{...storage,...cloud.storage}};
    commit(id,next);
    return next;
  }
  async function download(id){
    const cached=local(id);
    let cloud=await call(id,'read');
    const storage=document(cached.storage);
    if(cached.pending&&(cached.revision===cloud.revision||cached.pending===cloud.lastWrite)){
      if(cached.pending!==cloud.lastWrite||JSON.stringify(storage)!==JSON.stringify(cloud.storage))
        try{cloud=await call(id,'save',cloud,{storage},uuid())}
        catch(e){
          if(!e.conflict)throw e;
          localStorage.setItem('fluxo.rz.rejected.'+id+'.'+Date.now(),JSON.stringify(cached));
          cloud=await call(id,'read');
          cloud.warning='O Fluxo restaurou o último saldo confirmado. A versão divergente foi arquivada neste navegador.';
        }
    }else if(cached.pending||cached.revision==null&&Object.keys(storage).length){
      localStorage.setItem('fluxo.rz.conflict.'+id+'.'+Date.now(),JSON.stringify(cached));
      cloud.warning='A partida da conta foi carregada. A cópia local anterior foi arquivada neste dispositivo.';
    }
    return store(id,cloud,cached);
  }
  async function buy(id,item){
    const state=await download(id);
    return store(id,await call(id,'buy',state,{item},uuid()),state);
  }
  function session(id,initial,notify,onGates=()=>{}){
    let state=initial, timer, running, conflict, disposed=false;
    function schedule(delay){
      if(!timer&&!disposed&&!conflict)timer=setTimeout(()=>{timer=null;flush().catch(()=>{})},delay);
    }
    function write(storage){
      if(conflict)throw conflict;
      if(JSON.stringify(storage)===JSON.stringify(state.storage))return;
      state={...state,storage,pending:state.pending||uuid()};
      commit(id,state);
      notify('Salvando…');
      schedule(2500);
    }
    async function drain(){
      while(state.pending){
        const sent=state;
        const cloud=await call(id,'save',sent,{storage:document(sent.storage)},sent.pending);
        // Portais abertos pelo servidor: o gasto sai da lista e chega outro no lugar.
        onGates(cloud.portals);
        const keys=Object.keys(document(sent.storage));
        if(state===sent&&keys.every(k=>sent.storage[k]===cloud.storage[k]))state=store(id,cloud,state);
        else{
          state={...state,revision:cloud.revision,pending:uuid()};
          commit(id,state);
        }
      }
      notify('Salvo no Fluxo');
    }
    function flush(){
      if(conflict)return Promise.reject(conflict);
      if(!running&&state.pending){
        running=drain().catch(e=>{
          if(e.conflict)conflict=e;
          else schedule(8000);
          notify(e.conflict?e.message:'Salvo neste dispositivo · sincronização pendente');
          throw e;
        }).finally(()=>{running=null});
      }
      return running||Promise.resolve();
    }
    function dispose(){disposed=true;clearTimeout(timer);return flush().catch(()=>{})}
    return {write,flush,dispose};
  }
  return {download,buy,session};
}
