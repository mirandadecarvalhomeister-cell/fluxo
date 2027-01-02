import {supabase} from '../../lib/supabase';

// Regras de contagem: rank_zero_validate (pontos) e rank_zero_board (ordem), no Supabase.
export const boards=[
  {id:'geral',brief:'Maior nível e mais experiência.',tab:'Geral',title:'Os 100 maiores caçadores',note:'Ordem por nível. A experiência total desempata.',unit:'XP total',short:'XP'},
  {id:'semana',brief:'Pontos de caçada. Recomeça toda segunda.',tab:'Semanal',title:'Melhores da semana',note:'Pontos de caçada: portais do seu Rank e missões valem o mesmo para todos.',unit:'Pontos da semana',short:'pontos',
    prize:'Todos começam do zero na segunda-feira.'},
  {id:'mes',brief:'Pontos de caçada desde o dia 1. Vale medalha.',tab:'Mensal',title:'Melhores do mês',note:'Soma dos pontos de caçada desde o dia 1.',unit:'Pontos do mês',short:'pontos',
    prize:'Os três primeiros ganham a medalha do mês, guardada nesta página.'}
];
export const scoring=[['Portal vencido','100'],['Fuga do portal contida','60'],['Missão','30'],['Contrato de caça','5']];
export const number=n=>Number(n).toLocaleString('pt-BR');
const plural=(n,one,many)=>n+' '+(n===1?one:many);
export function remaining(ends,now=Date.now()){
  const hours=Math.max(0,Math.floor((new Date(ends)-now)/36e5)),days=Math.floor(hours/24);
  if(!hours)return 'Termina em menos de uma hora';
  return 'Termina em '+(days?plural(days,'dia','dias')+(days<3&&hours%24?' e '+plural(hours%24,'hora','horas'):''):plural(hours,'hora','horas'));
}
// O que falta para subir uma posição. Com a mesma pontuação, quem chegou primeiro fica na frente.
export function gap(me,short){
  if(me.pos===1)return 'Você está em primeiro';
  return 'Falta'+(me.need===1?'':'m')+' '+number(me.need)+' '+(me.need===1&&short==='pontos'?'ponto':short)+' para a posição '+(me.pos-1);
}
export const month=key=>new Date(key+'-15T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});

async function ask(name,args){
  if(!supabase)throw Error('O ranking funciona com uma conta do Fluxo conectada.');
  const {data,error}=await supabase.rpc(name,args);
  if(!error)return data;
  if(error.code==='PGRST202')throw Error('O ranking chega em breve.');
  throw Error('Não foi possível carregar o ranking. Tente de novo.');
}
export const board=period=>ask('rank_zero_board',{period});
export const honors=()=>ask('rank_zero_honors');
