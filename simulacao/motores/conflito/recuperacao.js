// Conflito · depois da agressão: ajuda para reconstruir, parceiros para uma eventual retomada
// e coalizões de contenção contra quem agride repetidamente. Nada aqui declara guerra: só muda
// a capacidade e os apoios que a avaliação de risco (G.Forcas.avaliar) passa a enxergar.
(function (G) {
  const W = () => G.Mundo;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const um = (v) => Math.round(v * 100) / 100;
  const POTENCIAS = 'USA CHN DEU JPN IND GBR FRA ITA BRA CAN RUS KOR AUS ESP TUR SAU POL NGA EGY ZAF IRN PAK IDN MEX'.split(' ');
  const JANELA = 360; // agressões dos últimos 30 anos contam como recorrência

  // Quem tem interesse em ajudar o agredido: desconfia do agressor e não é hostil ao agredido.
  const interessados = (s, vitima, agressor) => POTENCIAS.filter((o) => o !== vitima && o !== agressor && W().rel(s, o, agressor) < -10 && W().rel(s, o, vitima) > -5)
    .sort((x, y) => W().rel(s, x, agressor) - W().rel(s, y, agressor));

  function passo(s) {
    if (s.turno % 12 !== 7) return;
    contencao(s);
    ajuda(s);
  }

  // Assistência econômica, militar (em sentido agregado), tecnológica e diplomática, paga por quem ajuda.
  function ajuda(s) {
    const planos = {};
    for (const k in s.lacos) {
      const l = s.lacos[k];
      for (const [vitima, magoa] of Object.entries(l.v || {})) {
        if (magoa <= 20 || (planos[vitima] && planos[vitima].magoa >= magoa)) continue;
        const agressor = k.split('-').find((x) => x !== vitima);
        planos[vitima] = { agressor, magoa };
      }
    }
    s.apoioRec = {};
    for (const [vitima, { agressor }] of Object.entries(planos)) {
      const doadores = interessados(s, vitima, agressor).slice(0, 3);
      if (!doadores.length) continue;
      const alvo = G.Forcas.eco(s, vitima).pib;
      let militar = 0, economica = 0;
      for (const o of doadores) {
        const e = G.Forcas.eco(s, o);
        if (e.estab < 35 || e.divida > 130) continue; // quem está em aperto não financia ninguém
        const verba = Math.min(e.pib * 0.0008, alvo * 0.01); // US$ bi por ano
        militar += verba; economica += verba;
        if (s.paises[o]) s.paises[o].gastos.push({ c: 0.05, m: 12 }); else s.nac[o].pib *= 1 - Math.min(0.0016, (2 * verba) / s.nac[o].pib);
        W().mudaRel(s, o, vitima, 2); W().mudaRel(s, o, agressor, -1);
      }
      s.mil[vitima].k += militar;
      const n = s.nac[vitima];
      if (n) { n.pib += economica * 0.5; n.tec = lim(n.tec + (economica ? 0.2 : 0), 0, 100); n.estab = lim(n.estab + (economica ? 0.5 : 0), 5, 100); }
      s.apoioRec[vitima] = { agressor, por: doadores };
    }
  }

  // Quem agride duas vezes ou mais em 30 anos enfrenta isolamento e custos, maiores a cada reincidência.
  function contencao(s) {
    const n = {};
    for (const r of s.registroGuerras || []) if (s.turno - r.t <= JANELA) n[r.a] = (n[r.a] || 0) + 1;
    const antes = s.contencao || {};
    s.contencao = {};
    for (const [a, vezes] of Object.entries(n)) {
      if (vezes < 2) continue;
      const membros = POTENCIAS.filter((o) => o !== a && W().rel(s, o, a) < 0);
      if (membros.length < 3) continue;
      s.contencao[a] = { membros, vezes };
      const peso = membros.reduce((t, o) => t + G.Forcas.eco(s, o).pib, 0) / POTENCIAS.reduce((t, o) => t + G.Forcas.eco(s, o).pib, 0);
      const custo = Math.min(0.012, 0.003 * (vezes - 1)) * peso;
      if (s.nac[a]) s.nac[a].pib *= 1 - custo; else s.paises[a].gastos.push({ c: um(custo * 20), m: 12 });
      for (const o of membros) W().mudaRel(s, o, a, -1);
      if (!antes[a]) G.Motor.kit.registrar(s, 'onu', `${membros.length} potências formam uma coalizão para conter ${W().nome(a)} depois de agressões repetidas.`, s.paises[a] ? a : null);
    }
  }

  // Parceiros de uma retomada: só existem quando quem ataca foi antes atacado por aquele alvo.
  function parceiros(s, a, b) {
    const magoa = G.Memoria.ver(s, a, b).v?.[a] || 0;
    if (magoa <= 20) return [];
    const lista = new Set([...interessados(s, a, b).slice(0, 3), ...(s.contencao?.[b]?.membros || [])]);
    lista.delete(a); lista.delete(b);
    const res = [];
    for (const o of lista) {
      const p = 0.2 + (W().rel(s, o, a) - W().rel(s, o, b)) / 200 + (s.contencao?.[b] ? 0.15 : 0) - (s.guerras.some((g) => g.a === o || g.b === o) ? 0.2 : 0);
      if (p >= 0.2) res.push({ o, p: um(Math.min(0.8, p)), f: G.Forcas.forca(s, o) * 0.18 * G.Forcas.proximidade(s, o, b) });
    }
    return res.sort((x, y) => y.f * y.p - x.f * x.p).slice(0, 5);
  }

  G.Recuperacao = { passo, parceiros, interessados };
})(globalThis);
