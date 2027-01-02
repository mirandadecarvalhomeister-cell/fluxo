import {progressClient} from './sync';
import {supabase} from '../../lib/supabase';

// A conta guarda a posição do corte. Corte novo entra no fim, sem mudar os antigos.
export const cuts = {
  m:['Mechas','Lateral','Cortina','Penteado','Repartido','Selvagem','Trançado','Dreads','Leão','Aurora','Corte baixo','Raspado','Moicano','Careca','Mecha colorida','Rabo de samurai','Juba'],
  f:['Longo','Franja','Ondulado','Chanel','Rabo de cavalo','Luna','Ametista','Solar','Jade','Cometa','Careca','Rubi e cristal','Coque vinho','Felina']
};
export const prices={'hair:5':250,'hair:6':500,'hair:7':900,'hair:8':80,'hair:9':120,'skin:sombrio':200};
// Leão (masculino 8) saiu da loja porque repete a Juba, do pacote Ouro. O mesmo item continua à venda
// como Jade no corpo feminino. Quem já usa Leão continua com ele.
const retired=(body,style)=>body==='m'&&style===8;
export const sold=body=>Object.keys(prices).filter(k=>!retired(body,Number(k.slice(5))));
// Óculos de lente transparente, livres para todos. A conta guarda a posição.
export const glasses=['Sem óculos','Redondo grande','Redondo pequeno','Quadrado'];
// Cortes livres na ordem em que a criação mostra, seis em cada corpo. Cortina, Penteado e Repartido
// saíram da lista e continuam só para quem já usa.
const free={m:[0,10,11,12,1,13],f:[0,1,2,3,4,10]};
// Pacotes de apoiador. Os três últimos cortes de cada corpo são exclusivos e somam:
// Bronze libera o primeiro, Prata dois e Ouro os três.
export const plans=['Bronze','Prata','Ouro'];
const patron={m:14,f:11};
export const planCut=(body,tier)=>patron[body]+tier-1;
export const planOf=(body,style)=>Math.max(0,style-patron[body]+1);
export const wearable=(body,style,owned,tier=0)=>planOf(body,style)<=tier&&(!prices['hair:'+style]||owned.includes('hair:'+style));
export function choices(body,owned,saved,tier=0){
  const list=[...free[body],...cuts[body].keys()].filter((i,n,all)=>all.indexOf(i)===n&&(free[body].includes(i)||owned.includes('hair:'+i)&&!retired(body,i)));
  for(let n=1;n<=tier;n++)list.push(planCut(body,n));
  if(saved?.body===body&&cuts[body][saved.style]&&wearable(body,saved.style,owned,tier)&&!list.includes(saved.style))list.push(saved.style);
  return list;
}
// Com um corte comprado ou de apoiador em uso, a conta guarda em start o livre de antes, que
// continua na mochila. O servidor repete a regra em rank_zero_account.
const unlocked=(body,style)=>planOf(body,style)>0||!!prices['hair:'+style];
export function withStart({start,...next},old){
  if(!unlocked(next.body,next.style))return next;
  return {...next,start:old?.body!==next.body?0:old.start??(unlocked(old.body,old.style)?0:old.style)};
}
// Ao trocar de corpo, o corte de mesmo nome acompanha. Os da loja valem nos dois
// corpos com a mesma posição, e os de apoiador pelo pacote. Os outros voltam para o primeiro da lista.
export function swap(style,from,to,offered){
  const plan=planOf(from,style),same=plan?planCut(to,plan):cuts[to].indexOf(cuts[from][style]),next=same<0&&style<10?style:same;
  return offered.includes(next)?next:0;
}
// Cada skin é um item só: vestida, cobre o personagem inteiro. Óculos, cabelo e armadura ficam guardados por baixo.
export const skins={verao:'Clima de Verão',sombrio:'Caçador das Sombras'};
export const hasSkin=(outfit,owned)=>owned.includes('skin:'+outfit);
export const rare=id=>['hair:8','hair:9','skin:sombrio'].includes(id);
export const base={name:'',body:'m',skin:'#ffccaa',hair:'#e4e8f7',eyes:'#8553b5',style:0,outfit:'none',glasses:0};
export const journey='rank-zero:journey:v1';
const key=id=>'fluxo.rz.v1.'+id;
export function local(id){
  const state=JSON.parse(localStorage.getItem(key(id))||'{"storage":{},"owned":[]}');
  if(!state?.storage||!Array.isArray(state.owned))throw Error('Progresso local ilegível. Preserve a cópia antes de continuar.');
  return state;
}
export function commit(id,value){localStorage.setItem(key(id),JSON.stringify(value))}
export function badgeLevel(state){
  try{return JSON.parse(state.storage[journey])?.level||1}catch{return 1}
}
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
    if(action==='save')p.avatar=withStart(payload,p.avatar);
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

export async function expandVault(id,kind,level){
  if(!id||!['gold','items'].includes(kind)||!Number.isSafeInteger(level)||level<1)throw Error('Expansão inválida');
  if(supabase){
    const {data,error}=await supabase.rpc('rank_zero_expand_vault',{kind,stage:level});
    if(error)throw error;
    return data;
  }
  const s=local(id),p=s.demo,prefix='vault:'+kind+':';
  if(!p||p.crystal<50||p.owned.filter(v=>v.startsWith(prefix)).length!==level-1)throw Error('Compra indisponível');
  p.crystal-=50;p.owned.push(prefix+level);
  commit(id,s);
  return {owned:p.owned,crystal:p.crystal};
}

// Correio. No servidor cada presente é resgatado uma vez; a demonstração repete a regra neste navegador.
export async function mailbox(id,op='list',payload={}){
  if(!id)throw Error('Entre no Fluxo para continuar.');
  if(supabase){
    const {data,error}=await supabase.rpc('rank_zero_mail',{op,payload});
    if(error)throw error;
    return data;
  }
  if(op==='buy')await account(id,'buy',payload);
  const s=local(id),p=s.demo||{avatar:null,crystal:320,owned:[]},mail=s.mail||[];
  if(op==='buy'){
    p.owned=p.owned.filter(k=>k!==payload.item);
    mail.unshift({id:crypto.randomUUID(),title:'Sua compra chegou',body:'Obrigado pela compra! Resgate para guardar na sua conta.',
      items:[{id:payload.item,n:1}],sent:new Date().toISOString(),read:false,claimed:false});
  }
  for(const m of mail){
    if(op==='read'&&m.id===payload.id)m.read=true;
    if(op!=='claim'||m.claimed||!m.items.length||payload.id&&m.id!==payload.id)continue;
    m.read=m.claimed=true;
    for(const i of m.items){
      if(i.id==='crystal')p.crystal+=i.n;
      else if(/^(skin|hair):/.test(i.id)&&!p.owned.includes(i.id))p.owned.push(i.id);
    }
  }
  if(op!=='list')commit(id,{...s,demo:p,mail});
  return {mail,crystal:p.crystal,owned:p.owned};
}
// Itens de conta que ainda esperam o resgate.
export const waiting=mail=>mail.filter(m=>!m.claimed).flatMap(m=>m.items.map(i=>i.id)).filter(k=>/^(skin|hair):/.test(k));
