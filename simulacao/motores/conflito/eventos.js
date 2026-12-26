// Crises e acontecimentos que nascem das condições do mundo. Cada um guarda a causa.
(function (G) {
  const D = G.Dados, W = G.MundoDados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));

  function sortear(s) {
    const k = G.Motor.kit;
    s.crises = s.crises.filter((c) => --c.meses > 0);
    const nova = (chance, tipo, nomeCrise, pais, meses, causa, extra) => {
      if (k.aleatorio(s) >= chance) return false;
      if (s.crises.some((c) => c.tipo === tipo && c.pais === pais)) return false;
      s.crises.push({ tipo, nome: nomeCrise, pais, meses, causa, ...extra });
      k.registrar(s, 'crise', `${nomeCrise}${pais ? ' em ' + D.PERFIS[pais].nome : ' no mundo'}. Causa: ${causa}.`, pais);
      return true;
    };
    const guerras = s.guerras.length, cortes = Object.keys(s.embargos).length + Object.keys(s.sancoes).length;
    const produtorEmGuerra = s.guerras.some((g) => W.BENS.energia.forn[g.a] + W.BENS.energia.forn[g.b] >= 0.1);
    nova(0.003 + (produtorEmGuerra ? 0.08 : 0) + cortes * 0.001, 'energia', 'Choque de energia', null, 10, produtorEmGuerra ? 'guerra envolvendo um grande produtor' : cortes ? 'sanções e embargos apertam o mercado' : 'oscilação do mercado mundial');
    const emQueda = IDS.filter((id) => s.paises[id].cresc < 0.3).length, juros = IDS.reduce((t, id) => t + s.paises[id].eco.taxa, 0) / 5;
    nova(0.001 + (emQueda >= 2 ? 0.03 : 0) + Math.max(0, juros - 8) * 0.004, 'recessao', 'Recessão global', null, 12, emQueda >= 2 ? `${emQueda} grandes economias quase paradas ao mesmo tempo` : juros > 8 ? 'juros altos no mundo' : 'virada do ciclo econômico');
    const saudeMin = Math.min(...IDS.map((id) => s.paises[id].soc.saude));
    nova(0.0008 + Math.max(0, 55 - saudeMin) * 0.0002, 'pandemia', 'Emergência sanitária (doença fictícia)', null, 14, saudeMin < 55 ? 'sistemas de saúde fracos deixam o surto se espalhar' : 'surgimento de um novo agente');
    for (const b of Object.keys(W.BENS)) {
      const fora = IDS.filter((id) => s.guerras.some((g) => g.a === id || g.b === id)).reduce((t, id) => t + W.BENS[b].forn[id], 0);
      if (fora > 0.1) nova(fora * 0.15, 'abastecimento', `Crise de abastecimento de ${W.BENS[b].nome}`, null, 8, 'fornecedores importantes em guerra', { bem: b });
    }
    for (const id of IDS) {
      const p = s.paises[id], so = p.soc, e = p.eco, razao = p.divida / p.pib * 100, clima = W.GEOGRAFIA[id].clima;
      const aquecimento = 1 + s.turno / 600; // o clima piora devagar ao longo das décadas
      const fragil = [razao > 100 && `dívida de ${Math.round(razao)}% do PIB`, p.inflacao > D.PERFIS[id].metaInf + 5 && 'inflação descontrolada', e.reservas < p.pib * 0.05 && 'reservas baixas', e.divExt > 100 && 'dívida externa alta', e.cambio < 75 && 'moeda em queda'].filter(Boolean);
      nova(0.0005 + fragil.length * 0.004 + Math.max(0, razao - 100) * 0.0001, 'financeira', 'Crise financeira', id, 9, fragil.join(', ') || 'choque nos mercados');
      const queixas = [p.aprovacao < 35 && 'governo impopular', p.desemprego > D.IND.desemprego[1][id][0] + 2 && 'desemprego alto', so.pobreza > W.HIP.pobreza[id] + 4 && 'pobreza em alta', p.pol.grupos.sindicatos < 30 && 'sindicatos em choque com o governo'].filter(Boolean);
      nova(0.0015 + queixas.length * 0.025, 'protestos', 'Onda de protestos', id, 4, queixas.join(', ') || 'descontentamento difuso');
      nova((G.Politica.apoio(s, id) < 45 ? 0.012 : 0) + (p.estabilidade < 30 ? 0.04 : 0), 'instabilidade', 'Instabilidade política', id, 6, G.Politica.apoio(s, id) < 45 ? 'governo sem maioria no parlamento' : 'instituições enfraquecidas');
      nova(0.0006 + (100 - p.geo.recursos.agua) * clima.seca * 0.00007 * aquecimento, 'seca', 'Seca severa', id, 6, p.geo.recursos.agua < 55 ? 'água escassa e estiagem' : 'estiagem prolongada');
      nova(clima.enchente * 0.0035 * aquecimento * (1 + Math.max(0, 70 - p.geo.infra.rodovias) / 100), 'enchente', 'Grandes enchentes', id, 3, 'chuvas extremas sobre infraestrutura vulnerável');
      nova(0.002, 'desastre', 'Desastre natural', id, 3, 'evento geológico ou climático');
      const fora = s.guerras.some((g) => g.a === id || g.b === id) || (so.migracao > 3.5 && p.desemprego > D.IND.desemprego[1][id][0] + 1);
      nova(fora ? 0.02 : 0, 'migratoria', 'Crise migratória', id, 8, so.migracao > 3.5 ? 'muita chegada com o mercado de trabalho fraco' : 'guerra desloca a população');
      if (k.aleatorio(s) < 0.0004 * p.pd * (so.qualif / 60)) {
        const area = ['inteligência artificial', 'energia limpa', 'biotecnologia', 'materiais avançados', 'computação'][Math.floor(k.aleatorio(s) * 5)];
        p.tec += 2; p.prestigio += 1; p.eco.produtividade *= 1.01;
        k.registrar(s, 'avanco', `Avanço em ${area} em ${D.PERFIS[id].nome}, fruto de pesquisa (${p.pd}% do PIB) e mão de obra qualificada.`, id);
      }
      const r = p.geo.recursos;
      if (k.aleatorio(s) < (p.explorando > s.turno ? 0.02 : 0.0006) * ((r.petroleo + r.minerais) / 150)) {
        const bem = r.petroleo >= r.minerais ? 'petroleo' : 'minerais';
        r[bem] = lim(r[bem] + 12, 0, 100); if (bem === 'petroleo') p.energiaImp = lim(p.energiaImp - 6, -100, 100); else p.industria += 0.4;
        k.registrar(s, 'avanco', `${D.PERFIS[id].nome} descobre grandes reservas de ${bem === 'petroleo' ? 'petróleo' : 'minerais'}${p.explorando > s.turno ? ' graças à exploração financiada pelo governo' : ''}.`, id);
      }
    }
  }
  // Efeito direto das crises novas na aprovação e na estabilidade.
  function humor(s, id) {
    const r = { aprov: 0, estab: 0 };
    for (const c of s.crises.filter((x) => x.pais === id)) {
      if (c.tipo === 'seca' || c.tipo === 'enchente') r.aprov -= 2;
      if (c.tipo === 'instabilidade') { r.estab -= 12; r.aprov -= 3; }
      if (c.tipo === 'migratoria') { r.aprov -= 3; r.estab -= 3; }
    }
    return r;
  }
  G.Eventos = { sortear, humor };
})(globalThis);
