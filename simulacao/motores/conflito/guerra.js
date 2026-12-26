// Conflito · guerra entre os cinco (abstrata, sem detalhes militares).
(function (G) {
  const D = G.Dados, W = G.MundoDados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const nome = (id) => D.PERFIS[id].nome;
  const TREGUA = 120;
  const { DEMOCRACIAS, gabinete, eleger, anotar } = G.Politica;

  // ---------- guerra ----------
  const guerraEntre = (s, a, b) => s.guerras.find((g) => (g.a === a && g.b === b) || (g.a === b && g.b === a));
  const inimigos = (s, id) => s.guerras.filter((g) => g.a === id || g.b === id).map((g) => (g.a === id ? g.b : g.a));
  const forcaDe = (s, id) => { const p = s.paises[id]; return p.defesa * 0.75 + Math.min(30, p.pib / 1000) * (1 + p.industria / 100) + p.tec * 0.1 + p.espaco * 2 + (G.Economia.media(p.geo.infra) - 50) * 0.15; };
  // Forças dos dois lados: defender em casa vale mais; a distância e a dissuasão nuclear enfraquecem o ataque.
  function lados(s, a, b, apoios = {}) {
    let fa = forcaDe(s, a) / W.GEOGRAFIA[b].distancia * 0.85, fd = forcaDe(s, b) * 1.15;
    for (const [o, x] of Object.entries(apoios)) { const f = forcaDe(s, o) * (x.nivel === 'limitado' ? 0.12 : 0.3); if (x.lado === a) fa += f; else fd += f; }
    if (s.paises[b].nuclear) fa *= 0.65;
    return [fa, fd];
  }
  const chanceAtaque = (s, a, b) => { const [fa, fd] = lados(s, a, b); return lim(0.5 + (fa - fd) / 80, 0.03, 0.95); };

  function validarAtaque(s, id, a) {
    if (guerraEntre(s, id, a)) return 'já está em guerra com esse país';
    if (inimigos(s, id).length) return 'já está numa guerra';
    if (G.Motor.aliados(s, id).includes(a)) return 'é um aliado; rompa a aliança antes';
    if ((s.treguas[par(id, a)] || 0) > s.turno) return 'há uma trégua em vigor';
    return null;
  }
  function atacar(s, id, a) {
    const k = G.Motor.kit, m = G.Motor;
    const causa = G.Memoria.motivo(s, id, a).causa;
    G.Memoria.marcar(s, id, a, 50); G.Memoria.laco(s, id, a).guerras++; G.Memoria.laco(s, id, a).elo *= 0.3;
    s.guerras.push({ id: 'G' + s.seq++, causa, a: id, b: a, t: s.turno, placar: 0, apoios: {}, paz: {}, baixas: { [id]: 0, [a]: 0 } });
    s.acordos = s.acordos.filter((x) => par(x.de, x.para) !== par(id, a));
    s.relacoes[par(id, a)] = -100; anotar(s, id, a, `${nome(id)} ataca ${nome(a)}.`, -100);
    for (const o of IDS) if (o !== id && o !== a) k.mudaRelacao(s, id, o, m.aliados(s, a).includes(o) ? -35 : -15);
    const p = s.paises[id];
    p.prestigio -= 12; p.rupturas++; s.paises[a].aprovacao += 10; p.aprovacao += 2;
    s.condenacoes[id] = Math.max(s.condenacoes[id] || 0, s.turno + 36);
    Object.assign(k.registrar(s, 'guerra', `GUERRA: ${nome(id)} ataca ${nome(a)}${causa ? ` (${causa})` : ''}.`, id) || {}, { alvo: a, acao: 'atacar' });
    k.registrar(s, 'onu', `Assembleia Geral condena o ataque de ${nome(id)}; sanções internacionais e ativos congelados.`, id);
  }
  function apoiarNaGuerra(s, id, aliado, nivel) {
    let fez = false;
    for (const g of s.guerras) if ((g.a === aliado || g.b === aliado) && g.a !== id && g.b !== id && !g.apoios[id]) {
      g.apoios[id] = { lado: aliado, nivel: nivel === 'limitado' ? 'limitado' : 'total' }; fez = true;
      G.Motor.kit.mudaRelacao(s, id, g.a === aliado ? g.b : g.a, -30);
      G.Motor.kit.registrar(s, 'guerra', `${nome(id)} entra na guerra com apoio ${g.apoios[id].nivel} a ${nome(aliado)}.`, id);
    }
    return fez;
  }
  function proporPaz(s, id, a) {
    const g = guerraEntre(s, id, a);
    g.paz[id] = s.turno;
    G.Motor.kit.registrar(s, 'guerra', `${nome(id)} propõe um cessar-fogo a ${nome(a)}.`, id);
  }
  function encerrar(s, g, vencedor) {
    const k = G.Motor.kit, perdedor = vencedor === g.a ? g.b : g.a;
    s.guerras = s.guerras.filter((x) => x !== g);
    s.treguas[par(g.a, g.b)] = s.turno + TREGUA;
    const laco = G.Memoria.laco(s, g.a, g.b);
    if (vencedor) laco.rancor = Math.min(100, laco.rancor + 15); // quem perde guarda a mágoa
    else if (Object.keys(g.paz).length > 1) { laco.rancor *= 0.6; laco.elo += 10; laco.disputa = null; } // paz negociada pelos dois lados
    const baixas = `Baixas estimadas: ${IDS.filter((o) => g.baixas[o]).map((o) => `${o} ${Math.round(g.baixas[o])} mil`).join(', ')}.`;
    if (!vencedor) { k.registrar(s, 'guerra', `Cessar-fogo entre ${nome(g.a)} e ${nome(g.b)} depois de ${s.turno - g.t + 1} meses, sem vencedor. ${baixas}`, g.a); anotar(s, g.a, g.b, 'Cessar-fogo sem vencedor.', 4); return; }
    const v = s.paises[vencedor], d = s.paises[perdedor];
    const reparacao = d.pib * 0.04; d.divida += reparacao; v.divida = Math.max(0, v.divida - reparacao);
    for (const r of Object.values(s.influencia)) { const x = (r[perdedor] || 0) * 0.4; r[perdedor] -= x; r[vencedor] = Math.min(95, r[vencedor] + x); }
    d.prestigio -= 15; v.prestigio += 6; d.defesa *= 0.75; d.estabilidade -= 20; d.aprovacao -= 15; v.aprovacao += 5;
    k.registrar(s, 'guerra', `${nome(perdedor)} capitula diante de ${nome(vencedor)}: paga reparações, perde influência no mundo e fica em trégua por ${TREGUA / 12} anos. ${baixas}`, vencedor);
    anotar(s, g.a, g.b, `${nome(vencedor)} vence a guerra contra ${nome(perdedor)}.`, 0);
    if (DEMOCRACIAS.includes(perdedor)) eleger(s, perdedor, 'A derrota força uma eleição');
    else { d.governante = (d.governante + 1) % G.Motor.NOMES[perdedor].length; d.pol.trocas++; d.pol.ministros = gabinete(s, perdedor); k.registrar(s, 'politica', `A derrota derruba o governo de ${nome(perdedor)}.`, perdedor); }
  }
  function passoGuerra(s) {
    const k = G.Motor.kit;
    for (const g of [...s.guerras]) {
      const [fa, base] = lados(s, g.a, g.b, g.apoios), meses = s.turno - g.t, fd = base + (g.reforco || 0); // reforços da defesa coletiva
      g.placar += (fa - fd) / 8 + (k.aleatorio(s) - 0.5) * 8;
      for (const id of [g.a, g.b]) {
        const p = s.paises[id], outro = id === g.a ? fd : fa;
        const mortos = outro / 25 * (1 + k.aleatorio(s)); g.baixas[id] += mortos; p.pop = Math.max(1, p.pop - mortos / 1000);
        p.defesa = Math.max(5, p.defesa - outro / 160);
        p.gastos.push({ c: 0.2, m: 6 });
        p.aprovacao -= id === g.a ? 0.3 + meses * 0.04 : meses * 0.025; // guerra longa cansa
        p.estabilidade -= 0.3;
      }
      for (const [o, x] of Object.entries(g.apoios)) { s.paises[o].gastos.push({ c: x.nivel === 'limitado' ? 0.03 : 0.1, m: 6 }); if (x.nivel === 'total') s.paises[o].defesa -= 0.3; }
      const nuclear = (id) => s.paises[id].nuclear;
      if (g.placar >= 100 && !nuclear(g.b)) encerrar(s, g, g.a);
      else if (g.placar <= -100 && !nuclear(g.a)) encerrar(s, g, g.b);
      else {
        // potência nuclear não é levada à capitulação: o conflito estaciona
        g.placar = lim(g.placar, nuclear(g.a) ? -70 : -100, nuclear(g.b) ? 70 : 100);
        const querem = (id) => g.paz[id] !== undefined && s.turno - g.paz[id] <= 3;
        const colapso = [g.a, g.b].find((id) => s.paises[id].estabilidade < 8);
        if (colapso && !nuclear(colapso)) encerrar(s, g, colapso === g.a ? g.b : g.a);
        else if ((querem(g.a) && querem(g.b)) || (g.mediacao && (querem(g.a) || querem(g.b))) || meses >= 60) encerrar(s, g, null);
      }
    }
  }

  G.Politica = Object.assign(G.Politica, { guerraEntre, inimigos, forcaDe, chanceAtaque, validarAtaque, atacar, apoiarNaGuerra, proporPaz, passoGuerra });
})(globalThis);
