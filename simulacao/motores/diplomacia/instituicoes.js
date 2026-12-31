// Diplomacia · o que cada instituição observa, o que pode propor, como vota e o que sua decisão faz.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const W = () => G.Mundo, nome = (i) => G.Mundo.nome(i);
  const pc = (s, i) => { const c = W().cap(s, i); return c.pib * 1000 / (s.paises[i]?.pop ?? s.nac[i].pop); };
  const crise = (s, tipo, pais) => s.crises.find((c) => c.tipo === tipo && c.pais === pais);
  const emCrise = (s, i) => (s.paises[i] ? !!crise(s, 'financeira', i) || s.paises[i].divida > s.paises[i].pib * 1.1 : s.nac[i].crise > s.turno || s.nac[i].divida > 110);
  const paga = (s, quem, c, m = 12) => { for (const i of quem) if (s.paises[i]) s.paises[i].gastos.push({ c, m }); };
  const afinidade = (s, i, a) => (a && i !== a ? W().rel(s, i, a) / 100 : 0.3);
  const abrevia = (s, i, meses) => { for (const c of s.crises) if (c.pais === i && c.tipo === 'financeira') c.meses -= meses; };

  // Agências que não existiam no cadastro. "tecnica": não contam como aliança no índice de influência.
  const AGENCIAS = [['FMI', 'financeiro', 'pib', 'PRK CUB LIE MCO'], ['Banco Mundial', 'financeiro', 'pib', 'PRK CUB LIE MCO'], ['OMS', 'ciencia', 'maioria', 'LIE']];

  // Quem pode abrir o quê. Organizações criadas na partida usam a competência do seu tipo.
  const COMPETENCIA = {
    ONU: ['sancao', 'paz', 'missao'], FMI: ['resgate'], 'Banco Mundial': ['obra'], OMS: ['saude'], OMC: ['painel'], OPEP: ['cota'],
    'União Europeia': ['coesao', 'sancao'], G7: ['sancao'], G20: ['estimulo'], BRICS: ['resgate'], Mercosul: ['coesao', 'mediacao'], ASEAN: ['mediacao', 'coesao'],
    'União Africana': ['mediacao', 'missao'], 'Liga Árabe': ['mediacao'], 'Organização de Cooperação de Xangai': ['mediacao'], CPLP: ['obra'],
    economico: ['coesao'], financeiro: ['resgate'], politico: ['mediacao'], coalizao: ['mediacao'], ciencia: [], tecnologia: [], ambiental: [], defesa: []
  };
  // As funções são da instituição (herdadas ou assumidas); o nome e o tipo só dizem com quais ela começa.
  const competencia = (o) => o.funcoes ?? COMPETENCIA[o.funcao || o.nome] ?? (o.fundadores ? COMPETENCIA[o.tipo] : []) ?? [];

  // Cada tipo de processo: detectar (problema real), interesse (voto), aplicar (decisão), mensal (efeito) e revisar (cumprimento).
  const TIPOS = {
    resgate: { rotulo: 'programa de resgate', meses: 2, dura: 24,
      detectar: (s, o, m) => m.filter((i) => emCrise(s, i)).map((i) => ({ alvo: i, causa: 'crise financeira ou dívida insustentável' })),
      interesse: (s, p, i) => (i === p.alvo ? (s.paises[i] || s.nac[i].linha !== 'nacionalista' || s.nac[i].estab < 40 ? 1 : -1) : 0.25 + afinidade(s, i, p.alvo)),
      aplicar: (s, p) => paga(s, p.convidados, 0.03),
      mensal: (s, p) => {
        const i = p.alvo, x = s.paises[i], n = s.nac[i];
        if (x) { x.divida = Math.max(0, x.divida - x.pib * 0.002); x.aprovacao -= 0.15; } else { n.divida = Math.max(0, n.divida - 0.8); n.aprov = lim(n.aprov - 0.15, 5, 92); if (n.crise > s.turno) n.crise -= 1; G.Desenvolvimento.impulso(n, 1.0006); }
        if (s.turno % 2) abrevia(s, i, 1);
      },
      // condição do empréstimo: não ampliar gasto nem cortar receita enquanto durar
      revisar: (s, p) => ['programa_social', 'cortar_impostos'].find((a) => s.feitos?.[p.alvo]?.[a] > p.inicio) && 'ampliou gastos ou cortou impostos contra as condições' },
    obra: { rotulo: 'projeto de desenvolvimento', meses: 3, dura: 48, intervalo: 30,
      detectar: (s, o, m) => m.filter((i) => (s.paises[i] ? s.paises[i].soc.pobreza > 22 : pc(s, i) < 6000 && !W().AUTORITARIOS.includes(i))).map((i) => ({ alvo: i, causa: 'pobreza e infraestrutura fraca' })),
      interesse: (s, p, i) => 0.4 + afinidade(s, i, p.alvo),
      aplicar: (s, p) => paga(s, p.convidados, 0.02),
      mensal: (s, p) => { const x = s.paises[p.alvo], n = s.nac[p.alvo]; if (x) x.soc.pobreza = Math.max(1, x.soc.pobreza - 0.03); else { G.Desenvolvimento.impulso(n, 1.0009); n.tec = lim(n.tec + 0.07, 0, 100); n.estab = lim(n.estab + 0.05, 5, 92); } } },
    saude: { rotulo: 'campanha sanitária', meses: 1, dura: 14, intervalo: 24,
      detectar: (s, o, m) => (crise(s, 'pandemia', null) ? [{ alvo: null, causa: 'emergência sanitária mundial', urgente: true }]
        : m.filter((i) => (s.paises[i] ? s.paises[i].soc.saude < 55 : s.nac[i].desastre > s.turno)).map((i) => ({ alvo: i, causa: 'sistema de saúde sob pressão' }))),
      interesse: (s, p, i) => 0.5 + (p.alvo ? afinidade(s, i, p.alvo) : 0.5),
      aplicar: (s, p) => paga(s, p.convidados, p.alvo ? 0.01 : 0.04),
      mensal: (s, p) => {
        if (!p.alvo) { const c = crise(s, 'pandemia', null); if (c && s.turno % 3 !== 0) c.meses -= 1; for (const i of p.convidados) s.paises[i].soc.saude = Math.min(100, s.paises[i].soc.saude + 0.05); return; }
        const x = s.paises[p.alvo], n = s.nac[p.alvo]; if (x) x.soc.saude = Math.min(100, x.soc.saude + 0.15); else { n.estab = lim(n.estab + 0.15, 5, 92); if (n.desastre > s.turno) n.desastre -= 1; }
      } },
    painel: { rotulo: 'painel comercial', meses: 12, dura: 0, semVoto: true,
      detectar: (s, o, m) => Object.entries(s.tarifas).filter(([k, v]) => v > 0 && k.split('>').every((i) => m.includes(i))).map(([k]) => { const [a, b] = k.split('>'); return { alvo: a, outro: b, causa: `tarifa extra contra ${nome(b)}`, urgente: true }; }),
      // a decisão é técnica; o que se vota é o cumprimento pelo próprio condenado
      aplicar: (s, p, k) => {
        const chave = p.alvo + '>' + p.outro;
        if (!(s.tarifas[chave] > 0)) return `arquivado: a tarifa já tinha sido retirada`;
        if (p.posicao?.[p.alvo] ?? (W().rel(s, p.alvo, p.outro) > -15 || s.paises[p.alvo].prestigio < 35)) { delete s.tarifas[chave]; W().mudaRel(s, p.alvo, p.outro, 6); return `${nome(p.alvo)} cumpre e retira a tarifa`; }
        const volta = p.outro + '>' + p.alvo; s.tarifas[volta] = Math.min(3, (s.tarifas[volta] || 0) + 1); s.paises[p.alvo].prestigio -= 3;
        return `${nome(p.alvo)} descumpre; a OMC autoriza ${nome(p.outro)} a retaliar`;
      } },
    cota: { rotulo: 'mudança de cotas de petróleo', meses: 1, dura: 10, intervalo: 36,
      detectar: (s) => (crise(s, 'energia', null) ? [{ causa: 'preço disparado', modo: 'subir' }] : crise(s, 'recessao', null) ? [{ causa: 'demanda em queda', modo: 'cortar' }] : []),
      interesse: (s, p, i) => (p.modo === 'cortar' ? 0.6 : 0.3 + (W().rel(s, i, 'USA') + W().rel(s, i, 'CHN')) / 200),
      mensal: (s, p, o) => {
        const c = crise(s, 'energia', null);
        if (p.modo === 'subir') { if (c && s.turno % 2) c.meses -= 1; return; }
        for (const i of IDS) { const x = s.paises[i]; if (x.energiaImp > 0) x.choque -= x.energiaImp / 6000; }
        for (const i of o.membros) if (s.nac[i]) G.Desenvolvimento.impulso(s.nac[i], 1.0005);
      } },
    coesao: { rotulo: 'fundo de coesão', meses: 3, dura: 18, intervalo: 30,
      detectar: (s, o, m) => m.filter((i) => emCrise(s, i)).map((i) => ({ alvo: i, causa: 'crise em um membro' })),
      interesse: (s, p, i) => (i === p.alvo ? 1 : 0.1 + afinidade(s, i, p.alvo) - (s.paises[i] && s.paises[i].divida > s.paises[i].pib ? 0.4 : 0)),
      aplicar: (s, p) => paga(s, p.convidados, 0.04),
      mensal: (s, p) => { const n = s.nac[p.alvo]; if (n) { n.estab = lim(n.estab + 0.25, 5, 92); if (n.crise > s.turno) n.crise -= 1; G.Desenvolvimento.impulso(n, 1.0005); } else { s.paises[p.alvo].estabilidade += 0.15; abrevia(s, p.alvo, s.turno % 2); } } },
    estimulo: { rotulo: 'estímulo coordenado', meses: 1, dura: 10, intervalo: 60,
      detectar: (s) => (crise(s, 'recessao', null) ? [{ causa: 'recessão mundial' }] : []),
      interesse: (s, p, i) => (s.paises[i] && s.paises[i].divida > s.paises[i].pib * 1.2 ? -0.4 : 0.5),
      aplicar: (s, p) => paga(s, p.convidados, 0.15, 10),
      mensal: (s, p) => { const c = crise(s, 'recessao', null); if (c && s.turno % 2) c.meses -= 1; for (const i of p.convidados) s.paises[i].choque += 0.02; } },
    mediacao: { rotulo: 'mediação', meses: 2, dura: 12, intervalo: 30,
      detectar: (s, o, m) => { const v = m.slice(0, 40); for (const a of v) for (const b of v) if (a < b && W().rel(s, a, b) < -30) return [{ alvo: a, outro: b, causa: `hostilidade entre ${nome(a)} e ${nome(b)}` }]; return []; },
      interesse: (s, p, i) => (i === p.alvo || i === p.outro ? W().rel(s, p.alvo, p.outro) / 100 + 0.7 : 0.5),
      mensal: (s, p) => { if (W().rel(s, p.alvo, p.outro) < 0) W().mudaRel(s, p.alvo, p.outro, 1.5); } },
    sancao: { rotulo: 'sanções', meses: 2, dura: 36,
      detectar: (s, o, m) => IDS.filter((a) => s.condenacoes[a] > s.turno && ((o.funcao || o.nome) === 'ONU' || !m.includes(a))).map((a) => ({ alvo: a, causa: 'agressão condenada', urgente: true })),
      interesse: (s, p, i) => (i === p.alvo ? -1 : 0.1 - afinidade(s, i, p.alvo)),
      aplicar: (s, p) => { p.impostas = p.convidados.filter((i) => i !== p.alvo && !s.sancoes[i + '>' + p.alvo]); for (const i of p.impostas) { s.sancoes[i + '>' + p.alvo] = true; W().mudaRel(s, i, p.alvo, -6); } },
      encerra: (s, p) => !(s.condenacoes[p.alvo] > s.turno),
      fim: (s, p) => { for (const i of p.impostas || []) if (!s.procs.some((q) => q !== p && q.status === 'em_execucao' && q.impostas?.includes(i) && q.alvo === p.alvo)) delete s.sancoes[i + '>' + p.alvo]; } },
    paz: { rotulo: 'mediação de cessar-fogo', meses: 1, dura: 24,
      // fora da organização universal, um bloco só media guerras que envolvam os próprios membros
      detectar: (s, o, m) => s.guerras.filter((g) => s.turno - g.t >= 4 && ((o.funcao || o.nome) === 'ONU' || m.includes(g.a) || m.includes(g.b))).map((g) => ({ alvo: g.a, outro: g.b, causa: 'guerra em curso', urgente: true })),
      interesse: (s, p, i) => (i === p.alvo || i === p.outro ? 0.2 : 0.7),
      aplicar: (s, p) => { const g = G.Politica.guerraEntre(s, p.alvo, p.outro); if (g) g.mediacao = true; },
      encerra: (s, p) => !G.Politica.guerraEntre(s, p.alvo, p.outro) },
    missao: { rotulo: 'missão de paz', meses: 2, dura: 30, intervalo: 24,
      detectar: (s, o, m) => m.filter((i) => s.nac[i] && s.nac[i].estab < 27).sort((a, b) => s.nac[a].estab - s.nac[b].estab).slice(0, 3).map((i) => ({ alvo: i, causa: 'colapso de segurança' })),
      interesse: (s, p, i) => 0.3 + afinidade(s, i, p.alvo) * 0.5,
      aplicar: (s, p) => paga(s, p.convidados, 0.01),
      mensal: (s, p) => { const n = s.nac[p.alvo]; n.estab = lim(n.estab + 0.5, 5, 92); if (n.crise > s.turno) n.crise -= 1; },
      encerra: (s, p) => s.nac[p.alvo].estab > 50 }
  };
  G.Instituicoes = { AGENCIAS, TIPOS, competencia };
})(globalThis);
