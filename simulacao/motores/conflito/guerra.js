// Conflito · guerra entre quaisquer países (abstrata, sem detalhes militares).
(function (G) {
  const D = G.Dados, W = G.MundoDados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const nome = (id) => G.Mundo.nome(id);
  const meu = (id) => IDS.includes(id);
  const mudaRel = (s, a, b, d) => G.Mundo.mudaRel(s, a, b, d);
  const TREGUA = 120;
  const { DEMOCRACIAS, gabinete, eleger, anotar } = G.Politica;

  // ---------- guerra ----------
  const guerraEntre = (s, a, b) => s.guerras.find((g) => (g.a === a && g.b === b) || (g.a === b && g.b === a));
  const inimigos = (s, id) => s.guerras.filter((g) => g.a === id || g.b === id).map((g) => (g.a === id ? g.b : g.a));
  const forcaDe = (s, id) => G.Forcas.forca(s, id);
  // Forças dos dois lados: a mesma conta da avaliação, mais o apoio decidido durante a guerra.
  function lados(s, a, b, apoios = {}, aliados = G.Forcas.defensores(s, a, b), coligados = []) {
    let [fa, fd] = G.Forcas.lados(s, a, b, aliados, coligados);
    for (const [o, x] of Object.entries(apoios)) {
      if (aliados.some((y) => y.o === o) && x.lado === b) continue; // já contado na defesa coletiva
      const f = forcaDe(s, o) * (x.nivel === 'limitado' ? 0.12 : 0.3) * G.Forcas.proximidade(s, o, b);
      if (x.lado === a) fa += f; else fd += f;
    }
    return [fa, fd];
  }
  const chanceAtaque = (s, a, b) => G.Forcas.avaliar(s, a, b).chance;

  function validarAtaque(s, id, a) {
    if (guerraEntre(s, id, a)) return 'já está em guerra com esse país';
    if (inimigos(s, id).length) return 'já está numa guerra';
    if (meu(id) && G.Motor.aliados(s, id).includes(a)) return 'é um aliado; rompa a aliança antes';
    if ((s.orgs || []).some((o) => !o.fim && o.tipo === 'defesa' && o.membros.includes(id) && o.membros.includes(a))) return 'os dois estão na mesma aliança de defesa';
    if (s.ocupados?.[a]?.por === id) return 'o país já está ocupado por você';
    if (s.ocupados?.[id]) return 'um país ocupado não declara guerra';
    if ((s.treguas[par(id, a)] || 0) > s.turno) return 'há uma trégua em vigor';
    return null;
  }
  const retrato = (s, i) => {
    const e = G.Forcas.eco(s, i);
    let w = 0; for (const x of G.Mundo.ISOS) w += G.Forcas.eco(s, x).pib;
    return { forca: Math.round(forcaDe(s, i)), pib: Math.round(e.pib), parte: Math.round(e.pib / w * 1000) / 10, divida: Math.round(e.divida), estab: Math.round(e.estab), gasto: Math.round(s.mil[i].g * 10) / 10, efetivo: Math.round(s.mil[i].n) };
  };
  function atacar(s, id, a) {
    const k = G.Motor.kit, m = G.Motor;
    const av = G.Forcas.avaliar(s, id, a), causa = av.causa;
    const gid = 'G' + s.seq++;
    const entram = av.aliados.filter((x) => k.aleatorio(s) < x.p);
    const coligados = av.coligados.filter((x) => k.aleatorio(s) < x.p);
    (s.registroGuerras ||= []).push({ coligados: coligados.map((x) => x.o), g: gid, a: id, b: a, causa, t: s.turno, chance: Math.round(av.chance * 100) / 100, real: Math.round(av.real * 100) / 100, utilidade: Math.round(av.utilidade * 100) / 100, fa: Math.round(av.fa), fd: Math.round(av.fd), reforco: Math.round(av.reforco), sancoes: Math.round(av.sancoes * 100) / 100, previstos: av.aliados.map((x) => x.o), aliados: entram.map((x) => x.o), antesA: retrato(s, id), antesB: retrato(s, a) });
    if (s.registroGuerras.length > 200) s.registroGuerras.shift();
    G.Memoria.agressao(s, id, a);
    s.guerras.push({ id: gid, causa, a: id, b: a, t: s.turno, placar: 0, apoios: {}, paz: {}, baixas: { [id]: 0, [a]: 0 }, aliados: entram.map((x) => ({ o: x.o, f: x.f, via: x.via })), coligados: coligados.map((x) => ({ o: x.o, f: x.f })), moral: Math.exp((k.aleatorio(s) - 0.5) * 1.4), sancoes: av.sancoes }); // moral: a resistência que ninguém consegue prever
    s.acordos = s.acordos.filter((x) => par(x.de, x.para) !== par(id, a));
    if (meu(id) && meu(a)) { s.relacoes[par(id, a)] = -100; anotar(s, id, a, `${nome(id)} ataca ${nome(a)}.`, -100); } else mudaRel(s, id, a, -100 - G.Mundo.rel(s, id, a));
    for (const o of G.Mundo.ATORES) if (o !== id && o !== a) {
      const lado = entram.some((x) => x.o === o);
      if (meu(o) || lado) mudaRel(s, id, o, lado ? -25 : meu(o) && meu(id) && m.aliados(s, a).includes(o) ? -35 : -10);
    }
    const p = s.paises[id];
    if (p) { p.prestigio -= 12; p.rupturas++; p.aprovacao += 2; s.condenacoes[id] = Math.max(s.condenacoes[id] || 0, s.turno + 36); }
    else s.nac[id].sancao = s.turno + Math.round(48 * av.sancoes);
    if (s.paises[a]) s.paises[a].aprovacao += 10;
    Object.assign(k.registrar(s, 'guerra', `GUERRA: ${nome(id)} ataca ${nome(a)}${causa ? ` (${causa})` : ''}.`, meu(id) ? id : null) || {}, { alvo: a, acao: 'atacar' });
    k.registrar(s, 'onu', `A comunidade internacional condena o ataque de ${nome(id)}${av.sancoes > 0.3 ? '; sanções e ativos congelados' : ''}.`, meu(id) ? id : null);
  }
  function apoiarNaGuerra(s, id, aliado, nivel) {
    let fez = false;
    for (const g of s.guerras) if ((g.a === aliado || g.b === aliado) && g.a !== id && g.b !== id && !g.apoios[id]) {
      g.apoios[id] = { lado: aliado, nivel: nivel === 'limitado' ? 'limitado' : 'total' }; fez = true;
      mudaRel(s, id, g.a === aliado ? g.b : g.a, -30);
      G.Motor.kit.registrar(s, 'guerra', `${nome(id)} entra na guerra com apoio ${g.apoios[id].nivel} a ${nome(aliado)}.`, id);
    }
    return fez;
  }
  function proporPaz(s, id, a) {
    const g = guerraEntre(s, id, a);
    g.paz[id] = s.turno;
    G.Motor.kit.registrar(s, 'guerra', `${nome(id)} propõe um cessar-fogo a ${nome(a)}.`, id);
  }
  function derrubar(s, i) {
    const d = s.paises[i], k = G.Motor.kit;
    if (!d) { s.nac[i].apr = {}; return; }
    if (DEMOCRACIAS.includes(i)) eleger(s, i, 'A derrota força uma eleição');
    else { d.governante = (d.governante + 1) % G.Motor.NOMES[i].length; d.pol.trocas++; d.pol.ministros = gabinete(s, i); k.registrar(s, 'politica', `A derrota derruba o governo de ${nome(i)}.`, i); }
  }
  // vencedor: capitulação (grau 1) ou paz em termos favoráveis (grau 0,4). Sem vencedor: cessar-fogo.
  function encerrar(s, g, vencedor, grau = 1) {
    const k = G.Motor.kit, perdedor = vencedor === g.a ? g.b : g.a, dono = meu(g.a) ? g.a : meu(g.b) ? g.b : null;
    s.guerras = s.guerras.filter((x) => x !== g);
    s.treguas[par(g.a, g.b)] = s.turno + TREGUA;
    const laco = G.Memoria.laco(s, g.a, g.b), consequencias = [];
    if (!vencedor) { G.Memoria.reconciliar(laco, 0.6); if (Object.keys(g.paz).length > 1 || g.mediacao) { laco.elo += 10; laco.disputa = null; consequencias.push('paz negociada encerra a disputa'); } }
    else if (vencedor === g.a) { (laco.v ||= {})[g.b] = lim((laco.v?.[g.b] || 0) + 20 * grau, 0, 100); laco.disputa = null; } // o vencedor obteve o que disputava
    else { G.Memoria.reconciliar(laco, 0.7); laco.disputa = null; } // o agressor derrotado não ganha direito a revanche
    const reg = s.registroGuerras?.find((x) => x.g === g.id);
    const fecha = (resultado) => { if (reg) Object.assign(reg, { fim: s.turno, resultado, baixas: Math.round(g.baixas[g.a] + g.baixas[g.b]), consequencias }); };
    const baixas = `Baixas estimadas: ${[g.a, g.b].map((o) => `${o} ${Math.round(g.baixas[o])} mil`).join(', ')}.`;
    if (!vencedor) {
      fecha('cessar-fogo');
      k.registrar(s, 'guerra', `Cessar-fogo entre ${nome(g.a)} e ${nome(g.b)} depois de ${s.turno - g.t + 1} meses, sem vencedor. ${baixas}`, dono);
      if (meu(g.a) && meu(g.b)) anotar(s, g.a, g.b, 'Cessar-fogo sem vencedor.', 4);
      return;
    }
    const v = s.paises[vencedor], d = s.paises[perdedor];
    const pibPerdedor = G.Forcas.eco(s, perdedor).pib, reparacao = pibPerdedor * 0.04 * grau;
    if (d) { d.divida += reparacao; d.prestigio -= 15 * grau; d.estabilidade -= 20 * grau; d.aprovacao -= 15 * grau; } else { s.nac[perdedor].pib *= 1 - 0.05 * grau; s.nac[perdedor].estab = lim(s.nac[perdedor].estab - 20 * grau, 5, 100); }
    if (v) { v.divida = Math.max(0, v.divida - reparacao); v.prestigio += 6 * grau; v.aprovacao += 5; }
    consequencias.push('reparações');
    let perdeu = 0;
    for (const r of Object.values(s.influencia)) { const x = (r[perdedor] || 0) * 0.4 * grau; if (x > 0.5) { r[perdedor] -= x; r[vencedor] = Math.min(95, (r[vencedor] || 0) + x); perdeu++; } }
    if (perdeu) consequencias.push('influência transferida');
    G.Forcas.desgastar(s, perdedor, 0.6 * grau); // o derrotado perde boa parte da capacidade
    if (grau === 1 && vencedor === g.a && G.Forcas.proximidade(s, vencedor, perdedor) >= 0.8) {
      (s.ocupados ||= {})[perdedor] = { por: vencedor, ate: s.turno + 12 * (5 + Math.floor(k.aleatorio(s) * 20)) };
      consequencias.push('ocupação');
    }
    fecha(grau === 1 ? `vitória de ${vencedor}` : `paz favorável a ${vencedor}`);
    k.registrar(s, 'guerra', grau === 1 ? `${nome(perdedor)} capitula diante de ${nome(vencedor)}: paga reparações, perde influência${s.ocupados?.[perdedor]?.por === vencedor ? ' e é ocupado' : ''}, com trégua de ${TREGUA / 12} anos. ${baixas}`
      : `${nome(perdedor)} aceita uma paz em termos favoráveis a ${nome(vencedor)} depois de ${s.turno - g.t + 1} meses. ${baixas}`, meu(vencedor) ? vencedor : dono);
    if (meu(g.a) && meu(g.b)) anotar(s, g.a, g.b, `${nome(vencedor)} leva a melhor na guerra contra ${nome(perdedor)}.`, 0);
    if (grau === 1) derrubar(s, perdedor);
  }
  function ocupacao(s) {
    for (const [i, o] of Object.entries(s.ocupados || {})) {
      if (s.turno >= o.ate) {
        delete s.ocupados[i];
        G.Motor.kit.registrar(s, 'guerra', `${nome(i)} recupera a plena soberania após a ocupação por ${nome(o.por)}.`, meu(i) ? i : null);
      } else if (s.nac[i]) { s.nac[i].pib *= 0.999; if (s.influencia[G.Mundo.BASE[i].sub]) { const r = s.influencia[G.Mundo.BASE[i].sub]; r[o.por] = Math.min(95, (r[o.por] || 0) + 0.05); } }
      else s.paises[i].estabilidade -= 0.1;
    }
  }
  function passoGuerra(s) {
    const k = G.Motor.kit;
    ocupacao(s);
    for (const g of [...s.guerras]) {
      const aliados = (g.aliados ||= G.Forcas.defensores(s, g.a, g.b));
      const [fa, base] = lados(s, g.a, g.b, g.apoios, aliados, g.coligados), fd = base * (g.moral || 1), meses = s.turno - g.t;
      g.placar += (G.Forcas.chanceDe(fa, fd) - 0.5) * 18 + (k.aleatorio(s) - 0.5) * 18;
      for (const id of [g.a, g.b]) {
        const p = s.paises[id], outro = id === g.a ? fd : fa;
        const mortos = outro / 25 * (1 + k.aleatorio(s)); g.baixas[id] += mortos;
        G.Forcas.desgastar(s, id, lim(0.08 * outro / (fa + fd), 0.01, 0.07)); // perdas de equipamento e pessoal
        if (p) {
          p.pop = Math.max(1, p.pop - mortos / 1000); p.gastos.push({ c: 0.2, m: 6 });
          p.aprovacao -= id === g.a ? 0.3 + meses * 0.04 : meses * 0.025; // guerra longa cansa
          p.estabilidade -= 0.3;
        } else { const n = s.nac[id]; n.pop = Math.max(0.05, n.pop - mortos / 1000); n.pib *= 0.997; n.estab = lim(n.estab - (id === g.a ? 0.4 + meses * 0.02 : 0.3), 5, 100); }
      }
      for (const x of aliados) if (s.paises[x.o]) s.paises[x.o].gastos.push({ c: 0.02, m: 3 });
      for (const [o, x] of Object.entries(g.apoios)) if (s.paises[o]) s.paises[o].gastos.push({ c: x.nivel === 'limitado' ? 0.03 : 0.1, m: 6 });
      const nuc = (id) => G.Forcas.nuclear(s, id), estab = (id) => G.Forcas.eco(s, id).estab;
      if (g.placar >= 60 && !nuc(g.b)) encerrar(s, g, g.a);
      else if (g.placar <= -60 && !nuc(g.a)) encerrar(s, g, g.b);
      else {
        // potência nuclear não é levada à capitulação: o conflito estaciona
        g.placar = lim(g.placar, nuc(g.a) ? -45 : -100, nuc(g.b) ? 45 : 100);
        // quem não é um dos cinco decide aqui: quem perde pede paz; quem vence só aceita se já cansou
        for (const id of [g.a, g.b]) if (!meu(id)) {
          // a linha dura recusa a paz e aposta na virada; quem foi agredido também resiste mais
          const saldo = id === g.a ? g.placar : -g.placar, outro = id === g.a ? g.b : g.a;
          const teima = G.Forcas.durao(s, id) || (G.Memoria.ver(s, id, outro).v?.[id] || 0) > 40;
          if (saldo < (teima ? -45 : -20) || meses > (teima ? 48 : 24) || estab(id) < (teima ? 15 : 25)) g.paz[id] = s.turno;
        }
        const querem = (id) => g.paz[id] !== undefined && s.turno - g.paz[id] <= 3;
        const colapso = [g.a, g.b].find((id) => estab(id) < 8);
        const termos = () => (Math.abs(g.placar) >= 25 ? encerrar(s, g, g.placar > 0 ? g.a : g.b, 0.4) : encerrar(s, g, null));
        if (colapso && !nuc(colapso)) encerrar(s, g, colapso === g.a ? g.b : g.a);
        else if ((querem(g.a) && querem(g.b)) || (g.mediacao && meses >= 6 && (querem(g.a) || querem(g.b))) || meses >= 60) termos();
      }
    }
  }

  G.Politica = Object.assign(G.Politica, { guerraEntre, inimigos, forcaDe, chanceAtaque, validarAtaque, atacar, apoiarNaGuerra, proporPaz, passoGuerra });
})(globalThis);
