// Projetos nacionais, programa nuclear e programa espacial: um só mecanismo, igual para todos os países.
// Um projeto tem custo, prazo, etapas, requisitos, riscos, atrasos, resultados esperados e obtidos.
// Todos os números são hipóteses do modelo. A parte estratégica nuclear é abstrata (um indicador), sem detalhe técnico.
(function (G) {
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const NUC = { pesquisa: 'Pesquisa científica', aplicacoes: 'Medicina e indústria', infraestrutura: 'Infraestrutura civil', energia: 'Energia nuclear', pessoal: 'Instituições e especialistas', industria: 'Capacidade nacional', cooperacao: 'Cooperação internacional', salvaguardas: 'Segurança e fiscalização', estrategico: 'Pesquisa estratégica' };
  const ESP = { pd: 'P&D aeroespacial', formacao: 'Cientistas e engenheiros', infra: 'Infraestrutura de pesquisa', satelites: 'Construção de satélites', operacao: 'Operação de satélites', telecom: 'Telecomunicações', observacao: 'Observação e meteorologia', navegacao: 'Navegação e posicionamento', ciencia: 'Ciência espacial', cooperacao: 'Cooperação internacional', lancadores: 'Lançadores', missoes: 'Missões internacionais', avancadas: 'Tecnologias avançadas' };

  // [nome, tema de prioridade, anos, % do PIB por ano, US$ bi por ano para andar no ritmo cheio, ganho em pontos, requisitos]
  // requisitos: áreas do mesmo programa ou capacidades do país (tec 0-100, ind % PIB, sup % de matrícula superior, pib US$ bi)
  const CAT = {
    ind: ['Modernização industrial', 'crescimento', 10, 0.5, 2, 1, {}], infra: ['Expansão da infraestrutura', 'crescimento', 8, 0.6, 2, 1, {}],
    tec: ['Desenvolvimento tecnológico', 'ciencia', 9, 0.35, 1, 1, { sup: 15 }], mao: ['Formação de mão de obra', 'estabilidade', 7, 0.25, 0.3, 1, {}],
    energia: ['Transição energética', 'autonomia', 15, 0.5, 2, 1, {}], educacao: ['Modernização educacional', 'ciencia', 20, 0.4, 0.5, 1, {}],
    producao: ['Capacidade produtiva', 'crescimento', 6, 0.4, 1, 1, {}], ciencia: ['Desenvolvimento científico', 'ciencia', 12, 0.25, 0.5, 1, { sup: 20 }],
    'nuc:pesquisa': ['Pesquisa nuclear', 'ciencia', 6, 0.03, 0.1, 30, {}], 'nuc:pessoal': ['Formação de especialistas nucleares', 'ciencia', 7, 0.02, 0.05, 30, {}],
    'nuc:aplicacoes': ['Aplicações médicas e industriais', 'estabilidade', 5, 0.02, 0.05, 30, { pesquisa: 10 }], 'nuc:salvaguardas': ['Órgão de segurança e fiscalização', 'estabilidade', 4, 0.01, 0.02, 35, {}],
    'nuc:cooperacao': ['Cooperação e transferência nuclear', 'crescimento', 4, 0.01, 0.02, 30, {}], 'nuc:infraestrutura': ['Infraestrutura nuclear civil', 'autonomia', 9, 0.15, 0.6, 30, { pessoal: 20, salvaguardas: 15, pib: 30 }],
    'nuc:energia': ['Usinas nucleares', 'autonomia', 12, 0.3, 1.5, 30, { infraestrutura: 35, pessoal: 35, pib: 60 }], 'nuc:industria': ['Cadeia industrial nuclear', 'autonomia', 10, 0.1, 0.5, 30, { pesquisa: 30, pessoal: 30, ind: 18 }],
    'nuc:estrategico': ['Pesquisa estratégica', 'seguranca', 10, 0.2, 1.2, 55, { pesquisa: 55, industria: 45, pessoal: 50, pib: 40 }],
    'esp:pd': ['Pesquisa aeroespacial', 'ciencia', 6, 0.03, 0.1, 30, { sup: 10 }], 'esp:formacao': ['Formação aeroespacial', 'ciencia', 6, 0.02, 0.03, 30, {}],
    'esp:infra': ['Centros de pesquisa espacial', 'ciencia', 6, 0.03, 0.15, 30, { formacao: 10 }], 'esp:satelites': ['Indústria de satélites', 'autonomia', 8, 0.05, 0.3, 30, { pd: 20, formacao: 20, ind: 12 }],
    'esp:operacao': ['Operação de satélites', 'autonomia', 4, 0.01, 0.03, 30, { formacao: 8 }], 'esp:telecom': ['Satélites de telecomunicações', 'crescimento', 5, 0.02, 0.1, 30, { operacao: 15 }],
    'esp:observacao': ['Observação da Terra e meteorologia', 'estabilidade', 5, 0.02, 0.08, 30, { operacao: 15 }], 'esp:navegacao': ['Navegação e posicionamento', 'seguranca', 9, 0.08, 2, 30, { operacao: 40, satelites: 40 }],
    'esp:ciencia': ['Ciência espacial', 'ciencia', 7, 0.03, 0.2, 30, { pd: 25 }], 'esp:cooperacao': ['Parcerias espaciais', 'crescimento', 3, 0.005, 0.01, 30, {}],
    'esp:lancadores': ['Lançadores e base de lançamento', 'seguranca', 12, 0.15, 1.5, 30, { pd: 40, infra: 30, ind: 18, pib: 80 }], 'esp:missoes': ['Missões internacionais', 'ciencia', 6, 0.03, 0.2, 30, { cooperacao: 20, ciencia: 20 }],
    'esp:avancadas': ['Tecnologias espaciais avançadas', 'ciencia', 10, 0.1, 2, 30, { pd: 55, satelites: 50, tec: 60 }]
  };
  // Situação nuclear e espacial de partida (hipóteses aproximadas; quem não está na lista começa do zero).
  const linha = (chaves, v) => Object.fromEntries(Object.keys(chaves).map((k, i) => [k, v[i] || 0]));
  const NUC0 = { USA: [90, 85, 85, 70, 90, 85, 60, 85, 100], RUS: [85, 70, 85, 70, 85, 90, 50, 60, 100], CHN: [80, 70, 80, 55, 80, 80, 40, 60, 100], FRA: [85, 80, 90, 95, 85, 85, 60, 85, 100], GBR: [80, 75, 70, 40, 75, 65, 60, 85, 100],
    IND: [70, 55, 60, 30, 65, 60, 30, 50, 100], PAK: [50, 40, 45, 20, 45, 40, 25, 35, 100], ISR: [70, 60, 30, 0, 55, 45, 30, 30, 100], PRK: [45, 20, 25, 0, 40, 40, 5, 5, 100], JPN: [80, 75, 80, 45, 80, 80, 70, 90], KOR: [70, 65, 80, 75, 75, 75, 65, 85], DEU: [75, 75, 45, 5, 65, 60, 70, 90],
    BRA: [55, 55, 45, 20, 50, 40, 50, 75], CAN: [70, 70, 70, 50, 70, 65, 70, 90], ARG: [50, 55, 45, 25, 50, 40, 55, 75], ESP: [50, 55, 60, 50, 55, 35, 60, 85], SWE: [55, 55, 65, 55, 55, 35, 55, 90], UKR: [50, 40, 65, 55, 55, 30, 45, 65], IRN: [55, 40, 45, 10, 55, 45, 20, 30, 40], ZAF: [40, 45, 40, 15, 40, 30, 45, 75], NLD: [55, 60, 35, 8, 50, 50, 60, 90], ARE: [20, 20, 55, 45, 30, 5, 60, 80], TUR: [30, 30, 30, 0, 30, 10, 40, 60], SAU: [15, 15, 10, 0, 15, 0, 30, 35], EGY: [25, 30, 30, 0, 30, 5, 40, 50], MEX: [30, 35, 35, 10, 35, 10, 40, 70], BEL: [50, 60, 60, 50, 55, 35, 55, 90], CHE: [60, 70, 55, 40, 55, 30, 60, 90] };
  const ESP0 = { USA: [95, 90, 95, 95, 95, 95, 90, 95, 95, 70, 95, 90, 90], CHN: [80, 85, 85, 85, 85, 80, 80, 90, 75, 40, 85, 55, 70], RUS: [65, 60, 70, 55, 70, 50, 50, 80, 55, 45, 80, 60, 45], FRA: [75, 70, 80, 80, 80, 75, 75, 55, 70, 80, 70, 70, 55], DEU: [65, 65, 70, 65, 65, 55, 65, 30, 60, 80, 30, 60, 50], JPN: [75, 70, 75, 70, 75, 65, 75, 55, 70, 75, 70, 65, 55], IND: [65, 70, 65, 65, 70, 65, 70, 55, 50, 50, 70, 35, 35], GBR: [65, 65, 60, 70, 65, 70, 55, 20, 55, 75, 10, 50, 40],
    ITA: [55, 55, 55, 60, 60, 50, 60, 25, 45, 70, 35, 55, 30], CAN: [50, 55, 50, 55, 60, 60, 55, 10, 45, 75, 0, 60, 35], KOR: [55, 60, 55, 55, 55, 50, 50, 15, 25, 45, 40, 20, 30], ESP: [40, 45, 40, 45, 45, 45, 45, 20, 30, 65, 10, 30, 20], ISR: [55, 55, 50, 55, 55, 40, 55, 0, 25, 40, 40, 20, 25], BRA: [30, 35, 35, 30, 35, 20, 45, 0, 20, 35, 10, 10, 10], IRN: [30, 30, 25, 25, 25, 15, 20, 0, 5, 10, 30, 0, 5], ARG: [25, 35, 25, 40, 40, 35, 35, 0, 15, 35, 5, 10, 10], ARE: [20, 20, 20, 30, 45, 40, 30, 0, 20, 50, 0, 30, 10], SAU: [15, 15, 15, 15, 35, 35, 15, 0, 5, 35, 0, 15, 5], TUR: [30, 35, 30, 35, 40, 35, 30, 0, 10, 30, 5, 10, 10], AUS: [30, 40, 35, 20, 35, 30, 35, 0, 30, 55, 5, 20, 15], UKR: [35, 35, 35, 30, 25, 10, 20, 0, 15, 30, 35, 0, 15], PRK: [20, 20, 15, 10, 10, 0, 10, 0, 0, 0, 35, 0, 0], MEX: [15, 20, 15, 10, 20, 25, 15, 0, 10, 25, 0, 5, 0], NGA: [10, 10, 10, 10, 20, 15, 20, 0, 0, 20, 0, 0, 0], ZAF: [20, 25, 25, 20, 20, 15, 25, 0, 30, 35, 0, 10, 5], PAK: [20, 20, 20, 15, 20, 15, 20, 0, 5, 20, 20, 0, 5], EGY: [15, 20, 15, 15, 25, 20, 20, 0, 5, 30, 0, 0, 0], IDN: [20, 20, 20, 20, 35, 30, 25, 0, 5, 30, 5, 0, 0] };
  const ARSENAL = ['USA', 'CHN', 'RUS', 'FRA', 'GBR', 'IND', 'PAK', 'ISR', 'PRK'];
  const FORA_TNP = ['IND', 'PAK', 'ISR', 'PRK'], RECONHECIDOS = ['USA', 'CHN', 'RUS', 'FRA', 'GBR'];

  function prog(s, iso) {
    return (s.prog[iso] ||= { nuc: linha(NUC, NUC0[iso] || []), esp: linha(ESP, ESP0[iso] || []), lista: [], feitos: 0, falhas: 0 });
  }
  const area = (s, iso, chave) => { const [p, a] = chave.split(':'); return prog(s, iso)[p][a]; };
  // Nível espacial resumido de 0 a 4 (média das seis melhores áreas), usado só por fórmulas de força e espionagem.
  function nivelEsp(s, iso) { const v = Object.values(prog(s, iso).esp).sort((a, b) => b - a).slice(0, 6); return v.reduce((a, b) => a + b, 0) / 6 / 25; }

  // O que falta para começar ou continuar. cap = { pib, tec, sup, ind, estab, crise, dividaAlta }
  function falta(s, iso, chave, cap) {
    const c = CAT[chave];
    if (!c) return 'projeto desconhecido';
    const g = prog(s, iso), dom = chave.includes(':') ? chave.split(':')[0] : null;
    for (const [k, min] of Object.entries(c[6])) {
      const tem = k in cap ? cap[k] : g[dom]?.[k];
      if (tem < min) return `requer ${NUC[k] && dom === 'nuc' ? NUC[k].toLowerCase() : ESP[k] && dom === 'esp' ? ESP[k].toLowerCase() : { sup: 'ensino superior', ind: 'base industrial', pib: 'economia maior', tec: 'tecnologia' }[k]} ${min}`;
    }
    if (dom && g[dom][chave.split(':')[1]] >= 100) return 'área já no máximo';
    return null;
  }
  const slots = (cap) => (cap.pib > 2000 ? 6 : cap.pib > 500 ? 4 : cap.pib > 100 ? 3 : cap.pib > 20 ? 2 : 1);

  function iniciar(s, iso, chave, cap, parceiro) {
    const g = prog(s, iso), c = CAT[chave];
    if (g.lista.some((x) => x.k === chave)) return 'projeto já em andamento';
    if (g.lista.length >= slots(cap)) return 'sem orçamento e pessoal para mais um projeto';
    const m = falta(s, iso, chave, cap);
    if (m) return m;
    g.lista.push({ k: chave, ini: s.turno, meses: c[2] * 12, f: 0, obtido: 0, gasto: 0, atraso: 0, pausa: 0, etapa: 0, ...(parceiro && { com: parceiro }) });
    return null;
  }

  // Um mês de todos os projetos de um país. efeito(chave, parcela, concluido) aplica o resultado parcial.
  function passo(s, iso, cap, rnd, avisar, efeito, custear) {
    const g = prog(s, iso);
    g.lista = g.lista.filter((x) => {
      const c = CAT[x.k], nome = c[0];
      const trava = cap.estab < 22 ? 'instabilidade política' : cap.dividaAlta && c[3] >= 0.1 ? 'falta de orçamento' : null;
      if (trava) {
        if (!x.pausa) avisar('projeto', `${nome} é paralisado: ${trava}.`, x);
        if (++x.pausa > 36) { g.falhas++; avisar('projeto', `${nome} é cancelado depois de três anos parado.`, x, true); return false; }
        return true;
      }
      x.pausa = 0;
      const folga = Math.min(1, cap.pib * c[3] / 100 / c[4]); // país pequeno anda mais devagar
      const ritmo = lim(0.55 + cap.tec / 200 + (cap.estab - 50) / 300, 0.35, 1.2) * (0.3 + 0.7 * folga) * (cap.crise ? 0.6 : 1) * (x.com ? 1.3 : 1) * (cap.embargo && (x.k === 'nuc:estrategico' || x.k === 'nuc:industria') ? 0.8 : 1);
      custear(c[3]); x.gasto += cap.pib * c[3] / 1200;
      if (rnd() < 0.004 + (cap.crise ? 0.02 : 0) + Math.max(0, 40 - cap.estab) / 2000) { x.atraso += 6; x.f = Math.max(0, x.f - 6 / x.meses); if (x.atraso % 24 === 6) avisar('projeto', `${nome} sofre atraso e estouro de custo (${cap.crise ? 'crise' : 'problemas de execução'}).`, x); }
      const antes = x.f;
      x.f = Math.min(1, x.f + ritmo / x.meses);
      const parcela = x.f - antes;
      const etapa = Math.floor(x.f * 4);
      if (etapa > x.etapa && x.f < 1) {
        x.etapa = etapa;
        // cada etapa de um projeto difícil pode falhar
        if ((x.k === 'esp:lancadores' || x.k === 'nuc:energia' || x.k === 'esp:avancadas') && rnd() < Math.max(0.05, 0.3 - cap.tec / 300)) { x.f -= 0.15; x.etapa = Math.floor(x.f * 4); x.atraso += 12; avisar('projeto', `${nome}: falha na etapa ${etapa}; parte do trabalho precisa ser refeita.`, x, true); return true; }
      }
      // resultados parciais aparecem durante a execução; o rendimento final depende da trajetória
      const qualidade = lim(1 - x.atraso / (x.meses * 2), 0.6, 1);
      x.obtido += parcela * qualidade;
      efeito(x.k, parcela * qualidade, x);
      if (x.f >= 1) { g.feitos++; avisar('projeto', `${nome} é concluído ${x.atraso ? `com ${x.atraso} meses de atraso` : 'no prazo'} (${Math.round(x.obtido * 100)}% do resultado esperado).`, x, true); return false; }
      return true;
    });
  }

  G.Projetos = { CAT, NUC, ESP, ARSENAL, FORA_TNP, RECONHECIDOS, prog, area, nivelEsp, falta, slots, iniciar, passo };
})(globalThis);
