// Dados iniciais. Cada número tem fonte, ano e tipo. Coleta em dezembro de 2026.
(function (G) {
  const IDS = ['BRA', 'USA', 'CHN', 'RUS', 'DEU'];
  const FONTES = {
    wb: 'Banco Mundial (WDI, atualização de 16/12/2026)',
    sipri: 'SIPRI, via Banco Mundial',
    fmi: 'FMI, DataMapper (dívida bruta do governo geral)',
    ct: 'UN Comtrade, exportações declaradas',
    ctm: 'UN Comtrade, importações declaradas pelos parceiros (espelho, CIF)',
    hip: 'Hipótese do modelo (não há dado coletado)'
  };
  // [valor, ano, tipo, fonte]
  const obs = (v, a, f = 'wb') => [v, a, 'observado', f];
  const est = (v, a, f) => [v, a, 'estimativa', f];
  const IND = {
    pop: ['População (milhões)', { BRA: obs(212.8, 2025), USA: obs(341.8, 2025), CHN: obs(1406.6, 2025), RUS: obs(143.5, 2025), DEU: obs(83.5, 2025) }],
    pib: ['PIB (US$ bilhões)', { BRA: obs(2280, 2025), USA: obs(30770, 2025), CHN: obs(19498, 2025), RUS: obs(2561, 2025), DEU: obs(5118, 2025) }],
    cresc: ['Crescimento do PIB (% ao ano)', { BRA: obs(2.3, 2025), USA: obs(2.2, 2025), CHN: obs(5.0, 2025), RUS: obs(1.0, 2025), DEU: obs(0.2, 2025) }],
    inflacao: ['Inflação (% ao ano)', { BRA: obs(5.0, 2025), USA: obs(2.9, 2024), CHN: obs(0.1, 2025), RUS: obs(8.7, 2025), DEU: obs(2.2, 2025) }],
    desemprego: ['Desemprego (%)', { BRA: obs(6.0, 2025), USA: obs(4.2, 2025), CHN: obs(4.6, 2025), RUS: obs(2.1, 2025), DEU: obs(3.7, 2025) }],
    divida: ['Dívida pública (% do PIB)', { BRA: est(93.3, 2025, 'fmi'), USA: est(124.4, 2025, 'fmi'), CHN: est(98.6, 2025, 'fmi'), RUS: est(16.6, 2025, 'fmi'), DEU: est(62.7, 2025, 'fmi') }],
    militar: ['Gasto militar (% do PIB)', { BRA: obs(1.05, 2025, 'sipri'), USA: obs(3.12, 2025, 'sipri'), CHN: obs(1.72, 2025, 'sipri'), RUS: obs(7.50, 2025, 'sipri'), DEU: obs(2.27, 2025, 'sipri') }],
    pd: ['Pesquisa e desenvolvimento (% do PIB)', { BRA: obs(1.19, 2023), USA: obs(3.44, 2023), CHN: obs(2.58, 2023), RUS: obs(0.93, 2024), DEU: obs(3.13, 2023) }],
    industria: ['Indústria (% do PIB)', { BRA: obs(20.1, 2025), USA: obs(17.3, 2024), CHN: obs(35.6, 2025), RUS: obs(29.7, 2025), DEU: obs(24.8, 2025) }],
    energiaImp: ['Energia importada (% do consumo; negativo = exporta)', { BRA: obs(-10.8, 2024), USA: obs(-9.8, 2024), CHN: obs(24.0, 2024), RUS: obs(-70.7, 2024), DEU: obs(70.3, 2024) }]
  };
  // Exportações em US$ bilhões, 2024.
  const COMERCIO = {
    BRA: { USA: 40.9, CHN: 94.4, RUS: 1.5, DEU: 5.9 },
    USA: { BRA: 49.7, CHN: 143.5, RUS: 0.5, DEU: 75.4 },
    CHN: { BRA: 72.1, USA: 525.6, RUS: 115.3, DEU: 107.1 },
    RUS: { BRA: 12.2, USA: 3.3, CHN: 129.9, DEU: 2.3 },
    DEU: { BRA: 14.5, USA: 175.6, CHN: 97.7, RUS: 8.4 }
  };
  // Tudo abaixo é hipótese do modelo, para ajustar.
  const PERFIS = {
    BRA: { prioridades: ["reduzir desigualdade e inflação", "exportar mais e diversificar parceiros", "autonomia: não entrar em bloco nenhum"], risco: 3, riscoTexto: "baixa: evita rupturas e apostas; negocia com todos", linhas: ["nunca aderir a sanções ou alianças militares de um bloco contra outro", "nunca aceitar acordo que limite decisões internas sobre a Amazônia e recursos naturais"],
      nome: 'Brasil', regime: 'eleicoes', potencial: 2.2, metaInf: 3.5, aprovacao: 45, estabilidade: 58, tec: 42, defesa: 25, prestigio: 45,
      grupos: ['agronegócio', 'indústria', 'trabalhadores'], tracos: 'Pragmático e multilateral. Quer autonomia, exportar mais, reduzir pobreza e não se alinhar a bloco nenhum.' },
    USA: { prioridades: ["manter a liderança tecnológica e militar", "conter o avanço da China", "proteger empregos industriais"], risco: 7, riscoTexto: "alta: aceita confronto econômico para não perder a liderança", linhas: ["nunca compartilhar tecnologia com a China", "reagir se um aliado firmar acordo de defesa ou tecnologia com rival"],
      nome: 'Estados Unidos', regime: 'eleicoes', potencial: 2.1, metaInf: 2.0, aprovacao: 42, estabilidade: 55, tec: 88, defesa: 90, prestigio: 70,
      grupos: ['empresas de tecnologia', 'setor de defesa', 'eleitorado industrial'], tracos: 'Quer preservar a liderança, conter rivais e manter alianças, sob pressão interna contra custos e importações.' },
    CHN: { prioridades: ["estabilidade do governo do Partido", "autossuficiência tecnológica e industrial", "manter mercados abertos às exportações"], risco: 4, riscoTexto: "moderada e paciente: prefere ganhar em dez anos a arriscar agora", linhas: ["não aceitar pressão externa sobre assuntos internos ou território", "responder na mesma moeda a tarifas e sanções"],
      nome: 'China', regime: 'partido', potencial: 4.4, metaInf: 2.0, aprovacao: 62, estabilidade: 70, tec: 70, defesa: 68, prestigio: 60,
      grupos: ['estatais', 'governos provinciais', 'exportadores'], tracos: 'Paciente e de longo prazo. Prioriza estabilidade interna, indústria, tecnologia própria e mercados.' },
    RUS: { prioridades: ["segurança do regime", "romper o isolamento usando energia e armas como moeda", "dividir os adversários"], risco: 9, riscoTexto: "muito alta: blefa, ameaça e rompe compromissos se compensar", linhas: ["nunca ceder sob sanção", "não tolerar acordo de defesa entre países hostis à Rússia"],
      nome: 'Rússia', regime: 'centralizado', potencial: 1.3, metaInf: 4.0, aprovacao: 60, estabilidade: 55, tec: 45, defesa: 72, prestigio: 35,
      grupos: ['setor de energia', 'aparato de segurança', 'oligarquias regionais'], tracos: 'Desconfiado e assertivo. Usa energia e defesa como alavancas e procura romper o isolamento.' },
    DEU: { prioridades: ["disciplina fiscal", "energia segura e barata", "preservar a indústria exportadora e as regras europeias"], risco: 2, riscoTexto: "muito baixa: quer provas antes de confiar e evita dívida nova", linhas: ["não assinar acordo com quem rompeu compromisso recentemente", "não elevar a dívida para financiar gasto corrente"],
      nome: 'Alemanha', regime: 'eleicoes', potencial: 0.9, metaInf: 2.0, aprovacao: 38, estabilidade: 68, tec: 72, defesa: 35, prestigio: 58,
      grupos: ['indústria exportadora', 'sindicatos', 'contribuintes'], tracos: 'Cauteloso, fiscalmente rigoroso e europeu. Depende de exportar e de importar energia.' }
  };
  const RELACOES = { 'BRA-USA': 5, 'BRA-CHN': 45, 'BRA-RUS': 20, 'BRA-DEU': 35, 'CHN-USA': -45, 'RUS-USA': -35, 'DEU-USA': 35, 'CHN-RUS': 60, 'CHN-DEU': 5, 'DEU-RUS': -65 };
  // Próximos marcos políticos previstos pelas regras atuais de cada país.
  const MARCOS = [
    { pais: 'CHN', ano: 2027, mes: 10, cada: 60, nome: 'Congresso do Partido' },
    { pais: 'USA', ano: 2028, mes: 11, cada: 48, nome: 'Eleição presidencial' },
    { pais: 'DEU', ano: 2029, mes: 2, cada: 48, nome: 'Eleição federal' },
    { pais: 'RUS', ano: 2030, mes: 3, cada: 72, nome: 'Eleição presidencial' },
    { pais: 'BRA', ano: 2030, mes: 10, cada: 48, nome: 'Eleição presidencial' }
  ];
  // Cinco grandes regiões: só elas contam para a vitória. As sub-regiões são instrumentos internos de cálculo e disputa.
  const REGIOES = {
    america: { nome: 'América', subs: ['am_norte', 'am_central', 'caribe', 'am_sul'] },
    europa: { nome: 'Europa', subs: ['eu_oeste', 'eu_norte', 'eu_sul', 'eu_leste'] },
    africa: { nome: 'África', subs: ['af_norte', 'af_oeste', 'af_central', 'af_leste', 'af_austral'] },
    asia: { nome: 'Ásia', subs: ['as_oeste', 'as_central', 'as_sul', 'as_sudeste', 'as_leste'] },
    oceania: { nome: 'Oceania e Pacífico', subs: ['oceania'] }
  };
  // Influência inicial (%) por sub-região, inclusive de potências médias. Hipótese do modelo; o que sobra não está com ninguém.
  const SUB = {
    am_norte: ['América do Norte', { BRA: 1, USA: 62, CHN: 8, RUS: 2, DEU: 6, CAN: 10, MEX: 6, GBR: 3 }],
    am_central: ['América Central', { BRA: 6, USA: 48, CHN: 16, RUS: 2, DEU: 4, MEX: 14, ESP: 5 }],
    caribe: ['Caribe', { BRA: 4, USA: 46, CHN: 16, RUS: 7, DEU: 3, GBR: 8, FRA: 6 }],
    am_sul: ['América do Sul', { BRA: 30, USA: 24, CHN: 28, RUS: 3, DEU: 5, ARG: 6, ESP: 3 }],
    eu_oeste: ['Europa Ocidental', { USA: 30, CHN: 7, RUS: 3, DEU: 30, FRA: 20, GBR: 7 }],
    eu_norte: ['Europa Setentrional', { USA: 34, CHN: 5, RUS: 3, DEU: 20, GBR: 26, FRA: 6 }],
    eu_sul: ['Europa Meridional', { USA: 30, CHN: 9, RUS: 4, DEU: 22, FRA: 16, ITA: 12, ESP: 6 }],
    eu_leste: ['Europa Central e Oriental', { USA: 30, CHN: 7, RUS: 22, DEU: 26, POL: 8 }],
    af_norte: ['Norte da África', { BRA: 2, USA: 22, CHN: 21, RUS: 16, DEU: 6, FRA: 16, EGY: 9, TUR: 5 }],
    af_oeste: ['África Ocidental', { BRA: 6, USA: 17, CHN: 28, RUS: 14, DEU: 6, FRA: 14, NGA: 12 }],
    af_central: ['África Central', { BRA: 7, USA: 15, CHN: 38, RUS: 14, DEU: 5, FRA: 15 }],
    af_leste: ['África Oriental', { BRA: 4, USA: 20, CHN: 36, RUS: 9, DEU: 7, TUR: 8, ARE: 8, IND: 7 }],
    af_austral: ['África Austral', { BRA: 8, USA: 17, CHN: 33, RUS: 7, DEU: 9, ZAF: 22 }],
    as_oeste: ['Oriente Médio', { BRA: 2, USA: 37, CHN: 18, RUS: 13, DEU: 6, SAU: 10, IRN: 6, TUR: 6 }],
    as_central: ['Ásia Central', { USA: 8, CHN: 36, RUS: 42, DEU: 4, TUR: 7 }],
    as_sul: ['Sul da Ásia', { BRA: 1, USA: 22, CHN: 23, RUS: 10, DEU: 4, IND: 34, PAK: 4 }],
    as_sudeste: ['Sudeste Asiático', { BRA: 1, USA: 30, CHN: 40, RUS: 3, DEU: 4, JPN: 14, IDN: 6 }],
    as_leste: ['Leste Asiático', { BRA: 1, USA: 33, CHN: 40, RUS: 3, DEU: 4, JPN: 14, KOR: 5 }],
    oceania: ['Oceania e Pacífico', { BRA: 1, USA: 46, CHN: 22, RUS: 1, DEU: 4, AUS: 18, GBR: 4, FRA: 3 }]
  };
  // Benefícios de dominar uma sub-região (ganhos por mês; cresc/inf em pontos por ano) e resistência a uma invasão (0 a 100).
  const B = (texto, resistencia, x) => ({ texto, resistencia, ...x });
  const BENEFICIOS = {
    am_norte: B('energia e rotas do Ártico', 90, { energia: 0.3, defesa: 0.06, cresc: 0.2 }), am_central: B('rotas e canal', 40, { cresc: 0.1 }), caribe: B('posição estratégica', 35, { defesa: 0.03 }),
    am_sul: B('alimentos e minérios', 55, { inf: -0.4, cresc: 0.2 }), eu_oeste: B('tecnologia e mercado rico', 95, { tec: 0.06, cresc: 0.2 }), eu_norte: B('tecnologia e energia', 80, { tec: 0.03, energia: 0.15 }),
    eu_sul: B('mercado e portos', 70, { cresc: 0.1 }), eu_leste: B('indústria e rotas', 70, { industria: 0.02, cresc: 0.1 }), af_norte: B('gás e rotas mediterrâneas', 55, { energia: 0.15 }),
    af_oeste: B('energia e mercado jovem', 40, { energia: 0.1, cresc: 0.1 }), af_central: B('minerais críticos', 35, { industria: 0.02 }), af_leste: B('rotas do Índico', 40, { cresc: 0.1 }), af_austral: B('minerais críticos', 45, { industria: 0.02, cresc: 0.1 }),
    as_oeste: B('petróleo e gás', 60, { energia: 0.45, inf: -0.3 }), as_central: B('gás e corredores', 55, { energia: 0.15 }), as_sul: B('mercado enorme', 80, { cresc: 0.3 }),
    as_sudeste: B('manufatura e rotas marítimas', 65, { industria: 0.02, cresc: 0.1 }), as_leste: B('semicondutores e manufatura', 90, { tec: 0.12, industria: 0.04 }), oceania: B('minérios e posição no Pacífico', 45, { defesa: 0.08, prestigio: 0.1 })
  };
  // Projeção de força: perto de casa vale 1; longe, vale a fração abaixo (EUA têm bases no mundo todo).
  const ALCANCE = {
    BRA: { longe: 0.5, perto: ['am_sul', 'am_central', 'caribe'] },
    USA: { longe: 1, perto: ['am_norte', 'am_central', 'caribe', 'am_sul'] },
    CHN: { longe: 0.65, perto: ['as_leste', 'as_sudeste', 'as_central'] },
    RUS: { longe: 0.6, perto: ['as_central', 'eu_leste', 'as_oeste'] },
    DEU: { longe: 0.6, perto: ['eu_oeste', 'eu_leste', 'eu_norte', 'eu_sul'] }
  };
  const FORCA_MINIMA = 0.6; // abaixo desta fração da resistência, a invasão é impossível
  // As 10 cadeiras rotativas do Conselho de Segurança, por região (aproximação da divisão real).
  const CADEIRAS = { af_oeste: 1, af_leste: 1, af_austral: 1, am_sul: 1, caribe: 1, eu_oeste: 1, eu_leste: 1, as_oeste: 1, as_sul: 1, as_leste: 1 };
  const MAIORIA_ONU = 9;
  const NUCLEARES = ['USA', 'CHN', 'RUS']; // entre os cinco, os que já têm arsenal nuclear
    const VETO = ['USA', 'CHN', 'RUS'];
  const DOMINIO = 50, VITORIA = 5;
  G.Dados = { SUB, NUCLEARES, BENEFICIOS, CADEIRAS, MAIORIA_ONU, ALCANCE, FORCA_MINIMA, VETO, REGIOES, DOMINIO, VITORIA, IDS, FONTES, IND, COMERCIO, PERFIS, RELACOES, MARCOS };
})(globalThis);
