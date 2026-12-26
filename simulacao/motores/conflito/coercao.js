// Conflito · ameaça, intimidação, promessa e proteção.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const { registrar, mudaRelacao, aleatorio } = G.Motor.kit;
  const { aliados, poder, ganhar } = G.Motor;

  // Ameaça a um país: ele cede (aproximação forçada) ou resiste. "blefe" finge mais força do que tem.
  function ameacar(s, id, a, blefe) {
    const p = s.paises[id], alvo = s.paises[a], nome = D.PERFIS[id].nome, outro = D.PERFIS[a].nome;
    const escudo = aliados(s, a).filter((o) => o !== id).reduce((t, o) => t + poder(s, o) * 0.2, 0);
    let chanceCeder = lim(0.6 + (poder(s, id) + (blefe ? 30 : 0) - poder(s, a) - escudo) / 80 - D.PERFIS[a].risco * 0.04, 0.02, 0.85);
    if (alvo.nuclear && !p.nuclear) chanceCeder *= 0.2;
    const cedeu = aleatorio(s) < chanceCeder;
    for (const o of IDS) if (o !== id && o !== a) mudaRelacao(s, id, o, -3);
    if (cedeu) {
      mudaRelacao(s, id, a, 10); delete s.sancoes[a + '>' + id]; delete s.tarifas[a + '>' + id];
      p.prestigio += 1; alvo.prestigio -= 3; alvo.aprovacao -= 2;
    } else { mudaRelacao(s, id, a, -20); p.prestigio -= 3; }
    Object.assign(registrar(s, 'ameaca', `${nome} ameaça ${outro}: ${cedeu ? outro + ' cede e recua' : outro + ' resiste'}.`, id) || {}, { alvo: a, acao: 'ameacar' });
    if (blefe) s.farsas.push({ de: id, alvo: a, t: s.turno });
  }

  function intimidar(s, id, k, blefe) {
    const p = s.paises[id], g = 4 + (poder(s, id) + (blefe ? 30 : 0)) / 12;
    ganhar(s, id, k, g);
    (s.coacao[k] ||= {})[id] = (s.coacao[k][id] || 0) + g;
    p.prestigio -= 1;
    for (const o of IDS) if (o !== id && s.influencia[k][o] >= 20) mudaRelacao(s, id, o, -5);
    registrar(s, 'ameaca', `${D.PERFIS[id].nome} intimida ${D.SUB[k][0]} e ganha influência à força.`, id);
    if (blefe) s.farsas.push({ de: id, regiao: k, ganho: g, t: s.turno });
  }

  function prometer(s, id, k) { // rende muito e barato; se descoberto, custa mais do que rendeu
    const g = 3 + s.paises[id].prestigio / 15;
    ganhar(s, id, k, g);
    s.farsas.push({ de: id, regiao: k, ganho: g, t: s.turno });
    registrar(s, 'acao', `${D.PERFIS[id].nome}: promete grandes vantagens a ${D.SUB[k][0]}.`, id);
  }

  function proteger(s, id, k) {
    const r = s.influencia[k], nome = D.PERFIS[id].nome;
    for (const [o, pts] of Object.entries(s.coacao[k] || {})) {
      if (o === id || pts < 1) continue;
      const ok = poder(s, id) >= poder(s, o) * 0.7;
      if (ok) {
        const perda = Math.min(r[o], pts + 10);
        r[o] -= perda; delete s.coacao[k][o]; s.paises[o].prestigio -= 3;
        ganhar(s, id, k, 4 + perda / 2); s.paises[id].prestigio += 1.5;
      }
      mudaRelacao(s, id, o, -8);
      Object.assign(registrar(s, 'ameaca', `${nome} oferece proteção a ${D.SUB[k][0]} contra ${D.PERFIS[o].nome}: ${ok ? D.PERFIS[o].nome + ' perde muita influência' : 'a região não confia na proteção'}.`, id) || {}, { alvo: o, acao: 'oferecer_protecao' });
    }
  }

  G.Coercao = { ameacar, intimidar, prometer, proteger };
})(globalThis);
