import React,{useEffect,useRef,useState} from 'react';
import {commit,local,withJourney,cloud} from './profile';

// Roda na origem opaca do iframe. A sessão do Fluxo fica na janela principal.
function bridge(config) {
  const storage=config.storage;
  const send=(type,data)=>parent.postMessage({type,data},'*');
  function sync(){
    if(!config.preview&&!sync.pending){sync.pending=true;queueMicrotask(()=>{sync.pending=false;send('rz-save',storage)})}
  }
  Object.defineProperties(storage,{
    getItem:{value:k=>Object.hasOwn(storage,k)&&typeof storage[k]==='string'?storage[k]:null},
    setItem:{value:(k,v)=>{storage[k]=String(v);sync()}},
    removeItem:{value:k=>{delete storage[k];sync()}},
    clear:{value:()=>{for(const k of Object.keys(storage))delete storage[k];sync()}},
    key:{value:i=>Object.keys(storage)[i]??null},
    length:{get:()=>Object.keys(storage).length}
  });
  Object.defineProperty(window,'localStorage',{value:storage});
  window.fluxoAvatar=config.avatar;
  window.fluxoJogadores=config.players;
  if(!config.preview)window.fluxoWardrobe=()=>{
    window.rzJ?.save();
    sync();queueMicrotask(()=>send('rz-exited','wardrobe'));
  };
  window.addEventListener('error',e=>{if(e.message)send('rz-error',e.message)});
  window.addEventListener('load',()=>{
    if(!window.fluxoPreview)return send('rz-error','O jogo não iniciou.');
    window.fluxoApply(config.avatar);
    send('rz-ready');
  });
  window.addEventListener('message',e=>{
    if(e.source!==parent)return;
    if(e.data?.type==='exit'){
      if(window.rzJ?.ready())window.rzJ.save();
      sync();queueMicrotask(()=>send('rz-exited'));
    }
    if(config.preview&&e.data?.type==='preview'){
      const c=document.createElement('canvas');
      c.width=480;c.height=560;
      window.fluxoPreview(c,e.data.avatar,e.data.dir,e.data.close);
      send('rz-frame',c.toDataURL());
    }
  });
}

export default function GameFrame({id,avatar,players=null,preview=false,dir=0,close=false,onExit}){
  const ref=useRef(null),initial=useRef(avatar);
  const [status,notify]=useState('');
  const [source,html]=useState(''),[ready,start]=useState(false),[img,draw]=useState(''),[error,fail]=useState('');
  useEffect(()=>{
    const abort=new AbortController();
    let saved=true,session,leaving=false;
    const flush=()=>session?.flush().catch(()=>{});
    window.addEventListener('online',flush);window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',flush);
    function receive(e){
      if(e.source!==ref.current?.contentWindow||e.origin!=='null')return;
      const {type,data}=e.data||{};
      if(type==='rz-ready'){start(true);if(!preview)ref.current.focus()}
      if(type==='rz-error'){console.error(data);fail('Falha ao executar o jogo. Reabra esta página.')}
      if(type==='rz-frame'&&preview)draw(data);
      if(type==='rz-save'&&!preview){
        if(leaving)return;
        try{if(session)session.write(data);else commit(id,{...local(id),storage:data});saved=true;fail('')}
        catch(err){saved=false;fail(err.conflict?err.message:'Sem espaço para salvar. Libere espaço antes de sair.')}
      }
      if(type==='rz-exited'&&saved&&!leaving){
        leaving=true;
        if(!session)return onExit?.(data);
        session.flush().then(()=>onExit?.(data)).catch(err=>{leaving=false;fail(err.message)});
      }
    }
    window.addEventListener('message',receive);
    const mount=()=>fetch('/rank-zero/game.html',{signal:abort.signal}).then(r=>{if(!r.ok)throw Error();return r.text()}).then(game=>{
      if(abort.signal.aborted)return;
      if(!game.includes('fluxoPreview'))throw Error();
      const cfg=JSON.stringify({avatar:initial.current,players,preview,storage:preview?{}:local(id).storage}).replaceAll('<','\\u003c');
      html(game.replace('<head>',()=>'<head><script>('+bridge.toString()+')('+cfg+')</script>'));
    }).catch(()=>{if(!abort.signal.aborted)fail('Não foi possível carregar Rank Zero.')});
    if(preview)mount();
    else queueMicrotask(()=>{if(!abort.signal.aborted)withJourney(id,async()=>{
      if(abort.signal.aborted)return;
      const done=new Promise(resolve=>abort.signal.addEventListener('abort',resolve,{once:true}));
      if(cloud){
        const latest=await cloud.download(id);
        if(abort.signal.aborted)return;
        initial.current={...avatar,owned:[...avatar.owned.filter(k=>!['hair:5','hair:6','hair:7'].includes(k)),...latest.owned]};
        session=cloud.session(id,latest,notify);
      }
      await mount();
      await done;await session?.dispose();
    }).catch(e=>fail(e.message))});
    return ()=>{window.removeEventListener('online',flush);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',flush);abort.abort();window.removeEventListener('message',receive)};
  },[id,preview]);
  useEffect(()=>{
    if(ready&&preview)ref.current.contentWindow.postMessage({type:'preview',avatar,dir,close},'*');
  },[avatar,dir,ready,close,preview]);
  return <div className={preview?'rz-preview':'rz-play'}>
    {source&&<iframe ref={ref} title={preview?'Motor de prévia':'Rank Zero'} sandbox="allow-scripts allow-pointer-lock" srcDoc={source} tabIndex={preview?-1:0}/>}
    {preview&&img&&<img alt="Prévia do seu personagem" src={img}/>}
    {(!ready||error)&&<p role="status">{error||'Preparando o Vale…'}</p>}
    {!preview&&status&&<small className="rz-sync">{status}</small>}
    {!preview&&<button onClick={()=>error?onExit():ready?ref.current.contentWindow.postMessage({type:'exit'},'*'):onExit()}>{error?'Voltar ao Fluxo':'Sair do jogo'}</button>}
  </div>
}
