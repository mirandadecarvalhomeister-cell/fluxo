// O eixo de corrida é local. Na projeção isométrica, norte corresponde a -3π/4.
// Atenuar a correção ao virar para o lado e ao desacelerar evita saltos de pose.
function rzBackWeight(yaw, blend) {
  const north = -Math.sin(yaw + Math.PI / 4)
  const t = Math.min(1, Math.max(0, (north - .08) / .72))
  return t * t * (3 - 2*t) * blend * blend * (3 - 2*blend)
}

// O polo anterior quase se alinhava à canela na recuperação do pé, abrindo
// o joelho para fora. No plano sagital, a perpendicular quadril–tornozelo
// mantém a dobra à frente mesmo com o calcanhar bem alto.
function rzRunPole(hip, ankle, side, amount) {
  const x = hip[2] - ankle[2], z = ankle[0] - hip[0]
  const k = amount / Math.max(.001, Math.hypot(x,z))
  return [1 - amount + x*k, side*.12*(1-amount), z*k]
}

export function runBack(html) {
  function patch(from, to) {
    if (html.split(from).length !== 2) throw Error('Corrida incompatível: ' + from)
    html = html.replace(from, () => to)
  }
  patch('function rzSprint(A,t,e,o=0){if(!e)return Sa(A,t,e,o);',
    rzBackWeight + '\n' + rzRunPole + '\n' +
    'function rzSprint(A,t,e,o=0,yaw=0){if(!e)return Sa(A,t,e,o);const rear=rzBackWeight(yaw,e);')
  patch('Math.cos(bn*(t-.09))*e*.033','Math.cos(bn*(t-.09))*e*(.033-.022*rear)')
  patch('V=S(q,[.052*u,Y*.107,0]),J=S(r,[-.087*u','V=S(q,[.052*u,Y*(.107-.026*rear),0]),J=S(r,[-.087*u')
  patch('Y*(.17-.077*e),.1+G.lift*e],W=$t(V,z,[1,Y*.12,0],.46,.46)',
    'Y*(.17-.077*e-.057*rear),.1+G.lift*e],W=$t(V,z,rzRunPole(V,z,Y,rear),.46,.46)')
  patch('const rawStance=MA?.base??rzSprint(WA/1e3,m,b,I);',
    'const rawStance=MA?.base??rzSprint(WA/1e3,m,b,I,r);')
  return html
}
