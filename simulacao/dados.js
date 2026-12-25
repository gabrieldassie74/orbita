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
  // Regiões disputadas. Parcela de influência inicial (%) é hipótese do modelo; o que sobra não está com ninguém.
  const REGIOES = {
    amlatina: ['América Latina', { BRA: 18, USA: 34, CHN: 22, RUS: 3, DEU: 6 }],
    amnorte: ['Canadá e Groenlândia', { BRA: 1, USA: 55, CHN: 6, RUS: 2, DEU: 9 }],
    europa: ['Europa', { BRA: 1, USA: 38, CHN: 8, RUS: 8, DEU: 28 }],
    africa: ['África Subsaariana', { BRA: 5, USA: 20, CHN: 32, RUS: 12, DEU: 8 }],
    orientemedio: ['Oriente Médio e Norte da África', { BRA: 2, USA: 36, CHN: 20, RUS: 17, DEU: 7 }],
    asiacentral: ['Ásia Central e do Sul', { BRA: 1, USA: 22, CHN: 27, RUS: 26, DEU: 4 }],
    asialeste: ['Leste e Sudeste Asiático', { BRA: 1, USA: 35, CHN: 37, RUS: 3, DEU: 5 }],
    oceania: ['Oceania', { BRA: 1, USA: 52, CHN: 22, RUS: 1, DEU: 5 }]
  };
  // Benefícios para quem domina (por influência ou ocupação) e resistência a uma invasão (0 a 100). Hipóteses do modelo.
  // cresc/inf: pontos por ano enquanto durar; tec/defesa/prestigio/industria/energia: ganho por mês.
  const BENEFICIOS = {
    amlatina: { texto: 'alimentos e minérios: inflação menor e mais crescimento', inf: -0.5, cresc: 0.2, resistencia: 55 },
    amnorte: { texto: 'energia e rotas do Ártico: menos dependência de energia e mais defesa', energia: 0.3, defesa: 0.08, resistencia: 75 },
    europa: { texto: 'tecnologia e mercado rico: tecnologia e crescimento', tec: 0.12, cresc: 0.4, resistencia: 95 },
    africa: { texto: 'minerais críticos: mais indústria e crescimento', industria: 0.05, cresc: 0.2, resistencia: 40 },
    orientemedio: { texto: 'petróleo e gás: energia segura e inflação menor', energia: 0.6, inf: -0.4, resistencia: 60 },
    asiacentral: { texto: 'mercado e rotas continentais: crescimento', cresc: 0.4, resistencia: 75 },
    asialeste: { texto: 'semicondutores e manufatura: tecnologia e indústria', tec: 0.15, industria: 0.05, resistencia: 85 },
    oceania: { texto: 'minérios e posição no Pacífico: defesa e prestígio', defesa: 0.08, prestigio: 0.1, resistencia: 45 }
  };
  // Projeção de força: perto de casa vale 1; longe, vale a fração abaixo (EUA têm bases no mundo todo).
  const ALCANCE = {
    BRA: { longe: 0.5, perto: ['amlatina'] },
    USA: { longe: 1, perto: ['amlatina', 'amnorte'] },
    CHN: { longe: 0.65, perto: ['asialeste', 'asiacentral'] },
    RUS: { longe: 0.6, perto: ['asiacentral', 'europa', 'orientemedio'] },
    DEU: { longe: 0.6, perto: ['europa'] }
  };
  const FORCA_MINIMA = 0.6; // abaixo desta fração da resistência, a invasão é impossível
  // As 10 cadeiras rotativas do Conselho de Segurança, por região (aproximação da divisão real).
  const CADEIRAS = { africa: 3, amlatina: 2, europa: 2, orientemedio: 1, asiacentral: 1, asialeste: 1 };
  const MAIORIA_ONU = 9;
  const NUCLEARES = ['USA', 'CHN', 'RUS']; // entre os cinco, os que já têm arsenal nuclear
  const ESPACO = { BRA: 0, USA: 2, CHN: 2, RUS: 1, DEU: 1 }, ESPACO_MAXIMO = 4; // nível espacial inicial, hipótese do modelo
  const VETO = ['USA', 'CHN', 'RUS'];
  const DOMINIO = 50, VITORIA = 5;
  G.Dados = { ESPACO, ESPACO_MAXIMO, NUCLEARES, BENEFICIOS, CADEIRAS, MAIORIA_ONU, ALCANCE, FORCA_MINIMA, VETO, REGIOES, DOMINIO, VITORIA, IDS, FONTES, IND, COMERCIO, PERFIS, RELACOES, MARCOS };
})(globalThis);
