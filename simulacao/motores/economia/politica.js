// Economia e sociedade · política interna dos cinco: partidos, Legislativo, grupos, eleições.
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
  const VOTACAO = { programa_social: 8, austeridade: -8, cortar_impostos: 6, aumentar_impostos: -14, reforma_institucional: -8, reforma_educacional: -2, politica_migratoria: -4, investir_defesa: 4, programa_nuclear: -4, atacar: -18, invadir: -12 };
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

  G.Politica = Object.assign(G.Politica || {}, { DEMOCRACIAS, VOTACAO, gabinete, iniciar, iniciarDiplomacia, apoio, orientacao, legislativo, reagir, eleger, passoPolitico, pressao });
})(globalThis);
