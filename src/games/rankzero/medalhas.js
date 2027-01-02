// Arte das medalhas de conquista. Cada família tem uma forma: roseta (missões), escudo
// com troféu (portais), hexágono (amizade), moeda com fita (nível), octógono (Rank) e
// estandarte (feitos). As medalhas de apoiador são outras e ficam em Vale.jsx.
const ink='#1d1420';
const P={
 azul:['#a9dcff','#58a6ee','#2f6cc0','#1f3f86'],carmim:['#ff9aa0','#e0394f','#a51c3b','#5f0f2b'],
 ouro:['#fff2a8','#fcc42e','#d98a12','#8a4b08'],jade:['#a8f7dc','#35c39c','#16806f','#0b4a48'],
 violeta:['#dcb8ff','#9a5cf0','#5f2dc0','#351678'],rosa:['#ffb3e6','#e04ac0','#a11f8d','#5a0f57'],
 magenta:['#ffa6c4','#e23a77','#a41a54','#5e0c33'],bronze:['#ffd9ae','#d98f4e','#9c5526','#56280f'],
 prata:['#ffffff','#b9cdea','#7088b3','#3b4a70'],noite:['#a8b6e6','#4f62ad','#2c3877','#171d47']
};
const n=v=>Math.round(v*10)/10;
const polar=(r,a)=>[n(r*Math.cos(a)),n(r*Math.sin(a))];
const ring=(sides,r,turn=0)=>'M'+Array.from({length:sides},(_,i)=>polar(r,turn+i*2*Math.PI/sides).join(' ')).join('L')+'Z';
const line=`stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const star=(x,y,r,fill,stroke='')=>`<path d="M${Array.from({length:10},(_,i)=>{const [a,b]=polar(i%2?r*.5:r,i*Math.PI/5-Math.PI/2);return n(a+x)+' '+n(b+y)}).join('L')}Z" fill="${fill}" stroke-linejoin="round" ${stroke}/>`;
const text=(t,y,size,fill,edge)=>`<text x="0" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${size}" fill="${fill}" stroke="${edge}" stroke-width="3.4" stroke-linejoin="round" paint-order="stroke">${t}</text>`;
const shine=(d,w=3)=>`<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity=".75"/>`;

function rosette(c,tail,icon){
 const lobes=14,r=31;
 let edge='M'+polar(r,0).join(' ');
 for(let i=1;i<=lobes;i++)edge+='A7.6 7.6 0 0 1 '+polar(r,i*2*Math.PI/lobes).join(' ');
 const leg=s=>`<g transform="scale(${s} 1)"><path d="M4 16 24 12 33 43 21 39 13 47Z" fill="${tail[1]}" ${line}/><path d="M4 16 13 14 20 39.500 13 47Z" fill="${tail[2]}"/></g>`;
 return `<g transform="translate(0 -6)">${leg(-1)}${leg(1)}<path d="${edge}Z" fill="${c[1]}" ${line}/><circle r="28" fill="${c[0]}" opacity=".55"/><circle r="24" fill="${c[2]}" stroke="${c[3]}" stroke-width="2"/><path d="M-24 0A24 24 0 0 1 24 0C12-8-12-8-24 0Z" fill="${c[1]}" opacity=".65"/>${icon(c)}${shine('M-29-13A32 32 0 0 1-15-28')}</g>`;
}
function hexagon(c,icon){
 const h=r=>ring(6,r,Math.PI/6);
 return `<path d="${h(42)}" fill="${c[1]}" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/><path d="${h(42)}" fill="${c[1]}" stroke="${c[1]}" stroke-width="2" stroke-linejoin="round"/><path d="M-36.4 21 0 42 36.400 21 36.400 0 27 15.600 0 31-27 15.600-36.400 0Z" fill="${c[2]}"/><path d="${h(31.5)}" fill="${c[2]}" stroke="${c[3]}" stroke-width="2.4" stroke-linejoin="round"/><path d="M-27.300-15.800 0-31.500 27.300-15.800V-2L-27.300 12Z" fill="${c[1]}" opacity=".45"/>${icon(c)}${shine('M-32-14V-18L-16-27.500')}`;
}
function shield(c,wings,icon){
 const body='M-30-31H30L34-4C32 13 16 27 0 37-16 27-32 13-34-4Z';
 const wing=s=>`<g transform="scale(${s} 1)">${wings>1?`<path d="M26-28H49L45-16 47-4 40 6 27 10Z" fill="${P.ouro[0]}" ${line}/><path d="M30-15H45.500M30-3H46" stroke="${P.ouro[2]}" stroke-width="4"/>`:`<path d="M27-24H42V2L29 9Z" fill="${c[2]}" ${line}/><path d="M29-22H40V-15H29Z" fill="${c[0]}"/>`}</g>`;
 return `${wings?wing(-1)+wing(1):''}<path d="${body}" fill="${c[1]}" ${line}/><path d="M-34-4C-32 13-16 27 0 37 16 27 32 13 34-4L27-5C25 8 13 20 0 28-13 20-25 8-27-5Z" fill="${c[2]}"/><path d="M-24-24H24L27-4C25 9 13 20 0 28-13 20-25 9-27-4Z" fill="${c[2]}" stroke="${c[3]}" stroke-width="2"/><path d="M-24-24H24L-26 2-27-4Z" fill="${c[1]}" opacity=".5"/>${icon(c)}${shine('M-27-28H-14')}`;
}
function coin(c,tail,icon){
 return `<g transform="translate(0 -9)"><path d="M-19 14H19V54L0 42-19 54Z" fill="${tail[1]}" ${line}/><path d="M-19 20H19V33C8 37-8 37-19 33Z" fill="${tail[3]}" opacity=".55"/><circle r="35" fill="${c[1]}" ${line}/><path d="M-33.500 0A33.500 33.500 0 0 0 33.500 0 34 27 0 0 1-33.500 0Z" fill="${c[2]}"/><circle r="26" fill="${c[1]}" stroke="${c[2]}" stroke-width="3"/><path d="M-20-16A26 26 0 0 1 8-24.700L-24.700 8A26 26 0 0 1-20-16Z" fill="${c[0]}" opacity=".8"/>${icon(c)}${shine('M-29-9A30.500 30.500 0 0 1-12-28')}</g>`;
}
function octagon(c,icon){
 const metal=['#ffe9b8','#f1c67c','#b97f3c','#7d4b22','#6a3c1c','#9a6430','#dca75c','#fff3d2'];
 const at=(r,i)=>polar(r,Math.PI/8+(i-2)*Math.PI/4).join(' ');
 const turn=Math.PI/8;
 return `<path d="${ring(8,42,turn)}" fill="${ink}" ${line}/>${metal.map((m,i)=>`<path d="M${at(42,i-1)}L${at(42,i)}L${at(32,i)}L${at(32,i-1)}Z" fill="${m}"/>`).join('')}<path d="${ring(8,32,turn)}" fill="${c[2]}" stroke="${c[3]}" stroke-width="2"/><path d="M-29.500-12.200-12.200-29.500H12.200L-29.500 12.200Z" fill="${c[1]}"/>${icon(c)}`;
}
function banner(c,icon){
 return `<path d="M-29-32H29V24L14 33 0 43-14 33-29 24Z" fill="${c[1]}" ${line}/><path d="M0-30H27.500V23L13 32 0 41Z" fill="${c[2]}" opacity=".75"/><path d="M-22-25H22V19L0 33-22 19Z" fill="none" stroke="${P.ouro[1]}" stroke-width="2.400"/>${icon(c)}<path d="M-38-37H38V-28H-38Z" fill="${P.ouro[1]}" ${line}/><path d="M-36.500-31.500H36.500" stroke="${P.ouro[2]}" stroke-width="3"/><circle cx="-39" cy="-32.500" r="6" fill="${P.ouro[0]}" ${line}/><circle cx="39" cy="-32.500" r="6" fill="${P.ouro[0]}" ${line}/>`;
}

const cream='#fff6d8';
const draw=(d,x=0,y=0,k=1)=>c=>`<g transform="translate(${x} ${y}) scale(${k})" fill="${cream}" stroke="${c[3]}" stroke-width="${n(2.6/k)}" stroke-linejoin="round" paint-order="stroke">${d}</g>`;
const paw='<ellipse cx="0" cy="7" rx="9" ry="7"/><ellipse cx="-11.500" cy="-1" rx="3.500" ry="4.700"/><ellipse cx="-4.500" cy="-8" rx="3.500" ry="5"/><ellipse cx="4.500" cy="-8" rx="3.500" ry="5"/><ellipse cx="11.500" cy="-1" rx="3.500" ry="4.700"/>';
const house='<path d="M0-15 16-1H11V13H4V4H-4V13H-11V-1H-16Z"/>';
const eye='<path d="M-17 0C-9-11 9-11 17 0 9 11-9 11-17 0Z"/><circle r="5.500" fill="#16806f" stroke="none"/><circle cx="-1.800" cy="-2" r="1.700" stroke="none"/>';
const scroll='<path d="M-11-13H11V13H-11Z"/><path d="M-15-17H15V-10H-15ZM-15 10H15V17H-15Z"/><path d="M-6-4H6M-6 3H3" fill="none" stroke="#8a4b08" stroke-width="2.400"/>';
const head='<path d="M-14 15C-15 2-9-2 0-2S15 2 14 15Z"/><circle cy="-9" r="8"/>';
const people=count=>c=>{
 const dark=c[3],one=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})" fill="${dark}" stroke="${c[1]}" stroke-width="2.500">${head}</g>`;
 const set={1:one(0,8,.95),2:one(-10,8,.78)+one(10,8,.78),3:one(-14,7,.66)+one(14,7,.66)+one(0,9,.84)}[count];
 return star(0,-19,7,c[0],`stroke="${dark}" stroke-width="1.500"`)+set;
};
const cup=(label,dy=0)=>c=>`<g transform="translate(0 ${dy})"><path d="M-12-15H-19C-19-4-15 0-9 1M12-15H19C19-4 15 0 9 1" fill="none" stroke="${c[3]}" stroke-width="7"/><path d="M-12-15H-19C-19-4-15 0-9 1M12-15H19C19-4 15 0 9 1" fill="none" stroke="${P.ouro[0]}" stroke-width="3"/><path d="M-13-19H13C13-4 10 4 3 7V13H9V19H-9V13H-3V7C-10 4-13-4-13-19Z" fill="${P.ouro[0]}" stroke="${c[3]}" stroke-width="2.600" stroke-linejoin="round"/><path d="M3-17.500H11.500C11.500-4 9 3 3 5.500Z" fill="${P.ouro[1]}"/>${label?`<text x="0" y="-4" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${String(label).length>1?13:16}" fill="${P.ouro[3]}">${label}</text>`:''}</g>`;
const rank=t=>c=>text(t,13,37,cream,c[3]);
const level=t=>c=>star(0,1,25,c[0],`stroke="${c[2]}" stroke-width="2.500"`)+`<text x="0" y="8" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="18" fill="${c[3]}">${t}</text>`;
const spark='<path d="M0-20 4.500-4.500 20 0 4.500 4.500 0 20-4.500 4.500-20 0-4.500-4.500Z"/>';
const wall='<path d="M-16-14H-9V-9H-3.500V-14H3.500V-9H9V-14H16V15H5V6A5 5 0 0 0-5 6V15H-16Z"/>';
const crown='<path d="M-17 11-19-9-8-1 0-15 8-1 19-9 17 11Z"/><path d="M-16 16H16" stroke-width="5" stroke="#fff6d8"/>';

// A ordem da lista é a ordem da tela.
export const medals=[
 {id:'kael',name:'Favor para Kael',how:'Entregue o couro de urso a Kael.',art:()=>rosette(P.azul,P.noite,draw(paw))},
 {id:'vale',name:'Amigo do Vale',how:'Ajude Celina, Olavo, Rui, Maíra, Gael e Elian.',goal:6,art:()=>rosette(P.carmim,P.azul,draw(house))},
 {id:'iris',name:'Olhos da Íris',how:'Conclua as quatro missões da Íris.',goal:4,art:()=>rosette(P.jade,P.violeta,draw(eye,0,0,1.05))},
 {id:'missoes',name:'Mural completo',how:'Conclua 25 missões.',goal:25,art:()=>rosette(P.ouro,P.carmim,draw(scroll))},
 {id:'portal1',name:'Primeiro portal',how:'Vença o chefe do seu primeiro portal.',goal:1,art:()=>shield(P.jade,0,cup(1))},
 {id:'portal10',name:'Dez portais',how:'Vença 10 portais.',goal:10,art:()=>shield(P.azul,1,cup(10))},
 {id:'portal50',name:'Cinquenta portais',how:'Vença 50 portais.',goal:50,art:()=>shield(P.carmim,2,cup(50))},
 {id:'amigo1',name:'Primeira amizade',how:'Tenha um amigo no Rank Zero.',goal:1,art:()=>hexagon(P.rosa,people(1))},
 {id:'amigo5',name:'Bem acompanhado',how:'Tenha 5 amigos.',goal:5,art:()=>hexagon(P.magenta,people(2))},
 {id:'amigo20',name:'Vale inteiro',how:'Tenha 20 amigos.',goal:20,art:()=>hexagon(P.violeta,people(3))},
 {id:'nivel10',name:'Nível 10',how:'Alcance o nível 10.',goal:10,art:()=>coin(P.bronze,P.carmim,level(10))},
 {id:'nivel25',name:'Nível 25',how:'Alcance o nível 25.',goal:25,art:()=>coin(P.prata,P.azul,level(25))},
 {id:'nivel50',name:'Nível 50',how:'Alcance o nível 50.',goal:50,art:()=>coin(P.ouro,P.violeta,level(50))},
 {id:'despertar',name:'O Despertar',how:'Desperte e receba sua classe.',art:()=>octagon(P.violeta,draw(spark))},
 {id:'rankC',name:'Rank C',how:'Seja promovido ao Rank C.',art:()=>octagon(P.jade,rank('C'))},
 {id:'rankB',name:'Rank B',how:'Seja promovido ao Rank B.',art:()=>octagon(P.azul,rank('B'))},
 {id:'rankA',name:'Rank A',how:'Seja promovido ao Rank A.',art:()=>octagon(P.magenta,rank('A'))},
 {id:'rankS',name:'Rank S',how:'Seja promovido ao Rank S.',art:()=>octagon(P.ouro,rank('S'))},
 {id:'muralha',name:'Guardião da vila',how:'Contenha 10 fugas de portal.',goal:10,art:()=>banner(P.jade,draw(wall,0,0))},
 {id:'chefe',name:'Além dos limites',how:'Vença o chefe de um portal de Rank S.',goal:1,art:()=>banner(P.carmim,draw(crown,0,0))}
];

// Medalhas de caça: uma por bicho, que sobe de bronze para prata e ouro. As metas valem as de
// rank_zero_hunt_goals, no Supabase. As imagens ficam em public/rank-zero/caca.
export const hunts=[
 {id:'javali',name:'Javali',where:'Vale',goals:[10,50,200]},
 {id:'lobo',name:'Lobo',where:'Vale e portais E e D',goals:[10,50,200]},
 {id:'urso',name:'Urso',where:'Vale e portais B',goals:[10,50,200]},
 {id:'aguia',name:'Águia',where:'Vale',goals:[10,50,200]},
 {id:'serpente',name:'Serpente',where:'Vale e portais C',goals:[10,50,200]},
 {id:'morcego',name:'Morcego',where:'Grutas',goals:[10,50,200]},
 {id:'caranguejo',name:'Caranguejo',where:'Praia',goals:[10,50,200]},
 {id:'goblin',name:'Goblin',where:'Portais E e D',goals:[10,50,200]},
 {id:'besouro',name:'Besouro',where:'Portais E',goals:[5,25,100]},
 {id:'lycan',name:'Lycan',where:'Portais D',goals:[5,25,100]},
 {id:'briga',name:'Briga',where:'Portais D',goals:[5,25,100]},
 {id:'mutante',name:'Mutante',where:'Portais D',goals:[5,25,100]},
 {id:'golem',name:'Golem',where:'Portais D, C, B e A',goals:[5,25,100]},
 {id:'troll',name:'Troll',where:'Portais C e B',goals:[5,25,100]},
 {id:'ogro',name:'Ogro',where:'Portais C',goals:[5,25,100]},
 {id:'aranha',name:'Aranha',where:'Portais C',goals:[5,25,100]},
 {id:'razan',name:'Razan',where:'Portais C',goals:[5,25,100]},
 {id:'orc',name:'Orc',where:'Portais C e B',goals:[5,25,100]},
 {id:'lobisomem',name:'Lobisomem',where:'Portais C',goals:[5,25,100]},
 {id:'elfo',name:'Elfo',where:'Portais B',goals:[5,25,100]},
 {id:'minotauro',name:'Minotauro',where:'Portais B e A',goals:[5,25,100]},
 {id:'demonio',name:'Demônio',where:'Portais B, A e S',goals:[5,25,100]},
 {id:'escorpiao',name:'Escorpião',where:'Portais B',goals:[5,25,100]},
 {id:'formiga',name:'Formiga',where:'Portais B, A e S',goals:[5,25,100]},
 {id:'cerbero',name:'Cérbero',where:'Portais A',goals:[3,10,30]},
 {id:'cavaleiro',name:'Cavaleiro',where:'Portais C, A e S',goals:[3,10,30]},
 {id:'rainha',name:'Rainha do Enxame',where:'Portais A',goals:[3,10,30]},
 {id:'xama',name:'Xamã',where:'Portais A',goals:[3,10,30]},
 {id:'gigante',name:'Gigante',where:'Portais S',goals:[3,10,30]},
 {id:'dragao',name:'Dragão',where:'Portais S',goals:[3,10,30]},
 {id:'vestigio',name:'Vestígio',where:'Portais S',goals:[3,10,30]}
];
export const tiers=['Bronze','Prata','Ouro'];
const hunt=id=>{const [,kind,tier]=/^caca-(\w+)-([123])$/.exec(id)||[];return kind&&{...hunts.find(h=>h.id===kind),tier:+tier}};
export const total=medals.length+hunts.length;
export function medalName(id){const h=hunt(id);return h?h.name+' · '+tiers[h.tier-1]:medals.find(m=>m.id===id)?.name}
/** O servidor manda cada nível já alcançado. Na tela, um bicho é uma medalha só, no nível atual. */
export const held=won=>won.filter(id=>{const h=hunt(id);return !h||!won.includes('caca-'+h.id+'-'+(h.tier+1))});
export const current=(id,won)=>{const h=hunt(id);return h?held(won).find(w=>w.startsWith('caca-'+h.id+'-')):id};
const cache={};
export const medalSvg=id=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-54 -54 108 108" width="216" height="216">${medals.find(m=>m.id===id).art()}</svg>`;
export const medalSrc=id=>id.startsWith('caca-')?'/rank-zero/caca/'+id.slice(5)+'.webp':cache[id]??='data:image/svg+xml,'+encodeURIComponent(medalSvg(id));
