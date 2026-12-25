// Política interna, diplomacia bilateral e guerra entre os cinco (abstrata, sem detalhes militares).
(function (G) {
  const D = G.Dados, W = G.MundoDados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const nome = (id) => D.PERFIS[id].nome;
  const DEMOCRACIAS = ['BRA', 'USA', 'DEU'];
  const TREGUA = 120;

  // ---------- política interna ----------
  const gabinete = (s, id) => Object.fromEntries(W.PASTAS.map((pasta, i) => [pasta, W.SOBRENOMES[id][(s.paises[id].pol.trocas * 2 + i) % W.SOBRENOMES[id].length]]));
  function iniciar(s, id) {
    const p = s.paises[id], m = W.POLITICA[id];
    if (p.pol) return;
    p.pol = { partidos: m.partidos.map(([n, linha, cadeiras]) => ({ nome: n, linha, cadeiras })), governo: m.governo, coalizao: [...m.coalizao], mandatos: 1, trocas: 0,
      grupos: { empresários: 52, sindicatos: 48, militares: 55, 'governos regionais': 50 }, regionais: W.REGIONAIS[id].map(([n, peso]) => ({ nome: n, peso, satisf: 50 })) };
    p.pol.ministros = gabinete(s, id);
  }
  function iniciarDiplomacia(s) {
    s.bil ||= Object.fromEntries(Object.keys(D.RELACOES).map((k) => [k, { confianca: lim(50 + D.RELACOES[k] * 0.4, 0, 100), hist: [] }]));
    s.rompidas ||= {}; s.embargos ||= {}; s.guerras ||= []; s.treguas ||= {};
  }
  const apoio = (s, id) => s.paises[id].pol.coalizao.reduce((t, i) => t + s.paises[id].pol.partidos[i].cadeiras, 0);
  const orientacao = (s, id) => s.paises[id].pol.partidos[s.paises[id].pol.governo].linha;

  // Decisões que passam pelo Legislativo, com o quanto cada uma é difícil de aprovar.
  const VOTACAO = { programa_social: 8, austeridade: -8, cortar_impostos: 6, aumentar_impostos: -14, reforma_institucional: -8, reforma_educacional: -2, politica_migratoria: -4, investir_defesa: 4, programa_nuclear: -15, atacar: -18, invadir: -12 };
  // Devolve null se aprovado, ou o placar se o Legislativo barrou.
  function legislativo(s, id, tipo) {
    if (!(tipo in VOTACAO)) return null;
    const p = s.paises[id], direita = /direita|nacionalista/.test(orientacao(s, id));
    let favor = apoio(s, id) + (p.aprovacao - 45) * 0.45 + VOTACAO[tipo] + (G.Motor.kit.aleatorio(s) - 0.5) * 12;
    if (tipo === 'austeridade' || tipo === 'cortar_impostos') favor += direita ? 8 : -4;
    if (tipo === 'programa_social' || tipo === 'aumentar_impostos') favor += direita ? -6 : 6;
    if (!DEMOCRACIAS.includes(id)) favor = Math.max(favor, 62 + (p.estabilidade - 30) * 0.3);
    return favor >= 50 ? null : Math.round(lim(favor, 0, 49));
  }

  // Como cada decisão agrada ou desagrada os grupos.
  const REACOES = { cortar_impostos: { empresários: 8 }, aumentar_impostos: { empresários: -9, sindicatos: 2 }, austeridade: { sindicatos: -9, empresários: 4, 'governos regionais': -5 },
    programa_social: { sindicatos: 8, empresários: -3 }, investir_defesa: { militares: 9 }, investir_infraestrutura: { 'governos regionais': 7, empresários: 3 }, manter_infraestrutura: { 'governos regionais': 4 },
    investir_industria: { empresários: 5, sindicatos: 4 }, tarifa: { sindicatos: 3, empresários: -3 }, sancao: { empresários: -2 }, embargo: { empresários: -5 }, atacar: { militares: 5, empresários: -12 }, propor_paz: { militares: -5, empresários: 6 } };
  function reagir(s, id, tipo) { for (const [g, v] of Object.entries(REACOES[tipo] || {})) s.paises[id].pol.grupos[g] = lim(s.paises[id].pol.grupos[g] + v, 0, 100); }

  function eleger(s, id, motivo) {
    const k = G.Motor.kit, p = s.paises[id], pol = p.pol, m = W.POLITICA[id], nomes = G.Motor.NOMES[id];
    const antes = pol.governo, humor = p.aprovacao - 45 + (k.aleatorio(s) - 0.5) * 20;
    for (const [i, x] of pol.partidos.entries()) x.cadeiras = Math.max(4, x.cadeiras + (pol.coalizao.includes(i) ? humor * 0.35 : -humor * 0.25) + (k.aleatorio(s) - 0.5) * 6);
    const soma = pol.partidos.reduce((t, x) => t + x.cadeiras, 0);
    for (const x of pol.partidos) x.cadeiras = Math.round(x.cadeiras / soma * 1000) / 10;
    const ordem = pol.partidos.map((_, i) => i).sort((a, b) => pol.partidos[b].cadeiras - pol.partidos[a].cadeiras);
    if (m.sistema === 'parlamentarismo') { // coalizão: maiores partidos até passar de metade, sem os nacionalistas
      pol.coalizao = []; let total = 0;
      for (const i of ordem) if (total <= 50 && (pol.partidos[i].linha !== 'nacionalista' || pol.partidos[i].cadeiras > 45)) { pol.coalizao.push(i); total += pol.partidos[i].cadeiras; }
      pol.governo = pol.coalizao[0];
    } else if (p.aprovacao + (k.aleatorio(s) - 0.5) * 20 < 44) {
      pol.governo = ordem.find((i) => i !== antes);
      pol.coalizao = [pol.governo];
      for (const i of ordem) if (apoio(s, id) < 50 && i !== antes && !pol.coalizao.includes(i) && pol.partidos[i].linha !== 'nacionalista') pol.coalizao.push(i);
    }
    const limite = m.limite && pol.mandatos >= m.limite, muda = pol.governo !== antes || limite;
    if (muda) { p.governante = (p.governante + 1) % nomes.length; pol.mandatos = 1; pol.trocas++; pol.ministros = gabinete(s, id); p.aprovacao = 55; } else { pol.mandatos++; p.estabilidade += 2; }
    k.registrar(s, 'politica', `${motivo} em ${nome(id)}: ${muda ? 'assume ' + nomes[p.governante] + ' (' + pol.partidos[pol.governo].nome + ')' + (limite && pol.governo === antes ? ', porque o antecessor não podia se reeleger' : '') : nomes[p.governante] + ' continua'}; base do governo com ${Math.round(apoio(s, id))}% do ${m.legislativo}.`, id);
  }

  function passoPolitico(s) {
    const k = G.Motor.kit, { ano, mes } = G.Motor.data(s.turno);
    for (const m of D.MARCOS) {
      const meses = (ano - m.ano) * 12 + (mes - m.mes);
      if (m.pais === 'CHN') { // Congresso do Partido: troca a liderança só se a estabilidade estiver baixa
        if (meses >= 0 && !(meses % m.cada)) {
          const p = s.paises.CHN, troca = p.estabilidade + (k.aleatorio(s) - 0.5) * 20 < 45;
          if (troca) { p.governante = (p.governante + 1) % G.Motor.NOMES.CHN.length; p.pol.governo = 1 - p.pol.governo; p.pol.trocas++; p.pol.ministros = gabinete(s, 'CHN'); }
          k.registrar(s, 'politica', `${m.nome} na China: ${troca ? 'assume ' + G.Motor.NOMES.CHN[p.governante] : 'a liderança continua'}.`, 'CHN');
        }
      } else if (meses >= 0 && !(meses % m.cada)) eleger(s, m.pais, m.nome);
    }
    // eleições legislativas de meio de mandato nos EUA
    if (mes === 11 && (ano - 2030) % 4 === 0 && ano >= 2030) {
      const p = s.paises.USA, pol = p.pol, dx = (p.aprovacao - 50) * 0.3 - 2;
      pol.partidos[pol.governo].cadeiras = lim(pol.partidos[pol.governo].cadeiras + dx, 20, 80);
      pol.partidos[1 - pol.governo].cadeiras = 100 - pol.partidos[pol.governo].cadeiras;
      k.registrar(s, 'politica', `Eleições legislativas nos Estados Unidos: o governo fica com ${Math.round(apoio(s, 'USA'))}% do Congresso.`, 'USA');
    }
    for (const id of IDS) {
      const p = s.paises[id], pol = p.pol, so = p.soc;
      if (id === 'DEU' && p.aprovacao < 24 && k.aleatorio(s) < 0.04) eleger(s, id, 'O governo perde a confiança do parlamento; eleição antecipada');
      if (!DEMOCRACIAS.includes(id) && p.estabilidade < 15 && k.aleatorio(s) < 0.05) {
        p.governante = (p.governante + 1) % G.Motor.NOMES[id].length; p.estabilidade = 45; p.aprovacao = 50; pol.trocas++; pol.ministros = gabinete(s, id);
        k.registrar(s, 'politica', `Crise de sucessão em ${nome(id)}: assume ${G.Motor.NOMES[id][p.governante]}.`, id);
      }
      const alvo = { empresários: 52 + (p.cresc - p.potencial) * 8 - Math.max(0, p.inflacao - D.PERFIS[id].metaInf) * 2, sindicatos: 48 - (p.desemprego - D.IND.desemprego[1][id][0]) * 6 - Math.max(0, p.inflacao - D.PERFIS[id].metaInf) * 3, militares: 55 + (p.militar - D.IND.militar[1][id][0]) * 10, 'governos regionais': 50 + (G.Economia.media(p.geo.infra) - p.base.infra) * 2 };
      for (const g of Object.keys(pol.grupos)) pol.grupos[g] = lim(pol.grupos[g] + (alvo[g] - pol.grupos[g]) * 0.05, 0, 100);
      for (const [i, r] of pol.regionais.entries()) r.satisf = lim(r.satisf + (50 + (p.aprovacao - D.PERFIS[id].aprovacao) * 0.6 - (so.pobreza - W.HIP.pobreza[id]) * (i === 1 ? 2 : 1) - r.satisf) * 0.06, 0, 100);
      if (s.turno % 12 === 11) { // um ministro da área mais pressionada pode cair
        if (p.aprovacao < 30) { pol.trocas++; pol.ministros = gabinete(s, id); k.registrar(s, 'politica', `${nome(id)} troca o ministério para tentar recuperar apoio.`, id); }
      }
    }
  }
  // Pressão dos grupos sobre aprovação e estabilidade (entra na conta do motor).
  function pressao(s, id) {
    const pol = s.paises[id].pol, g = Object.values(pol.grupos), m = g.reduce((a, b) => a + b, 0) / g.length;
    const reg = pol.regionais.reduce((t, r) => t + r.satisf * r.peso, 0);
    return { aprov: (m - 51) * 0.12 + (reg - 50) * 0.1, estab: (apoio(s, id) - 55) * 0.12 + (m - 51) * 0.2 };
  }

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
    const disputa = Object.keys(D.REGIOES).filter((k) => s.influencia[k][a] >= 20 && s.influencia[k][b] >= 20).map((k) => D.REGIOES[k][0]);
    return { exporta_para_ele_pct_pib: Math.round(t(a, b) * 10) / 10, depende_dele_em: fornece, disputa_regioes: disputa, confianca: Math.round(confianca(s, a, b)) };
  }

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
    s.guerras.push({ id: 'G' + s.seq++, a: id, b: a, t: s.turno, placar: 0, apoios: {}, paz: {}, baixas: { [id]: 0, [a]: 0 } });
    s.acordos = s.acordos.filter((x) => par(x.de, x.para) !== par(id, a));
    s.relacoes[par(id, a)] = -100; anotar(s, id, a, `${nome(id)} ataca ${nome(a)}.`, -100);
    for (const o of IDS) if (o !== id && o !== a) k.mudaRelacao(s, id, o, m.aliados(s, a).includes(o) ? -35 : -15);
    const p = s.paises[id];
    p.prestigio -= 12; p.rupturas++; s.paises[a].aprovacao += 10; p.aprovacao += 2;
    s.condenacoes[id] = Math.max(s.condenacoes[id] || 0, s.turno + 36);
    k.registrar(s, 'guerra', `GUERRA: ${nome(id)} ataca ${nome(a)}.`, id);
    Object.assign(s.eventos[s.eventos.length - 1], { alvo: a, acao: 'atacar' });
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
    const baixas = `Baixas estimadas: ${IDS.filter((o) => g.baixas[o]).map((o) => `${o} ${Math.round(g.baixas[o])} mil`).join(', ')}.`;
    if (!vencedor) { k.registrar(s, 'guerra', `Cessar-fogo entre ${nome(g.a)} e ${nome(g.b)} depois de ${s.turno - g.t + 1} meses, sem vencedor. ${baixas}`, g.a); anotar(s, g.a, g.b, 'Cessar-fogo sem vencedor.', 4); return; }
    const v = s.paises[vencedor], d = s.paises[perdedor];
    const reparacao = d.pib * 0.04; d.divida += reparacao; v.divida = Math.max(0, v.divida - reparacao);
    for (const r of Object.values(s.influencia)) { const x = r[perdedor] * 0.4; r[perdedor] -= x; r[vencedor] = Math.min(95, r[vencedor] + x); }
    d.prestigio -= 15; v.prestigio += 6; d.defesa *= 0.75; d.estabilidade -= 20; d.aprovacao -= 15; v.aprovacao += 5;
    k.registrar(s, 'guerra', `${nome(perdedor)} capitula diante de ${nome(vencedor)}: paga reparações, perde influência no mundo e fica em trégua por ${TREGUA / 12} anos. ${baixas}`, vencedor);
    anotar(s, g.a, g.b, `${nome(vencedor)} vence a guerra contra ${nome(perdedor)}.`, 0);
    if (DEMOCRACIAS.includes(perdedor)) eleger(s, perdedor, 'A derrota força uma eleição');
    else { d.governante = (d.governante + 1) % G.Motor.NOMES[perdedor].length; d.pol.trocas++; d.pol.ministros = gabinete(s, perdedor); k.registrar(s, 'politica', `A derrota derruba o governo de ${nome(perdedor)}.`, perdedor); }
  }
  function passoGuerra(s) {
    const k = G.Motor.kit;
    for (const g of [...s.guerras]) {
      const [fa, fd] = lados(s, g.a, g.b, g.apoios), meses = s.turno - g.t;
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
        else if ((querem(g.a) && querem(g.b)) || meses >= 60) encerrar(s, g, null);
      }
    }
  }

  G.Politica = { DEMOCRACIAS, VOTACAO, iniciar, iniciarDiplomacia, apoio, orientacao, legislativo, reagir, passoPolitico, pressao, anotar, confianca, passoDiplomatico, interesses,
    guerraEntre, inimigos, forcaDe, chanceAtaque, validarAtaque, atacar, apoiarNaGuerra, proporPaz, passoGuerra };
})(globalThis);
