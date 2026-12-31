import React,{useState,useEffect,useRef} from 'react';
import {useApp} from '../../store/AppContext';
import Auth from '../../components/Auth';
import GameFrame from './GameFrame';
import guide from './bestiary.json';
import {base,cuts,prices,rare,account,local,payGold,gold,withJourney,cloud} from './profile';
import './rankzero.css';

const root='#jogos/rank-zero';
const tabs=[['','Visão geral'],['bestiario','Bestiário'],['historias','Histórias'],['dev','Diário dev'],['personagem','Personagem'],['loja','Loja']];
const names=['Força','Agilidade','Resistência','Tática','Magia','Técnica'];
const stories=[
 ['ren','Ren','A manhã no Vale','Antes de enfrentar um portal, Ren precisou sair da cama. A luz entrou pela janela, Lia trouxe um recado de Kael e um treino antes do café pareceu, de repente, um plano distante.'],
 ['lia','Lia','À espera de um passo','Lia reconhecia os passos de Kael na estrada de pedra. Naquela manhã, ele não ficou para o chá. Queria falar com Ren antes que a patrulha voltasse ao bosque.'],
 ['kael','Kael','A braçadeira rasgada','Uma garra abriu o couro da patrulha. Kael precisa de uma pele de urso e conhece a clareira além do portão esquerdo. A ajuda que ele pede vai levar Ren além dos muros do Vale.']
];
function Guide(){
 const [rank,set]=useState('E'),[term,search]=useState('');
 const found=guide.filter(([n,r])=>r===rank&&n.toLowerCase().includes(term.toLowerCase()));
 return <><h2>Bestiário</h2><div className="rz-line">{[...'EDCBAS'].map(r=><button key={r} aria-pressed={rank===r} onClick={()=>set(r)}>Rank {r}</button>)}<input type="search" placeholder="Buscar criatura" value={term} onChange={e=>search(e.target.value)}/></div>
 <p>{found.length} de {guide.length} registros</p><div className="rz-cards">{found.map(([n,r,h,e,g,s])=><details key={n+r}><summary>{n}</summary><p>{g} · {h} · {e}</p>{names.map((a,i)=><div key={a}>{a} <meter min="0" max="9" value={Number(s[i])}/> {s[i]}</div>)}</details>)}</div></>
}
function Palette({label,value,colors,change}){
 return <fieldset><legend>{label}</legend><div className="rz-line">{colors.split(' ').map(c=><button type="button" key={c} aria-label={label+' #'+c} aria-pressed={value==='#'+c} onClick={()=>change('#'+c)} style={{background:'#'+c}}/>)}<input type="color" aria-label={label+' personalizada'} value={value} onChange={e=>change(e.target.value)}/></div></fieldset>
}
export default function RankZero({hash}){
 const {session,guest}=useApp();
 const id=guest?null:session?.id||session?.email;
 return <Hub key={id||'guest'} id={id} page={hash.split('/')[2]||''}/>
}
function Hub({id,page}){
 const {guest,actions,mode}=useApp();
 const [profile,load]=useState(null),[draft,set]=useState(base),[dir,turn]=useState(0),[close,zoom]=useState(false);
 const [state,update]=useState(null),[notice,tell]=useState(''),[busy,lock]=useState(false),[tryOn,inspect]=useState('');
 const [playing,play]=useState(false),[auth,login]=useState(false);
 const once=useRef(false);
 const owned=[...(profile?.owned||[]),...(state?.owned||[])];
 const change=part=>set(p=>({...p,...part}));
 const clean=a=>a.style>=5&&!owned.includes('hair:'+a.style)?{...a,style:0}:a;
 useEffect(()=>{
   let active=true;
   if(id)account(id).then(async p=>{
     if(!active)return;
     const l=cloud&&p.avatar?await withJourney(id,()=>cloud.download(id)):local(id);
     if(!active)return;
     if(l.warning)tell(l.warning);
     update(l);load(p);
     if(p.avatar)set({...p.avatar,style:p.avatar.style>=5&&p.avatar.style<8&&!l.owned.includes('hair:'+p.avatar.style)?0:p.avatar.style});
   }).catch(e=>active&&tell(e.message));
   return ()=>{active=false};
 },[id]);
 useEffect(()=>{document.querySelector('.rz-page')?.scrollTo(0,0);inspect('');turn(0);zoom(false);play(false);if(profile)tell('')},[page]);
 function sign(tab){actions.setAuthTab(tab);if(guest)actions.exitGuest();login(true)}
 function start(){
   if(!id)return sign('in');
   if(!profile?.avatar){location.hash=root+'/personagem';return}
   play(true);
 }
 async function submit(fn){
   if(once.current)return;
   once.current=true;lock(true);tell('');
   try{await fn()}catch(e){tell(e.message)}finally{once.current=false;lock(false)}
 }
 function save(e){
   e.preventDefault();
   submit(async()=>{
     const a=clean({...draft,name:draft.name.trim()});
     if(!/^[\p{L}0-9_]{3,16}$/u.test(a.name))throw Error('Use de 3 a 16 letras, números ou sublinhados.');
     const p=await account(id,'save',a);load(p);set(p.avatar);play(true);
   });
 }
 function buy(){
   const item=tryOn;
   submit(async()=>{
     if(rare(item))load(await account(id,'buy',{item}));
     else {await withJourney(id,()=>payGold(id,item));update(local(id))}
     inspect('');tell('Desbloqueado. Equipe em Personagem.');
   });
 }
 if(auth&&!id)return <><Auth/><a className="rz-back" href={root} onClick={()=>login(false)}>← Voltar ao jogo</a></>;
 if(playing&&profile?.avatar)return <GameFrame id={id} avatar={{...clean(profile.avatar),crystal:profile.crystal,owned}} onExit={()=>{update(local(id));play(false)}}/>;
 const main=page===''||!tabs.some(([k])=>page===k);
 const view=page==='personagem'||page==='loja';
 const preview={...draft,crystal:profile?.crystal,owned:tryOn?[...owned,tryOn]:owned};
 if(tryOn.startsWith('hair:'))preview.style=Number(tryOn.slice(-1));
 if(tryOn==='skin:sombrio')preview.outfit='sombrio';
 const amount=rare(tryOn)?profile?.crystal:gold(state||{});
 const cost=item=>prices[item]+(rare(item)?' Crystal':' ouro');
 return <div className="rz-page"><div className="rz-wrap">
   <header><a href="#jogos">‹ &nbsp; fluxo &nbsp; / &nbsp; Jogos</a><span>RANK ZERO <b>✦</b> AWAKENING</span>
   {id?<a href={root+'/personagem'}>{profile?.avatar?.name||'Minha conta'}</a>:<button onClick={()=>sign('in')}>Entrar</button>}</header>
   <nav>{tabs.map(([k,label])=><a key={k} href={root+(k?'/'+k:'')} aria-current={page===k?'page':undefined}>{label}</a>)}</nav>
   {notice&&<p role="alert">{notice}</p>}
   {main&&<>
    <section className="rz-hero">
      <div className="rz-rune" aria-hidden="true">✧</div><img src="/rank-zero/ren.webp" alt="Ren, de cabelos prateados"/>
      <div className="rz-copy"><small>RPG DE AÇÃO &nbsp; / &nbsp; BETA INDIVIDUAL</small>
      <h1>RANK ZERO</h1><strong>AWAKENING</strong>
      <p>Um recado de Kael. Uma caçada além dos muros. O primeiro passo de uma jornada pelos portais do Vale do Eclipse.</p>
      <div className="rz-line"><button className="rz-gold" onClick={start} disabled={!!id&&!profile}>▶ &nbsp; Iniciar</button>
      {id?<a href={root+'/personagem'}>Personalizar →</a>:<button onClick={()=>sign('up')}>Criar conta</button>}</div></div>
    </section>
    <div className="rz-cards">{[['01','O despertar','Comece sem classe. Suas escolhas de atributos abrem o caminho de Guerreiro, Predador, Mago ou Atirador.'],['02','Os portais','Explore seis ranks, enfrente os chefes e reúna materiais para a forja e a alquimia.'],['03','Como jogar','No computador, mova-se com WASD, ataque com o mouse, interaja com E e abra o mapa com M.']].map(([n,t,d])=><article key={t}><small>✦ &nbsp; {n}</small><h3>{t}</h3><p>{d}</p></article>)}</div>
   </>}
   {page==='bestiario'&&<Guide/>}
   {page==='historias'&&<><h2>Crônicas do Vale</h2><div className="rz-cards">{stories.map(([pic,n,title,text])=><article key={n}><img src={'/rank-zero/'+pic+'.webp'} alt={n}/><small>{n}</small><h3>{title}</h3><p>{text}</p></article>)}</div></>}
   {page==='dev'&&<><h2>Diário de desenvolvimento</h2><article><small>VERSÃO DE TESTE · VALE DO ECLIPSE</small><h3>De volta ao Vale</h3><p>Os lobos agora têm um alfa por bando. Nas masmorras, a resistência aumenta com o rank, principalmente para subchefes e chefes. Dante, Yara, Caio, Raizen e Raul voltaram a pedir ajuda nos estabelecimentos. Um em cada três animais deixa itens, e o que você recolhe aparece acima do personagem. Os bandos distantes resistem mais aos golpes. Mago e Atirador podem andar enquanto disparam. Raizen orienta a primeira expedição com picareta. Procure Íris nos postos do vale depois de fechar o portal. O despertar ganhou cortinas animadas e luz da manhã. Agora, cada promoção também exige uma vitória no rank atual. Revisamos o XP dos portais e a restauração da classe.</p><h3>Seu caçador no Fluxo</h3><p>Crie um personagem por conta. A conta sincroniza sua jornada, ouro e compras entre dispositivos. Na demonstração, os dados ficam neste navegador. A loja de Crystal é exclusiva para aparências. A beta não vende moeda por dinheiro real.</p></article></>}

   {view&&(!id?<article><h2>Entre no Fluxo</h2><p>Use a mesma conta do site para criar seu caçador.</p><button className="rz-gold" onClick={()=>sign('up')}>Criar conta</button> <button onClick={()=>sign('in')}>Entrar</button></article>:!profile?<p>{!notice&&'Carregando perfil…'}</p>:
    <div className="rz-editor">
      <aside><GameFrame id={id} avatar={preview} preview dir={dir} close={close}/>
        <div className="rz-line"><button aria-label="Girar para a esquerda" onClick={()=>turn((dir+7)%8)}>↶</button><button onClick={()=>zoom(!close)}>{close?'Corpo inteiro':'Ver rosto'}</button><button aria-label="Girar para a direita" onClick={()=>turn((dir+1)%8)}>↷</button></div>
      </aside>
      {page==='personagem'?<form onSubmit={save}>
        <small>VALE DO ECLIPSE &nbsp; / &nbsp; IDENTIDADE</small>
        <h2>{profile.avatar?'Personalizar':'Criar personagem'}</h2>
        <label>Nome do jogador<input required minLength={3} maxLength={16} autoComplete="off" placeholder="De 3 a 16 caracteres" value={draft.name} onChange={e=>change({name:e.target.value})}/></label>
        <div className="rz-line">{['m','f'].map(b=><button type="button" key={b} aria-pressed={draft.body===b} onClick={()=>change({body:b})}>{b==='m'?'Masculino':'Feminino'}</button>)}</div>
        <Palette label="Pele" value={draft.skin} colors="ffe0c8 ffccaa e8a97b c88257 955838 613720" change={skin=>change({skin})}/>
        <Palette label="Olhos" value={draft.eyes} colors="8553b5 27749e 339677 7c4838 e8af40 b83149" change={eyes=>change({eyes})}/>
        <fieldset><legend>Corte de cabelo</legend><div className="rz-line">{cuts[draft.body].map((n,i)=>(i<5||owned.includes('hair:'+i))&&<button key={n} type="button" aria-pressed={draft.style===i} onClick={()=>change({style:i})}>{n}</button>)}</div></fieldset>
        <Palette label="Cabelo" value={draft.hair} colors="e4e8f7 272734 774334 b88149 e8c371 b34453 46898c" change={hair=>change({hair})}/>
        {owned.includes('skin:sombrio')&&<button type="button" aria-pressed={draft.outfit==='sombrio'} onClick={()=>change({outfit:draft.outfit==='sombrio'?'none':'sombrio'})}>Caçador das Sombras</button>}
        <p>{cloud?'O progresso e o ouro acompanham sua conta do Fluxo.':'O progresso da demonstração fica neste navegador.'}</p>
        <button className="rz-gold" disabled={busy}>Salvar e iniciar →</button>
      </form>:<article><small>APARÊNCIAS &nbsp; / &nbsp; SEM BÔNUS DE COMBATE</small><h2>Loja</h2>
      <p>{gold(state)} ouro &nbsp; ✦ &nbsp; {profile.crystal} Crystal {mode==='demo'?'· saldo de teste':''}</p>
      {Object.keys(prices).map(item=><button className="rz-item" key={item} aria-pressed={item===tryOn} onClick={()=>inspect(item)}><span>{item.startsWith('hair:')?cuts[draft.body][Number(item.slice(-1))]:'Caçador das Sombras'}</span><b>{owned.includes(item)?'Adquirido':cost(item)}</b></button>)}
      <p>Selecione para experimentar. {cloud?'Compras vinculadas à conta.':'Compras locais na demonstração.'} Os cortes incluem as duas versões.</p>
      {!profile.avatar?<a href={root+'/personagem'}>Crie seu personagem primeiro →</a>:tryOn&&!owned.includes(tryOn)?<button className="rz-gold" disabled={busy||amount<prices[tryOn]} onClick={buy}>{amount<prices[tryOn]?'Saldo insuficiente':'Confirmar compra · '+cost(tryOn)}</button>:<a href={root+'/personagem'}>Equipar no personagem →</a>}
      </article>}
    </div>)}
   <footer>RANK ZERO &nbsp; ✦ &nbsp; FLUXO &nbsp; / &nbsp; {mode==='demo'?'Demonstração local · dados e moeda de teste':'Beta individual · progresso na conta do Fluxo'}</footer>
 </div></div>
}
