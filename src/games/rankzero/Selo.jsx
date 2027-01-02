import React,{useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import './selo.css';

// Mesmas coordenadas e cores de seal, em avatar-hooks.mjs do jogo. Mude os dois juntos.
const faces=[['M0 -21L18.19 -10.5L12.12 -7L0 -14Z','#d9b8ff'],['M18.19 -10.5L18.19 10.5L12.12 7L12.12 -7Z','#8a4ae6'],['M18.19 10.5L0 21L0 14L12.12 7Z','#4a1f9e'],
  ['M0 21L-18.19 10.5L-12.12 7L0 14Z','#6a2fd0'],['M-18.19 10.5L-18.19 -10.5L-12.12 -7L-12.12 7Z','#a872ff'],['M-18.19 -10.5L0 -21L0 -14L-12.12 -7Z','#f1e4ff']];
export function Selo({live}){
  const label='Criador de conteúdo'+(live?', ao vivo agora':'');
  return <span className="rz-seal" role="img" aria-label={label} title={label}>
    <svg viewBox="-22 -24 44 48" aria-hidden="true">
      <path d="M0 -21L18.19 -10.5V10.5L0 21L-18.19 10.5V-10.5Z" fill="#131522" stroke="#131522" strokeWidth="5" strokeLinejoin="round"/>
      {faces.map(([d,fill])=><path key={fill} d={d} fill={fill} stroke={fill} strokeWidth=".3"/>)}
      <path d="M0 -14L12.12 -7V7L0 14L-12.12 7V-7Z" fill="#5f2bbd" stroke="#2a0d66" strokeWidth="1.1"/>
      <path d="M0 -14L12.12 -7V-3.5L-12.12 4.5V-7Z" fill="#fff" opacity=".15"/>
      <path d="M-4.4 -7L7.8 0L-4.4 7Z" fill="#fff" stroke="#2a0d66" strokeWidth="4" strokeLinejoin="round"/>
      <path d="M-4.4 -7L7.8 0L-4.4 7Z" fill="#fff" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round"/>
    </svg>{live&&<i/>}</span>
}

// Selos dos nomes que estão na tela: {nome: aoVivo}. Sem resposta, a lista aparece sem selo.
export function useSeals(names){
  const [seals,set]=useState({}),key=[...new Set(names)].join('\n');
  useEffect(()=>{
    if(!supabase||!key)return;
    let active=true;
    const read=()=>supabase.rpc('rank_zero_seals',{names:key.split('\n')}).then(({data})=>active&&data&&set(data));
    read();
    const timer=setInterval(()=>document.hidden||read(),60000);
    return ()=>{active=false;clearInterval(timer)};
  },[key]);
  return name=>Object.hasOwn(seals,name)&&<Selo live={seals[name]}/>;
}

// Renova o aviso a cada minuto com o jogo aberto e apaga ao sair. Se a aba fechar, ele vence em três minutos.
export function useLive(on){
  useEffect(()=>{
    if(!on||!supabase)return;
    const say=go=>supabase.rpc('rank_zero_live',{go}).then(()=>{},()=>{});
    let last=say(true);
    const timer=setInterval(()=>{last=say(true)},60000);
    return ()=>{clearInterval(timer);last.then(()=>say(false))};
  },[on]);
}
export const isCreator=()=>supabase?supabase.rpc('rank_zero_live').then(r=>r.data===true,()=>false):Promise.resolve(false);

export function LiveSwitch({on,onChange}){
  return <section className="rz-live"><Selo live={on}/><div><b>Você é criador de conteúdo</b>
    <p>{on?'Ao entrar no jogo, a bolinha verde pulsa ao lado do seu nome. Ela apaga quando você sair.':'Vai transmitir? Ligue antes de jogar. Vale para Twitch, YouTube, TikTok e Fluxo.'}</p></div>
    <button type="button" aria-pressed={on} onClick={()=>onChange(!on)}>Estou ao vivo</button></section>
}
