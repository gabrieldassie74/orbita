// Dados dos sistemas de economia, sociedade, geografia, política e imprensa.
// "OBS" vem do Banco Mundial (WDI, atualização de 16/12/2026). "HIP" é hipótese do modelo, para ajustar.
(function (G) {
  // Ordem sempre: BRA, USA, CHN, RUS, DEU
  const IDS = G.Dados.IDS;
  const col = (v) => Object.fromEntries(IDS.map((id, i) => [id, v[i]]));
  const OBS = {
    ppp: ['PIB por paridade de compra (US$ bi)', col([4987, 30770, 41260, 7236, 6380]), '2025'],
    nasc: ['Nascimentos por mil', col([12.1, 10.6, 6.8, 8.4, 8.1]), '2024'],
    mort: ['Mortes por mil', col([7.1, 9.0, 7.8, 12.4, 12.1]), '2024'],
    expvida: ['Expectativa de vida (anos)', col([76.0, 78.9, 78.0, 73.4, 80.8]), '2024'],
    urban: ['População urbana (%)', col([88.2, 80.2, 66.3, 75.3, 82.1]), '2025'],
    jovens: ['De 0 a 14 anos (%)', col([19.4, 17.1, 15.4, 17.0, 13.9]), '2025'],
    idosos: ['65 anos ou mais (%)', col([11.5, 18.4, 14.9, 17.8, 23.7]), '2025'],
    gini: ['Desigualdade (Gini)', col([50.3, 41.8, 36.0, 33.0, 33.7]), '2022 a 2024'],
    reservas: ['Reservas internacionais (US$ bi)', col([359, 1385, 3749, 608, 572]), '2024 e 2025'],
    expPib: ['Exportações (% do PIB)', col([17.8, 11.0, 21.1, 18.2, 40.1]), '2024 e 2025'],
    impPib: ['Importações (% do PIB)', col([17.5, 14.0, 16.9, 15.5, 37.9]), '2024 e 2025'],
    invPib: ['Investimento (% do PIB)', col([17.1, 21.5, 38.9, 25.9, 21.4]), '2024 e 2025'],
    imposto: ['Impostos do governo central (% do PIB)', col([15.6, 11.7, 7.0, 10.9, 10.7]), '2024 e 2025']
  };
  const HIP = {
    divExt: col([30, 90, 14, 14, 140]),          // dívida externa, % do PIB
    consGov: col([19, 14, 16, 19, 22]),          // consumo do governo, % do PIB
    ied: col([70, 300, 110, 10, 50]),            // investimento estrangeiro, US$ bi por ano
    escolar: col([8.6, 13.6, 8.8, 12.4, 14.3]),  // anos de estudo
    qualif: col([45, 78, 62, 65, 82]),
    pobreza: col([23, 11, 13, 9, 8]),            // % abaixo da linha nacional aproximada
    saude: col([62, 72, 68, 58, 85]),            // acesso à saúde, 0 a 100
    particip: col([63, 62, 66, 62, 61]),         // participação no trabalho, %
    migracao: col([0.1, 3.0, -0.2, 0.3, 4.0])    // saldo migratório por mil
  };
  // Composição do PIB (%): agro, indústria (sem energia), serviços, energia, tecnologia. Soma 100.
  const SETORES = { BRA: { agro: 7, industria: 17, servicos: 66, energia: 6, tecnologia: 4 }, USA: { agro: 1, industria: 13, servicos: 70, energia: 5, tecnologia: 11 },
    CHN: { agro: 7, industria: 29, servicos: 50, energia: 6, tecnologia: 8 }, RUS: { agro: 4, industria: 17, servicos: 57, energia: 19, tecnologia: 3 }, DEU: { agro: 1, industria: 22, servicos: 66, energia: 3, tecnologia: 8 } };
  // Recursos naturais e infraestrutura, 0 a 100.
  const RECURSOS = { BRA: { petroleo: 65, gas: 25, minerais: 80, agro: 95, agua: 95 }, USA: { petroleo: 85, gas: 90, minerais: 60, agro: 85, agua: 70 },
    CHN: { petroleo: 30, gas: 35, minerais: 75, agro: 60, agua: 40 }, RUS: { petroleo: 90, gas: 95, minerais: 85, agro: 65, agua: 80 }, DEU: { petroleo: 3, gas: 5, minerais: 15, agro: 45, agua: 60 } };
  const INFRA = { BRA: { portos: 52, ferrovias: 30, rodovias: 48, energia: 66, digital: 58 }, USA: { portos: 80, ferrovias: 68, rodovias: 80, energia: 74, digital: 84 },
    CHN: { portos: 90, ferrovias: 85, rodovias: 78, energia: 76, digital: 82 }, RUS: { portos: 50, ferrovias: 66, rodovias: 42, energia: 70, digital: 58 }, DEU: { portos: 76, ferrovias: 74, rodovias: 84, energia: 70, digital: 70 } };
  const GEOGRAFIA = {
    BRA: { texto: 'Rios navegáveis no Norte e Sudeste, longa costa, Amazônia; logística interior cara.', clima: { seca: 0.5, enchente: 0.7 }, distancia: 1.0 },
    USA: { texto: 'Dois oceanos, o Mississippi e grandes planícies; difícil de invadir.', clima: { seca: 0.5, enchente: 0.6 }, distancia: 0.9 },
    CHN: { texto: 'Costa industrial densa, interior montanhoso, água escassa no norte.', clima: { seca: 0.7, enchente: 0.8 }, distancia: 0.9 },
    RUS: { texto: 'Território imenso, rios que congelam, poucos portos de águas quentes.', clima: { seca: 0.3, enchente: 0.3 }, distancia: 1.1 },
    DEU: { texto: 'Centro da Europa, rios Reno e Elba, rede densa; depende de energia de fora.', clima: { seca: 0.3, enchente: 0.5 }, distancia: 0.8 }
  };
  const REGIONAIS = { BRA: [['Sudeste', 0.55], ['Nordeste e Norte', 0.35], ['Sul e Centro-Oeste', 0.1]], USA: [['Costas', 0.45], ['Meio-Oeste', 0.2], ['Sul', 0.35]],
    CHN: [['Costa', 0.55], ['Centro', 0.3], ['Oeste', 0.15]], RUS: [['Rússia europeia', 0.7], ['Urais', 0.15], ['Sibéria e Extremo Oriente', 0.15]], DEU: [['Sul', 0.4], ['Oeste e Norte', 0.4], ['Leste', 0.2]] };
  // Cadeias produtivas: quem fornece (fração do mercado mundial) e o quanto cada país precisa de fora (0 a 1).
  const BENS = {
    semicondutores: { nome: 'semicondutores', forn: col([0, 0.12, 0.2, 0, 0.05]), dep: col([0.9, 0.5, 0.6, 0.85, 0.7]), peso: 1.2 },
    energia: { nome: 'petróleo e gás', forn: col([0.04, 0.2, 0.01, 0.15, 0]), dep: col([0.1, 0.1, 0.5, 0, 0.8]), peso: 1.5 },
    alimentos: { nome: 'alimentos', forn: col([0.12, 0.15, 0.04, 0.06, 0.03]), dep: col([0.05, 0.15, 0.3, 0.15, 0.4]), peso: 1.0 },
    minerais: { nome: 'minerais críticos', forn: col([0.08, 0.05, 0.5, 0.08, 0]), dep: col([0.3, 0.6, 0.2, 0.15, 0.9]), peso: 0.8 },
    fertilizantes: { nome: 'fertilizantes', forn: col([0.01, 0.08, 0.2, 0.18, 0.03]), dep: col([0.85, 0.2, 0.05, 0, 0.5]), peso: 0.7 },
    maquinas: { nome: 'máquinas e componentes', forn: col([0.01, 0.1, 0.3, 0.01, 0.15]), dep: col([0.5, 0.4, 0.2, 0.7, 0.2]), peso: 1.0 }
  };
  // Sistema de governo e partidos (nomes fictícios). cadeiras = % do legislativo.
  const POLITICA = {
    BRA: { sistema: 'presidencialismo', mandato: 48, limite: 2, legislativo: 'Congresso Nacional', partidos: [['Frente Popular', 'esquerda', 28], ['União de Centro', 'centro', 42], ['Ordem e Progresso', 'direita', 30]], governo: 0, coalizao: [0, 1] },
    USA: { sistema: 'presidencialismo', mandato: 48, limite: 2, legislativo: 'Congresso', partidos: [['Partido da União', 'centro-esquerda', 49], ['Partido da Liberdade', 'direita', 51]], governo: 1, coalizao: [1] },
    CHN: { sistema: 'partido único', mandato: 60, limite: 0, legislativo: 'Assembleia Popular', partidos: [['Partido (linha pragmática)', 'centro', 55], ['Partido (linha nacionalista)', 'nacionalista', 45]], governo: 0, coalizao: [0, 1] },
    RUS: { sistema: 'semipresidencialismo centralizado', mandato: 72, limite: 0, legislativo: 'Duma', partidos: [['Rússia Forte', 'nacionalista', 70], ['Partido do Trabalho', 'esquerda', 18], ['Liga Cívica', 'centro', 12]], governo: 0, coalizao: [0] },
    DEU: { sistema: 'parlamentarismo', mandato: 48, limite: 0, legislativo: 'Bundestag', partidos: [['União Cristã', 'centro-direita', 33], ['Social-Democratas', 'centro-esquerda', 19], ['Verdes', 'centro-esquerda', 12], ['Alternativa Nacional', 'nacionalista', 25], ['Liberais', 'centro-direita', 11]], governo: 0, coalizao: [0, 1] }
  };
  const PASTAS = ['Fazenda', 'Relações Exteriores', 'Defesa'];
  const SOBRENOMES = { BRA: ['Nogueira', 'Sampaio', 'Teles', 'Aragão', 'Pimentel', 'Bastos'], USA: ['Reed', 'Lawson', 'Bishop', 'Monroe', 'Sutton', 'Kerr'], CHN: ['Zhao', 'Sun', 'Gao', 'Lin', 'Deng', 'Fang'], RUS: ['Orlov', 'Sidorin', 'Karpova', 'Lebedin', 'Zorin', 'Belova'], DEU: ['Brandt', 'Kessler', 'Vogel', 'Hartmann', 'Seidel', 'Lorenz'] };
  // Veículos de imprensa (fictícios). vies: país que o veículo tende a poupar.
  const IMPRENSA = [
    { nome: 'Correio do Planalto', pais: 'BRA', linha: 'centro', cred: 0.7, alcance: 0.4, publico: 'leitores urbanos' },
    { nome: 'The Capitol Ledger', pais: 'USA', linha: 'liberal', cred: 0.75, alcance: 0.85, publico: 'elite internacional' },
    { nome: 'Diário da Manhã do Povo', pais: 'CHN', linha: 'oficial', cred: 0.45, alcance: 0.6, publico: 'público interno e parceiros', estatal: true },
    { nome: 'Vesti Severa', pais: 'RUS', linha: 'oficial', cred: 0.35, alcance: 0.45, publico: 'público interno e vizinhos', estatal: true },
    { nome: 'Rheinischer Kurier', pais: 'DEU', linha: 'centro', cred: 0.85, alcance: 0.55, publico: 'Europa' },
    { nome: 'Agência Meridiano', pais: null, linha: 'agência internacional', cred: 0.9, alcance: 0.9, publico: 'redações do mundo' }
  ];
  const ORGANIZACOES = [['ONU', ['BRA', 'USA', 'CHN', 'RUS', 'DEU']], ['OMC', ['BRA', 'USA', 'CHN', 'RUS', 'DEU']], ['G20', ['BRA', 'USA', 'CHN', 'RUS', 'DEU']], ['BRICS', ['BRA', 'CHN', 'RUS']], ['OTAN', ['USA', 'DEU']]];
  G.MundoDados = { OBS, HIP, SETORES, RECURSOS, INFRA, GEOGRAFIA, REGIONAIS, BENS, POLITICA, PASTAS, SOBRENOMES, IMPRENSA, ORGANIZACOES };
})(globalThis);
