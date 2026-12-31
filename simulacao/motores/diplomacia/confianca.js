// Diplomacia · confiança e interesses entre os cinco.
(function (G) {
  const D = G.Dados, W = G.MundoDados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');

  // ---------- diplomacia ----------
  function anotar(s, a, b, texto, delta) {
    const x = s.bil[par(a, b)];
    x.confianca = lim(x.confianca + delta, 0, 100);
    x.hist.push([s.turno, texto]);
    if (x.hist.length > 60) x.hist.shift();
  }
  const confianca = (s, a, b) => s.bil[par(a, b)].confianca;
  const PESO_HOSTIL = { sabotar: -12, espionar: -7, ameacar: -10, tarifa: -4, sancao: -10, embargo: -14, pressao_diplomatica: -2, exercicio_militar: -3, oferecer_protecao: -4 };
  function passoDiplomatico(s) {
    for (const e of s.eventos) if (e.t >= s.turno - 1 && e.alvo && PESO_HOSTIL[e.acao] && !e.anotado) { e.anotado = 1; anotar(s, e.pais, e.alvo, e.texto, PESO_HOSTIL[e.acao]); }
    for (const [k, x] of Object.entries(s.bil)) {
      const [a, b] = k.split('-'), acordos = s.acordos.filter((y) => par(y.de, y.para) === k).length;
      const alvo = lim(50 + s.relacoes[k] * 0.3 + acordos * 8 - (s.rompidas[k] ? 30 : 0) - (s.paises[a].rupturas + s.paises[b].rupturas) * 3, 0, 100);
      x.confianca += (alvo - x.confianca) * 0.015;
      // acordo cumprido por anos vira parte da história entre os dois
      if (acordos && s.turno % 24 === 23) anotar(s, a, b, `Dois anos de ${acordos} acordo(s) cumprido(s) fortalecem a confiança.`, 3);
    }
  }
  // Interesses em jogo entre dois países, além da simpatia.
  function interesses(s, a, b) {
    const t = (x, y) => D.COMERCIO[x][y] / (s.paises[x].pib0) * 100;
    const fornece = Object.values(W.BENS).filter((g) => g.forn[b] >= 0.1 && g.dep[a] >= 0.4).map((g) => g.nome);
    const disputa = Object.keys(D.SUB).filter((k) => s.influencia[k][a] >= 20 && s.influencia[k][b] >= 20).map((k) => D.SUB[k][0]);
    return { exporta_para_ele_pct_pib: Math.round(t(a, b) * 10) / 10, depende_dele_em: fornece, disputa_regioes: disputa, confianca: Math.round(confianca(s, a, b)) };
  }

  G.Politica = Object.assign(G.Politica || {}, { anotar, confianca, passoDiplomatico, interesses });
})(globalThis);
