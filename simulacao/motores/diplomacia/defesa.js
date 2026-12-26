// Diplomacia · defesa coletiva. O ataque a um membro obriga consulta e auxílio; cada país decide quanto. Ninguém entra em guerra sozinho.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const nome = (i) => G.Mundo.nome(i);
  const CLAUSULAS = { OTAN: 'artigo 5', 'Tratado de Segurança Coletiva (CSTO)': 'artigo 4' };

  function passo(s) {
    for (const g of s.guerras) {
      if (g.defesa || s.turno <= g.t) continue; // um mês de consultas
      g.defesa = true;
      for (const o of s.orgs.filter((x) => !x.fim && x.tipo === 'defesa' && x.membros.includes(g.b) && !x.suspensos.includes(g.b) && !x.membros.includes(g.a))) invocar(s, g, o);
    }
  }
  function invocar(s, g, o) {
    const W = G.Mundo, partes = [];
    let reforco = 0;
    for (const i of o.membros) {
      if (i === g.b || o.suspensos.includes(i)) continue;
      const vontade = (W.rel(s, i, g.b) - W.rel(s, i, g.a)) / 100 + 0.3;
      if (IDS.includes(i)) {
        if (g.apoios[i]) continue;
        // apoio total só se o próprio governo decidiu lutar; sem resposta, cumpre o mínimo (logística e inteligência)
        const nivel = G.Motor.compromisso(s, i, g.b) === 'nenhum' || vontade < 0 ? null : 'limitado';
        if (nivel) { g.apoios[i] = { lado: g.b, nivel }; partes.push(`${nome(i)} (apoio limitado)`); W.mudaRel(s, i, g.a, -20); }
        else { s.paises[i].prestigio -= 4; W.mudaRel(s, i, g.b, -15); partes.push(`${nome(i)} nega auxílio`); }
      } else if (vontade > 0.2) { reforco += Math.min(4, W.cap(s, i).pib / 800 + 0.25); W.mudaRel(s, i, g.a, -10); }
    }
    g.reforco = Math.min(25, (g.reforco || 0) + Math.round(reforco * 10) / 10);
    G.Motor.kit.registrar(s, 'guerra', `${o.nome} invoca o ${CLAUSULAS[o.nome] || 'compromisso de defesa mútua'} em favor de ${nome(g.b)}: ${partes.join(', ') || 'nenhum outro dos cinco é membro'}; os demais membros enviam reforços.`, g.b);
  }
  G.Defesa = { passo, CLAUSULAS };
})(globalThis);
