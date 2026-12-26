// Diplomacia · propostas e acordos bilaterais dos cinco.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const { registrar, mudaRelacao, aleatorio } = G.Motor.kit;
  const { TIPOS_ACORDO, DURACAO_ACORDO } = G.Motor;

  // Acordo só existe se o destinatário aceitar exatamente a proposta registrada (mesmo id, texto imutável).
  function proporAcordos(s, lista) {
    for (const p of lista || []) {
      if (!p || !IDS.includes(p.de) || !IDS.includes(p.para) || p.de === p.para || !TIPOS_ACORDO[p.tipo]) continue;
      if (s.rompidas?.[par(p.de, p.para)] || G.Economia.emGuerra(s, p.de, p.para)) continue;
      if (s.propostas.some((q) => q.de === p.de && q.para === p.para && q.tipo === p.tipo)) continue;
      if (s.acordos.some((a) => a.tipo === p.tipo && par(a.de, a.para) === par(p.de, p.para))) continue;
      s.propostas.push({ id: 'P' + s.seq++, de: p.de, para: p.para, tipo: p.tipo, texto: String(p.texto || '').slice(0, 240), t: s.turno });
    }
  }
  function aceitar(s, pais, id) {
    const i = s.propostas.findIndex((p) => p.id === id && p.para === pais);
    if (i < 0) return false;
    const [p] = s.propostas.splice(i, 1);
    s.acordos.push({ ...p, desde: s.turno, ate: s.turno + DURACAO_ACORDO });
    mudaRelacao(s, p.de, p.para, 8);
    G.Politica.anotar(s, p.de, p.para, `Acordo de ${TIPOS_ACORDO[p.tipo].toLowerCase()} assinado.`, 6);
    registrar(s, 'acordo', `Acordo de ${TIPOS_ACORDO[p.tipo].toLowerCase()} entre ${D.PERFIS[p.de].nome} e ${D.PERFIS[p.para].nome}.`, p.de);
    return true;
  }

  G.Acordos = { proporAcordos, aceitar };
})(globalThis);
