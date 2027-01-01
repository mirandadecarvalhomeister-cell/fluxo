import React,{useState,useEffect} from 'react'
import {supabase} from '../../lib/supabase'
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
 return <svg width="44" height="50" viewBox="0 0 44 50" fill="none" aria-hidden="true"><path d="M22 2 42 22 22 48 2 22Z M13 11 4 9 10 22 22 38 34 22 40 9 31 11" stroke="#e3b971" strokeWidth="1.7"/><path d="m22 6 3 13 10 3-10 3-3 14-3-14-10-3 10-3Z" fill="#8bf3dd"/></svg>
}
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const day=d=>new Date(d).toLocaleDateString('pt-BR')
async function ask(action){
 const {data,error}=await supabase.functions.invoke('rank-zero-apoio',{body:{action}})
 if(!error)return data
 throw Error((await error.context?.json?.().catch(()=>null))?.error||'Não foi possível falar com o servidor. Tente de novo.')
}
function useSupport(onActive,signed){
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
   if(next?.supporter)onActive()
   if(!paid)return
   if(!signed){tell('Entre na sua conta para ver a assinatura.');return}
   if(next?.status==='active'&&next.supporter){tell('Assinatura confirmada. Obrigado por apoiar o jogo!');history.replaceState(null,'',location.pathname+location.hash)}
   else if(left){tell('Confirmando o pagamento…');timer=setTimeout(read,2500,left-1)}
   else tell('O pagamento ainda está em processamento. A moldura aparece aqui assim que ele for confirmado.')
  }
  read(8)
  return ()=>{active=false;clearTimeout(timer)}
 },[])
 async function go(action){
  lock(true);tell('')
  try{location.assign((await ask(action)).url)}catch(e){tell(e.message)}finally{lock(false)}
 }
 return {plan,busy,notice,go}
}
export function Support({profile,signed,onSign,onActive}){
 const {plan,busy,notice,go}=useSupport(onActive,signed)
 const amount=plan?.amount??1990,promo=amount<4990
 const current=['active','past_due','unpaid','trialing','paused'].includes(plan?.status)
 return <section className="rz-support"><div><small>APOIO AO DESENVOLVIMENTO</small><h2>Apoiador de Rank Zero</h2>
 <p>Ajude a construir os próximos capítulos do jogo e receba uma moldura permanente para o seu nome, com uma estrela dourada e luz turquesa.</p>
 <p>O apoio é opcional e exclusivamente visual. Não altera atributos, XP ou recompensas.</p>
 <div className="rz-offer">
  <small>ASSINATURA MENSAL{promo&&' · PROMOÇÃO'}</small>
  <b>{money(amount)} <em>/ mês</em></b>
  <span>A cobrança será mensal. Você poderá cancelar quando quiser.</span>
  {promo&&<span>Quem assina agora continua em {money(amount)} enquanto mantiver a assinatura. Após a promoção, novas assinaturas custam <b>R$ 49,90 por mês</b>.</span>}
 </div>
 {(profile?.supporter||plan?.supporter)&&<strong>Adorno ativo na sua conta</strong>}
 {plan?.test&&<p className="rz-wait">Modo de teste: nenhum valor real é cobrado.</p>}
 {current&&<p className="rz-wait">{plan.status==='past_due'||plan.status==='unpaid'?'O último pagamento não foi concluído. Atualize a forma de pagamento.':plan.ending?`Assinatura cancelada. Vale até ${day(plan.until)}.`:`Assinatura ativa. Próxima cobrança em ${day(plan.until)}.`}</p>}
 {plan?.available&&!current&&<button className="rz-gold" disabled={busy} onClick={()=>signed?go('checkout'):onSign()}>{busy?'Abrindo…':signed?`Assinar por ${money(amount)} por mês`:'Entrar para assinar'}</button>}
 {plan?.manage&&plan.status&&<button disabled={busy} onClick={()=>go('portal')}>{current?'Gerenciar ou cancelar':'Ver cobranças'}</button>}
 {!plan?.available&&!current&&!profile?.supporter&&<p className="rz-wait">Assinaturas em breve. Nenhuma cobrança será feita agora.</p>}
 {notice&&<p className="rz-wait" role="status">{notice}</p>}</div>
 <figure><Crest/><span>✦　{profile?.avatar?.name||'Ren'}　✦</span><figcaption>Apoiador de Rank Zero</figcaption></figure></section>
}
export function Landing({start,disabled,resume}){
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
 ['apoio','03','Apoiador de Rank Zero','Conheça o adorno e o valor promocional.','lia']
 ].map(([page,n,title,text,pic])=><a key={page} href={root+'/'+page}><img src={'/rank-zero/'+pic+'.webp'} alt=""/><small>✦　{n}</small><h3>{title}</h3><p>{text}</p></a>)}</section>
 <details className="rz-controls"><summary>Como jogar</summary><p>Use WASD para andar, o mouse para atacar, E para interagir e M para abrir o mapa. Seu progresso acompanha a conta do Fluxo. Procure Caio na vila para comprar equipamentos e mudar sua aparência.</p></details></>
}
