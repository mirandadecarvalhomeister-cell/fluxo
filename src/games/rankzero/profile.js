import {progressClient} from './sync';
import {supabase} from '../../lib/supabase';

export const cuts = {
  m:['Mechas','Lateral','Cortina','Penteado','Repartido','Selvagem','Trançado','Dreads','Leão','Aurora'],
  f:['Longo','Franja','Ondulado','Chanel','Rabo de cavalo','Luna','Ametista','Solar','Jade','Cometa']
};
export const prices={'hair:5':250,'hair:6':500,'hair:7':900,'hair:8':80,'hair:9':120,'skin:sombrio':200};
export const rare=id=>['hair:8','hair:9','skin:sombrio'].includes(id);
export const base={name:'',body:'m',skin:'#ffccaa',hair:'#b3a1cd',eyes:'#8553b5',style:0,outfit:'none'};
export const journey='rank-zero:journey:v1';
const key=id=>'fluxo.rz.v1.'+id;
export function local(id){
  const state=JSON.parse(localStorage.getItem(key(id))||'{"storage":{},"owned":[]}');
  if(!state?.storage||!Array.isArray(state.owned))throw Error('Progresso local ilegível. Preserve a cópia antes de continuar.');
  return state;
}
export function commit(id,value){localStorage.setItem(key(id),JSON.stringify(value))}
export function gold(state){
  try{return JSON.parse(state.storage[journey])?.gold||0}catch{return 0}
}
export async function payGold(id,item){
  if(cloud)return cloud.buy(id,item);
  const state=local(id),price=prices[item];
  if(!price||rare(item)||state.owned.includes(item))throw Error('Item indisponível.');
  if(gold(state)<price)throw Error('Ouro insuficiente.');
  for(const k of [journey,journey+':backup']){
    if(!state.storage[k])continue;
    const save=JSON.parse(state.storage[k]);
    save.gold=Math.max(0,save.gold-price);
    state.storage[k]=JSON.stringify(save);
  }
  state.owned.push(item);
  commit(id,state);
}
export async function account(id,action='read',payload={}){
  if(!id)throw Error('Entre no Fluxo para continuar.');
  if(!supabase){
    const state=local(id);
    const p=state.demo||{avatar:null,crystal:320,owned:[]};
    if(action==='save')p.avatar=payload;
    if(action==='buy'){
      const {item}=payload;
      if(!rare(item)||p.owned.includes(item)||p.crystal<prices[item])throw Error('Compra indisponível.');
      p.crystal-=prices[item];p.owned.push(item);
    }
    if(action!=='read')commit(id,{...state,demo:p});
    return p;
  }
  const {data,error}=await supabase.rpc('rank_zero_account',{op:action,payload});
  if(error)throw Error(error.code==='23505'?'Nome de jogador em uso.':'Não foi possível acessar o perfil do Rank Zero. Tente novamente.');
  return data;
}

export function withJourney(id,task){
  if(!navigator.locks)return task();
  return navigator.locks.request(key(id),{ifAvailable:true},lock=>{
    if(!lock)throw Error('Feche a partida aberta na outra aba para continuar.');
    return task();
  });
}

export const cloud=supabase?progressClient({rpc:async(name,args)=>{
  const {data,error}=await supabase.rpc(name,args);
  return {data,error};
},local,commit}):null;
