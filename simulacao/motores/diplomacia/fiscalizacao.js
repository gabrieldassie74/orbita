// Diplomacia · fiscalização: só acusa o que o jogo registrou que o país fez.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const nome = (i) => G.Mundo.nome(i);

  // Devolve a conduta que viola o tratado, ou null. Temas sem conduta observável no jogo não são fiscalizados.
  function violacao(s, t, i) {
    const p = s.paises[i];
    if (t.cat === 'naoprolif') return s.arsenais.includes(i) && !G.Projetos.RECONHECIDOS.includes(i) ? 'mantém arsenal nuclear' : null;
    if (!p) return null;
    if (t.cat === 'ambiente') return p.explorando > s.turno && p.geo.recursos.petroleo >= p.geo.recursos.minerais ? 'financia nova exploração de petróleo' : null;
    if (t.cat === 'defesa' || t.cat === 'direitos') { const g = s.guerras.find((x) => x.a === i && (t.cat === 'direitos' || t.partes.includes(x.b))); return g ? `ataca ${nome(g.b)}` : null; }
    if (t.cat === 'comercio' || t.cat === 'economia') { const o = IDS.find((x) => x !== i && t.partes.includes(x) && (s.tarifas[i + '>' + x] > 0 || s.embargos[i + '>' + x])); return o ? `mantém barreira comercial contra ${nome(o)}` : null; }
    return null;
  }

  function fiscalizar(s, t) {
    const aviso = (texto, i) => G.Motor.kit.registrar(s, 'acordo', texto, IDS.includes(i) ? i : null);
    t.achados ||= {};
    for (const i of t.partes.slice()) {
      if (t.cat === 'naoprolif' && s.denuncias[i] !== undefined) { // quem denunciou o tratado deixa de ser parte
        t.partes = t.partes.filter((x) => x !== i); aviso(`${nome(i)} deixa de ser parte do ${t.nome}.`, i); continue;
      }
      const falta = violacao(s, t, i);
      if (!falta) { delete t.achados[i]; continue; }
      if (t.achados[i] === undefined) {
        t.achados[i] = s.turno;
        if (s.paises[i]) s.paises[i].prestigio -= 1.5;
        for (const o of IDS) if (o !== i && t.partes.includes(o)) G.Mundo.mudaRel(s, i, o, -4);
        aviso(`Fiscalização do ${t.nome}: ${nome(i)} ${falta}.`, i);
      } else if (s.turno - t.achados[i] >= 24) {
        t.partes = t.partes.filter((x) => x !== i); delete t.achados[i];
        if (s.paises[i]) s.paises[i].prestigio -= 3;
        aviso(`${nome(i)} é suspenso do ${t.nome} por descumprimento continuado (${falta}).`, i);
      }
    }
  }
  const passo = (s) => s.multi.forEach((t, i) => { if (t.status === 'vigente' && (t.fiscal || t.cat === 'ambiente') && i % 12 === s.turno % 12) fiscalizar(s, t); });
  G.Fiscalizacao = { violacao, passo };
})(globalThis);
