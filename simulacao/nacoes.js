// Todos os países: capacidades, prioridades que mudam, decisões por utilidade, tratados negociados,
// memória, crises que nascem de causas, influência por sub-região e hegemonia nas cinco grandes regiões.
// Os cinco protagonistas usam os dados do motor principal; os demais usam um modelo leve. Coeficientes são hipóteses.
(function (G) {
  const D = G.Dados, Geo = G.Geo, P = G.Projetos, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
  const um = (v) => Math.round(v * 10) / 10;

  const BASE = Object.fromEntries(Geo.paises.map((x) => [x[0], { iso: x[0], nome: x[1], sub: x[2], pop: x[3], pib: x[4], sup: x[5], ind: x[6], mil: x[7], pd: x[8], viz: x[9], observado: x[10] }]));
  const ISOS = Object.keys(BASE), OUTROS = ISOS.filter((i) => !IDS.includes(i));
  const regiaoDe = (sub) => Object.keys(D.REGIOES).find((r) => D.REGIOES[r].subs.includes(sub));
  const nome = (iso) => D.PERFIS[iso]?.nome || BASE[iso]?.nome || iso;
  // Peso de cada sub-região dentro da grande região: economia e população (raiz, para nenhum país pesar sozinho).
  const PESO = (() => { const w = {}; for (const c of Object.values(BASE)) w[c.sub] = (w[c.sub] || 0) + Math.sqrt(c.pib) + Math.sqrt(c.pop) * 3; for (const r of Object.values(D.REGIOES)) { const t = r.subs.reduce((a, s) => a + (w[s] || 0), 0); for (const s of r.subs) w[s] = w[s] / t; } return w; })();

  const lista = (s) => s.split(' ');
  const BLOCOS = {
    'OTAN': lista('USA CAN GBR FRA DEU ITA ESP PRT NLD BEL LUX NOR DNK ISL TUR GRC POL CZE HUN BGR ROU SVK SVN EST LVA LTU HRV ALB MNE MKD FIN SWE'),
    'União Europeia': lista('DEU FRA ITA ESP PRT NLD BEL LUX DNK SWE FIN IRL AUT GRC POL CZE HUN BGR ROU SVK SVN EST LVA LTU HRV CYP MLT'),
    'Mercosul': lista('BRA ARG URY PRY BOL'), 'ASEAN': lista('IDN THA VNM MYS SGP PHL MMR KHM LAO BRN TLS'),
    'BRICS': lista('BRA RUS IND CHN ZAF EGY ETH IRN ARE IDN'), 'União Africana': Geo.paises.filter((x) => x[2].startsWith('af_')).map((x) => x[0]),
    'Liga Árabe': lista('DZA BHR COM DJI EGY IRQ JOR KWT LBN LBY MRT MAR OMN PSE QAT SAU SOM SDN SYR TUN ARE YEM')
  };
  // Alianças, amizades e rivalidades de partida (hipóteses).
  const REL0 = { 'IND-PAK': -60, 'CHN-IND': -35, 'IRN-ISR': -80, 'IRN-SAU': -45, 'KOR-PRK': -70, 'JPN-PRK': -60, 'PRK-USA': -75, 'IRN-USA': -65, 'CHN-TWN': -65, 'CHN-JPN': -30, 'RUS-UKR': -90, 'ARM-AZE': -50, 'DZA-MAR': -35, 'ISR-PSE': -75, 'CUB-USA': -35, 'USA-VEN': -40, 'GRC-TUR': -20, 'POL-RUS': -55, 'EST-RUS': -55, 'LTU-RUS': -55, 'LVA-RUS': -55,
    'CHN-PRK': 55, 'CHN-PAK': 60, 'IND-RUS': 35, 'IRN-RUS': 45, 'PRK-RUS': 45, 'BLR-RUS': 70, 'SYR-USA': -25, 'ISR-USA': 70, 'JPN-USA': 65, 'KOR-USA': 60, 'AUS-USA': 65, 'GBR-USA': 75, 'CAN-USA': 45, 'MEX-USA': 15, 'PHL-USA': 40, 'SAU-USA': 30, 'TWN-USA': 45, 'ARG-BRA': 40, 'BRA-URY': 45, 'BRA-PRY': 35, 'AGO-BRA': 30, 'BRA-PRT': 45, 'BRA-MOZ': 30, 'BRA-IND': 30, 'BRA-ZAF': 25, 'DEU-FRA': 70, 'CHN-ZAF': 30, 'CHN-ETH': 30, 'CHN-SRB': 35, 'RUS-SRB': 35 };
  const AUTORITARIOS = lista('CHN RUS PRK SAU ARE QAT KWT OMN IRN SYR CUB VNM LAO BLR VEN ERI TKM TJK UZB KAZ AZE BHR BRN SWZ AFG MMR EGY DZA SDN TCD CMR GNQ RWA UGA ZWE KHM NIC VAT MLI BFA NER GIN');
  const INSTAVEIS = { AFG: 18, SOM: 15, SSD: 15, YEM: 16, SYR: 22, LBY: 22, SDN: 15, HTI: 14, MMR: 20, COD: 22, MLI: 25, BFA: 25, NER: 28, VEN: 28, UKR: 40, LBN: 28, PSE: 18, CAF: 18 };
  const CULTURA = { USA: 95, GBR: 75, FRA: 72, JPN: 65, ITA: 60, ESP: 58, KOR: 58, CHN: 55, DEU: 55, IND: 55, BRA: 52, MEX: 45, TUR: 42, EGY: 40, VAT: 45, RUS: 40, CAN: 40, AUS: 35, SAU: 35, ARG: 35, NGA: 32 };
  const POTENCIAS_MEDIAS = lista('IND JPN GBR FRA ITA CAN KOR AUS ESP MEX IDN TUR SAU ZAF NGA IRN ARG EGY ARE POL PAK ISR');
  const ATORES = IDS.concat(POTENCIAS_MEDIAS);
  const TEMAS = ['crescimento', 'estabilidade', 'seguranca', 'ciencia', 'autonomia'];
  const TRATADOS = { comercio: 'Acordo comercial', cooperacao: 'Tratado de cooperação', tecnologia: 'Acordo tecnológico', cientifica: 'Parceria científica', investimento: 'Acordo de investimentos', espacial: 'Parceria espacial', nuclear: 'Cooperação nuclear civil', compromisso: 'Compromisso diplomático', defesa: 'Pacto de defesa' };

  const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const registrar = (s, tipo, texto, iso) => G.Motor.kit.registrar(s, tipo, texto, IDS.includes(iso) ? iso : null);
  // Só o que pesa na história vira registro público: protagonistas, potências médias e marcos.
  const relevante = (iso) => ATORES.includes(iso) || BASE[iso].pib > 250;

  function rel(s, a, b) {
    if (IDS.includes(a) && IDS.includes(b)) return s.relacoes[par(a, b)];
    const k = par(a, b);
    return k in s.relN ? s.relN[k] : relBase(a, b);
  }
  // Ponto de partida de uma relação: rivalidades e amizades conhecidas, ou vizinhança e blocos.
  function relBase(a, b) {
    const k = par(a, b);
    if (k in REL0) return REL0[k];
    const x = BASE[a], y = BASE[b];
    let v = x.viz.includes(b) ? 8 : x.sub === y.sub ? 12 : regiaoDe(x.sub) === regiaoDe(y.sub) ? 6 : 0;
    for (const m of Object.values(BLOCOS)) if (m.includes(a) && m.includes(b)) v += 20;
    return Math.min(70, v);
  }
  function mudaRel(s, a, b, d) {
    if (IDS.includes(a) && IDS.includes(b)) return G.Motor.kit.mudaRelacao(s, a, b, d);
    s.relN[par(a, b)] = Math.round(lim(rel(s, a, b) + d, -100, 100));
  }
  // Memória: saldo por parceiro, que pesa nas próximas negociações, mais os fatos recentes.
  function lembrar(s, iso, outro, peso, texto) {
    const m = (s.mem[iso] ||= { saldo: {}, fatos: [] });
    m.saldo[outro] = Math.round(lim((m.saldo[outro] || 0) + peso, -100, 100));
    m.fatos.push([s.turno, outro, texto]);
    if (m.fatos.length > 8) m.fatos.shift();
  }
  const saldo = (s, iso, outro) => s.mem[iso]?.saldo[outro] || 0;

  function iniciarNacao(iso) {
    const c = BASE[iso], pc = c.pib * 1000 / c.pop, h = hash(iso);
    const tec = lim(8 + c.sup * 0.3 + c.pd * 10 + Math.log10(Math.max(500, pc)) * 6 - 14, 4, 85);
    const estab = INSTAVEIS[iso] ?? Math.round(lim(30 + Math.log10(Math.max(500, pc)) * 9 + (h % 13) - 6, 25, 80));
    const prio = { crescimento: pc < 15000 ? 0.85 : 0.6, estabilidade: estab < 45 ? 0.85 : 0.5, seguranca: lim(0.2 + c.mil * 0.12, 0.2, 0.9), ciencia: lim(0.2 + c.pd * 0.2, 0.2, 0.9), autonomia: 0.3 + (h % 50) / 100 };
    return { pib: c.pib, pop: Math.max(0.01, c.pop), sup: c.sup, ind: c.ind, tec, estab, aprov: 40 + (h % 20), cresc: pc < 2500 ? 4.6 : pc < 13000 ? 3.4 : pc < 30000 ? 2.6 : 1.7,
      linha: ['centro', 'esquerda', 'direita', 'nacionalista'][h % 4], prio, apr: {}, eleicao: 12 + (h % 48), trocas: 0, crise: 0, sancao: 0 };
  }
  function iniciar(s) {
    s.nac ||= Object.fromEntries(OUTROS.map((i) => [i, iniciarNacao(i)]));
    s.prog ||= {}; s.relN ||= {}; s.mem ||= {}; s.tratados ||= []; s.ofertas ||= []; s.pauta ||= []; s.arsenais ||= [...P.ARSENAL]; s.denuncias ||= {}; s.contido ||= {}; s.expostos ||= {}; s.rigor ||= 0;
    if (!s.alvoInf) { s.struct0 = estrutura(s); s.alvoInf = Object.fromEntries(Object.entries(s.influencia).map(([k, r]) => [k, { ...r }])); }
    for (const id of IDS) { P.prog(s, id); s.paises[id].espaco = P.nivelEsp(s, id); if (s.paises[id].nuclear && !s.arsenais.includes(id)) s.arsenais.push(id); }
  }

  // Retrato comum de capacidades, igual para protagonistas e demais.
  function cap(s, iso) {
    const p = s.paises[iso];
    if (p) return { pib: p.pib, tec: p.tec, sup: BASE[iso].sup + (p.soc.escolar - 8) * 2, ind: p.industria, estab: p.estabilidade, crise: s.crises.some((c) => c.pais === iso), dividaAlta: p.divida / p.pib * 100 > 130 };
    const n = s.nac[iso];
    return { pib: n.pib, tec: n.tec, sup: n.sup, ind: n.ind, estab: n.estab, crise: n.crise > s.turno, dividaAlta: false };
  }
  const prioridades = (s, id) => {
    if (s.nac[id]) return s.nac[id].prio;
    const p = s.paises[id], perfil = D.PERFIS[id];
    return { crescimento: lim(0.5 + (p.potencial - p.cresc) * 0.15, 0.3, 1), estabilidade: lim(0.4 + (50 - p.estabilidade) / 60 + Math.max(0, p.inflacao - perfil.metaInf) / 15, 0.2, 1),
      seguranca: lim(perfil.risco / 14 + (G.Politica.inimigos(s, id).length ? 0.5 : 0) + 0.2, 0.2, 1), ciencia: lim(0.3 + p.tec / 180, 0.3, 0.9), autonomia: { BRA: 0.8, USA: 0.4, CHN: 0.9, RUS: 0.7, DEU: 0.6 }[id] };
  };

  // ---------- tratados ----------
  const vigentes = (s, id) => s.tratados.filter((t) => t.status === 'vigente' && (t.a === id || t.b === id));
  // Quanto o país `r` ganha com o tratado proposto por `p`, pagando a fração `cota` do custo.
  function utilidade(s, r, p, tipo, cota) {
    const prio = prioridades(s, r), a = cap(s, r), b = cap(s, p);
    const porte = lim(Math.log10(b.pib + 10) / 4.5, 0.1, 1), avanco = lim((b.tec - a.tec) / 60 + 0.3, 0, 1);
    const ganho = { comercio: prio.crescimento * porte * 1.3, investimento: prio.crescimento * lim(b.pib / (a.pib * 4 + b.pib), 0, 1) * 1.4, tecnologia: prio.ciencia * avanco * 1.6, cientifica: prio.ciencia * (avanco + 0.3),
      espacial: prio.ciencia * avanco * 1.4 + prio.autonomia * 0.2, nuclear: prio.autonomia * avanco * 1.2, compromisso: prio.estabilidade * 0.9, cooperacao: (prio.estabilidade + prio.crescimento) * 0.45,
      defesa: prio.seguranca * porte * 1.6 - prio.autonomia * 0.5 }[tipo] ?? 0;
    const conflito = vigentes(s, r).some((t) => t.tipo === 'defesa' && rel(s, t.a === r ? t.b : t.a, p) < -35) ? 0.6 : 0;
    return 0.35 + ganho + rel(s, r, p) / 70 + saldo(s, r, p) / 45 - (cota - 0.5) * 1.5 - conflito;
  }
  // Proposta, contraproposta e recusa com motivo. Devolve { ok, cota, motivo }.
  function negociar(s, p, r, tipo) {
    if (p === r || !TRATADOS[tipo] || !BASE[p] || !BASE[r]) return { ok: false, motivo: 'proposta inválida' };
    if (s.tratados.some((t) => t.status === 'vigente' && t.tipo === tipo && par(t.a, t.b) === par(p, r))) return { ok: false, motivo: 'já existe um tratado desse tipo' };
    if (rel(s, p, r) < -30 || (IDS.includes(p) && IDS.includes(r) && G.Economia.emGuerra(s, p, r))) return { ok: false, motivo: 'relação hostil demais para negociar' };
    if (vigentes(s, r).length >= (s.nac[r] ? 6 : 20)) return { ok: false, motivo: 'sem capacidade para novos compromissos' };
    let cota = 0.5, u = utilidade(s, r, p, tipo, cota), contra = false;
    if (u < 1.1 && u >= 0.7) { cota = 0.35; contra = true; if (utilidade(s, p, r, tipo, 1 - cota) < 1) return { ok: false, motivo: `${nome(r)} exigiu pagar menos e ${nome(p)} não aceitou` }; }
    else if (u < 1.1) return { ok: false, motivo: saldo(s, r, p) < -15 ? `${nome(r)} recusa: não esquece o que ${nome(p)} fez` : `${nome(r)} não vê vantagem suficiente` };
    return { ok: true, cota, contra };
  }
  function firmar(s, p, r, tipo, cota, contra) {
    s.tratados.push({ id: 'T' + s.seq++, a: p, b: r, tipo, desde: s.turno, revisao: s.turno + 36, ate: s.turno + 96, cota, status: 'vigente' });
    mudaRel(s, p, r, 6); lembrar(s, p, r, 5, `${TRATADOS[tipo]} assinado`); lembrar(s, r, p, 5, `${TRATADOS[tipo]} assinado`);
    if (IDS.includes(p) || IDS.includes(r) || (relevante(p) && relevante(r))) registrar(s, 'acordo', `${TRATADOS[tipo]} entre ${nome(p)} e ${nome(r)}${contra ? ', depois de contraproposta' : ''}.`, p);
  }
  function propor(s, p, r, tipo) {
    const n = negociar(s, p, r, tipo);
    if (n.ok) firmar(s, p, r, tipo, n.cota, n.contra);
    else if (IDS.includes(p) && relevante(r)) { lembrar(s, p, r, -2, `proposta recusada: ${TRATADOS[tipo]}`); registrar(s, 'acao', `${nome(r)} rejeita ${TRATADOS[tipo]?.toLowerCase() || 'proposta'} de ${nome(p)}: ${n.motivo}.`, p); }
    return n;
  }
  function encerrar(s, t, por, motivo) {
    const outro = t.a === por ? t.b : t.a, antes = s.turno < t.ate - 12;
    t.status = 'encerrado'; t.fim = s.turno;
    if (antes) { mudaRel(s, por, outro, -15); lembrar(s, outro, por, -30, `${nome(por)} abandonou: ${TRATADOS[t.tipo]}`); if (s.paises[por]) { s.paises[por].prestigio -= 2; s.paises[por].rupturas++; } }
    if (relevante(por) && relevante(outro)) registrar(s, 'acordo', `${nome(por)} ${antes ? 'rompe' : 'encerra'} ${TRATADOS[t.tipo].toLowerCase()} com ${nome(outro)} (${motivo}).`, por);
  }
  function oferecer(s, de, para, tipo) { // país que depende de decisão do governo (IA): fica em pauta
    if (s.ofertas.some((o) => o.de === de && o.para === para)) return;
    s.ofertas.push({ id: 'O' + s.seq++, de, para, tipo, t: s.turno });
  }
  function responder(s, id, ofertaId, sim) {
    const i = s.ofertas.findIndex((o) => o.id === ofertaId && o.para === id);
    if (i < 0) return;
    const [o] = s.ofertas.splice(i, 1);
    if (sim) firmar(s, o.de, id, o.tipo, 0.5); else { lembrar(s, o.de, id, -4, 'proposta recusada'); registrar(s, 'acao', `${nome(id)} recusa a proposta de ${nome(o.de)}.`, id); }
  }

  // ---------- projetos ----------
  function parceiroTecnico(s, iso, chave) {
    for (const t of vigentes(s, iso)) {
      if (!['tecnologia', 'cientifica', 'espacial', 'nuclear'].includes(t.tipo)) continue;
      const o = t.a === iso ? t.b : t.a;
      if (chave.includes(':') && P.area(s, o, chave) > P.area(s, iso, chave) + 20) return o;
    }
    return null;
  }
  function iniciarProjeto(s, iso, chave) {
    let com = parceiroTecnico(s, iso, chave);
    // sem indústria de satélites própria, telecomunicações e observação dependem de um fornecedor estrangeiro
    if (['esp:telecom', 'esp:observacao'].includes(chave) && P.area(s, iso, 'esp:satelites') < 30 && !com) {
      com = ['USA', 'CHN', 'FRA', 'RUS', 'DEU', 'JPN', 'IND'].filter((o) => o !== iso && rel(s, iso, o) > -10).sort((a, b) => rel(s, iso, b) - rel(s, iso, a))[0];
      if (!com) return 'nenhum fornecedor estrangeiro aceita vender os satélites';
    }
    let rompe = false;
    if (chave === 'nuc:estrategico' && !P.FORA_TNP.includes(iso) && !s.arsenais.includes(iso) && s.denuncias[iso] === undefined) {
      if (s.contido[iso] > s.turno) return 'há um acordo de contenção nuclear em vigor';
      if (!emPerigo(s, iso)) return 'os tratados de não proliferação proíbem, e não há ameaça grave que justifique abandoná-los';
      const falta = P.falta(s, iso, chave, cap(s, iso));
      if (falta) return falta;
      rompe = true;
    }
    const erro = P.iniciar(s, iso, chave, cap(s, iso), com);
    if (!erro && rompe) denunciar(s, iso);
    if (!erro && (IDS.includes(iso) || (relevante(iso) && (chave.includes(':'))))) registrar(s, 'projeto', `${nome(iso)} inicia: ${P.CAT[chave][0].toLowerCase()}${com ? ', com ' + nome(com) : ''}.`, iso);
    return erro;
  }
  function cancelarProjeto(s, iso, chave) {
    const g = P.prog(s, iso), i = g.lista.findIndex((x) => x.k === chave);
    if (i < 0) return;
    g.lista.splice(i, 1);
    if (relevante(iso)) registrar(s, 'projeto', `${nome(iso)} interrompe: ${P.CAT[chave][0].toLowerCase()}.`, iso);
  }
  // Escolha por utilidade: prioridade do tema, o que já aprendeu com fracassos e a falta naquela área.
  function escolherProjeto(s, iso, filtro) {
    const c = cap(s, iso), prio = prioridades(s, iso), apr = s.nac[iso]?.apr || {}, andando = P.prog(s, iso).lista.map((x) => x.k);
    let melhor = null, nota = 0;
    for (const [k, d] of Object.entries(P.CAT)) {
      if (andando.includes(k) || (filtro && !filtro(k)) || P.falta(s, iso, k, c)) continue;
      const ambicao = !s.arsenais.includes(iso) && s.denuncias[iso] !== undefined; // só quem abandonou os compromissos
      if (k === 'nuc:estrategico' && !ambicao) continue;
      const lacuna = k.includes(':') ? (100 - P.area(s, iso, k)) / 100 : 0.7;
      const peso = k.startsWith('nuc:') ? 0.75 : k.startsWith('esp:') ? 0.85 : 1;
      const n = prio[d[1]] * (0.3 + lacuna) * peso * (apr[d[1]] ?? 1) * (0.5 + (hash(iso + k + Math.floor(s.turno / 24)) % 100) / 100) / (1 + d[3] * 100 / Math.max(20, c.pib) * d[4])
        * (ambicao && ['nuc:pesquisa', 'nuc:pessoal', 'nuc:industria', 'nuc:estrategico'].includes(k) ? 4 : 1);
      if (n > nota) { nota = n; melhor = k; }
    }
    return melhor;
  }
  const ameacado = (s, iso) => Object.keys(s.mem[iso]?.saldo || {}).some((o) => s.mem[iso].saldo[o] < -25) || s.arsenais.some((o) => o !== iso && rel(s, iso, o) < -30)
    || Object.entries(REL0).some(([k, v]) => v <= -45 && k.split('-').includes(iso)) || (IDS.includes(iso) && G.Politica.inimigos(s, iso).length > 0);

  // ---------- não proliferação: compromissos reais que seguram quem não tem a bomba ----------
  const ZONAS = [['Tratado de Tlatelolco (América Latina e Caribe sem armas nucleares)', (i) => ['am_sul', 'am_central', 'caribe'].includes(BASE[i].sub)],
    ['Tratado de Pelindaba (África sem armas nucleares)', (i) => BASE[i].sub.startsWith('af_')], ['Tratado de Bangkok (Sudeste Asiático sem armas nucleares)', (i) => BASE[i].sub === 'as_sudeste'],
    ['Tratado de Rarotonga (Pacífico Sul sem armas nucleares)', (i) => BASE[i].sub === 'oceania'], ['Tratado de Semipalatinsk (Ásia Central sem armas nucleares)', (i) => BASE[i].sub === 'as_central']];
  const LEIS = { BRA: 'Constituição (só uso pacífico) e fiscalização mútua com a Argentina (ABACC)', ARG: 'Fiscalização mútua com o Brasil (ABACC)', DEU: 'Tratado 2+4, de 1990, em que renunciou a armas nucleares', JPN: 'Três princípios não nucleares e Constituição pacifista' };
  const GUARDA_CHUVA = lista('ALB BEL BGR CAN HRV CZE DNK EST FIN GRC HUN ISL ITA LVA LTU LUX MNE NLD MKD NOR POL PRT ROU SVK SVN ESP SWE TUR DEU JPN KOR AUS');
  const protegido = (s, iso) => (GUARDA_CHUVA.includes(iso) && rel(s, iso, 'USA') > 20) || s.acordos.some((a) => a.tipo === 'defesa' && (a.de === iso ? s.arsenais.includes(a.para) : a.para === iso && s.arsenais.includes(a.de)))
    || vigentes(s, iso).some((t) => t.tipo === 'defesa' && s.arsenais.includes(t.a === iso ? t.b : t.a));
  const emPerigo = (s, iso) => (IDS.includes(iso) && G.Politica.inimigos(s, iso).length > 0) || s.arsenais.some((o) => o !== iso && rel(s, iso, o) <= -50);
  function compromissos(s, iso) {
    if (P.FORA_TNP.includes(iso) || P.RECONHECIDOS.includes(iso)) return [];
    if (s.denuncias[iso] !== undefined) return [];
    return ['Tratado de Não Proliferação (TNP), com inspeções da agência atômica'].concat(ZONAS.filter((z) => z[1](iso)).map((z) => z[0]), LEIS[iso] || [], protegido(s, iso) ? 'Proteção do guarda-chuva nuclear de um aliado' : []);
  }
  // Abandonar os compromissos é uma decisão rara e cara; só depois dela a pesquisa militar pode começar.
  function denunciar(s, iso) {
    s.denuncias[iso] = s.turno; delete s.contido[iso];
    for (const o of IDS) if (o !== iso) { mudaRel(s, iso, o, -10); lembrar(s, o, iso, -10, 'abandonou os compromissos de não proliferação'); }
    if (s.paises[iso]) s.paises[iso].prestigio -= 5;
    registrar(s, 'nuclear', `${nome(iso)} anuncia que abandona os compromissos de não proliferação. Fornecedores cortam equipamento sensível.`, iso);
  }
  const elegivel = (s, iso) => { const c = cap(s, iso); return !s.arsenais.includes(iso) && !P.FORA_TNP.includes(iso) && s.denuncias[iso] === undefined && !(s.contido[iso] > s.turno) && c.pib > 200 && c.tec > 35; };
  function romper(s, iso) {
    if (!elegivel(s, iso)) return;
    const prio = prioridades(s, iso), c = cap(s, iso);
    let chance = emPerigo(s, iso) ? (protegido(s, iso) ? 0.002 : 0.02) : (s.turno > 240 && c.pib > 3000 && prio.autonomia > 0.75 && !protegido(s, iso) ? 0.002 : 0);
    if (ZONAS.some((z) => z[1](iso))) chance *= 0.4;
    if (LEIS[iso]) chance *= 0.4;
    if (chance && rnd(s) < chance) denunciar(s, iso);
  }

  // Resultado parcial de um projeto aplicado ao país.
  function efeito(s, iso, k, f) {
    const p = s.paises[iso], n = s.nac[iso], [dom, a] = k.includes(':') ? k.split(':') : [null, null];
    if (dom) { const g = P.prog(s, iso)[dom]; g[a] = lim(g[a] + P.CAT[k][5] * f, 0, 100); }
    const tec = { tec: 8, educacao: 5, ciencia: 6, 'nuc:pesquisa': 2, 'esp:ciencia': 2, 'esp:avancadas': 4 }[k] ?? (dom ? 0.8 : 0);
    const pot = { ind: 0.25, infra: 0.25, producao: 0.2, educacao: 0.3, energia: 0.08, 'esp:telecom': 0.06, 'esp:observacao': 0.05, 'esp:navegacao': 0.04, 'nuc:aplicacoes': 0.02 }[k] || 0;
    const ind = { ind: 3, producao: 1.2, 'esp:satelites': 0.4, 'nuc:industria': 0.5 }[k] || 0;
    if (p) {
      p.tec += tec * f; p.potencial += pot * f * 0.4; p.industria += ind * f;
      if (k === 'infra') for (const x of Object.keys(p.geo.infra)) p.geo.infra[x] += 12 * f;
      if (k === 'energia') p.energiaImp -= 18 * f;
      if (k === 'nuc:energia') p.energiaImp -= 12 * f;
      if (k === 'educacao') p.soc.escolar += 1.2 * f;
      if (k === 'mao') p.soc.qualif += 10 * f;
      if (k === 'ciencia') p.pd += 0.3 * f;
      if (k === 'nuc:aplicacoes') p.soc.saude += 3 * f;
      if (k === 'esp:lancadores') { p.defesa += 3 * f; p.prestigio += 4 * f; }
      if (k === 'esp:missoes') p.prestigio += 4 * f;
    } else if (n) {
      n.tec = lim(n.tec + tec * f * (1 - n.tec / 130), 0, 100); n.apr.ganho = Math.min(0.6, (n.apr.ganho || 0) + pot * f * 0.6); n.ind = lim(n.ind + ind * f, 2, 60);
      if (k === 'educacao' || k === 'mao') n.sup = lim(n.sup + 12 * f, 0, 120);
    }
  }
  function passoProjetos(s) {
    for (const iso of Object.keys(s.prog)) {
      const g = s.prog[iso];
      if (!g.lista.length) continue;
      for (const x of g.lista) if (x.com && rel(s, iso, x.com) < -30) { // dependência: o fornecedor ou parceiro se afasta
        if (relevante(iso)) registrar(s, 'projeto', `${nome(iso)} perde o apoio de ${nome(x.com)} em ${P.CAT[x.k][0].toLowerCase()}; o projeto atrasa.`, iso);
        x.com = null; x.atraso += 18; x.f = Math.max(0, x.f - 0.1);
      }
      const p = s.paises[iso], c = cap(s, iso);
      c.embargo = s.denuncias[iso] !== undefined; // controle de exportações dos fornecedores nucleares
      P.passo(s, iso, c, () => rnd(s), (tipo, texto, x, marco) => {
        const n = s.nac[iso];
        if (n && /cancelado|falha/.test(texto)) n.apr[P.CAT[x.k][1]] = (n.apr[P.CAT[x.k][1]] ?? 1) * 0.75; // aprende com o fracasso
        if (IDS.includes(iso) || (marco && relevante(iso))) registrar(s, tipo, `${nome(iso)}: ${texto}`, iso);
      }, (k, f) => efeito(s, iso, k, f), (custo) => { if (p) p.gastos.push({ c: custo, m: 1 }); });
      if (p) p.espaco = P.nivelEsp(s, iso);
    }
  }

  // Parte estratégica nuclear: fiscalização, sanções, acordo de contenção e arsenal.
  function passoNuclear(s) {
    if (s.turno % 60 === 59) registrar(s, 'nuclear', `Conferência de revisão do TNP: ${s.rigor ? 'os países aprovam inspeções mais duras' : 'os compromissos são reafirmados'}.`, null);
    for (const iso of Object.keys(s.prog)) {
      const g = s.prog[iso];
      if (s.turno % 12 === 0) romper(s, iso);
      if (s.arsenais.includes(iso)) continue;
      if (g.nuc.estrategico >= 100) {
        s.arsenais.push(iso); if (s.paises[iso]) s.paises[iso].nuclear = 1;
        s.rigor = Math.min(3, s.rigor + 1);
        for (const o of IDS) if (o !== iso) mudaRel(s, iso, o, -10);
        registrar(s, 'nuclear', `${nome(iso)} passa a ter capacidade nuclear militar. O mundo reage.`, iso);
        continue;
      }
      if (P.FORA_TNP.includes(iso) || !g.lista.some((x) => x.k === 'nuc:estrategico')) continue;
      if (s.denuncias[iso] === undefined) { cancelarProjeto(s, iso, 'nuc:estrategico'); continue; }
      // depois de exposto e de recusar o acordo, não há mais o que descobrir
      if (s.turno % 12 || s.expostos[iso] === s.denuncias[iso] || rnd(s) >= (0.15 + 0.04 * s.rigor) * (1 - g.nuc.salvaguardas / 300)) continue;
      // descoberto: sanções e, em seguida, a oferta das potências (suspender o programa em troca do fim das sanções)
      registrar(s, 'nuclear', `Fiscalização internacional aponta pesquisa estratégica em ${nome(iso)}: sanções e restrições de tecnologia.`, iso);
      for (const o of ['USA', 'CHN', 'DEU', 'GBR', 'FRA', 'JPN']) if (o !== iso) { mudaRel(s, iso, o, -12); lembrar(s, o, iso, -10, 'pesquisa nuclear estratégica descoberta'); }
      s.rigor = Math.min(3, s.rigor + 0.5);
      s.expostos[iso] = s.denuncias[iso];
      if (rnd(s) < (emPerigo(s, iso) ? 0.3 : 0.7)) {
        cancelarProjeto(s, iso, 'nuc:estrategico'); g.nuc.estrategico = Math.min(g.nuc.estrategico, 25);
        s.contido[iso] = s.turno + 180; delete s.denuncias[iso];
        for (const o of IDS) if (o !== iso) mudaRel(s, iso, o, 8);
        registrar(s, 'nuclear', `Acordo de contenção: ${nome(iso)} suspende o programa militar, aceita inspeções por 15 anos e tem as sanções retiradas.`, iso);
      } else if (s.paises[iso]) s.condenacoes[iso] = Math.max(s.condenacoes[iso] || 0, s.turno + 30);
      else s.nac[iso].sancao = s.turno + 36;
    }
  }

  // ---------- revisão anual de cada país (escalonada: um doze avos por mês) ----------
  function revisar(s, iso) {
    const n = s.nac[iso], c = BASE[iso];
    const alvo = { crescimento: lim(0.55 + (n.cresc < 1 ? 0.35 : 0), 0, 1), estabilidade: n.estab < 40 || n.crise > s.turno ? 0.95 : 0.45, seguranca: ameacado(s, iso) ? 0.85 : lim(0.2 + c.mil * 0.1, 0.2, 0.8), ciencia: lim(0.2 + c.pd * 0.2 + (n.crise > s.turno ? -0.2 : n.tec / 250), 0.1, 0.9), autonomia: n.linha === 'nacionalista' ? 0.85 : n.prio.autonomia };
    for (const t of TEMAS) n.prio[t] = um((n.prio[t] + (alvo[t] - n.prio[t]) * 0.35) * 100) / 100;
    const k = escolherProjeto(s, iso);
    if (k && rnd(s) < 0.7) iniciarProjeto(s, iso, k);
    if (n.crise > s.turno) for (const x of [...P.prog(s, iso).lista]) if (x.f < 0.3 && P.CAT[x.k][1] !== 'estabilidade') { cancelarProjeto(s, iso, x.k); break; }

    for (const t of vigentes(s, iso)) {
      const o = t.a === iso ? t.b : t.a;
      if (rel(s, iso, o) < -30) encerrar(s, t, iso, 'relação deteriorada');
      else if (n.crise > s.turno && ['investimento', 'espacial'].includes(t.tipo) && rnd(s) < 0.4) encerrar(s, t, iso, 'crise interna');
      else if (s.turno >= t.revisao) {
        if (utilidade(s, iso, o, t.tipo, t.b === iso ? t.cota : 1 - t.cota) < 0.8) encerrar(s, t, iso, 'revisão: deixou de interessar');
        else { t.revisao = s.turno + 36; if (s.turno >= t.ate - 12) t.ate = s.turno + 96; }
      }
    }
    if (rnd(s) < (ATORES.includes(iso) ? 0.55 : 0.25)) { // iniciativa própria de parceria
      const cand = [...new Set([...c.viz, ...OUTROS.filter((o) => BASE[o].sub === c.sub), ...POTENCIAS_MEDIAS, ...IDS])].filter((o) => o !== iso && BASE[o]);
      const tipos = Object.keys(TRATADOS).filter((t) => t !== 'defesa' || n.prio.seguranca > 0.7);
      let melhor = null, nota = 1.15;
      for (let i = 0; i < 8; i++) { const o = cand[Math.floor(rnd(s) * cand.length)], tipo = tipos[Math.floor(rnd(s) * tipos.length)]; const u = utilidade(s, iso, o, tipo, 0.5); if (u > nota) { nota = u; melhor = [o, tipo]; } }
      if (melhor) { if (s.ia && IDS.includes(melhor[0])) oferecer(s, iso, melhor[0], melhor[1]); else propor(s, iso, melhor[0], melhor[1]); }
    }
    // alinhamento: aproxima-se de quem tem acordos e afasta-se de quem prejudicou
    for (const g of IDS) mudaRel(s, iso, g, lim(saldo(s, iso, g) / 20 + (vigentes(s, iso).some((t) => t.a === g || t.b === g) ? 2 : 0), -3, 3) + (relBase(iso, g) - rel(s, iso, g)) * 0.08);
    for (const m of Object.values(s.mem[iso] ? { m: s.mem[iso].saldo } : {})) for (const o of Object.keys(m)) m[o] = Math.round(m[o] * 0.9); // o tempo suaviza, sem apagar
    if (POTENCIAS_MEDIAS.includes(iso) && n.crise <= s.turno) {
      const alvos = Object.keys(s.influencia).sort((a, b) => (s.influencia[b][iso] || 0) - (s.influencia[a][iso] || 0)).slice(0, 3);
      G.Motor.ganhar(s, iso, alvos[Math.floor(rnd(s) * alvos.length)], 0.3);
    }
  }

  function passoNacoes(s) {
    const mes = s.turno % 12;
    for (let i = 0; i < OUTROS.length; i++) {
      const iso = OUTROS[i], n = s.nac[iso], c = BASE[iso];
      // economia mensal: crescimento de base, projetos, parceiros em crise, sanções e instabilidade
      const pc = n.pib * 1000 / n.pop;
      n.apr.ganho = (n.apr.ganho || 0) * 0.996; // o impulso de um projeto perde força com os anos
      const base = (pc < 2500 ? 4.6 : pc < 13000 ? 3.2 : pc < 30000 ? 2.2 : pc < 60000 ? 1.4 : 1) + n.apr.ganho;
      if (i % 3 === s.turno % 3) { // um terço por mês, para o mundo inteiro caber em simulações longas
        let fora = 0;
        for (const t of s.porPais?.[iso] || []) {
          const o = t.a === iso ? t.b : t.a, mo = s.nac[o], po = s.paises[o];
          fora += t.tipo === 'comercio' || t.tipo === 'investimento' ? 0.15 : 0.03;
          if (mo && mo.crise > s.turno) fora -= 0.25;
          if (po) fora += lim((po.cresc - po.potencial) * 0.08, -0.4, 0.3);
        }
        const alvo = base + lim(fora, -1.5, 0.3) + (n.estab - 55) / 90 - (n.crise > s.turno ? 4 : 0) - (n.sancao > s.turno ? 2 : 0);
        n.cresc = lim(n.cresc + (alvo - n.cresc) * 0.25 + (rnd(s) - 0.5) * 0.8, -10, 10);
        const humor = 45 + (n.cresc - base) * 4 - (n.crise > s.turno ? 12 : 0);
        n.aprov = lim(n.aprov + (humor - n.aprov) * 0.15, 5, 92);
        const firme = INSTAVEIS[iso] ?? 30 + Math.log10(Math.max(500, pc)) * 9;
        n.estab = lim(n.estab + (firme + (n.aprov - 45) * 0.4 - n.estab) * 0.1, 5, 92);
        if (n.crise <= s.turno && (n.cresc < -1.5 || n.estab < 28) && rnd(s) < 0.04) {
          n.crise = s.turno + 18; n.estab -= 8;
          const causa = n.cresc < -1.5 ? 'recessão prolongada' : 'instabilidade política';
          if (relevante(iso)) { registrar(s, 'crise', `Crise em ${c.nome}: ${causa}.`, iso); s.pauta.push({ iso, motivo: 'crise: ' + causa, t: s.turno }); }
        }
      }
      n.pib *= 1 + n.cresc / 1200;
      n.pop *= 1 + (pc < 2500 ? 2.2 : pc < 13000 ? 0.9 : 0.2) / 1200;
      n.tec = lim(n.tec + c.pd * 0.01 + 0.005 - Math.max(0, n.tec - 60) * 0.0006, 0, 100);

      if (s.turno >= n.eleicao) { // troca de governo: nas democracias pela aprovação; nos demais, por ruptura
        const democracia = !AUTORITARIOS.includes(iso), troca = democracia ? n.aprov + (rnd(s) - 0.5) * 20 < 47 : n.estab < 30 && rnd(s) < 0.6;
        n.eleicao = s.turno + 48;
        if (troca) {
          const linhas = ['centro', 'esquerda', 'direita', 'nacionalista'].filter((l) => l !== n.linha);
          n.linha = linhas[Math.floor(rnd(s) * 3)]; n.trocas++; n.aprov = 52;
          n.prio.autonomia = n.linha === 'nacionalista' ? 0.85 : 0.45;
          // continuidade: projetos adiantados seguem; os recém-começados podem ser abandonados
          for (const x of [...P.prog(s, iso).lista]) if (x.f < 0.2 && rnd(s) < 0.35) cancelarProjeto(s, iso, x.k);
          if (n.linha === 'nacionalista') for (const t of vigentes(s, iso)) if (['defesa', 'investimento', 'compromisso', 'cooperacao'].includes(t.tipo) && rnd(s) < 0.35) encerrar(s, t, iso, 'o novo governo mudou a política externa');
          if (relevante(iso)) { registrar(s, 'politica', `Muda o governo em ${c.nome}: assume um grupo de linha ${n.linha}.`, iso); s.pauta.push({ iso, motivo: 'novo governo', t: s.turno }); }
        }
      }
      if (i % 12 === mes) revisar(s, iso);
    }
  }

  // ---------- influência e regiões ----------
  function proximidade(a, sub) {
    if (BASE[a].sub === sub) return 1.6;
    if (regiaoDe(BASE[a].sub) === regiaoDe(sub)) return 1.2;
    if (D.ALCANCE[a]) return D.ALCANCE[a].perto.includes(sub) ? 1.2 : D.ALCANCE[a].longe;
    return 0.35;
  }
  // Parte estrutural da influência: economia, tratados, relações, tecnologia e reputação.
  function estrutura(s) {
    const membros = {}; for (const c of Object.values(BASE)) (membros[c.sub] ||= []).push(c.iso);
    const r = {};
    const dados = ATORES.map((a) => ({ a, pib: s.paises[a]?.pib ?? s.nac?.[a]?.pib ?? BASE[a].pib, tec: s.paises[a]?.tec ?? s.nac?.[a]?.tec ?? 40, rep: s.paises[a]?.prestigio ?? s.nac?.[a]?.estab ?? 50,
      t: (s.tratados || []).filter((x) => x.status === 'vigente' && (x.a === a || x.b === a)).map((x) => (x.a === a ? x.b : x.a)),
      d: s.acordos.filter((x) => x.de === a || x.para === a).map((x) => (x.de === a ? x.para : x.de)) }));
    const total = dados.reduce((t, x) => t + x.pib, 0);
    for (const sub of Object.keys(s.influencia)) {
      r[sub] = {};
      for (const x of dados) {
        const lacos = x.t.concat(x.d).filter((o) => BASE[o].sub === sub).length;
        const amostra = membros[sub].filter((o) => o !== x.a).slice(0, 12);
        const afeto = s.nac ? amostra.reduce((t, o) => t + rel(s, x.a, o), 0) / Math.max(1, amostra.length) : 10;
        r[sub][x.a] = um(60 * x.pib / total * proximidade(x.a, sub) + Math.min(9, lacos * 1.5) + afeto / 4 + x.tec / 12 + x.rep / 15 + (CULTURA[x.a] || 20) / 20);
      }
    }
    return r;
  }
  function passoInfluencia(s) {
    if (s.turno % 12 === 0) {
      const agora = estrutura(s);
      for (const [sub, r] of Object.entries(agora)) for (const a of ATORES) {
        const inicio = D.SUB[sub][1][a] || 0;
        s.alvoInf[sub][a] = um(lim(inicio + (r[a] - s.struct0[sub][a]) * (IDS.includes(a) ? 1 : 0.5), 0, 90));
      }
    }
    for (const [sub, r] of Object.entries(s.influencia)) {
      for (const a of ATORES) { const alvo = s.alvoInf[sub][a] || 0; if (r[a] || alvo) r[a] = (r[a] || 0) + (alvo - (r[a] || 0)) * 0.005; }
      const soma = Object.values(r).reduce((x, y) => x + y, 0);
      if (soma > 100) for (const k of Object.keys(r)) r[k] *= 100 / soma;
    }
  }
  const naRegiao = (s, a, reg) => D.REGIOES[reg].subs.reduce((t, sub) => t + PESO[sub] * (s.influencia[sub][a] || 0), 0);
  const placarRegiao = (s, reg) => ATORES.map((a) => [a, naRegiao(s, a, reg)]).sort((x, y) => y[1] - x[1]);
  const donoRegiao = (s, reg) => ATORES.find((a) => naRegiao(s, a, reg) >= D.DOMINIO) || null;
  const regioesDe = (s, a) => Object.keys(D.REGIOES).filter((r) => naRegiao(s, a, r) >= D.DOMINIO);

  // Influência internacional (0 a 100), separada por dimensão. Vale para qualquer país.
  function influencia(s, iso) {
    const p = s.paises[iso], n = s.nac[iso], c = cap(s, iso), t = vigentes(s, iso).length + (p ? s.acordos.filter((a) => a.de === iso || a.para === iso).length : 0);
    const mediaRel = IDS.filter((o) => o !== iso).reduce((x, o) => x + rel(s, iso, o), 0) / (p ? 4 : 5);
    const orgs = Object.values(BLOCOS).filter((m) => m.includes(iso)).length + (['USA', 'CHN', 'RUS', 'GBR', 'FRA'].includes(iso) ? 3 : 0);
    const d = {
      economia: lim(Math.sqrt(c.pib / 32000) * 100, 0, 100), diplomacia: lim(30 + mediaRel / 2 + t * 4, 0, 100), tecnologia: lim(c.tec, 0, 100), cultura: CULTURA[iso] ?? lim(Math.sqrt((p?.pop ?? n.pop)) * 2, 3, 30),
      credibilidade: lim(p ? p.prestigio - p.rupturas * 3 : c.estab, 0, 100), investimento: lim(Math.sqrt(c.pib * Math.max(1, c.tec) / 100 / 250) * 10, 0, 100), organizacoes: lim(orgs * 20, 0, 100), parceiros: lim(t * 10, 0, 100)
    };
    const peso = { economia: 0.22, diplomacia: 0.16, tecnologia: 0.14, cultura: 0.12, credibilidade: 0.1, investimento: 0.1, organizacoes: 0.07, parceiros: 0.09 };
    return { total: um(Object.entries(peso).reduce((x, [k, w]) => x + d[k] * w, 0)), partes: d };
  }
  // Retrato anual do mundo para o observatório (compacto).
  function foto(s) {
    const linha = ISOS.map((i) => [i, Math.round(cap(s, i).pib), influencia(s, i).total]);
    const top = new Set([...linha].sort((a, b) => b[1] - a[1]).slice(0, 30).map((x) => x[0]).concat([...linha].sort((a, b) => b[2] - a[2]).slice(0, 30).map((x) => x[0])));
    return { paises: linha.filter((x) => top.has(x[0])).map((x) => [...x, um(cap(s, x[0]).estab), um(s.paises[x[0]]?.cresc ?? s.nac[x[0]].cresc), Math.round(cap(s, x[0]).tec)]),
      regioes: Object.fromEntries(Object.keys(D.REGIOES).map((r) => [r, placarRegiao(s, r).slice(0, 5).map(([a, v]) => [a, um(v)])])) };
  }

  function passo(s) {
    s.porPais = {}; for (const t of s.tratados) if (t.status === 'vigente') { (s.porPais[t.a] ||= []).push(t); (s.porPais[t.b] ||= []).push(t); }
    passoNacoes(s);
    passoProjetos(s);
    passoNuclear(s);
    passoInfluencia(s);
    delete s.porPais;
    s.tratados = s.tratados.filter((t) => t.status === 'vigente' || s.turno - t.fim < 60);
    s.ofertas = s.ofertas.filter((o) => s.turno - o.t < 6);
    s.pauta = s.pauta.filter((x) => s.turno - x.t < 12).slice(-20);
  }

  G.Mundo = { BASE, ISOS, OUTROS, ATORES, BLOCOS, TRATADOS, TEMAS, PESO, nome, regiaoDe, rel, mudaRel, lembrar, saldo, iniciar, cap, prioridades, utilidade, negociar, propor, firmar, encerrar, responder, vigentes,
    iniciarProjeto, cancelarProjeto, escolherProjeto, ameacado, passo, naRegiao, placarRegiao, donoRegiao, regioesDe, influencia, foto, AUTORITARIOS, compromissos, emPerigo };
})(globalThis);
