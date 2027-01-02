import React from 'react';

// Adornos da criação de personagem: moldura da Bússola do Eclipse, portal com
// os seis Ranks e placa de nome, no mesmo bronze e jade da interface do jogo.
const ranks=[...'EDCBAS'];
const star='M0-9 2.2-2.2 9 0 2.2 2.2 0 9-2.2 2.2-9 0-2.2-2.2Z';

export function Corners(){
  return <span className="rz-corners" aria-hidden="true">{[0,1,2,3].map(i=><svg key={i} viewBox="0 0 72 72">
    <path className="metal" d="M2 70V25L25 2H70"/>
    <path className="thin" d="M9 58V29L29 9H58M9 44 22 31M44 9 31 22"/>
    <path className="gem" d="m22 14 8 8-8 8-8-8Z"/>
    <path className="leaf" d="M2 70c7-5 7-13 0-19M70 2c-5 7-13 7-19 0"/>
  </svg>)}</span>
}

export function Portal(){
  return <div className="rz-portal" aria-hidden="true"><svg viewBox="-210 -210 420 420">
    <defs>
      <radialGradient id="rz-void"><stop offset=".3" stopColor="#0b3138"/><stop offset=".8" stopColor="#0a232b"/><stop offset="1" stopColor="#1d6c6b"/></radialGradient>
      <linearGradient id="rz-bronze" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffdf9f"/><stop offset=".35" stopColor="#96603a"/><stop offset=".65" stopColor="#f0bf78"/><stop offset="1" stopColor="#6d4629"/></linearGradient>
    </defs>
    <circle r="150" fill="url(#rz-void)"/>
    <circle r="151" className="ring"/><circle r="175" className="ring"/><circle r="201" className="ring outer"/>
    {ranks.map((r,i)=>{
      const a=(i*60-120)*Math.PI/180,b=a+Math.PI/6;
      return <g key={r}><text x={188*Math.cos(a)} y={188*Math.sin(a)} dy=".35em">{r}</text><path className="star" d={star} transform={'translate('+188*Math.cos(b)+' '+188*Math.sin(b)+')'}/></g>
    })}
  </svg>
  <svg className="rz-orbit" viewBox="-210 -210 420 420">
    <circle r="163" className="ticks"/>
    {[...Array(12)].map((_,i)=><path key={i} className="ray" d="M0-150 4-139 0-118-4-139Z" transform={'rotate('+(i*30+15)+')'}/>)}
  </svg></div>
}

export function Plate({name,title}){
  return <div className="rz-plate"><i aria-hidden="true">◆</i><div><strong>{name||'Seu nome'}</strong><small>{title}</small></div><i aria-hidden="true">◆</i></div>
}

export function Palette({label,value,colors,change}){
  return <fieldset><legend>{label}</legend><div className="rz-gems">{colors.map(([c,n])=><button type="button" key={c} title={n} aria-label={label+': '+n} aria-pressed={value==='#'+c} onClick={()=>change('#'+c)} style={{'--gem':'#'+c}}/>)}</div></fieldset>
}

// O retrato vem do próprio jogo, com as cores que o jogador está usando.
export function Portrait({src,label,plan,pressed,onClick}){
  return <button type="button" className="rz-portrait" aria-pressed={pressed} onClick={onClick}><span>{src&&<img alt="" src={src}/>}</span>{label}{plan&&<small>{plan}</small>}</button>
}
