// Exploração além da órbita da Terra: Lua, Marte, asteroides e planetas. Apoia-se no programa espacial que já existe
// (projetos.js) e não o repete. Um passo por ano, sem IA. Custos, chances e prazos são hipóteses do modelo.
(function (G) {
  const W = G.Mundo, P = G.Projetos, IDS = G.Dados.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const um = (v) => Math.round(v * 10) / 10;
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const anotar = (s, texto, pais) => G.Motor.kit.registrar(s, 'espaco', texto, IDS.includes(pais) ? pais : null);
  const nome = (i) => (i === 'ESA' ? 'a Agência Espacial Europeia' : W.nome(i));
  const Nome = (i) => (i === 'ESA' ? 'A Agência Espacial Europeia' : W.nome(i));

  // Cada degrau: [nome, custo em anos de esforço de um programa de ponta, chance, exigências]
  // exigências: capacidades mundiais amadurecidas em décadas (propulsão, suporte de vida, robótica, uso de recursos locais)
  const DESTINOS = {
    observatorios: { nome: 'observatórios', degraus: [
      ['observatório de porte mundial', 3, 0.85, {}], ['rede internacional de radiotelescópios', 6, 0.75, {}], ['grande telescópio espacial', 16, 0.65, { robotica: 20 }],
      ['observatório no lado oculto da Lua', 45, 0.5, { robotica: 55, propulsao: 30 }]] },
    lua: { nome: 'Lua', degraus: [
      ['sonda em órbita', 2, 0.8, {}], ['pouso robótico', 3, 0.65, {}], ['retorno de amostras', 5, 0.65, { robotica: 15 }],
      ['missão tripulada', 14, 0.6, { suporte: 18, propulsao: 15 }], ['base científica temporária', 18, 0.65, { suporte: 32, robotica: 30 }],
      ['instalação permanente', 40, 0.55, { suporte: 50, insitu: 30 }], ['presença humana contínua', 60, 0.5, { suporte: 66, insitu: 50 }]] },
    marte: { nome: 'Marte', degraus: [
      ['sonda em órbita', 4, 0.7, {}], ['pouso robótico', 7, 0.55, { robotica: 12 }], ['retorno de amostras', 16, 0.5, { robotica: 35, propulsao: 25 }],
      ['missão tripulada', 45, 0.45, { suporte: 60, propulsao: 55 }], ['base científica temporária', 70, 0.45, { suporte: 70, insitu: 50 }],
      ['instalação permanente', 130, 0.4, { suporte: 80, insitu: 68, propulsao: 68 }], ['colônia com presença contínua', 220, 0.35, { suporte: 90, insitu: 82, propulsao: 78 }]] },
    asteroides: { nome: 'asteroides', degraus: [
      ['sonda a um asteroide', 4, 0.7, {}], ['coleta de amostras', 8, 0.6, { robotica: 20 }], ['prospecção de recursos', 14, 0.6, { robotica: 40 }],
      ['extração experimental', 45, 0.45, { robotica: 62, insitu: 55, propulsao: 50 }], ['exploração econômica', 110, 0.35, { robotica: 80, insitu: 75, propulsao: 70 }]] },
    planetas: { nome: 'outros planetas e luas', degraus: [['sonda de passagem', 4, 0.75, {}], ['sonda em órbita', 10, 0.65, { propulsao: 20 }], ['pouso em lua distante', 24, 0.45, { propulsao: 40, robotica: 45 }]] }
  };
  const TECNOLOGIAS = { propulsao: 'Propulsão', suporte: 'Suporte de vida', robotica: 'Robótica autônoma', insitu: 'Uso de recursos locais' };
  const RECURSOS = { lua: ['Gelo de água no polo sul', 'Metais no regolito', 'Hélio-3'], marte: ['Gelo subterrâneo', 'Dióxido de carbono para combustível', 'Minerais'], asteroides: ['Água', 'Ferro e níquel', 'Metais do grupo da platina'] };
  // Situação aproximada de 2025/2026: quantos degraus cada um já alcançou alguma vez.
  const PARTIDA = { CHL: { observatorios: 1 }, ZAF: { observatorios: 1 }, AUS: { observatorios: 1 }, USA: { observatorios: 3, lua: 4, marte: 2, asteroides: 2, planetas: 2 }, CHN: { lua: 3, marte: 2, asteroides: 0, planetas: 0 }, RUS: { lua: 3, planetas: 1 }, JPN: { lua: 2, asteroides: 2, planetas: 1 }, IND: { lua: 2, marte: 1 }, ESA: { observatorios: 2, lua: 1, marte: 1, asteroides: 1, planetas: 2 }, ARE: { marte: 1 } };
  const FOCOS = { equilibrado: 'equilibrado', observatorios: 'observatórios e astronomia', ciencia: 'ciência e sondas', lua: 'exploração lunar', marte: 'Marte', asteroides: 'recursos espaciais', nenhum: 'só órbita da Terra' };
  const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const esa = (s) => s.orgs.find((o) => o.nome.startsWith('Agência Espacial Europeia') && !o.fim);

  function iniciar(s) {
    if (s.cosmos) return;
    for (const [n, m] of [['Agência Espacial Europeia (ESA)', 'AUT BEL CHE CZE DEU DNK ESP EST FIN FRA GBR GRC HUN IRL ITA LUX NLD NOR POL PRT ROU SWE SVN'], ['Organização de Cooperação Espacial da Ásia-Pacífico', 'BGD CHN IRN MNG PAK PER THA TUR']])
      if (!s.orgs.some((o) => o.nome === n)) s.orgs.push({ id: 'E' + (n.startsWith('Ag') ? 1 : 2), nome: n, tipo: 'ciencia', membros: m.split(' '), fundadores: null, desde: null, lider: null, regra: 'consenso', veto: [], efet: 60, contrib: 0.02, suspensos: [], hist: [], fim: null });
    s.cosmos = { prog: {}, tec: { propulsao: 8, suporte: 8, robotica: 10, insitu: 2 }, recursos: {}, bases: [], empresas: [], marcos: [] };
    for (const [c, l] of Object.entries(RECURSOS)) s.cosmos.recursos[c] = l.map((n, i) => ({ nome: n, saber: c === 'lua' && i === 0 ? 35 : 10, viavel: false }));
    for (const [iso, v] of Object.entries(PARTIDA)) { const p = programa(s, iso); Object.assign(p.nivel, v); Object.assign(p.feito, v); p.exp = iso === 'USA' ? 40 : iso === 'CHN' || iso === 'ESA' ? 28 : 14; }
    s.multi.push({ id: 'M-espaco', nome: 'Tratado do Espaço Exterior', cat: 'espaco', proponente: null, convidados: [], assinaram: [], partes: W.ISOS.filter((i) => W.ATORES.includes(i) || ['CHE', 'BEL', 'AUT', 'CZE', 'DNK', 'FIN', 'GRC', 'HUN', 'PRT', 'ROU', 'NOR', 'NZL', 'ARE', 'PRK'].includes(i)), status: 'vigente', rigor: 2, fiscal: false, desde: null, ate: null, efet: 70, hist: [] });
  }
  function programa(s, iso) {
    return (s.cosmos.prog[iso] ||= { nivel: { observatorios: 0, lua: 0, marte: 0, asteroides: 0, planetas: 0 }, feito: { observatorios: 0, lua: 0, marte: 0, asteroides: 0, planetas: 0 }, exp: 0, foco: null, alvo: null, investido: 0, falhas: 0, parado: 0 });
  }

  // Esforço anual: capacidade espacial já construída × tamanho da economia × estabilidade. 1 = potência de ponta no início.
  function esforco(s, iso) {
    if (iso === 'ESA') { const o = esa(s); return o ? Math.min(0.9, o.membros.reduce((a, m) => a + base(s, m), 0) * 0.28) : 0; }
    let e = base(s, iso);
    if (esa(s)?.membros.includes(iso)) e *= 0.6; // parte do orçamento vai para o programa conjunto
    return e + s.cosmos.empresas.filter((c) => c.pais === iso && !c.fim).length * 0.08;
  }
  function base(s, iso) {
    const g = s.prog[iso]?.esp;
    if (!g) return 0;
    const cap = W.cap(s, iso), nivel = (g.pd + g.formacao + g.infra + g.ciencia + g.lancadores * 2 + g.avancadas) / 700;
    const pessoas = 0.7 + Math.min(120, s.paises[iso]?.soc.escolar * 8 || s.nac[iso]?.sup || 40) / 250, fabricas = 0.8 + Math.min(40, s.paises[iso]?.industria ?? s.nac[iso]?.ind ?? 15) / 100;
    // sem lançadores próprios, só faz astronomia em terra (ou participa como parceiro)
    if (g.lancadores < 30 || nivel < 0.3) return g.ciencia >= 15 || PARTIDA[iso] ? 0.06 * Math.pow(cap.pib / 1000, 0.25) * pessoas * (cap.crise ? 0.4 : 1) : 0;
    // o orçamento cresce com a economia, mas bem menos que ela (há outras prioridades)
    return lim(pessoas * fabricas * Math.pow(nivel, 2) * Math.pow(cap.pib / 25000, 0.35) * (cap.estab < 35 ? 0.3 : 1) * (cap.crise ? 0.4 : 1), 0, 1.6);
  }

  function focoDe(s, iso) {
    const p = programa(s, iso);
    if (p.foco) return p.foco;
    if (iso === 'ESA') return 'ciencia';
    if ((s.prog[iso]?.esp.lancadores || 0) < 30) return 'observatorios';
    const h = hash(iso + s.semente) % 100, prio = W.prioridades(s, iso);
    return h < 25 ? 'ciencia' : h < 65 + prio.autonomia * 10 ? 'lua' : h < 82 ? 'marte' : h < 92 && prio.crescimento > 0.6 ? 'asteroides' : 'equilibrado';
  }
  // Próximo degrau que o país persegue, conforme o foco e o que a tecnologia da época permite.
  function escolher(s, iso) {
    const p = programa(s, iso), foco = focoDe(s, iso);
    if (foco === 'nenhum') return null;
    const ordem = (s.prog[iso]?.esp.lancadores || 0) < 30 && iso !== 'ESA' ? ['observatorios'] : { observatorios: ['observatorios', 'planetas'], ciencia: ['planetas', 'observatorios', 'asteroides', 'marte', 'lua'], lua: ['lua', 'observatorios', 'planetas', 'marte'], marte: ['marte', 'lua', 'planetas'], asteroides: ['asteroides', 'lua', 'planetas'], equilibrado: ['lua', 'marte', 'asteroides', 'planetas', 'observatorios'] }[foco];
    const possivel = (d) => { const g = DESTINOS[d].degraus[p.feito[d] < p.nivel[d] ? p.feito[d] : p.nivel[d]]; return g && (s.prog[iso]?.esp.lancadores >= 30 || iso === 'ESA' || p.nivel[d] < 2) && Object.entries(g[3]).every(([k, v]) => s.cosmos.tec[k] >= v); };
    // quem já mantém base na Lua costuma voltar os olhos para Marte
    if (foco === 'lua' && p.nivel.lua >= 5 && p.nivel.marte < 6 && hash(iso + 'm' + s.semente) % 3 > 0 && possivel('marte')) return 'marte';
    if (foco === 'equilibrado') return ordem.filter(possivel).sort((a, b) => p.nivel[a] - p.nivel[b])[0] || null;
    return ordem.find(possivel) || null;
  }

  function parceiroPara(s, iso, d) {
    return [...W.ATORES, 'ESA'].filter((o) => o !== iso && s.cosmos.prog[o] && (o === 'ESA' || (iso !== 'ESA' && W.rel(s, iso, o) >= 40)) && s.cosmos.prog[o].alvo === d && s.cosmos.prog[o].nivel[d] <= programa(s, iso).nivel[d]).sort((a, b) => (b === 'ESA' ? 0 : W.rel(s, iso, b)) - (a === 'ESA' ? 0 : W.rel(s, iso, a)))[0] || null;
  }

  function missao(s, iso) {
    const p = programa(s, iso), e = esforco(s, iso);
    if (!e) { // sem verba ou sem lançadores: a experiência se perde com o tempo
      if (++p.parado > 3) p.exp = um(p.exp * 0.96);
      return;
    }
    p.parado = 0;
    const conta = s.paises[iso]; // a exploração disputa orçamento com o resto
    if (conta) conta.gastos.push({ c: um(Math.min(0.15, 0.05 * e)), m: 12 });
    const d = escolher(s, iso);
    if (p.alvo && d !== p.alvo) p.investido = um(p.investido * 0.6); // mudar de rumo desperdiça parte do feito
    p.alvo = d;
    if (!d) return;
    const refaz = p.feito[d] < p.nivel[d]; // capacidade perdida há muito tempo precisa ser reconstruída
    const i = refaz ? p.feito[d] : p.nivel[d], [degrau, custo, chance, req] = DESTINOS[d].degraus[i];
    const precisa = custo * (refaz ? 0.5 : 1);
    const parc = parceiroPara(s, iso, d), ajuda = parc ? Math.min(e, esforco(s, parc)) * 0.4 : 0;
    p.investido = um(p.investido + (e + ajuda) * (1 + p.exp / 250));
    p.exp = um(Math.min(100, p.exp + e * 0.5));
    for (const k of Object.keys(req)) s.cosmos.tec[k] = Math.min(100, um(s.cosmos.tec[k] + 0.05));
    if (p.investido < precisa) return;
    if (rnd(s) > chance + p.exp / 500) {
      p.investido = um(precisa * 0.6); p.falhas++;
      anotar(s, `${Nome(iso)} fracassa em ${DESTINOS[d].nome} (${degrau}); o programa atrasa anos.`, iso);
      return;
    }
    p.investido = 0; p.feito[d] = i + 1;
    if (refaz) return anotar(s, `${Nome(iso)} volta a dominar: ${degrau} (${DESTINOS[d].nome}).`, iso);
    p.nivel[d] = i + 1;
    const inedito = !s.cosmos.marcos.some((m) => m.d === d && m.n === i + 1) && !Object.entries(PARTIDA).some(([, v]) => (v[d] || 0) >= i + 1);
    if (inedito) s.cosmos.marcos.push({ d, n: i + 1, iso, t: s.turno });
    anotar(s, `${Nome(iso)} alcança: ${degrau} (${DESTINOS[d].nome})${parc ? `, em cooperação com ${nome(parc)}` : ''}${inedito ? '. É a primeira vez na história' : ''}.`, iso);
    premiar(s, iso, d, i + 1, inedito);
    if (parc) { if (parc !== 'ESA' && iso !== 'ESA') W.mudaRel(s, iso, parc, 6); const q = programa(s, parc); q.exp = um(Math.min(100, q.exp + 4)); }
    if ((d === 'lua' || d === 'marte') && i + 1 >= 5) base_(s, iso, d, i + 1);
  }
  function base_(s, iso, d, n) {
    let b = s.cosmos.bases.find((x) => x.dono === iso && x.d === d && !x.fim);
    if (!b) { b = { dono: iso, d, desde: s.turno }; s.cosmos.bases.push(b); }
    b.tipo = n;
    // duas instalações no mesmo lugar: atrito sobre zonas de segurança, nunca soberania
    for (const o of s.cosmos.bases) if (o !== b && o.d === d && !o.fim && o.dono !== iso && o.dono !== 'ESA' && iso !== 'ESA' && W.rel(s, iso, o.dono) < -10) {
      W.mudaRel(s, iso, o.dono, -6);
      anotar(s, `${Nome(iso)} e ${nome(o.dono)} divergem sobre zonas de segurança em ${DESTINOS[d].nome}. Nenhum pode reivindicar o território (Tratado do Espaço Exterior).`, iso);
    }
  }
  function premiar(s, iso, d, n, inedito) {
    const lista = iso === 'ESA' ? esa(s)?.membros || [] : [iso], peso = (d === 'planetas' ? 0.5 : 1) * (inedito ? 2 : 1) * (iso === 'ESA' ? 0.3 : 1);
    for (const i of lista) {
      const p = s.paises[i], x = s.nac[i];
      if (p) { p.tec = Math.min(100, p.tec + 0.8 * peso); p.prestigio += 3 * peso; p.potencial += 0.01 * peso; p.industria += 0.15 * peso; p.soc.qualif = Math.min(100, p.soc.qualif + 0.3 * peso); }
      else if (x) { x.tec = Math.min(100, x.tec + peso); x.apr.ganho = Math.min(0.6, (x.apr.ganho || 0) + 0.02 * peso); }
    }
  }

  // Instalações exigem manutenção; crise ou abandono do programa fecham as portas.
  function manter(s) {
    for (const b of s.cosmos.bases) {
      if (b.fim) continue;
      const e = esforco(s, b.dono), custo = b.tipo >= 6 ? 0.25 : 0.12;
      const p = programa(s, b.dono);
      p.investido = um(Math.max(0, p.investido - custo * e));
      if (e < 0.15 || (b.tipo === 5 && s.turno - b.desde > 120 && rnd(s) < 0.2) || rnd(s) < (b.tipo >= 6 ? 0.004 : 0.02)) {
        b.fim = s.turno; p.feito[b.d] = Math.min(p.feito[b.d], 4);
        anotar(s, `${Nome(b.dono)} desativa a instalação em ${DESTINOS[b.d].nome}: ${e < 0.15 ? 'faltou verba' : b.tipo === 5 && s.turno - b.desde > 120 ? 'fim do programa temporário' : 'um acidente grave'}.`, b.dono);
      }
    }
  }

  // Saber que um recurso existe não é o mesmo que conseguir usá-lo.
  function recursos(s) {
    for (const [d, lista] of Object.entries(s.cosmos.recursos)) {
      const olhos = Object.values(s.cosmos.prog).reduce((a, p) => a + (p.alvo === d ? 1 : 0) + p.feito[d] * 0.1, 0);
      for (const r of lista) {
        const antes = r.saber;
        r.saber = um(Math.min(100, r.saber + olhos * (0.15 + rnd(s) * 0.2)));
        if (antes < 50 && r.saber >= 50) anotar(s, `Missões confirmam em ${DESTINOS[d].nome}: ${r.nome.toLowerCase()}. Confirmar não significa conseguir explorar.`, null);
        if (!r.viavel && r.saber >= 85 && s.cosmos.tec.insitu >= (d === 'asteroides' ? 75 : 55)) { r.viavel = true; anotar(s, `Estudos indicam que já é tecnicamente possível aproveitar ${r.nome.toLowerCase()} (${DESTINOS[d].nome}).`, null); regras(s, d); }
      }
    }
  }
  // Quando o uso de recursos se aproxima, governos negociam regras.
  function regras(s, d) {
    if (s.multi.some((t) => t.cat === 'espaco' && t.proponente && t.status !== 'encerrado')) return;
    const lider = Object.keys(s.cosmos.prog).filter((i) => i !== 'ESA').sort((a, b) => s.cosmos.prog[b].nivel[d] - s.cosmos.prog[a].nivel[d])[0];
    if (lider) G.Org.proporTratado(s, lider, 'espaco');
  }

  const NOMES = ['Órbita', 'Vetor', 'Horizonte', 'Apogeu', 'Celeste', 'Argo', 'Zênite', 'Quilha'];
  function empresas(s) {
    for (const c of s.cosmos.empresas) if (!c.fim && (s.paises[c.pais]?.cresc < -1 || s.nac[c.pais]?.crise > s.turno || rnd(s) < 0.015) && rnd(s) < 0.4) { c.fim = s.turno; anotar(s, `A empresa espacial ${c.nome} fecha as portas.`, c.pais); }
    for (const [iso, p] of Object.entries(s.cosmos.prog)) {
      if (iso === 'ESA' || s.cosmos.empresas.filter((c) => c.pais === iso && !c.fim).length >= 3) continue;
      if (W.AUTORITARIOS.includes(iso) || P.prog(s, iso).esp.lancadores < 60 || rnd(s) > 0.02) continue;
      const n = `${NOMES[s.cosmos.empresas.length % NOMES.length]} Espacial ${s.cosmos.empresas.length + 1}`;
      s.cosmos.empresas.push({ nome: n, pais: iso, desde: s.turno });
      anotar(s, `Surge em ${W.nome(iso)} a empresa privada ${n}, que presta serviços ao programa espacial. Empresas não adquirem território.`, iso);
    }
  }

  function passo(s) {
    if (s.turno % 12 !== 7) return;
    const C = s.cosmos;
    for (const iso of [...Object.keys(s.prog).filter((i) => C.prog[i] || base(s, i) > 0), 'ESA']) missao(s, iso);
    // o conhecimento mundial amadurece devagar, com o total de gente e dinheiro envolvidos; cada ponto é mais difícil que o anterior
    const total = Object.keys(C.prog).reduce((a, i) => a + esforco(s, i), 0);
    for (const k of Object.keys(C.tec)) C.tec[k] = um(Math.min(100, C.tec[k] + total * 0.09 * (1 - C.tec[k] / 110) * (k === 'insitu' ? (C.bases.some((b) => !b.fim) ? 0.9 : 0.45) : 1) * (0.5 + rnd(s))));
    manter(s);
    recursos(s);
    empresas(s);
    // extração econômica só rende depois de dominada, e rende pouco por muitos anos
    for (const [iso, p] of Object.entries(C.prog)) if (p.nivel.asteroides >= 5 && p.feito.asteroides >= 5 && s.paises[iso]) s.paises[iso].potencial += 0.001;
    C.bases = C.bases.filter((b) => !b.fim || s.turno - b.fim < 600);
    if (C.empresas.length > 40) C.empresas = C.empresas.filter((c) => !c.fim);
  }
  G.Cosmos = { DESTINOS, TECNOLOGIAS, FOCOS, iniciar, passo, programa, esforco, focoDe };
})(globalThis);
