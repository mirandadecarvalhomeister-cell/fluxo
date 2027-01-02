import React,{useState,useEffect,useRef} from 'react';
import {useApp} from '../../store/AppContext';
import Auth from '../../components/Auth';
import GameFrame from './GameFrame';
import {art} from './Carregamento';
import {Story,Support,Landing,Crest} from './Vale';
import {Corners,Portal,Plate,Palette,Portrait} from './Atelie';
import {supabase} from '../../lib/supabase';
import guide from './bestiary.json';
import {base,cuts,glasses,prices,sold,rare,choices,swap,wearable,skins as outfits,hasSkin,planOf,planCut,plans,account,local,payGold,gold,badgeLevel,withJourney,cloud,mailbox,waiting} from './profile';
import Social,{socialPages} from './Social';
import {social} from './social';
import Ranking,{RankingHome} from './Ranking';
import {LiveSwitch,isCreator,useLive} from './Selo';
import './rankzero.css';

const root='#jogos/rank-zero';
const tabs=[['','O jogo'],['ranking','Ranking'],['historias','História'],['bestiario','Bestiário'],['perfil','Perfil'],['amigos','Amigos'],['dev','Diário dev'],['apoio','Apoiador']];
const skins=[['ffe0c8','Porcelana'],['ffccaa','Pêssego'],['e8a97b','Mel'],['c88257','Âmbar'],['955838','Canela'],['613720','Café']];
const irises=[['8553b5','Violeta'],['27749e','Azul'],['339677','Jade'],['7c4838','Castanho'],['e8af40','Dourado'],['b83149','Rubi']];
const dyes=[['e4e8f7','Prata'],['272734','Ônix'],['774334','Castanho'],['b88149','Cobre'],['e8c371','Loiro'],['b34453','Carmim'],['46898c','Petróleo'],['b3a1cd','Lilás']];
const names=['Força','Agilidade','Resistência','Tática','Magia','Técnica'];
function Guide(){
 const [rank,set]=useState('E'),[term,search]=useState('');
 const found=guide.filter(([n,r])=>r===rank&&n.toLowerCase().includes(term.toLowerCase()));
 return <><h2>Bestiário</h2><div className="rz-line">{[...'EDCBAS'].map(r=><button key={r} aria-pressed={rank===r} onClick={()=>set(r)}>Rank {r}</button>)}<input type="search" placeholder="Buscar criatura" value={term} onChange={e=>search(e.target.value)}/></div>
 <p>{found.length} de {guide.length} registros</p><div className="rz-cards">{found.map(([n,r,h,e,g,s])=><details key={n+r}><summary>{n}</summary><p>{g} · {h} · {e}</p>{names.map((a,i)=><div key={a}>{a} <meter min="0" max="9" value={Number(s[i])}/> {s[i]}</div>)}</details>)}</div></>
}
export default function RankZero({hash}){
 const {session,guest}=useApp();
 const id=guest?null:session?.id||session?.email;
 return <Hub key={id||'guest'} id={id} page={hash.split('/')[2]||''} name={plainName(hash.split('/')[3])}/>
}
const plainName=part=>{try{return decodeURIComponent(part||'')}catch{return ''}};
function Hub({id,page,name}){
 const {guest,actions,mode}=useApp();
 const [profile,load]=useState(null),[draft,set]=useState(base),[dir,turn]=useState(0),[close,zoom]=useState(false);
 const [state,update]=useState(null),[notice,tell]=useState(''),[busy,lock]=useState(false),[tryOn,inspect]=useState('');
 const [playing,play]=useState(false),[auth,login]=useState(false);
 const [station,enter]=useState('');
 const [players,crowd]=useState(null),[faces,portray]=useState([]);
 const [requests,count]=useState(0);
 const once=useRef(false),swaps=useRef(Promise.resolve());
 const owned=[...(profile?.owned||[]),...(state?.owned||[])];
 const [mail,post]=useState([]);
 const [creator,seal]=useState(false),[live,air]=useState(false);
 useLive(creator&&live&&playing);
 const change=part=>set(p=>({...p,...part}));
 const tier=profile?.supportTier||0;
 const clean=a=>({...a,style:wearable(a.body,a.style,owned,tier)?a.style:0,outfit:hasSkin(a.outfit,owned)?a.outfit:'none'});
 const shown=body=>choices(body,owned,profile?.avatar,tier);
 useEffect(()=>{
   let active=true;
   if(id)account(id).then(async p=>{
     if(!active)return;
     const l=cloud&&p.avatar?await withJourney(id,()=>cloud.download(id)):local(id);
     if(!active)return;
     if(l.warning)tell(l.warning);
     // Sem a contagem, o jogo usa a regra de mundo pequeno.
     const [supporter,players,creator]=supabase?await Promise.all([
       supabase.rpc('rank_zero_supporter').then(r=>r.data===true),
       supabase.rpc('rank_zero_population').then(r=>r.data??null),
       isCreator()
     ]):[false,null,false];
     if(!active)return;
     const supportTier=supporter?(await supabase.rpc("rank_zero_medal")).data||1:0;
     if(!active)return;
     seal(creator);crowd(players);update(l);load({...p,supporter,supportTier});
     if(p.avatar)set({...p.avatar,style:p.avatar.style>=5&&p.avatar.style<8&&!l.owned.includes('hair:'+p.avatar.style)?0:p.avatar.style});
   }).catch(e=>active&&tell(e.message));
   return ()=>{active=false};
 },[id]);
 useEffect(()=>{document.querySelector('.rz-page')?.scrollTo(0,0);inspect('');turn(0);zoom(false);enter('');play(false);if(profile)tell('')},[page]);
 // A arte da tela de carregamento chega antes do clique em Jogar.
 useEffect(()=>{if(profile?.avatar)new Image().src=art},[!!profile?.avatar]);
 // Só o número de pedidos, para o aviso na aba. Sem resposta, a aba fica sem número.
 useEffect(()=>{
   if(!cloud||!profile?.avatar)return;
   let active=true;
   social('me').then(c=>active&&count(c.requests)).catch(()=>{});
   return ()=>{active=false};
 },[!!profile?.avatar]);
 // Compras e skins de apoiador esperam o resgate no correio do jogo.
 useEffect(()=>{
   if(station!=='caio'||!profile?.avatar)return;
   let active=true;
   mailbox(id).then(r=>{if(active){post(waiting(r.mail));load(p=>({...p,crystal:r.crystal,owned:r.owned}))}}).catch(()=>{});
   return ()=>{active=false};
 },[station]);
 const posted=item=>!owned.includes(item)&&(mail.includes(item)||item==='skin:verao'&&tier>0);
 function sign(tab){actions.setAuthTab(tab);if(guest)actions.exitGuest();login(true)}
 function start(){
   if(!id)return sign('in');
   if(!profile?.avatar){enter('new');return}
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
     const a={...base,...draft,outfit:clean(draft).outfit,name:draft.name.trim()};
     if(!wearable(a.body,a.style,owned,tier))throw Error('Escolha um corte desbloqueado antes de entrar.');
     if(!/^[\p{L}0-9_]{3,16}$/u.test(a.name))throw Error('Use de 3 a 16 letras, números ou sublinhados.');
     set(await keep(a));enter("");play(true);
   });
 }
 async function keep(a){
   const p=await account(id,'save',a);
   if(!p.avatar||Object.keys(base).some(k=>p.avatar[k]!==a[k]))throw Error('O visual salvo diverge da prévia. Confira as opções antes de entrar.')
   load({...p,supporter:profile.supporter,supportTier:profile.supportTier});
   return p.avatar;
 }
 // A skin trocada na mochila também fica na conta. As trocas são salvas na ordem.
 function bagged(outfit){
   if(outfit!=='none'&&!hasSkin(outfit,owned))return;
   change({outfit});
   swaps.current=swaps.current.then(()=>keep({...base,...clean(profile.avatar),outfit})).catch(()=>tell('A skin escolhida na mochila não foi salva. Escolha de novo em Aparências.'));
 }
 // Vestir ou tirar a skin vale na hora. O resto do visual salvo não muda.
 function wear(outfit){
   submit(async()=>{
     await keep({...base,...clean(profile.avatar),outfit});
     change({outfit});inspect('');
     tell(outfit==='none'?'Skin guardada. Seu visual de antes voltou.':outfits[outfit]+' vestida. Ela já está no personagem quando você voltar ao jogo.');
   });
 }
 function buy(){
   const item=tryOn;
   submit(async()=>{
     if(rare(item)){
       const {mail,crystal,owned}=await mailbox(id,'buy',{item}).catch(()=>{throw Error('Não foi possível confirmar a compra. Confira o saldo e o correio antes de tentar de novo.')});
       post(waiting(mail));load(p=>({...p,crystal,owned}));
       tell('Compra enviada ao correio. Volte ao jogo e resgate no ícone da carta.');
     }else {
       await withJourney(id,()=>payGold(id,item));update(local(id));
       tell('Desbloqueado. Selecione Equipar no personagem para experimentar.');
     }
   });
 }
 if(auth&&!id)return <><Auth/><a className="rz-back" href={root} onClick={()=>login(false)}>← Voltar ao jogo</a></>;
 if(playing&&profile?.avatar)return <GameFrame id={id} avatar={{...clean(profile.avatar),supporter:profile.supporter,supportTier:profile.supportTier,crystal:profile.crystal,owned,creator,live:creator&&live}} players={players} onVault={result=>load(p=>({...p,...result}))} onSkin={bagged} onExit={reason=>{update(local(id));if(reason!=='wardrobe')air(false);enter(reason==='wardrobe'?'caio':'');play(false)}}/>;
 const main=!tabs.some(([k])=>page===k&&k)&&page!=='conquistas';
 const view=!!station;
 // Os itens da assinatura não são vendidos aqui. Só quem assina vê os que já liberou, para equipar.
 const trying=tryOn.startsWith('plan:')?Number(tryOn.slice(5)):0;
 const preview={...draft,crystal:profile?.crystal,supporter:tier>0||trying>0,supportTier:Math.max(tier,trying),owned:tryOn?[...owned,tryOn]:owned};
 if(tryOn.startsWith('hair:'))preview.style=Number(tryOn.slice(5));
 if(trying)preview.style=planCut(draft.body,trying);
 // A skin inteira só aparece na prévia quando é ela que está em escolha. O chapéu e o capuz esconderiam o corte.
 const skin=tryOn.startsWith('skin:')?tryOn.slice(5):'',worn=clean(draft).outfit;
 preview.outfit=skin||(station==='caio'&&!tryOn?worn:'none');
 // Retratos: os dois corpos, os óculos, os cortes da lista e, na loja, os cortes à venda.
 const sale=sold(draft.body).filter(k=>k.startsWith('hair:'));
 const all={crystal:0,owned:[...sale,'skin:sombrio'],supporter:true,supportTier:3};
 const drawn=[...new Set([...shown(draft.body),...plans.map((_,i)=>planCut(draft.body,i+1)),...sale.map(k=>Number(k.slice(5)))])];
 const heads=[...['m','f'].map(body=>({body,style:swap(draft.style,draft.body,body,shown(body))})),...glasses.map((_,i)=>({glasses:i})),...drawn.map(style=>({style})),...Object.keys(outfits).map(outfit=>({outfit}))].map(part=>{const {name,...h}={...draft,outfit:'none',glasses:0,...all,...part};return h});
 const poster=i=>faces[2+glasses.length+drawn.length+i];
 const face=style=>faces[2+glasses.length+drawn.indexOf(style)];
 // Uma linha de skin. Clima de Verão só entra na lista de quem assina e nunca tem preço.
 const coat=key=>{
   const item='skin:'+key,pic=poster(Object.keys(outfits).indexOf(key));
   return <button className="rz-item" key={item} aria-pressed={item===tryOn} onClick={()=>inspect(item)}><span>{pic&&<img alt="" src={pic}/>}{outfits[key]}</span><b>{worn===key?'Em uso':hasSkin(key,owned)?'Liberada':posted(item)?'No correio':cost(item)}</b></button>;
 };
 const amount=rare(tryOn)?profile?.crystal:gold(state||{});
 const cost=item=>prices[item]+(rare(item)?' Crystal':' ouro');
 return <div className={"rz-page rz-vale"+(view?" rz-atelier":"")}><div className="rz-wrap">
   {!view&&<header className="rz-mast"><a aria-label="Jogos do Fluxo" href="#jogos"><Crest/>Fluxo <em>/ Jogos</em></a>
   <nav>{tabs.map(([k,label])=><a key={k} href={root+(k?'/'+k:'')} aria-current={(main?'':page==='conquistas'?'perfil':page)===k?'page':undefined}>{label}{k==='amigos'&&requests>0?' ('+requests+')':''}</a>)}</nav>
   {id?<button className="rz-account" onClick={start} disabled={!profile}>{profile?.avatar?.name||'Jogar'}　→</button>:<button className="rz-account" onClick={()=>sign('in')}>Entrar</button>}</header>}
   {view&&<div className="rz-line rz-station"><Crest/><strong><small>Rank Zero</small>{profile?.avatar?'Loja do Caio':'Primeiro acesso'}</strong>
     {profile?.avatar&&<button disabled={busy} onClick={()=>{inspect('');enter(station==='caio'?'edit':'caio')}}>{station==='caio'?'Personalizar':'Aparências'}</button>}
     <button disabled={busy} onClick={()=>{enter('');inspect('');if(profile?.avatar){set(profile.avatar);play(true)}}}>{profile?.avatar?'Voltar ao jogo':'Voltar'}</button></div>}
   {notice&&<p role="alert">{notice}</p>}
   {!view&&main&&<Landing start={start} disabled={!!id&&!profile} resume={!!profile?.avatar} ranking={<>{creator&&profile?.avatar&&<LiveSwitch on={live} onChange={air}/>}<RankingHome id={id}/></>}/>}
   {!view&&!main&&<main className="rz-inside">
   {socialPages.includes(page)&&(id&&!profile?<p role="status">{!notice&&'Carregando perfil…'}</p>:<Social id={id} page={page} name={name} made={!!profile?.avatar} onSign={()=>sign('in')} onCreate={()=>enter('new')} onCount={count}/>)}
   {page==='ranking'&&<Ranking id={id} part={name} made={!!profile?.avatar} onSign={()=>sign('in')} onPlay={start}/>}
   {page==='bestiario'&&<Guide/>}
   {page==='historias'&&<Story/>}
   {page==='apoio'&&<Support level={badgeLevel(state)} key={id||'guest'} profile={profile} signed={!!id} onSign={()=>sign('in')} onActive={tier=>load(p=>p&&{...p,supporter:true,supportTier:tier})}/>}
   {page==='dev'&&<><h2>Diário de desenvolvimento</h2><article><small>ATUALIZAÇÃO DO VALE</small><h3>Cabelos na mochila</h3><p>A mochila agora mostra só o corte do seu personagem, os da sua assinatura e os comprados na loja do Caio, sem repetir nenhum. Para usar outro corte livre, abra Personalizar.</p><h3>Selo de criador</h3><p>Criadores de conteúdo convidados ganham um cristal roxo ao lado do nome, no jogo, no perfil e no ranking. Quando eles estão ao vivo, uma bolinha verde pulsa junto.</p><h3>Correio</h3><p>O ícone da carta, ao lado da mochila, abre suas mensagens. Presentes, skins e compras com Crystal chegam ali, prontos para resgatar.</p><h3>Ranking de caçadores</h3><p>A aba Ranking mostra os 100 primeiros por nível e experiência, e os melhores da semana e do mês em pontos de caçada. A página inicial do jogo mostra os três primeiros de cada lista. Os portais agora são abertos pelo servidor, e cada um vale uma vitória.</p><h3>Tela de carregamento</h3><p>A entrada no vale ganhou uma tela nova, com quatro caçadores prontos para a batalha, o avanço do carregamento e dicas para o caçador.</p><h3>Perfil e amigos</h3><p>Cada caçador tem um perfil com capa, imagem e medalhas em destaque. A imagem pode ser o rosto do personagem, um retrato das conversas do vale ou uma criatura. Em Amigos, procure pelo nome, envie pedidos e escolha quem vê o seu perfil.</p><h3>Medalhas de caça</h3><p>Cada um dos 31 bichos do jogo tem a sua medalha, que sobe de bronze para prata e ouro conforme você abate mais. Veja quanto falta em Conquistas.</p><h3>Medalhas com brilho</h3><p>As medalhas Bronze, Prata e Ouro ganharam metal facetado e um reflexo de luz que passa de tempos em tempos, no nome do personagem e na página Apoiador.</p><h3>Clima de Verão</h3><p>Todo pacote de apoiador envia ao correio a skin Clima de Verão, masculina e feminina, com chapéu e óculos escuros. Ela é só visual e veste o personagem inteiro. Ela é exclusiva de assinantes e não está à venda. Depois de resgatar, troque em Aparências ou na aba Skins da mochila.</p><h3>Cabelos de apoiador</h3><p>Os pacotes agora são Bronze, Prata e Ouro, e cada um libera cabelos exclusivos nos dois corpos. Eles não são vendidos na loja do Caio: quem assina encontra os seus em Aparências, para equipar. O Leão saiu da loja por ser parecido demais com a Juba. O cabelo longo também não é mais cortado durante os golpes.</p><h3>Criação de personagem</h3><p>O personagem aparece de frente e de corpo inteiro. Arraste para girar e ver o visual de todos os lados. A página ganhou a moldura da bússola e o portal dos seis Ranks, e cada corte de cabelo tem um retrato. Chegaram o corte baixo, o raspado, o moicano espetado, o careca e três óculos de lente transparente. Os dois corpos começam com seis cortes. O corpo feminino foi remodelado.</p>
   <h3>Bichos mais perigosos</h3><p>Os bichos acompanham o caçador durante o bote e alcançam mais longe. Esquivar na hora certa continua evitando o golpe.</p>
   <h3>Ficha do personagem</h3><p>A tela Personagem mostra o caçador de corpo inteiro, as peças, os atributos, as habilidades e os consumíveis. As barras das pontes seguram quem passa, os rios nascem na muralha da vila e a gruta da praia faz parte do costão.</p>
   <h3>Fuga do portal</h3><p>Quem sai de um portal sem derrotar o chefe deixa os monstros fugirem em ondas para o vale. Quando o jogo passar de 100 caçadores, o portal que ninguém abrir também vai romper. Portais de Rank maior avisam antes de abrir e são bem mais difíceis. Nas masmorras, os monstros revezam os ataques e os arqueiros mantêm distância.</p>
   <h3>O vale</h3><p>Os rios correm, às vezes chove, e a floresta, a água e as águias têm som próprio. O jogo ganhou música, o mapa mostra cada missão e seis moradores têm pedidos novos.</p>
   <h3>Caçadas e portais</h3><p>A vitória nas masmorras rende menos experiência. O ouro e os prêmios das fugas continuam iguais. Cada bando de lobos tem um alfa e os chefes resistem mais a golpes fortes.</p>
   <h3>A vida na vila</h3><p>Dante, Yara, Caio, Raizen e Raul voltaram a pedir ajuda. Depois do primeiro portal, procure os postos da Íris. Para experimentar novos visuais, fale com Caio e abra Aparências e personalização na loja.</p></article></>}
   </main>}
   {view&&(!id?<article><h2>Entre no Fluxo</h2><p>Use a mesma conta do site para criar seu caçador.</p><button className="rz-gold" onClick={()=>sign('up')}>Criar conta</button> <button onClick={()=>sign('in')}>Entrar</button></article>:!profile?<p>{!notice&&'Carregando perfil…'}</p>:
    <div className="rz-editor">
      <aside><div className="rz-stage"><Corners/><Portal/><div className="rz-dais" aria-hidden="true"/>
        <GameFrame id={id} avatar={preview} preview dir={dir} close={close} onTurn={turn} heads={heads} onHeads={portray}/>
        <Plate name={draft.name.trim()} title={(draft.body==='f'?'Caçadora':'Caçador')+(profile.avatar?' do Vale':' · sem Rank')}/></div>
        <div className="rz-turn"><button aria-label="Girar para a esquerda" onClick={()=>turn(Math.ceil(dir-.01)-1)}>↶</button><button onClick={()=>zoom(!close)}>{close?'Corpo inteiro':'Ver rosto'}</button><button aria-label="Girar para a direita" onClick={()=>turn(Math.floor(dir+.01)+1)}>↷</button></div>
        <p className="rz-hint">Arraste o personagem para girar</p>
      </aside>
      {station!=='caio'?<form onSubmit={save}><Corners/>
        <small>VALE DO ECLIPSE &nbsp; / &nbsp; IDENTIDADE</small>
        <h2>{profile.avatar?'Personalizar':'Criar personagem'}</h2>
        <label>Nome do jogador<input required minLength={3} maxLength={16} autoComplete="off" placeholder="De 3 a 16 caracteres" value={draft.name} onChange={e=>change({name:e.target.value})}/></label>
        <fieldset><legend>Corpo</legend><div className="rz-bodies">{['m','f'].map((b,i)=><Portrait key={b} src={faces[i]} label={b==='m'?'Masculino':'Feminino'} pressed={draft.body===b} onClick={()=>change({body:b,style:swap(draft.style,draft.body,b,shown(b))})}/>)}</div></fieldset>
        <Palette label="Pele" value={draft.skin} colors={skins} change={skin=>change({skin})}/>
        <Palette label="Olhos" value={draft.eyes} colors={irises} change={eyes=>change({eyes})}/>
        <fieldset><legend>Corte de cabelo</legend><div className="rz-cuts">{shown(draft.body).filter(i=>!planOf(draft.body,i)).map(i=><Portrait key={i} src={face(i)} label={cuts[draft.body][i]} pressed={draft.style===i} onClick={()=>change({style:i})}/>)}</div>
          {planOf(draft.body,draft.style)>0&&<p>Cabelo de apoiador em uso: {cuts[draft.body][draft.style]}</p>}</fieldset>
        <Palette label="Cor do cabelo" value={draft.hair} colors={dyes} change={hair=>change({hair})}/>
        <fieldset><legend>Óculos</legend><div className="rz-cuts rz-specs">{glasses.map((name,i)=><Portrait key={name} src={faces[2+i]} label={name} pressed={(draft.glasses||0)===i} onClick={()=>change({glasses:i})}/>)}</div></fieldset>
        <p>{cloud?'O progresso e o ouro acompanham sua conta do Fluxo.':'O progresso da demonstração fica neste navegador.'}</p>
        <button className="rz-gold" disabled={busy}>Salvar e iniciar →</button>
      </form>:<article><Corners/><small>APARÊNCIAS &nbsp; / &nbsp; SEM BÔNUS DE COMBATE</small><h2>Aparências</h2>
      <p>{gold(state)} ouro &nbsp; ✦ &nbsp; <span className="rz-currency"><Crest/>{profile.crystal} Crystal</span> {mode==='demo'?'· saldo de teste':''}</p>
      <h3>Skins</h3>
      <p>Cada skin veste o personagem inteiro. Seus equipamentos continuam valendo por baixo.</p>
      {Object.keys(outfits).filter(key=>key!=='verao').map(coat)}
      <h3>Cabelos</h3>
      {sale.map(item=><button className="rz-item" key={item} aria-pressed={item===tryOn} onClick={()=>inspect(item)}><span>{face(Number(item.slice(5)))&&<img alt="" src={face(Number(item.slice(5)))}/>}{cuts[draft.body][Number(item.slice(5))]}</span><b>{owned.includes(item)?'Adquirido':posted(item)?'No correio':cost(item)}</b></button>)}
      {(tier>0||hasSkin('verao',owned)||posted('skin:verao'))&&<><h3>Da sua assinatura</h3>
      {coat('verao')}
      {plans.slice(0,tier).map((name,i)=>{const item='plan:'+(i+1),cut=planCut(draft.body,i+1);return <button className="rz-item" key={item} aria-pressed={item===tryOn} onClick={()=>inspect(item)}><span>{face(cut)&&<img alt="" src={face(cut)}/>}{cuts[draft.body][cut]}</span><b>Liberado</b></button>})}</>}
      <p>Selecione para experimentar. {cloud?'Compras vinculadas à conta.':'Compras locais na demonstração.'} Os cortes comprados valem nos dois corpos, menos Jade, que é só feminino.</p>
      {(skin?skin===worn:!tryOn&&worn!=='none')?<button disabled={busy} onClick={()=>wear('none')}>Tirar skin</button>:skin&&hasSkin(skin,owned)?<button className="rz-gold" disabled={busy} onClick={()=>wear(skin)}>Vestir skin</button>:posted(tryOn)?<button className="rz-gold" disabled={busy} onClick={()=>{inspect('');enter('');set(profile.avatar);play(true)}}>Resgatar no correio do jogo →</button>:tryOn&&!trying&&!owned.includes(tryOn)?<button className="rz-gold" disabled={busy||amount<prices[tryOn]} onClick={buy}>{amount<prices[tryOn]?'Saldo insuficiente':'Confirmar compra · '+cost(tryOn)}</button>:<button onClick={()=>{if(tryOn)change({style:preview.style});inspect("");enter("edit")}}>Equipar no personagem →</button>}
      </article>}
    </div>)}
   <footer>RANK ZERO &nbsp; ✦ &nbsp; FLUXO &nbsp; / &nbsp; {mode==='demo'?'Demonstração local · dados e moeda de teste':'Beta individual · progresso na conta do Fluxo'}</footer>
 </div></div>
}
