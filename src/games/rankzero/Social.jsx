import React,{useEffect,useRef,useState} from 'react';
import GameFrame from './GameFrame';
import {base} from './profile';
import {medals,medalSrc,medalName,hunts,tiers,total,held,current} from './medalhas';
import {covers,coverSrc,photos,photoSrc,played,progress,rankName,roleName,social,summary} from './social';
import {useSeals} from './Selo';
import './social.css';

const root='#jogos/rank-zero';
const link=name=>root+'/perfil/'+encodeURIComponent(name);
// O servidor já conferiu a posse ao salvar o visual. A prévia só precisa desenhar.
const dressed=avatar=>({...base,...avatar,crystal:0,supporter:true,supportTier:3,owned:['skin:sombrio','hair:5','hair:6','hair:7','hair:8','hair:9']});
const plain=dressed({});
const faceOf=avatar=>{const {outfit,...head}=dressed(avatar);return head};
const Face=({src})=><span className="rz-face">{src&&<img src={src} alt=""/>}</span>;

function useTask(){
  const [busy,lock]=useState(false),[notice,tell]=useState(''),once=useRef(false);
  async function run(fn){
    if(once.current)return;
    once.current=true;lock(true);tell('');
    try{await fn()}catch(e){tell(e.message)}finally{once.current=false;lock(false)}
  }
  return {busy,notice,tell,run};
}

function Hero({id,card,cover,photo,own,onOwn,children}){
  const seal=useSeals([card.name]);
  const [dir,turn]=useState(0),[avatar]=useState(()=>dressed(card.avatar)),[heads]=useState(()=>[faceOf(card.avatar)]);
  return <section className="rz-card-hero">
    <div className="rz-cover" style={{backgroundImage:'url('+coverSrc(cover)+')'}}/>
    <div className="rz-card-row">
      <div className="rz-card-body"><GameFrame id={id} avatar={avatar} preview dir={dir} close={false} onTurn={turn} heads={heads} onHeads={list=>onOwn(list[0])}/></div>
      <Face src={photoSrc(photo)||own}/>
      <div className="rz-card-name"><h2>{card.name}{seal(card.name)}</h2><p><b>{rankName(card.rank)}</b><span>Nível {card.level}</span><span>{roleName(card.role,card.avatar?.body)}</span></p></div>
      <div className="rz-card-actions">{children}</div>
    </div>
  </section>
}
const Stat=({label,children})=><div><dt>{label}</dt><dd>{children}</dd></div>;
function Journey({card}){
  const last=played(card.days);
  return <section className="rz-box"><h3>Jornada</h3><dl className="rz-stats">
    <Stat label="Portais vencidos">{card.portals}</Stat><Stat label="Missões">{card.quests}</Stat><Stat label="Amigos">{card.friends}</Stat>
    {last&&<Stat label="Jogou">{last}</Stat>}
  </dl></section>
}

// Botões de amizade de um jogador. `act` recebe a operação.
function Bond({card,act,busy}){
  const [asking,ask]=useState(false);
  const button=(label,op,kind='')=><button type="button" className={kind} disabled={busy} onClick={()=>act(op)}>{label}</button>;
  if(asking)return <div className="rz-confirm" role="group" aria-label={'Bloquear '+card.name}>
    <p>A amizade e os pedidos entre vocês são desfeitos, e um não encontra mais o outro. {card.name} não recebe aviso.</p>
    {button('Bloquear '+card.name,'block','rz-danger')}<button type="button" disabled={busy} onClick={()=>ask(false)}>Voltar</button>
  </div>;
  return <>
    {card.relation==='none'&&(card.canAsk?button('Adicionar amigo','ask','rz-gold'):<span className="rz-quiet">Não recebe pedidos</span>)}
    {card.relation==='sent'&&button('Pedido enviado. Cancelar','cancel')}
    {card.relation==='received'&&<>{button('Aceitar amizade','accept','rz-gold')}{button('Recusar','refuse')}</>}
    {card.relation==='friends'&&<><span className="rz-quiet">Vocês são amigos</span>{button('Desfazer amizade','remove')}</>}
    <button type="button" disabled={busy} onClick={()=>ask(true)}>Bloquear</button>
  </>
}

function Player({id,name}){
  const [card,set]=useState(null),[own,portray]=useState(''),{busy,notice,tell,run}=useTask();
  useEffect(()=>{
    let active=true;
    portray('');set(null);tell('');
    social('profile',{name}).then(c=>active&&set(c)).catch(e=>active&&tell(e.message));
    return ()=>{active=false};
  },[name]);
  const act=op=>run(async()=>{
    const next=await social(op,{name:card.name});
    if(op==='block'){set(null);tell(card.name+' foi bloqueado. Para desfazer, abra Amigos.')}else set(next);
  });
  if(!card)return <section className="rz-empty"><h2>Perfil</h2><p role="status">{notice||'Procurando caçador…'}</p>{notice&&<a href={root+'/amigos'}>Ir para Amigos</a>}</section>;
  const bond=<Bond card={card} act={act} busy={busy}/>;
  if(card.private)return <section className="rz-empty"><h2>{card.name}</h2><p>Este perfil está fechado.</p>{notice&&<p role="alert">{notice}</p>}<div className="rz-card-actions">{bond}</div></section>;
  const pinned=card.medals.length?card.medals.map(m=>current(m,card.won)):held(card.won).slice(-3);
  return <>
    <Hero key={card.name} id={id} card={card} cover={card.cover} photo={card.photo} own={own} onOwn={portray}>{card.relation!=='me'&&bond}</Hero>
    {notice&&<p role="alert">{notice}</p>}
    <div className="rz-two">
      <section className="rz-box"><h3>Medalhas em destaque</h3>
        {pinned.length?<ul className="rz-pins">{pinned.map(m=><li key={m}><img src={medalSrc(m)} alt=""/>{medalName(m)}</li>)}</ul>:<p>Nenhuma medalha ainda.</p>}
        <p>{held(card.won).length} de {total} conquistas</p></section>
      <Journey card={card}/>
    </div></>
}

const options={
  see:['Quem vê meu perfil',[['all','Todos os caçadores'],['friends','Só meus amigos'],['none','Ninguém']]],
  ask:['Quem pode me enviar pedido',[['all','Todos os caçadores'],['mutual','Amigos dos meus amigos'],['none','Ninguém']]],
  seen:['Quem vê quando joguei',[['friends','Só meus amigos'],['all','Quem vê meu perfil'],['none','Ninguém']]]
};
function Mine({id}){
  const [card,set]=useState(null),[draft,edit]=useState(null),[own,portray]=useState(''),{busy,notice,tell,run}=useTask();
  const take=c=>{c={...c,medals:c.medals.map(m=>current(m,c.won))};set(c);edit({cover:c.cover,photo:c.photo,medals:c.medals,see:c.see,ask:c.ask,seen:c.seen,listed:c.listed})};
  useEffect(()=>{
    let active=true;
    social('me').then(c=>active&&take(c)).catch(e=>active&&tell(e.message));
    return ()=>{active=false};
  },[]);
  if(!card)return <section className="rz-empty"><h2>Meu perfil</h2><p role="status">{notice||'Carregando…'}</p></section>;
  const change=part=>{tell('');edit(d=>({...d,...part}))};
  const dirty=Object.keys(draft).some(k=>JSON.stringify(draft[k])!==JSON.stringify(card[k]));
  const pin=m=>change({medals:draft.medals.includes(m)?draft.medals.filter(x=>x!==m):[...draft.medals,m]});
  return <>
    <Hero id={id} card={card} cover={draft.cover} photo={draft.photo} own={own} onOwn={portray}><a href={root+'/conquistas'}>{held(card.won).length} de {total} conquistas</a></Hero>
    <section className="rz-box"><h3>Imagem de perfil</h3><div className="rz-photos">{photos.map(([k,name])=>
      <button type="button" key={k} aria-pressed={draft.photo===k} onClick={()=>change({photo:k})}><Face src={photoSrc(k)||own}/>{name}</button>)}</div></section>
    <section className="rz-box"><h3>Capa</h3><div className="rz-covers">{covers.map(c=>{
      const open=card.covers.includes(c.id);
      return <button type="button" key={c.id} aria-pressed={draft.cover===c.id} disabled={!open} onClick={()=>change({cover:c.id})}>
        <img src={coverSrc(c.id)} alt="" loading="lazy"/><b>{c.name}</b><span>{open?draft.cover===c.id?'Escolhida':'Liberada':'Bloqueada: '+c.how}</span></button>
    })}</div></section>
    <div className="rz-two">
      <section className="rz-box"><h3>Medalhas em destaque</h3>
        {card.won.length?<><p>Escolha até três. Sem escolha, aparecem as últimas da lista.</p>
        <div className="rz-pick">{held(card.won).map(m=>{const on=draft.medals.includes(m);return <button type="button" key={m} aria-pressed={on} disabled={!on&&draft.medals.length>=3} onClick={()=>pin(m)}><img src={medalSrc(m)} alt=""/>{medalName(m)}</button>})}</div></>
        :<p>Suas medalhas aparecem aqui. A primeira é fácil: entregue o couro de urso a Kael.</p>}</section>
      <section className="rz-box"><h3>Privacidade</h3>
        {Object.entries(options).map(([key,[label,list]])=><label className="rz-field" key={key}>{label}<select value={draft[key]} onChange={e=>change({[key]:e.target.value})}>{list.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>)}
        <label className="rz-field"><span>Aparecer na busca</span><input type="checkbox" checked={draft.listed} onChange={e=>change({listed:e.target.checked})}/></label>
        <p>Seu e-mail e sua conta do Fluxo nunca aparecem aqui.</p></section>
    </div>
    <Journey card={card}/>
    <div className="rz-save"><button type="button" className="rz-gold" disabled={busy||!dirty} onClick={()=>run(async()=>{take(await social('save',draft));tell('Perfil salvo.')})}>{busy?'Salvando…':'Salvar perfil'}</button><span role="status">{notice||(dirty?'Há mudanças por salvar.':'')}</span></div>
  </>
}

function People({list,faces,empty,children}){
  const seal=useSeals(list.map(p=>p.name));
  if(!list.length)return <p>{empty}</p>;
  return <ul className="rz-people">{list.map(p=><li key={p.name}>
    <Face src={photoSrc(p.photo)||faces[p.name]}/>
    <span className="rz-who"><b>{p.name}{seal(p.name)}</b>{p.relation&&<small>{summary(p)}</small>}</span>
    <span className="rz-do">{p.relation&&<a href={link(p.name)} aria-label={'Ver perfil de '+p.name}>Ver perfil</a>}{children(p)}</span>
  </li>)}</ul>
}
function Friends({id,onCount}){
  const [lists,set]=useState(null),[term,type]=useState(''),[hits,found]=useState(null),[drawn,portray]=useState({key:'',faces:[]});
  const [stamp,refresh]=useState(0),{busy,notice,tell,run}=useTask();
  const ready=term.trim().length>1;
  useEffect(()=>{
    let active=true;
    social('list').then(l=>{if(active){set(l);onCount(l.received.length)}}).catch(e=>active&&tell(e.message));
    return ()=>{active=false};
  },[stamp]);
  useEffect(()=>{
    if(!ready){found(null);return}
    let active=true;
    const wait=setTimeout(()=>social('search',{term}).then(r=>active&&found(r)).catch(e=>active&&tell(e.message)),300);
    return ()=>{active=false;clearTimeout(wait)};
  },[term,stamp]);
  // Um só motor de prévia desenha todos os rostos da página.
  const shown=lists?[...new Map([...(hits||[]),...lists.friends,...lists.received,...lists.sent].filter(p=>p.avatar&&!photoSrc(p.photo)).map(p=>[p.name,p])).values()]:[];
  const key=shown.map(p=>p.name).join('\n');
  const heads=shown.map(p=>faceOf(p.avatar));
  const names=useRef('');names.current=key;
  const faces=Object.fromEntries(drawn.key.split('\n').map((name,i)=>[name,drawn.faces[i]]));
  const act=(op,name)=>run(async()=>{await social(op,{name});refresh(n=>n+1)});
  const button=(p,label,op,kind='')=><button type="button" className={kind} disabled={busy} aria-label={label+': '+p.name} onClick={()=>act(op,p.name)}>{label}</button>;
  if(!lists)return <section className="rz-empty"><h2>Amigos</h2><p role="status">{notice||'Carregando…'}</p></section>;
  return <>
    <h2>Amigos</h2>
    <label className="rz-seek">Procurar jogador<input type="search" autoComplete="off" maxLength={16} placeholder="Nome do caçador" value={term} onChange={e=>type(e.target.value)}/></label>
    {notice&&<p role="alert">{notice}</p>}
    {ready&&<section className="rz-box" aria-live="polite"><h3>Resultados</h3>{hits?<People list={hits} faces={faces} empty="Nenhum caçador com esse nome. Confira a escrita.">{p=>
      p.relation==='friends'?<em>Na sua lista</em>:p.relation==='sent'?button(p,'Cancelar pedido','cancel'):p.relation==='received'?button(p,'Aceitar','accept','rz-gold'):p.canAsk?button(p,'Adicionar','ask','rz-gold'):<em>Não recebe pedidos</em>}</People>:<p>Procurando…</p>}</section>}
    <div className="rz-two">
      <section className="rz-box"><h3>Meus amigos ({lists.friends.length})</h3><People list={lists.friends} faces={faces} empty="Sua lista está vazia. Procure um caçador pelo nome.">{()=>null}</People></section>
      <div className="rz-stack">
        <section className="rz-box"><h3>Pedidos recebidos ({lists.received.length})</h3><People list={lists.received} faces={faces} empty="Nenhum pedido esperando você.">{p=><>{button(p,'Aceitar','accept','rz-gold')}{button(p,'Recusar','refuse')}{button(p,'Bloquear','block','rz-danger')}</>}</People>
          {lists.received.length>0&&<p>Quem pediu não recebe aviso quando você recusa ou bloqueia.</p>}</section>
        {lists.sent.length>0&&<section className="rz-box"><h3>Pedidos enviados ({lists.sent.length})</h3><People list={lists.sent} faces={faces} empty="">{p=>button(p,'Cancelar','cancel')}</People></section>}
        {lists.blocked.length>0&&<section className="rz-box"><h3>Bloqueados ({lists.blocked.length})</h3><People list={lists.blocked} faces={faces} empty="">{p=>button(p,'Desbloquear','unblock')}</People></section>}
      </div>
    </div>
    {heads.length>0&&<div className="rz-offstage" aria-hidden="true" inert><GameFrame id={id} avatar={plain} preview heads={heads} onHeads={list=>list.length===names.current.split('\n').length&&portray({key:names.current,faces:list})}/></div>}
  </>
}

function Medals(){
  const [card,set]=useState(null),[notice,tell]=useState('');
  useEffect(()=>{
    let active=true;
    social('me').then(c=>active&&set(c)).catch(e=>active&&tell(e.message));
    return ()=>{active=false};
  },[]);
  return <><h2>Conquistas</h2>
    <p>{card?held(card.won).length+' de '+total+'. ':''}As medalhas aparecem no perfil e não mudam o combate. {!card&&notice}</p>
    <ul className="rz-feats">{medals.map(m=>{
      const won=card?.won.includes(m.id),now=m.goal&&card?Math.min(progress(m.id,card.feats)??0,m.goal):null;
      return <Feat key={m.id} won={won} src={medalSrc(m.id)} name={m.name} how={m.how}>{won?<b>Conquistada</b>:now!=null&&<Bar name={m.name} now={now} goal={m.goal}/>}</Feat>
    })}</ul>
    <h2 id="cacadas">Caçadas</h2>
    <p>Uma medalha para cada bicho. Ela sobe de bronze para prata e ouro conforme você abate mais. Nos portais, as criaturas contam quando o chefe cai.</p>
    <ul className="rz-feats">{hunts.map(h=>{
      const now=card?.feats.kills?.[h.id]??0,tier=h.goals.filter(g=>now>=g).length;
      return <Feat key={h.id} won={tier>0} src={medalSrc('caca-'+h.id+'-'+(tier||1))} name={h.name} how={h.where}>{tier>0&&<b>{tiers[tier-1]}</b>}
        {card&&(tier<3?<Bar name={h.name} now={now} goal={h.goals[tier]} to={' para '+tiers[tier].toLowerCase()}/>:<small>{now} abatidos</small>)}</Feat>
    })}</ul><p><a href={root+'/perfil'}>← Voltar ao perfil</a></p></>
}
const Feat=({won,src,name,how,children})=><li className={won?'won':''}><img src={src} alt="" loading="lazy"/><div><h3>{name}</h3><p>{how}</p>{children}</div></li>;
const Bar=({name,now,goal,to=''})=><><meter min="0" max={goal} value={now} aria-label={'Progresso de '+name}/><small>{now} de {goal}{to}</small></>;

export const socialPages=['perfil','amigos','conquistas'];
export default function Social({id,page,name,made,onSign,onCreate,onCount}){
  if(!id)return <section className="rz-empty"><h2>Entre no Fluxo</h2><p>O perfil e os amigos ficam na sua conta.</p><button type="button" className="rz-gold" onClick={onSign}>Entrar</button></section>;
  if(!made)return <section className="rz-empty"><h2>Crie seu caçador</h2><p>O perfil nasce junto com o personagem.</p><button type="button" className="rz-gold" onClick={onCreate}>Criar personagem</button></section>;
  return <div className="rz-social">{page==='amigos'?<Friends id={id} onCount={onCount}/>:page==='conquistas'?<Medals/>:name?<Player id={id} name={name}/>:<Mine id={id}/>}</div>
}
