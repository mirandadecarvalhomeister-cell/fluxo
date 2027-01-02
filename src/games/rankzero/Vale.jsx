import React,{useState,useEffect} from 'react'
import {supabase} from '../../lib/supabase'
import {cuts,planCut,plans} from './profile'
const root='#jogos/rank-zero'
const chapters=[
  [
    "I",
    "O primeiro portal",
    "Na gravação mais antiga que existe de um portal, um homem atravessa a rua com dois sacos de pão. Ele para no meio da faixa, olha para cima e deixa um deles cair. A câmera leva alguns segundos para acompanhar o olhar dele.",
    "Entre dois prédios, um círculo de luz recorta o céu da cidade. Do outro lado, uma floresta se estende até onde a vista alcança. E, entre os troncos, alguma coisa enorme se abaixa para olhar de volta.",
    "Isso foi há décadas. Já vi essa gravação tantas vezes que sei o instante exato em que o homem solta o pão."
  ],
  [
    "II",
    "O outro lado",
    "Nas semanas seguintes, surgiram portais no pátio de uma escola, na encosta de uma montanha e no túnel de uma linha de metrô. Uma equipe de resgate atravessou um deles à procura de dois operários. Voltou com os dois e com neve até os joelhos. Era pleno verão.",
    "Cada passagem dava acesso a uma dimensão diferente. Havia cidades em ruínas sob desertos de pedra, cavernas cheias de cristais e florestas onde os galhos mais baixos ficavam acima dos prédios da capital. Esses territórios ganharam o nome de masmorras.",
    "Aprendemos a medir a energia de um portal depois que ele se abria. Até hoje, ninguém descobriu como prever onde surgirá o próximo."
  ],
  [
    "III",
    "A batalha da estação",
    "A primeira expedição à masmorra da estação encontrou uma tribo de goblins. A patrulha recuou depois de perder contato com a retaguarda. Horas mais tarde, os goblins saíram pelo túnel em ondas. Os arqueiros avançavam pelas passarelas enquanto os guerreiros desciam para as plataformas.",
    "Os soldados conseguiram manter a saída leste aberta para os civis. Então veio o gigante. As balas arrancavam lascas da couraça, mas ele continuava avançando. Quando derrubou a última coluna, uma mulher de uniforme azul segurou a viga que ia esmagar a escada.",
    "Ela era a encarregada da limpeza do turno da noite. Ficou ali até que a última criança saísse."
  ],
  [
    "IV",
    "Os primeiros Caçadores",
    "Outras histórias começaram a chegar. Um enfermeiro atravessou a plataforma tão depressa que só apareceu em dois quadros da filmagem. Uma estudante lançou fogo das mãos quando os goblins cercaram seu irmão. A mudança recebeu o nome de Despertar.",
    "Dias depois, alguns desses Despertos voltaram à estação com os sobreviventes da patrulha. Enquanto uma equipe atraía o gigante para longe do túnel, outra cruzou o portal e alcançou o chefe que comandava as ondas. Quando o chefe caiu, a passagem começou a se fechar.",
    "Foi ali que surgiu a profissão que eu escolheria muito antes de saber se tinha algum talento para ela. Caçador."
  ],
  [
    "V",
    "Seis letras",
    "Vieram as associações, as guildas e as equipes de contenção. As cidades ganharam sirenes próprias para os portais. Os Caçadores ganharam uma classificação. A mesma escala que mede o perigo de uma masmorra passou a indicar a capacidade de quem se aventura nela.",
    "E e D eram as letras mais comuns nas listas de expedição. Os de Rank C já assumiam operações perigosas. Os de B e A eram disputados pelas grandes guildas. E, quando alguém chegava ao Rank S, até no Vale do Eclipse as aulas paravam para assistir à transmissão.",
    "Na última página do meu caderno, eu treinava uma assinatura para o dia em que os repórteres viessem falar comigo."
  ],
  [
    "VI",
    "Antes do café",
    "Eu queria ser forte. Queria entrar numa masmorra que ninguém tivesse conseguido vencer e voltar com uma história que o mundo inteiro repetiria. Queria, sobretudo, ouvir meu nome naquela transmissão.",
    "Por enquanto, o único lugar em que meu nome aparecia era na lista de presença da arena. Eu corria até as muralhas, treinava até as mãos arderem e, à noite, copiava do bestiário os hábitos dos monstros. Sabia distinguir a pegada de um orc da de um goblin em solo molhado. Ainda não tinha despertado.",
    "Naquela manhã, acordei fazendo as contas de quantas voltas conseguiria dar antes do café. Minha mãe, Lia, tinha outro plano.",
    "— Kael passou aqui cedo. Disse que precisava da sua ajuda."
  ],
  [
    "VII",
    "Um favor para Kael",
    "Kael precisava de um couro de urso. Eu conhecia a clareira, o alcance das patas e o intervalo entre dois golpes. Descobri depressa que, no desenho do meu caderno, o urso parecia bem menor.",
    "Voltei com o couro, os braços doloridos e dinheiro para comprar minha primeira arma na loja do Caio. Na arena, Otávio me fez repetir o mesmo exercício até eu parar de olhar para as minhas mãos.",
    "Foi quando percebi que conseguia acompanhar cada movimento dele. Senti um calor subir pelos braços. A ponta da arma de treino ainda vinha na minha direção e eu já sabia onde ela ia parar.",
    "Pela primeira vez na vida, consegui aparar o golpe de Otávio."
  ],
  [
    "VIII",
    "O dia do Despertar",
    "— De novo — pediu Otávio.",
    "Dessa vez ele sorriu antes de atacar. Eu conhecia aquele sorriso. Era o mesmo que ele dava quando alguém na arena acabava de despertar.",
    "Durante anos, imaginei qual seria a minha afinidade. A força e o vigor de um Guerreiro com a espada longa? A precisão de um Predador com as adagas? Talvez a magia canalizada por um Mago através do cajado ou do grimório. Ou a percepção de um Atirador, capaz de encontrar uma abertura entre dois escudos.",
    "O treino e a arma que eu havia escolhido já davam pistas. Agora eu podia sentir a diferença. Quando me apresentei a Raizen, em Operações, ele registrou meu primeiro rank.",
    "E.",
    "Guardei o papel com tanto cuidado que parecia um autógrafo de Rank S."
  ],
  [
    "IX",
    "A primeira expedição",
    "Raizen reservou para mim um portal nos Campos do Vale. Entregou-me algumas poções e dinheiro para uma picareta. Eu esperava um discurso sobre coragem. Ele queria um cristal de mana inteiro, sem uma trinca sequer.",
    "Lá dentro, ouvi passos atrás da pedra que eu estava minerando. Eram vários. Um grupo de monstros avançou pela frente enquanto outro me cortava o caminho de volta. Por um instante, pensei em correr para a saída. Lembrei da patrulha da estação e do que podia acontecer se o chefe continuasse vivo.",
    "Recuei até uma passagem estreita, onde só cabia um inimigo de cada vez. Foi assim que abri caminho até o chefe. Quando finalmente o derrotei, mal tive tempo de guardar a picareta e atravessar de volta."
  ],
  [
    "X",
    "Uma jornada além dos limites",
    "Naquela noite, Raizen me mostrou para onde iam os cristais que recolhíamos. Um a um, os postes do Vale se acenderam. Sob o primeiro deles, minha mãe conversava com Kael.",
    "Ainda quero chegar ao Rank S. Quero descobrir o que existe nas dimensões que nem os melhores Caçadores conseguiram explorar. E continuo treinando a assinatura, embora agora tenha um pouco de vergonha de admitir.",
    "Amanhã vou procurar Íris no Bosque da Névoa. Há outros postos de campo, novos portais e muito a aprender antes da próxima promoção.",
    "Hoje, antes de dormir, voltei à gravação da estação. Pela primeira vez reparei que, depois de soltar a viga, a mulher de uniforme azul se sentou no último degrau. A criança que ela tinha salvado voltou para segurar a mão dela.",
    "Queria saber o nome daquela mulher."
  ]
]
export function Story(){
 return <section className="rz-story">
   <small>RANK ZERO　✦　AWAKENING</small>
   <h2>Uma jornada além dos limites</h2>
   {chapters.map(([n,title,...paragraphs])=><div key={n}>
     <i aria-hidden="true">{n}</i>
     <div><h3>{title}</h3>{paragraphs.map((p,i)=><p key={i}>{p}</p>)}</div>
   </div>)}
   <blockquote>Todo grande caçador começou um dia como alguém que ainda não havia despertado.</blockquote>
   <a href={root}>← Voltar ao Vale do Eclipse</a>
 </section>
}
export function Crest(){
 return <svg width="44" height="50" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2 44 21 24 46 4 21Z" fill="#0a2433" stroke="#f3bb69" strokeWidth="3"/><path d="M24 6 40 21 24 41 8 21Z" fill="#176475"/><path d="M24 6V41L8 21Z" fill="#269caa"/><path d="M24 7 27 18 40 21 27 25 24 40 21 25 8 21 21 18Z" fill="#90ffed"/><path d="M24 7V22L8 21 21 18ZM24 22 40 21 27 25 24 40Z" fill="#f9ffff"/><path d="M4 21 24 2 44 21" fill="none" stroke="#ffe3a2" strokeWidth="2"/></svg>
}
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const day=d=>new Date(d).toLocaleDateString('pt-BR')
async function ask(action,tier){
 const {data,error}=await supabase.functions.invoke('rank-zero-apoio',{body:{action,tier}})
 if(!error)return data
 throw Error((await error.context?.json?.().catch(()=>null))?.error||'Não foi possível falar com o servidor. Tente de novo.')
}
function useSupport(onActive){
 const [plan,set]=useState(null),[busy,lock]=useState(false),[notice,tell]=useState('')
 useEffect(()=>{
  if(!supabase)return
  let active=true,timer
  const paid=new URLSearchParams(location.search).get('apoio')==='ok'
  // O pagamento é confirmado pelo Stripe alguns segundos depois da volta.
  const read=async left=>{
   const next=await ask('status').catch(()=>null)
   if(!active)return
   if(next)set(next)
   if(next?.supporter)onActive((await supabase.rpc('rank_zero_medal')).data||1)
   if(!paid)return
   if(next?.status==='active'&&next.supporter){tell('Assinatura confirmada. Obrigado por apoiar o jogo!');history.replaceState(null,'',location.pathname+location.hash)}
   else if(left){tell('Confirmando o pagamento…');timer=setTimeout(read,2500,left-1)}
   else tell('O pagamento ainda está em processamento. A moldura aparece aqui assim que ele for confirmado.')
  }
  read(8)
  return ()=>{active=false;clearTimeout(timer)}
 },[])
 async function go(action,tier){
  lock(true);tell('')
  try{location.assign((await ask(action,tier)).url)}catch(e){tell(e.message)}finally{lock(false)}
 }
 return {plan,busy,notice,go}
}
const medals=[
 {name:plans[0],grade:'Simples',amount:1990,metal:'#e9ab7b',stone:'#913e28'},
 {name:plans[1],grade:'Média',amount:2990,metal:'#e3eaf5',stone:'#4f6180'},
 {name:plans[2],grade:'Rara',amount:4990,metal:'#ffd579',stone:'#922146'}
]
// A arte usa as mesmas coordenadas da medalha do jogo (medal, em avatar-hooks.mjs).
// Tons do metal: claro, luz, meio, sombra e fundo. Depois, esmalte e as três faces da joia.
const tones=[
 ['#fff0dc','#f4b27f','#c67745','#87431f','#50220f','#9c452c','#effffb','#7bfae5','#26978e'],
 ['#ffffff','#dde7f5','#a3b1c8','#63718c','#39445c','#50699a','#effffb','#7bfae5','#26978e'],
 ['#fffbe2','#ffdc78','#e0a136','#965c15','#593008','#a3264f','#ffffff','#fff0a4','#dd9a31']
]
const wing=[['M9 -7L31 -18L26 -3L12 7Z',3],['M9 -7L31 -18L23 -8L11 -1Z',1],['M14 -5.5L25 -11L20 -4.5L14 -1Z',5]]
const feather=[['M11 1L30 -4L24 9L12 15Z',3],['M11 1L30 -4L22 3L12 8Z',2]]
const hex='M0 -22L20 -11L20 9L0 25L-20 9L-20 -11Z',gem='M0 -28L6 -22L0 -16L-6 -22Z'
const field='M0 -16L14.5 -8L14.5 6.5L0 18L-14.5 6.5L-14.5 -8Z'
const core=[['M-20 -11L0 -22L0 -16L-14.5 -8Z',0],['M0 -22L20 -11L14.5 -8L0 -16Z',1],['M20 -11L20 9L14.5 6.5L14.5 -8Z',3],
 ['M20 9L0 25L0 18L14.5 6.5Z',4],['M0 25L-20 9L-14.5 6.5L0 18Z',2],['M-20 9L-20 -11L-14.5 -8L-14.5 6.5Z',1]]
const jewel=[[gem,7],['M0 -28L0 -22L-6 -22Z',6],['M6 -22L0 -16L0 -22Z',8]]
function Medal({tier,level}){
 const tone=tones[tier-1],id='rz-medal-'+tier
 const paint=list=>list.map(([d,i])=><path key={d} d={d} fill={tone[i]}/>)
 const feathers=tier===3?[...feather,...wing]:tier===2?wing:[]
 const outline=feathers.filter(([d])=>d===wing[0][0]||d===feather[0][0])
 const sides=[1,-1]
 const reflect=(area,opacity)=><g clipPath={'url(#'+id+'-'+area+')'} opacity={opacity}><g className="rz-medal-light"><rect x="-10" y="-40" width="20" height="80" transform="rotate(24)" fill={'url(#'+id+'-light)'}/></g></g>
 return <svg className="rz-medal" viewBox="-36 -32 72 62" width="112" aria-hidden="true" strokeLinejoin="round" style={{'--wait':(tier-1)*.35+'s'}}>
 <defs>
  <linearGradient id={id+'-field'} x1="0" y1="0" x2="0" y2="1"><stop stopColor={tone[5]}/><stop offset=".75" stopColor="#0b1622"/></linearGradient>
  <linearGradient id={id+'-light'}><stop stopColor="#fff" stopOpacity="0"/><stop offset=".42" stopColor="#fff" stopOpacity=".88"/><stop offset=".58" stopColor="#fff" stopOpacity=".88"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
  <clipPath id={id+'-shape'}><path d={hex}/><path d={gem}/>{sides.map(side=>outline.map(([d])=><path key={side+d} d={d} transform={'scale('+side+' 1)'}/>))}</clipPath>
  <clipPath id={id+'-enamel'}><path d={field}/></clipPath>
 </defs>
 {sides.map(side=><g key={side} transform={'scale('+side+' 1)'}>{paint(feathers)}</g>)}
 {paint(core)}
 {paint(jewel)}
 {reflect('shape')}
 <path d={field} fill={'url(#'+id+'-field)'} stroke={tone[4]} strokeWidth="1.3"/>
 <path d="M-14.5 -8L0 -16L14.5 -8L-14.5 4Z" fill="#fff" opacity=".11"/>
 {reflect('enamel',.35)}
 <text x="0" y="6.5" textAnchor="middle" fill="#fff6d9" stroke="#0b1622" strokeWidth="2.4" paintOrder="stroke" fontSize="17" fontWeight="bold">{level}</text>
 <g transform="translate(14 -15)"><path className="rz-medal-glint" d="M0 -8L1.5 -1.5L8 0L1.5 1.5L0 8L-1.5 1.5L-8 0L-1.5 -1.5Z" fill="#fff"/></g>
 </svg>
}
export function Support({profile,signed,onSign,onActive,level=1}){
 const {plan,busy,notice,go}=useSupport(onActive)
 const current=['active','past_due','unpaid','trialing','paused'].includes(plan?.status)
 const owned=profile?.supportTier||(profile?.supporter||plan?.supporter?1:0)
 return <section className="rz-patron">
 <small>APOIO AO DESENVOLVIMENTO</small><h2>Apoiador de Rank Zero</h2>
 <p>A medalha substitui o círculo de nível e acompanha seu nome no Vale. O adorno é permanente e o apoio é exclusivamente visual.</p>
 <div className="rz-medals">{medals.map(({name,grade,amount,metal,stone},i)=>{
   const tier=i+1
   const available=plan?.plans?.some(p=>p.tier===tier&&p.amount===amount)??(tier===1&&plan?.available&&plan.amount===1990)
   return <article key={name} style={{'--metal':metal,'--stone':stone}}>
    <small>MEDALHA {grade.toUpperCase()}</small>
    <h3>{name}</h3>
    <div className="rz-insignia" title="Prévia do adorno"><Medal tier={tier} level={level}/><span>{profile?.avatar?.name||'Ren'}</span></div>
    <b>{money(amount)} <em>/ mês</em></b>
    <p>Medalha de nível e nome personalizado</p>
    <div className="rz-locks"><small>{tier===1?'1 CABELO EXCLUSIVO':tier+' CABELOS EXCLUSIVOS'} POR CORPO</small>
     {['m','f'].map(body=><ul key={body} aria-label={body==='m'?'Masculino':'Feminino'}>{Array.from({length:tier},(_,n)=>{const cut=planCut(body,n+1);return <li key={cut}><img src={'/rank-zero/cortes/'+body+cut+'.webp'} alt="" width="84" height="84" loading="lazy"/>{cuts[body][cut]}</li>})}</ul>)}</div>
    <div className="rz-locks rz-summer"><small>SKIN CLIMA DE VERÃO NOS DOIS CORPOS</small>
     <ul>{['m','f'].map(body=><li key={body}><img src={'/rank-zero/cortes/verao-'+body+'.webp'} alt="" width="120" height="180" loading="lazy"/>{body==='m'?'Masculino':'Feminino'}</li>)}</ul></div>
    {current?<strong>{owned===tier?'Sua medalha':'Prévia'}</strong>:available?<button disabled={busy} onClick={()=>signed?go('checkout',tier):onSign()}>{busy?'Abrindo…':signed?'Assinar '+name:'Entrar para assinar'}</button>:<strong>Em breve</strong>}
   </article>
 })}</div>
 <p>Assinatura com cobrança mensal. Cancele quando quiser. Assim que o pagamento é confirmado, os cabelos aparecem em Aparências e a skin Clima de Verão chega pelo correio do jogo, só para quem assina. Eles não são vendidos na loja do Caio. Eles continuam seus depois do cancelamento. Os benefícios seguem o maior plano pago e não se acumulam a cada mês.</p>
 {owned>0&&<strong>Medalha {medals[owned-1]?.name} desbloqueada</strong>}
 {plan?.test&&<p>Modo de teste · Nenhum valor real será cobrado.</p>}
 {current&&<p>{['past_due','unpaid'].includes(plan.status)?'Atualize sua forma de pagamento.':plan.ending?'Cancelada. Válida até '+day(plan.until):'Próxima cobrança em '+day(plan.until)}</p>}
 {plan?.manage&&plan.status&&<button onClick={()=>go('portal')} disabled={busy}>{current?'Gerenciar ou cancelar':'Ver cobranças'}</button>}
 {notice&&<p role="status">{notice}</p>}
 </section>
}

export function Landing({start,disabled,resume,ranking}){
 return <>
 <section className="rz-horizon"><div>
 <small><i/> RPG DE AÇÃO　 /　 BETA</small>
 <h1>Rank Zero</h1><div className="rz-sub">Awakening</div>
 <p>Você sonha em chegar ao Rank S. Por enquanto, ainda espera pelo Despertar. Sua jornada começa no Vale do Eclipse.</p>
 <div className="rz-cta"><button onClick={start} disabled={disabled}><span>▶</span> {resume?'Continuar':'Jogar agora'}</button><a href={root+'/historias'}>Ler a história　→</a></div>
 <div className="rz-platform">No navegador　 ·　 Teclado e mouse</div>
 </div></section>
 <section className="rz-trails">{[
 ['historias','01','O Despertar','Como surgiram os primeiros Caçadores.','ren'],
 ['bestiario','02','Bestiário','Criaturas dos portais de E a S.','kael'],
 ['apoio','03','Apoiador de Rank Zero','Conheça as três medalhas de apoio.','lia']
 ].map(([page,n,title,text,pic])=><a key={page} href={root+'/'+page}><img src={'/rank-zero/'+pic+'.webp'} alt=""/><small>✦　{n}</small><h3>{title}</h3><p>{text}</p></a>)}</section>
 {ranking}
 <details className="rz-controls"><summary>Como jogar</summary><p>Use WASD para andar, o mouse para atacar, E para interagir e M para abrir o mapa. Seu progresso acompanha a conta do Fluxo. Procure Caio na vila para comprar equipamentos e mudar sua aparência.</p></details></>
}
