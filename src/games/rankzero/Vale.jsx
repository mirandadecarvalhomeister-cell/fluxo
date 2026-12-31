import React from 'react'
const root='#jogos/rank-zero'
const chapters=[
 ['I','A água que subiu','A primeira pessoa a ver um portal foi a menina que levava água aos guardas do Vale do Eclipse. Ao chegar à ponte, viu o rio subir em fios finos até um círculo de luz suspenso no ar. Do outro lado, entre os pinheiros de uma floresta que ninguém conhecia, nevava em pleno verão.'],
 ['II','A noite das três portas','Durante seis dias, a patrulha vigiou o círculo. Na sétima noite ele se partiu. Lobos de presas de aço saltaram sobre as barricadas e uma chuva de flechas goblins apagou as tochas. Dos três portões da vila, só o sul ainda abria. Por ele saíram as famílias, enquanto os guardas seguravam a ponte. Foi a primeira Ruptura.'],
 ['III','O Despertar','Uma aprendiz de ferreiro ficou para trás. Quando o último escudo cedeu, ela ergueu as mãos e a água do rio se fechou sobre os lobos numa muralha de gelo. Naquela mesma noite, um mensageiro ouviu cada flecha antes de ela partir. Chamaram de Despertar o instante em que a energia dos portais respondia a alguém. Ninguém sabia provocá-lo.'],
 ['IV','Do outro lado','Ao amanhecer, os primeiros despertos cruzaram a fenda. Sob as árvores havia uma masmorra e, no fundo dela, um chefe goblin que mandava novas tropas à ponte. A aprendiz congelou as cordas dos arcos. O mensageiro abriu caminho para a guarda. Quando o chefe caiu, a fenda começou a fechar. Os sobreviventes correram de volta ao Vale seguindo o som do sino.'],
 ['V','Rank Zero','Vieram outros portais. Os caçadores aprenderam a medir o perigo de E a S, mas ainda não sabem por que o rio correu para o céu. Anos depois, em uma casa do Vale, Lia abre a porta do quarto. Kael passou cedo. Precisa de ajuda para conseguir um couro de urso. É assim que começa a sua história.']
]
export function Story(){
 return <section className="rz-story"><small>ARQUIVO DO VALE &nbsp; / &nbsp; CRÔNICA 01</small><h2>Antes do primeiro caçador</h2>
 {chapters.map(([n,title,text])=><div key={n}><i>{n}</i><div><h3>{title}</h3><p>{text}</p></div></div>)}</section>
}
export function Crest(){
 return <svg width="44" height="50" viewBox="0 0 44 50" fill="none" aria-hidden="true"><path d="M22 2 42 22 22 48 2 22Z M13 11 4 9 10 22 22 38 34 22 40 9 31 11" stroke="#e3b971" strokeWidth="1.7"/><path d="m22 6 3 13 10 3-10 3-3 14-3-14-10-3 10-3Z" fill="#8bf3dd"/></svg>
}
export function Support({profile}){
 return <section className="rz-support"><div><small>APOIO AO DESENVOLVIMENTO</small><h2>Apoiador de Rank Zero</h2>
 <p>Ajude a construir os próximos capítulos do jogo e receba uma moldura permanente para o seu nome, com uma estrela dourada e luz turquesa.</p>
 <p>O apoio é opcional e exclusivamente visual. Não altera atributos, XP ou recompensas.</p>
 {profile?.supporter?<strong>Adorno ativo na sua conta</strong>:<>
 <div className="rz-offer"><small>VALOR PROMOCIONAL</small><b>R$ 19,90</b><span>Após a promoção, <b>R$ 49,90</b></span></div>
 <p className="rz-wait">Em breve. Ainda não estamos recebendo contribuições.</p></>}</div>
 <figure><Crest/><span>✦　{profile?.avatar?.name||'Ren'}　✦</span><figcaption>Apoiador de Rank Zero</figcaption></figure></section>
}
export function Landing({start,disabled,resume}){
 return <>
 <section className="rz-horizon"><div>
 <small><i/> RPG DE AÇÃO　 /　 BETA</small>
 <h1>Rank Zero</h1><div className="rz-sub">Awakening</div>
 <p>Os portais voltaram a se abrir. Cruze as muralhas do Vale do Eclipse e descubra o que desperta em você.</p>
 <div className="rz-cta"><button onClick={start} disabled={disabled}><span>▶</span> {resume?'Continuar':'Jogar agora'}</button><a href={root+'/historias'}>Ler a história　→</a></div>
 <div className="rz-platform">No navegador　 ·　 Teclado e mouse</div>
 </div></section>
 <section className="rz-trails">{[
 ['historias','01','O Despertar','O dia em que o rio subiu ao céu.','ren'],
 ['bestiario','02','Bestiário','Criaturas dos portais de E a S.','kael'],
 ['apoio','03','Apoiador de Rank Zero','Conheça o adorno e o valor promocional.','lia']
 ].map(([page,n,title,text,pic])=><a key={page} href={root+'/'+page}><img src={'/rank-zero/'+pic+'.webp'} alt=""/><small>✦　{n}</small><h3>{title}</h3><p>{text}</p></a>)}</section>
 <details className="rz-controls"><summary>Como jogar</summary><p>Use WASD para andar, o mouse para atacar, E para interagir e M para abrir o mapa. Seu progresso acompanha a conta do Fluxo. Procure Caio na vila para comprar equipamentos e mudar sua aparência.</p></details></>
}
