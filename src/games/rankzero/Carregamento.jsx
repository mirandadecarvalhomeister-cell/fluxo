import React,{useEffect,useState} from 'react';
import './carregamento.css';

/* global __RANK_ZERO_BYTES__ */
export const art='/rank-zero/carregamento.webp';

// Lê o pacote aos poucos e informa a fração recebida, de 0 a 1.
export async function readGame(response,onPart){
  if(!response.ok)throw Error('game');
  if(!response.body)return response.text();
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let text='',size=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)return text+decoder.decode();
    size+=value.length;
    text+=decoder.decode(value,{stream:true});
    onPart(Math.min(1,size/__RANK_ZERO_BYTES__));
  }
}

const tips=[
  'Use WASD para andar, o mouse para atacar e E para interagir.',
  'Aperte M para abrir o mapa do vale e ver onde está cada missão.',
  'Saiu do portal sem derrotar o chefe? Os monstros fogem em ondas para o vale.',
  'Quem cai em combate perde o ouro e as poções, mas fica com os equipamentos.',
  'Cada bando de lobos tem um alfa. Descubra qual é antes de atacar.',
  'Os bichos acompanham você durante o bote. Esquive na hora certa.',
  'Procure Caio na vila para mudar a aparência do seu caçador.',
  'Ninguém escolhe quando o Despertar acontece.'
];
// Cada fagulha: posição, tamanho, duração e atraso.
const embers=Array.from({length:18},(_,i)=>({
  left:(i*37+11)%100+'%',
  '--size':2+i*7%4+'px',
  '--drift':(i%2?-1:1)*(20+i*13%70)+'px',
  animationDuration:7+i*5%8+'s',
  animationDelay:-(i*29%15)+'s'
}));

export default function Loading({at,say,error,leaving,onExit}){
  const [tip,next]=useState(()=>Math.floor(Math.random()*tips.length));
  const [painted,paint]=useState(false);
  useEffect(()=>{
    const timer=setInterval(()=>next(n=>(n+1)%tips.length),6000);
    return ()=>clearInterval(timer);
  },[]);
  return <div className={'rz-loading'+(leaving?' leaving':'')}>
    <img className="rz-loading-back" src={art} alt="" aria-hidden="true"/>
    <div className={'rz-loading-art'+(painted?' on':'')} aria-hidden="true">
      <img src={art} alt="" ref={img=>{if(img?.complete&&img.naturalWidth)paint(true)}} onLoad={()=>paint(true)}/>
      <i className="portal"/><i className="staff"/>
    </div>
    <div className="rz-loading-embers" aria-hidden="true">{embers.map((style,i)=><i key={i} style={style}/>)}</div>
    <div className="rz-loading-shade" aria-hidden="true"/>
    <div className="rz-loading-title">
      <h1>Rank Zero</h1>
      <div className="rz-sub">Awakening</div>
    </div>
    <div className="rz-loading-foot">
      {error?<div className="rz-loading-error" role="alert"><p>{error}</p></div>:<>
        <div className="rz-loading-tip" key={tip}><b>Dica</b><span>{tips[tip]}</span></div>
        <div className="rz-loading-line"><span role="status">{say}</span><strong aria-hidden="true">{Math.round(at)}<small>%</small></strong></div>
        <div className="rz-loading-bar" role="progressbar" aria-label="Carregando Rank Zero" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(at)}>
          <i style={{transform:'scaleX('+at/100+')'}}/>
          <ol aria-hidden="true">{[...'EDCBAS'].map((rank,i)=><li key={rank} className={at>=i*20?'on':''}><em/>{rank}</li>)}</ol>
        </div></>}
    </div>
    <button type="button" className="rz-loading-exit" onClick={onExit}>{error?'Voltar ao Fluxo':'← Voltar'}</button>
  </div>
}
