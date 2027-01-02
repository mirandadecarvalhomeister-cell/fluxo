import {supabase} from '../../lib/supabase';

// Capas do perfil. As regras de liberação são as de rank_zero_covers, no Supabase.
export const covers=[
  {id:'vale',name:'Vale do Eclipse',how:'Livre'},
  {id:'campos',name:'Campos do Vale',how:'Livre'},
  {id:'portal',name:'Portal aberto',how:'Medalha Primeiro portal'},
  {id:'gruta',name:'Gruta do Quartzo',how:'Medalha Nível 10'},
  {id:'nevoa',name:'Floresta da Névoa',how:'Medalha Rank B'},
  {id:'ceu',name:'Céu do portal',how:'Qualquer pacote de apoiador'}
];
export const coverSrc=id=>'/rank-zero/capas/'+(covers.some(c=>c.id===id)?id:'vale')+'.webp';

// Imagens de perfil: o rosto do caçador, os retratos das conversas e as criaturas do jogo.
// A lista que o servidor aceita é rank_zero_photos.
export const photos=[
  ['eu','Meu caçador'],
  ['ren','Ren (ele)'],
  ['ren-f','Ren (ela)'],
  ['kael','Kael'],
  ['lia','Lia'],
  ['iris','Íris'],
  ['caio','Caio'],
  ['dante','Dante'],
  ['yara','Yara'],
  ['raizen','Raizen'],
  ['raul','Raul'],
  ['amelia','Amélia'],
  ['bento','Bento'],
  ['celina','Celina'],
  ['elian','Elian'],
  ['gael','Gael'],
  ['ivo','Ivo'],
  ['levi','Levi'],
  ['maira','Maíra'],
  ['nara','Nara'],
  ['nilo','Nilo'],
  ['nina','Nina'],
  ['olavo','Olavo'],
  ['otavio','Otávio'],
  ['rui','Rui'],
  ['sora','Sora'],
  ['tomas','Tomás'],
  ['goblin','Goblin'],
  ['lobo','Lobo'],
  ['lycan','Lycan'],
  ['urso','Urso Glacial'],
  ['elfo','Ilyr'],
  ['aranha','Aranha'],
  ['minotauro','Minotauro'],
  ['demonio','Demônio'],
  ['cavaleiro','Vael Torren'],
  ['xama','Uzhal'],
  ['colonia','Zyrak'],
  ['dragao','Auvrion']
];
export const photoSrc=id=>id!=='eu'&&photos.some(p=>p[0]===id)?'/rank-zero/retratos/'+id+'.webp':'';

const roles={Lutador:['Guerreiro','Guerreira'],Predador:['Predador','Predadora'],Mago:['Mago','Maga'],Atirador:['Atirador','Atiradora']};
export const roleName=(role,body)=>roles[role]?.[body==='f'?1:0]||(body==='f'?'Caçadora':'Caçador');
export const rankName=rank=>rank?'Rank '+rank:'Sem Rank';
export function played(days){
  if(days==null)return '';
  return days<=0?'hoje':days===1?'ontem':'há '+days+' dias';
}
// Uma linha curta para as listas. Perfil fechado mostra só o nome.
export function summary(card){
  if(card.private)return 'Perfil fechado';
  const last=played(card.days);
  return [rankName(card.rank),'Nível '+card.level,last&&'jogou '+last].filter(Boolean).join(' · ');
}
// Quanto falta para cada medalha, com os números que o servidor confirmou.
export function progress(id,feats){
  const deed={muralha:'fugas',chefe:'chefeS'}[id];
  if(deed)return feats?.kills?.[deed]??0;
  const key={vale:'vale',iris:'iris',missoes:'quests'}[id]||(/^portal/.test(id)?'portals':/^amigo/.test(id)?'friends':/^nivel/.test(id)?'level':'');
  return key?feats?.[key]??0:null;
}

export async function social(op,payload={}){
  if(!supabase)throw Error('Perfil e amigos funcionam com uma conta do Fluxo conectada.');
  const {data,error}=await supabase.rpc('rank_zero_social',{op,payload});
  if(!error)return data;
  const told=error.message?.split('RZ_SOCIAL:')[1];
  if(told)throw Error(told);
  if(error.code==='PGRST202')throw Error('Perfil e amigos chegam em breve.');
  throw Error('Não foi possível falar com o Fluxo. Tente de novo.');
}
