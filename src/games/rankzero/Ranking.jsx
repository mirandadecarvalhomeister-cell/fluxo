import React,{useEffect,useState} from 'react';
import GameFrame from './GameFrame';
import {base} from './profile';
import {photoSrc} from './social';
import {boards,board,honors,gap,month,number,remaining,scoring} from './ranking';
import {useSeals} from './Selo';
import './ranking.css';

const root='#jogos/rank-zero';
// O servidor já conferiu a posse ao salvar o visual. O retrato só precisa desenhar.
const headOf=row=>{const {outfit,...head}={...base,...row.avatar,name:row.name,crystal:0,supporter:true,supportTier:3,owned:['hair:5','hair:6','hair:7','hair:8','hair:9']};return head};
const leaves=[[-34,14,-62],[-40,0,-82],[-40,-15,-104],[-34,-29,-128]];
const Laurel=()=><svg className="rz-laurel" viewBox="-50 -42 100 72" aria-hidden="true">
  {[1,-1].map(s=><g key={s} transform={'scale('+s+' 1)'}>{leaves.map(([x,y,a])=><path key={a} d="M0 0C5-4 12-4 17 0 12 4 5 4 0 0Z" transform={'translate('+x+' '+y+') rotate('+a+')'}/>)}</g>)}</svg>;
const Gem=({rank})=><span className={'rz-rank rz-rank-'+rank} role="img" aria-label={'Rank '+rank}>{rank}</span>;
const Face=({row,faces})=>{const src=row.hidden?'':photoSrc(row.photo)||faces[row.name];return <span className="rz-rank-face">{src&&<img src={src} alt=""/>}</span>};
const Name=({row,seal})=>row.hidden?<em>Caçador reservado</em>:<><a href={root+'/perfil'+(row.me?'':'/'+encodeURIComponent(row.name))}>{row.name}</a>{seal(row.name)}</>;
const shownNames=rows=>rows.filter(r=>!r.hidden).map(r=>r.name);

// Chamada da página inicial: os três primeiros de cada lista. Sem conta ou sem resposta, ficam só os títulos.
export function RankingHome({id}){
  const [tops,set]=useState({});
  useEffect(()=>{
    if(!id)return;
    let active=true;
    for(const b of boards)board(b.id).then(d=>active&&set(t=>({...t,[b.id]:d.rows.slice(0,3)}))).catch(()=>{});
    return ()=>{active=false};
  },[id]);
  const seal=useSeals(shownNames(Object.values(tops).flat()));
  return <section className="rz-rank-home" aria-labelledby="rz-rank-home"><header><h2 id="rz-rank-home">Ranking de caçadores</h2><a href={root+'/ranking'}>Ver os 100 primeiros →</a></header>
    <div>{boards.map(b=><a key={b.id} href={root+'/ranking/'+b.id}><h3>{b.tab}</h3><p>{b.brief}</p>
      {tops[b.id]&&(tops[b.id].length?<ol>{tops[b.id].map(r=><li key={r.pos}><b>{r.pos}º</b><span>{r.hidden?'Caçador reservado':<>{r.name}{seal(r.name)}</>}</span><em>{b.id==='geral'?'Nível '+r.level:number(r.value)+' '+b.short}</em></li>)}</ol>:<p>O primeiro lugar está livre.</p>)}</a>)}</div></section>
}

export default function Ranking({id,made,part,onSign,onPlay}){
  const period=boards.some(b=>b.id===part)?part:'geral';
  const [prize,award]=useState(null);
  useEffect(()=>{
    if(!id)return;
    let active=true;
    honors().then(h=>active&&award(h)).catch(()=>{});
    return ()=>{active=false};
  },[id]);
  const [data,set]=useState(null),[error,tell]=useState(''),[all,open]=useState(false),[faces,portray]=useState({});
  const info=boards.find(b=>b.id===period);
  useEffect(()=>{
    if(!id)return;
    let active=true;
    set(null);tell('');open(false);
    board(period).then(d=>active&&set(d)).catch(e=>active&&tell(e.message));
    return ()=>{active=false};
  },[id,period]);
  const rows=data?.rows??[],rest=rows.slice(3,all?100:10),me=data?.me;
  const seal=useSeals(shownNames(rows));
  // Só desenha o rosto de quem está na tela e não escolheu um retrato. Dez por vez, para não travar a página.
  const wanted=[...rows.slice(0,3),...rest,...(me?[me]:[])].filter((r,i,list)=>!r.hidden&&!photoSrc(r.photo)&&!faces[r.name]&&list.findIndex(x=>x.name===r.name)===i).slice(0,10);
  const heads=wanted.map(headOf);
  const line=me&&<section className="rz-rank-me" aria-label="Sua posição"><div>
    <b>{number(me.pos)}º</b><Face row={me} faces={faces}/><p><strong>Você</strong><span>{gap(me,info.short)}</span></p><Gem rank={me.rank}/><em>{number(me.value)} {info.short}</em></div></section>;
  return <div className="rz-ranking">
    <div className="rz-rank-head"><div><h2>{info.title}</h2><p>{info.note}</p></div>
      <div><div className="rz-rank-tabs" role="group" aria-label="Período">{boards.map(b=><button key={b.id} type="button" aria-pressed={b.id===period} onClick={()=>{location.hash=root+'/ranking/'+b.id}}>{b.tab}</button>)}</div>
        {data?.ends&&<small>{remaining(data.ends)}</small>}</div></div>
    {!id?<section className="rz-rank-empty"><p>Entre com a sua conta para ver o ranking.</p><button className="rz-gold" onClick={onSign}>Entrar</button></section>
    :error?<p role="alert">{error}</p>:!data?<p role="status">Carregando ranking…</p>:<>
      {data.held&&<p className="rz-rank-held" role="status">Sua pontuação está em revisão e volta ao ranking depois da conferência. Seu progresso no jogo continua igual.</p>}
      {!rows.length?<section className="rz-rank-empty"><p>{period==='geral'?'Ninguém entrou no ranking ainda.':'Ninguém pontuou ainda. O primeiro lugar está livre.'}</p>{made&&<button className="rz-gold" onClick={onPlay}>Jogar</button>}</section>:<>
        <ol className="rz-podium">{rows.slice(0,3).map(r=><li key={r.pos} className={'rz-place-'+r.pos}>
          <div><Face row={r} faces={faces}/><Laurel/></div>
          <section><b>{r.pos}º</b><strong><Name row={r} seal={seal}/></strong><p><Gem rank={r.rank}/>Nível {r.level}</p><p><em>{number(r.value)}</em> {info.short}</p></section></li>)}</ol>
        {info.prize&&<p className="rz-rank-prize">{info.prize}</p>}
        {line}
        {rest.length>0&&<div className="rz-rank-list"><table><thead><tr><th scope="col">Lugar</th><th scope="col">Caçador</th><th scope="col">Rank</th><th scope="col">Nível</th><th scope="col">{info.unit}</th></tr></thead>
          <tbody>{rest.map(r=><tr key={r.pos} className={r.me?'rz-rank-mine':undefined}><td>{r.pos}º</td><th scope="row"><div><Face row={r} faces={faces}/><Name row={r} seal={seal}/></div></th><td><Gem rank={r.rank}/></td><td>{r.level}</td><td>{number(r.value)}</td></tr>)}</tbody></table></div>}
        {!all&&rows.length>10&&<p className="rz-rank-more"><button type="button" onClick={()=>open(true)}>Ver até o {rows.length}º</button></p>}
      </>}
      {prize?.medals?.length>0&&<section className="rz-rank-medals"><h3>Suas medalhas do mês</h3><ul>{prize.medals.map(m=><li key={m.month}><span className={'rz-place-'+m.pos}><Laurel/><b>{m.pos}º</b></span>{month(m.month)}</li>)}</ul></section>}
      {period!=='geral'&&<section className="rz-rank-score"><h3>Como pontuar</h3><dl>{scoring.map(([what,n])=><div key={what}><dt>{what}</dt><dd>{n}</dd></div>)}</dl>
        <p>Portais abaixo do seu Rank valem metade a cada Rank de diferença. Contam até 10 missões e 10 contratos por dia. Os dias seguem o horário de Brasília, e a semana começa na segunda-feira.</p></section>}
      {heads.length>0&&<div className="rz-rank-engine" aria-hidden="true"><GameFrame id={id} avatar={heads[0]} preview heads={heads} onHeads={(list,asked)=>portray(f=>({...f,...Object.fromEntries(asked.map((h,i)=>[h.name,list[i]]))}))}/></div>}
    </>}
  </div>
}
