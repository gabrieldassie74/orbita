// Economia interdependente, sociedade e geografia. Tudo determinístico; cada efeito fica registrado em p.causas.
(function (G) {
  const D = G.Dados, W = G.MundoDados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const media = (o) => Object.values(o).reduce((a, b) => a + b, 0) / Object.values(o).length;

  function iniciar(s, id) {
    const p = s.paises[id], obs = (k) => W.OBS[k][1][id], h = (k) => W.HIP[k][id];
    p.eco ||= {
      ppp: obs('ppp'), cambio: 100, precos: 1, reservas: obs('reservas'), divExt: h('divExt'), ied: h('ied'), arrec: obs('imposto'), consGov: h('consGov'),
      invest: obs('invPib'), produtividade: 100, setores: { ...W.SETORES[id] }, falta: {}, taxa: D.PERFIS[id].metaInf + 2
    };
    p.soc ||= {
      nasc: obs('nasc'), mort: obs('mort'), expvida: obs('expvida'), urban: obs('urban'), jovens: obs('jovens'), idosos: obs('idosos'), gini: obs('gini'),
      escolar: h('escolar'), qualif: h('qualif'), pobreza: h('pobreza'), saude: h('saude'), particip: h('particip'), migracao: h('migracao'), politicaMig: 0,
      renda: obs('ppp') / p.pop * 1000, condicoes: 0
    };
    p.geo ||= { recursos: { ...W.RECURSOS[id] }, infra: { ...W.INFRA[id] } };
    p.base ||= { infra: media(W.INFRA[id]), qualif: h('qualif'), ativos: 100 - obs('jovens') - obs('idosos'), invest: obs('invPib') };
    p.causas ||= { cresc: {}, inf: {} };
    atualizarContas(s, id);
  }

  const emGuerra = (s, a, b) => (s.guerras || []).some((g) => (g.a === a && g.b === b) || (g.a === b && g.b === a));
  // Fração do fornecimento de "de" que não chega a "para".
  const bloqueio = (s, de, para) => (emGuerra(s, de, para) || s.embargos?.[de + '>' + para] ? 1 : s.sancoes[de + '>' + para] || s.sancoes[para + '>' + de] ? 0.5 : 0);

  // Quanto falta de cada bem (0 a 1). Sanções, embargos, guerras e crises mundiais cortam a cadeia.
  function faltas(s, id) {
    const r = {};
    for (const [k, b] of Object.entries(W.BENS)) {
      let cortado = IDS.filter((o) => o !== id).reduce((t, o) => t + b.forn[o] * bloqueio(s, o, id), 0);
      for (const c of s.crises) {
        if (c.tipo === 'energia' && k === 'energia') cortado += 0.12;
        if (c.tipo === 'abastecimento' && c.bem === k) cortado += 0.2;
        if (c.tipo === 'seca' && k === 'alimentos') cortado += W.BENS.alimentos.forn[c.pais] * 0.4;
      }
      // guerra entre outros países também atrapalha o mercado mundial
      for (const g of s.guerras || []) if (g.a !== id && g.b !== id) cortado += ((b.forn[g.a] || 0) + (b.forn[g.b] || 0)) * 0.15;
      let dep = b.dep[id];
      if (k === 'energia') dep = lim(s.paises[id].energiaImp / 100, 0, 1);
      r[k] = dep * lim(cortado, 0, 1);
    }
    return r;
  }

  // Contribuições ao crescimento e à inflação (pontos ao ano). Começam em zero e só mudam quando o mundo muda.
  function termos(s, id) {
    const p = s.paises[id], e = p.eco, so = p.soc, b = p.base, cresc = {}, inf = {};
    e.falta = faltas(s, id);
    e.adapta ||= {};
    for (const [k, bruto] of Object.entries(e.falta)) {
      // com o tempo (uns três anos) o país acha outros fornecedores e produz parte em casa
      e.adapta[k] = (e.adapta[k] || 0) + (bruto - (e.adapta[k] || 0)) * 0.03;
      const v = bruto - 0.8 * e.adapta[k];
      if (v <= 0.005) continue; cresc['falta de ' + W.BENS[k].nome] = -v * W.BENS[k].peso * 3.5; inf['falta de ' + W.BENS[k].nome] = v * W.BENS[k].peso * 5;
    }
    cresc['infraestrutura'] = Math.min(0.35, (media(p.geo.infra) - b.infra) * 0.025); // obra ajuda, com retorno decrescente
    cresc['qualificação da população'] = (so.qualif - b.qualif) * 0.015;
    cresc['população em idade de trabalhar'] = Math.max(-0.7, (100 - so.jovens - so.idosos - b.ativos) * 0.12); // a economia se adapta ao envelhecimento
    cresc['investimento'] = (e.invest - b.invest) * 0.06;
    cresc['câmbio nas exportações'] = (100 - e.cambio) * 0.006;
    // quanto mais rica a economia fica, mais difícil crescer (convergência)
    if (s.fronteira) { // mesma regra dos demais países: o estágio é estrutural, o ciclo sobe e desce
      cresc['ciclo econômico'] = G.Desenvolvimento.doCiclo(s, id);
      cresc['estágio de desenvolvimento'] = G.Desenvolvimento.ritmo(s, id) - cresc['ciclo econômico'] - D.PERFIS[id].potencial;
    }
    inf['câmbio'] = (100 - e.cambio) * 0.03;
    for (const c of s.crises.filter((x) => x.pais === id || !x.pais)) {
      if (c.tipo === 'seca') { cresc['seca'] = -0.8; inf['seca'] = 1.5; }
      if (c.tipo === 'enchente') { cresc['enchente'] = -0.5; inf['enchente'] = 0.6; }
      if (c.tipo === 'migratoria') cresc['crise migratória'] = -0.3;
      if (c.tipo === 'instabilidade') cresc['instabilidade política'] = -0.8;
      if (c.tipo === 'abastecimento') inf['crise de abastecimento'] = 0.6;
    }
    for (const g of s.guerras || []) if (g.a === id || g.b === id) { cresc['guerra'] = (cresc['guerra'] || 0) - (g.b === id ? 3 : 1.8); inf['guerra'] = (inf['guerra'] || 0) + 2.5; }
    for (const k of Object.keys(s.rompidas || {})) if (k.split('-').includes(id)) cresc['relações rompidas'] = (cresc['relações rompidas'] || 0) - 0.05;
    return { cresc, inf };
  }

  // Contas derivadas: PIB = consumo + investimento + governo + exportações - importações.
  function atualizarContas(s, id) {
    const p = s.paises[id], e = p.eco, obs = (k) => W.OBS[k][1][id], M = G.Motor;
    const esc = p.pib / p.pib0;
    const parceiros = IDS.filter((o) => o !== id);
    const x0 = obs('expPib') / 100 * p.pib0, m0 = obs('impPib') / 100 * p.pib0;
    const fx = parceiros.reduce((t, o) => t + M.fluxo(s, id, o), 0), fm = parceiros.reduce((t, o) => t + M.fluxo(s, o, id), 0);
    const bx = parceiros.reduce((t, o) => t + D.COMERCIO[id][o], 0), bm = parceiros.reduce((t, o) => t + D.COMERCIO[o][id], 0);
    const corte = 1 - media(e.falta || { a: 0 }) * 0.3;
    e.exp = (x0 + (fx - bx * esc) / esc) * esc * lim(1 + (100 - e.cambio) * 0.003, 0.8, 1.2) * corte;
    e.imp = (m0 + (fm - bm * esc) / esc) * esc * lim(1 - (100 - e.cambio) * 0.002, 0.85, 1.15) * corte;
    e.saldo = e.exp - e.imp;
    e.inv = e.invest / 100 * p.pib;
    e.gov = e.consGov / 100 * p.pib;
    e.consumo = p.pib - e.inv - e.gov - e.saldo;
    e.nominal = p.pib * e.precos * e.cambio / 100;
    e.fiscal = -(p.ultimoDeficit || 0) * 12 / p.pib * 100;
    e.gasto = e.arrec - e.fiscal;
  }

  function atualizar(s, id, crescAntes) {
    const p = s.paises[id], e = p.eco, so = p.soc, perfil = D.PERFIS[id];
    e.precos *= 1 + p.inflacao / 1200;
    e.taxa = lim(perfil.metaInf + 2 + p.juros * 2 + Math.max(0, p.inflacao - perfil.metaInf) * 0.8, 0, 45);
    const financeira = s.crises.some((c) => c.tipo === 'financeira' && c.pais === id), guerra = (s.guerras || []).some((g) => g.a === id || g.b === id);
    const alvoCambio = lim(100 + (e.taxa - perfil.metaInf - 2) * 1.5 - (p.inflacao - perfil.metaInf) * 2.5 + (e.saldo || 0) / p.pib * 80 - (W.OBS.expPib[1][id] - W.OBS.impPib[1][id]) * 0.8 - (financeira ? 25 : 0) - (guerra ? 12 : 0) - (s.condenacoes[id] > s.turno ? 8 : 0), 40, 160);
    e.cambio = lim(e.cambio + (alvoCambio - e.cambio) * 0.06, 35, 170);
    e.reservas = Math.max(0, e.reservas + (W.OBS.reservas[1][id] * p.pib / p.pib0 - e.reservas) * 0.01 + (e.saldo || 0) / 12 * 0.15 - (financeira ? e.reservas * 0.04 : 0) - (e.cambio < 80 ? e.reservas * 0.008 : 0));
    e.divExt = lim(e.divExt - (e.saldo || 0) / p.pib * 4 + (100 - e.cambio) * 0.003 + (W.OBS.expPib[1][id] - W.OBS.impPib[1][id]) * 0.04, 2, 300);
    const risco = (financeira ? 0.6 : 0) + (guerra ? 0.3 : 0) + (p.estabilidade < 35 ? 0.2 : 0);
    e.ied = Math.max(0, e.ied + (W.HIP.ied[id] * (1 - risco) * (s.condenacoes[id] > s.turno ? 0.4 : 1) - e.ied) * 0.08);
    const alvoInv = p.base.invest - (e.taxa - perfil.metaInf - 2) * 0.35 + (p.cresc - p.potencial) * 0.6 + (e.ied - W.HIP.ied[id]) / p.pib * 100 - (guerra ? 3 : 0);
    e.invest = lim(e.invest + (alvoInv - e.invest) * 0.05, 8, 48);
    e.produtividade *= 1 + (p.cresc - 0.2) / 1200 * 0.6;
    // setores: tecnologia cresce com pesquisa; energia e agro dependem de recursos; serviços absorvem o resto
    const st = e.setores, st0 = W.SETORES[id];
    st.tecnologia += (lim(st0.tecnologia + (p.tec - perfil.tec) * 0.12 - (e.falta.semicondutores || 0) * 8, 1, 30) - st.tecnologia) * 0.02;
    st.industria += (lim(st0.industria + (p.industria - D.IND.industria[1][id][0]) * 0.6 - (e.falta.maquinas || 0) * 10 - (e.falta.energia || 0) * 12, 5, 45) - st.industria) * 0.03;
    st.energia += (lim(st0.energia - (p.energiaImp - D.IND.energiaImp[1][id][0]) * 0.05, 1, 30) - st.energia) * 0.02;
    st.agro += (lim(st0.agro - (s.crises.some((c) => c.tipo === 'seca' && c.pais === id) ? 1.5 : 0), 0.5, 15) - st.agro) * 0.05;
    st.servicos = 100 - st.agro - st.industria - st.energia - st.tecnologia;
    // a carga tributária volta devagar ao padrão do país
    const a0 = W.OBS.imposto[1][id];
    e.arrec = lim(e.arrec + (a0 - e.arrec) * 0.01, a0 - 3, a0 + 5);
    sociedade(s, id);
    geografia(s, id);
    atualizarContas(s, id);
  }

  function sociedade(s, id) {
    const p = s.paises[id], so = p.soc, h = (k) => W.HIP[k][id], obs = (k) => W.OBS[k][1][id];
    const guerra = (s.guerras || []).some((g) => g.a === id || g.b === id), pandemia = s.crises.some((c) => c.tipo === 'pandemia' && (!c.pais || c.pais === id));
    // natalidade cai devagar com urbanização e escolaridade; a morte sobe com o envelhecimento e cai com a saúde
    so.nasc = Math.max(5, so.nasc - 0.003 - (so.urban - obs('urban')) * 0.00002 - (guerra ? 0.02 : 0) + (guerra ? 0 : (obs('nasc') * 0.8 - so.nasc) * 0.0005));
    const mortAlvo = obs('mort') + (so.idosos - obs('idosos')) * 0.28 - (so.saude - h('saude')) * 0.05 + (pandemia ? 2.5 : 0) + (guerra ? 0.8 : 0);
    so.mort += (mortAlvo - so.mort) * (pandemia || guerra ? 0.3 : 0.05);
    so.expvida = lim(so.expvida + 0.008 * Math.max(0, 92 - so.expvida) / 15 + (so.saude - h('saude')) * 0.0006 - (pandemia ? 0.08 : 0) - (guerra ? 0.05 : 0), 45, 95);
    const migAlvo = lim(h('migracao') + (D.IND.desemprego[1][id][0] - p.desemprego) * 0.4 + so.politicaMig * 2.5 - (guerra ? 4 : 0), -12, 12);
    so.migracao += (migAlvo - so.migracao) * 0.05;
    p.pop *= 1 + (so.nasc - so.mort + so.migracao) / 12000;
    // estrutura etária: entram nascidos, saem os que completam 15 e 65 anos, morrem sobretudo idosos
    const adultos = 100 - so.jovens - so.idosos;
    so.jovens = lim(so.jovens + (so.nasc / 10 - so.jovens / 15) / 12, 8, 45);
    so.idosos = lim(so.idosos + (adultos / 47 - so.idosos / (so.expvida - 63)) / 12 * 0.9, 4, 45);
    so.urban = lim(so.urban + 0.02 * (95 - so.urban) / 30 * (p.cresc > 0 ? 1 : 0.4), 20, 95);
    so.escolar = lim(so.escolar + 0.004 * Math.max(0, 16.5 - so.escolar) / 6 + (p.potencial - D.PERFIS[id].potencial) * 0.004, 4, 18);
    so.qualif = lim(so.qualif + (h('qualif') + (so.escolar - h('escolar')) * 7 - so.qualif) * 0.02, 10, 100);
    so.saude = lim(so.saude + (h('saude') + Math.log(Math.max(0.3, p.pib / p.pop / (p.pib0 / D.IND.pop[1][id][0]))) * 12 - (guerra ? 10 : 0) - so.saude) * 0.01, 10, 100);
    so.renda = p.eco.ppp / p.pop * 1000;
    const renda0 = obs('ppp') / D.IND.pop[1][id][0] * 1000;
    const pobAlvo = lim(h('pobreza') * Math.pow(renda0 / so.renda, 0.8) + (p.desemprego - D.IND.desemprego[1][id][0]) * 1.2 + Math.max(0, p.inflacao - D.PERFIS[id].metaInf - 3) * 0.5 + (so.gini - obs('gini')) * 0.6, 1, 70);
    so.pobreza += (pobAlvo - so.pobreza) * 0.04;
    so.gini = lim(so.gini + (obs('gini') + (p.desemprego - D.IND.desemprego[1][id][0]) * 0.3 - so.gini) * 0.008, 22, 65);
    so.particip = lim(so.particip + (h('particip') - (p.desemprego - D.IND.desemprego[1][id][0]) * 0.4 - (so.idosos - obs('idosos')) * 0.3 - so.particip) * 0.03, 40, 80);
    so.condicoes = lim(0.3 * so.saude + 0.25 * so.qualif + 0.25 * (100 - so.pobreza * 2) + 0.2 * (100 - so.gini), 0, 100);
  }

  function geografia(s, id) {
    const p = s.paises[id], infra = p.geo.infra, aperto = p.divida / p.pib > 1.2 ? 1.6 : 1;
    // sem manutenção a infraestrutura se deteriora; o orçamento normal repõe quase tudo
    for (const k of Object.keys(infra)) infra[k] = lim(infra[k] + (W.INFRA[id][k] - infra[k]) * 0.004 - 0.01 * (aperto - 1), 5, 100);
    for (const g of s.guerras || []) if (g.b === id) for (const k of Object.keys(infra)) infra[k] = lim(infra[k] - 0.35, 5, 100);
    for (const c of s.crises) if (c.pais === id && (c.tipo === 'enchente' || c.tipo === 'desastre')) for (const k of ['rodovias', 'ferrovias']) infra[k] = lim(infra[k] - 0.4, 5, 100);
    // recursos não renováveis se esgotam bem devagar
    for (const k of ['petroleo', 'gas']) p.geo.recursos[k] = Math.max(0, p.geo.recursos[k] - p.geo.recursos[k] * 0.0004);
  }

  // O crescimento do PIB por paridade acompanha o PIB real.
  const antesDoPib = (s, id) => { const p = s.paises[id]; p.eco.ppp *= 1 + p.cresc / 1200; };

  G.Economia = { iniciar, termos, atualizar, antesDoPib, faltas, emGuerra, media };
})(globalThis);
