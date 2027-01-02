import React,{useEffect,useRef,useState} from 'react';
import Loading,{readGame} from './Carregamento';
import {commit,local,withJourney,cloud,expandVault,mailbox,skins} from './profile';

// Roda na origem opaca do iframe. A sessão do Fluxo fica na janela principal.
function bridge(config) {
  const storage=config.storage;
  let sheet;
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
  // Pedidos ao servidor passam pela página, que responde com o mesmo token.
  const ask=(type,data)=>new Promise((resolve,reject)=>{
    const token=config.boot+'-'+Date.now()+'-'+Math.random();
    const done=e=>{
      if(e.source!==parent||e.data?.type!=='rz-result'||e.data.token!==token)return;
      clearTimeout(timer);window.removeEventListener('message',done);
      e.data.result?resolve(e.data.result):reject();
    };
    const timer=setTimeout(()=>{window.removeEventListener('message',done);reject()},30000);
    window.addEventListener('message',done);
    send(type,{...data,token});
  });
  if(!config.preview){
    window.rzVaultBuy=(kind,level)=>ask('rz-vault',{kind,level});
    window.rzCorreio=(op,payload)=>ask('rz-mail',{op,id:payload?.id});
  }
  if(!config.preview)window.rzSession=reason=>{
    if(window.rzJ?.ready())window.rzJ.save();
    sync();queueMicrotask(()=>send(reason==='bed'?'rz-bed':'rz-exited','exit'));
  };
  window.fluxoJogadores=config.players;
  if(!config.preview)window.fluxoSkin=skin=>send('rz-skin',skin);
  window.fluxoPortais=config.gates;
  if(!config.preview)window.fluxoWardrobe=()=>{
    window.rzJ?.save();
    sync();queueMicrotask(()=>send('rz-exited','wardrobe'));
  };
  window.addEventListener('error',e=>{if(e.message)send('rz-error',e.message)});
  window.addEventListener('load',()=>{
    if(!window.fluxoPreview)return send('rz-error','O jogo não iniciou.');
    window.fluxoApply(config.avatar);
    if(config.preview)return send('rz-ready');
    // A tela de carregamento só sai depois do primeiro quadro do vale.
    const status=document.querySelector('.status'),limit=Date.now()+10000;
    (function wait(){
      if(status&&!status.hidden&&Date.now()<limit)return setTimeout(wait,40);
      send('rz-ready');
    })();
    // Na abertura a foto do jogador ainda não aparece. A página mantém o próprio botão até ela surgir.
    const stage=document.querySelector('.stage');
    const tell=()=>send('rz-photo',!stage.classList.contains('opening'));
    if(!config.preview&&stage){tell();new MutationObserver(tell).observe(stage,{attributeFilter:['class']})}
  });
  window.addEventListener('message',e=>{
    if(e.source!==parent)return;
    if(e.data?.type==='gates')window.fluxoPortais=e.data.gates;
    if(e.data?.type==='exit'){
      if(window.rzJ?.ready())window.rzJ.save();
      sync();queueMicrotask(()=>send('rz-exited'));
    }
    if(config.preview&&e.data?.type==='heads'){
      const c=document.createElement('canvas');
      c.width=c.height=144;
      const data=e.data.heads.map(head=>{window.fluxoPreview(c,head,.35,true);return c.toDataURL()});
      // Devolve também o pedido, para a página saber de quem é cada rosto.
      parent.postMessage({type:'rz-heads',data,heads:e.data.heads},'*');
    }
    if(config.preview&&e.data?.type==='preview'){
      if(!sheet){sheet=document.createElement('canvas');sheet.width=720;sheet.height=840}
      window.fluxoPreview(sheet,e.data.avatar,e.data.dir,e.data.close);
      createImageBitmap(sheet).then(data=>parent.postMessage({type:'rz-frame',data},'*',[data]),err=>send('rz-error',err.message));
    }
  });
}

export default function GameFrame({id,avatar,players=null,preview=false,dir=0,close=false,heads,onHeads,onTurn,onExit,onVault,onSkin}){
  const ref=useRef(null),initial=useRef(avatar),dress=useRef(onSkin),board=useRef(null),grip=useRef(null),queue=useRef({});
  // A posse muda com o jogo aberto, ao resgatar uma skin. Use sempre a função mais recente.
  dress.current=onSkin;
  const [status,notify]=useState('');
  const [source,html]=useState(''),[ready,start]=useState(false),[drawn,show]=useState(false),[photo,reveal]=useState(false),[error,fail]=useState('');
  const [load,step]=useState({at:0,say:'Abrindo o portal…'}),[gone,drop]=useState(false);
  function ask(view){
    const q=queue.current;
    q.next=q.busy?view:null;
    if(q.busy)return;
    q.busy=true;
    ref.current?.contentWindow.postMessage({type:'preview',...view},'*');
  }
  // Uma volta inteira a cada 360 pixels. Cada unidade de dir vale 45 graus.
  const turn={
    onPointerDown:e=>{if(e.button)return;e.currentTarget.setPointerCapture(e.pointerId);grip.current={x:e.clientX,dir}},
    onPointerMove:e=>{
      const from=grip.current;
      if(from)onTurn?.(from.dir+(e.clientX-from.x)/45);
    },
    onLostPointerCapture:()=>{grip.current=null},
    onKeyDown:e=>{
      const way={ArrowLeft:-1,ArrowRight:1}[e.key];
      if(way){e.preventDefault();onTurn?.(d=>d+way/2)}
    }
  };
  useEffect(()=>{
    queue.current={};
    const abort=new AbortController();
    let saved=true,session,leaving=false;
    const flush=()=>session?.flush().catch(()=>{});
    window.addEventListener('online',flush);window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',flush);
    function receive(e){
      if(e.source!==ref.current?.contentWindow||e.origin!=='null')return;
      const {type,data}=e.data||{};
      if(type==='rz-ready'){start(true);step({at:100,say:'O vale espera por você.'});if(!preview)ref.current.focus()}
      if(type==='rz-photo'&&!preview)reveal(data===true);
      if(type==='rz-error'){console.error(data);fail('Falha ao executar o jogo. Reabra esta página.')}
      if(type==='rz-frame'&&preview){
        board.current?.getContext('2d').clearRect(0,0,720,840);
        board.current?.getContext('2d').drawImage(data,0,0);
        data.close();show(true);
        // Durante o giro só interessa a posição mais recente.
        const q=queue.current;
        q.busy=false;
        if(q.next)ask(q.next);
      }
      if(type==='rz-heads'&&preview)onHeads?.(data,e.data.heads);
      if((type==='rz-vault'||type==='rz-mail')&&!preview&&!leaving&&data){
        const reply=result=>e.source?.postMessage({type:'rz-result',token:data.token,result},'*');
        const valid=type==='rz-mail'?['list','read','claim'].includes(data.op):saved&&['gold','items'].includes(data.kind)&&Number.isSafeInteger(data.level);
        if(!valid)return reply(null);
        (type==='rz-mail'?mailbox(id,data.op,data.id?{id:data.id}:{}):expandVault(id,data.kind,data.level)).then(result=>{
          const {crystal,owned}=result;
          initial.current={...initial.current,crystal,owned:[...new Set([...initial.current.owned,...owned])]};
          onVault?.({crystal,owned});reply(result);
        }).catch(()=>reply(null));
      }
      if(type==='rz-skin'&&!preview&&!leaving&&(data==='none'||Object.hasOwn(skins,data))){
        initial.current={...initial.current,outfit:data};
        dress.current?.(data);
      }
      if(type==='rz-save'&&!preview){
        if(leaving)return;
        try{if(session)session.write(data);else commit(id,{...local(id),storage:data});saved=true;fail('')}
        catch(err){saved=false;fail(err.conflict?err.message:'Sem espaço para salvar. Libere espaço antes de sair.')}
      }
      if(type==='rz-bed'&&!preview&&saved&&!leaving){
        // O salvamento já está no dispositivo. Recria a cena sem soltar a sessão.
        session?.flush().catch(()=>{});
        start(false);drop(false);
        mount();
      }
      if(type==='rz-exited'&&saved&&!leaving){
        leaving=true;
        if(!session)return onExit?.(data);
        session.flush().then(()=>onExit?.(data)).catch(err=>{leaving=false;fail(err.message)});
      }
    }
    window.addEventListener('message',receive);
    let boot=0,gameSource,gates;
    const mount=()=>{
      gameSource??=fetch('/rank-zero/game.html',{signal:abort.signal}).then(r=>readGame(r,part=>{
        const at=Math.round(8+part*77);
        if(!preview)step(was=>was.at===at?was:{at,say:'Carregando o Vale do Eclipse…'});
      }));
      return gameSource.then(game=>{
      if(abort.signal.aborted)return;
      if(!game.includes('fluxoPreview'))throw Error();
      if(!preview)step({at:90,say:'Acendendo as luzes da vila…'});
      const cfg=JSON.stringify({boot:++boot,avatar:initial.current,players,gates,preview,storage:preview?{}:local(id).storage}).replaceAll('<','\\u003c');
      html(game.replace('<head>',()=>'<head><script>('+bridge.toString()+')('+cfg+')</script>'));
    }).catch(()=>{if(!abort.signal.aborted)fail('Não foi possível carregar Rank Zero.')});
    }
    if(preview)mount();
    else queueMicrotask(()=>{if(!abort.signal.aborted)withJourney(id,async()=>{
      if(abort.signal.aborted)return;
      const done=new Promise(resolve=>abort.signal.addEventListener('abort',resolve,{once:true}));
      if(cloud){
        step({at:4,say:'Buscando a sua jornada…'});
        const latest=await cloud.download(id);
        if(abort.signal.aborted)return;
        initial.current={...avatar,owned:[...avatar.owned.filter(k=>!['hair:5','hair:6','hair:7'].includes(k)),...latest.owned]};
        gates=latest.portals;
        session=cloud.session(id,latest,notify,next=>{
          gates=next;
          ref.current?.contentWindow?.postMessage({type:'gates',gates},'*');
        });
      }
      await mount();
      await done;await session?.dispose();
    }).catch(e=>fail(e.message))});
    return ()=>{window.removeEventListener('online',flush);window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',flush);abort.abort();window.removeEventListener('message',receive)};
  },[id,preview]);
  useEffect(()=>{
    if(!ready||!preview)return;
    ask({avatar,dir,close});
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    let reopen;
    const interval=setInterval(()=>{
      if(document.hidden||queue.current.busy)return;
      ask({avatar:{...avatar,blink:true},dir,close});
      reopen=setTimeout(()=>ask({avatar,dir,close}),135);
    },4700);
    return ()=>{clearInterval(interval);clearTimeout(reopen)};
  },[avatar,dir,ready,close,preview]);
  // Depois do esmaecer, a tela sai da página e para de animar sobre o jogo.
  useEffect(()=>{
    if(!ready||preview)return;
    const timer=setTimeout(()=>drop(true),800);
    return ()=>clearTimeout(timer);
  },[ready,preview]);
  const faces=JSON.stringify(heads||[]);
  useEffect(()=>{
    if(ready&&preview)ref.current.contentWindow.postMessage({type:'heads',heads:JSON.parse(faces)},'*');
  },[faces,ready,preview]);
  return <div className={preview?'rz-preview':'rz-play'}>
    {source&&<iframe ref={ref} title={preview?'Motor de prévia':'Rank Zero'} sandbox="allow-scripts allow-pointer-lock" srcDoc={source} tabIndex={preview?-1:0}/>}
    {preview&&<canvas ref={board} width="720" height="840" hidden={!drawn} tabIndex={0} role="img" aria-label="Prévia do seu personagem. Arraste ou use as setas para girar." {...turn}/>}
    {!preview&&!gone&&<Loading {...load} error={ready?'':error} leaving={ready} onExit={()=>onExit()}/>}
    {(preview?!ready||error:ready&&error)&&<p role="status">{error||'Preparando o Vale…'}</p>}
    {/* Só aparece quando o envio falha. Salvar com sucesso não mostra aviso. */}
    {!preview&&status&&<small className="rz-sync" role="status">{status}</small>}
    {/* Depois da abertura, a saída fica na ficha, ao clicar na foto do jogador. */}
    {!preview&&ready&&(!photo||error)&&<button onClick={()=>error?onExit():ref.current.contentWindow.postMessage({type:'exit'},'*')}>{error?'Voltar ao Fluxo':'Sair do jogo'}</button>}
  </div>
}
