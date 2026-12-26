// Motor de consequências: determinístico, sem IA. estado + entradas do mês = novo estado.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const copia = (x) => JSON.parse(JSON.stringify(x));

  // Coeficientes, com a justificativa de cada um.
  const COEF = {
    inercia: 0.12,        // parte da distância ao alvo percorrida por mês (ajuste de ~8 meses)
    okun: 0.4,            // desemprego reage a 40% do crescimento acima do potencial (lei de Okun)
    comercio: 0.25,       // peso da variação das exportações no crescimento
    jurosInf: 0.6,        // pontos de inflação por nível de aperto monetário
    jurosCresc: 0.35,     // pontos de crescimento perdidos por nível de aperto
    dividaTeto: 160,      // acima disso o mercado força ajuste
    arrasto: 0.008,       // crescimento perdido por ponto de dívida acima de 90% do PIB
    tarifa: 0.12,         // queda do fluxo por nível de tarifa
    sancao: 0.55,         // queda do fluxo nos dois sentidos sob sanção
    acordo: 0.10          // alta do fluxo com acordo de comércio
  };
  const PESOS = { economia: 0.25, tecnologia: 0.20, industria: 0.15, diplomacia: 0.15, defesa: 0.15, prestigio: 0.10 };

  // Catálogo fechado. custo = % do PIB por ano, somado ao déficit por 12 meses.
  const ACOES = {
    investir_educacao: { nome: 'Investir em educação', custo: 0.3, atraso: 48, efeito: { tec: 3, potencial: 0.12 } },
    investir_pesquisa: { nome: 'Investir em pesquisa', custo: 0.25, atraso: 24, efeito: { tec: 3 } },
    investir_industria: { nome: 'Política industrial', custo: 0.3, atraso: 18, efeito: { industria: 0.8, potencial: 0.05 } },
    investir_infraestrutura: { nome: 'Infraestrutura', custo: 0.4, atraso: 36, efeito: { potencial: 0.12, 'geo.infra.portos': 4, 'geo.infra.ferrovias': 6, 'geo.infra.rodovias': 5, 'geo.infra.digital': 4 } },
    investir_energia: { nome: 'Segurança energética', custo: 0.3, atraso: 30, efeito: { energiaImp: -4 } },
    investir_defesa: { nome: 'Ampliar defesa', custo: 0.3, atraso: 12, efeito: { defesa: 3 } },
    programa_social: { nome: 'Programa social', custo: 0.3, atraso: 0, efeito: { aprovacao: 2.5, estabilidade: 0.8 } },
    austeridade: { nome: 'Ajuste fiscal', custo: -0.6, atraso: 0, efeito: { aprovacao: -2.5, choque: -0.25 } },
    cortar_impostos: { nome: 'Cortar impostos', custo: 0.5, atraso: 0, efeito: { aprovacao: 1.5, choque: 0.3 } },
    apertar_juros: { nome: 'Subir juros', custo: 0, atraso: 0, efeito: { juros: 1 } },
    afrouxar_juros: { nome: 'Baixar juros', custo: 0, atraso: 0, efeito: { juros: -1 } },
    reforma_institucional: { nome: 'Reforma institucional', custo: 0.05, atraso: 24, efeito: { estabilidade: 4, potencial: 0.08 }, agora: { aprovacao: -1.5 } },
    campanha_opiniao: { nome: 'Campanha pública', custo: 0.02, atraso: 0, efeito: { aprovacao: 0.8 } },
    ajuda_externa: { nome: 'Ajuda externa', custo: 0.1, alvo: true },
    tarifa: { nome: 'Elevar tarifa', custo: 0, alvo: true },
    reduzir_tarifa: { nome: 'Reduzir tarifa', custo: 0, alvo: true },
    sancao: { nome: 'Impor sanção', custo: 0, alvo: true },
    suspender_sancao: { nome: 'Suspender sanção', custo: 0, alvo: true },
    pressao_diplomatica: { nome: 'Pressão diplomática', custo: 0, alvo: true },
    exercicio_militar: { nome: 'Exercício militar', custo: 0.05, alvo: true },
    romper_acordo: { nome: 'Romper acordos', custo: 0, alvo: true },
    buscar_influencia: { nome: 'Buscar influência numa região', custo: 0.1, regiao: true },
    pedir_autorizacao_onu: { nome: 'Pedir autorização ao Conselho de Segurança', custo: 0, regiao: true },
    invadir: { nome: 'Invadir uma região', custo: 1.2, regiao: true },
    retirar_tropas: { nome: 'Retirar tropas', custo: 0, regiao: true },
    apoiar_aliado: { nome: 'Apoiar aliado militarmente', custo: 0.3, alvo: true },
    definir_compromisso: { nome: 'Definir o quanto defende o aliado', custo: 0, alvo: true },
    romper_alianca: { nome: 'Romper a aliança de defesa', custo: 0, alvo: true },
    ameacar: { nome: 'Ameaçar', custo: 0, alvo: true },
    intimidar_regiao: { nome: 'Intimidar uma região', custo: 0.1, regiao: true },
    prometer_regiao: { nome: 'Fazer grandes promessas a uma região', custo: 0.02, regiao: true },
    oferecer_protecao: { nome: 'Oferecer proteção a uma região', custo: 0.2, regiao: true },
    espionar: { nome: 'Espionar', custo: 0.05, alvo: true, secreta: true },
    sabotar: { nome: 'Sabotar', custo: 0.1, alvo: true, secreta: true },
    informar_aliado: { nome: 'Informar um parceiro', custo: 0, alvo: true, secreta: true },
    servicos_espaciais: { nome: 'Oferecer satélites e cooperação espacial', custo: 0.1, regiao: true },
    iniciar_projeto: { nome: 'Iniciar projeto nacional', custo: 0, projeto: true },
    encerrar_projeto: { nome: 'Encerrar projeto nacional', custo: 0, projeto: true },
    propor_tratado: { nome: 'Propor tratado', custo: 0, tratado: true },
    encerrar_tratado: { nome: 'Encerrar tratado', custo: 0 },
    criar_organizacao: { nome: 'Propor nova organização internacional', custo: 0 },
    propor_multilateral: { nome: 'Propor tratado multilateral', custo: 0 },
    aderir_organizacao: { nome: 'Pedir entrada em organização', custo: 0 },
    sair_organizacao: { nome: 'Sair de organização', custo: 0 },
    lancar_iniciativa: { nome: 'Lançar iniciativa nacional ou internacional', custo: 0 },
    abandonar_iniciativa: { nome: 'Deixar uma iniciativa', custo: 0 },
    apoiar_negociacao: { nome: 'Aderir a uma negociação multilateral', custo: 0 },
    recusar_negociacao: { nome: 'Ficar fora de uma negociação multilateral', custo: 0 },
    focar_exploracao: { nome: 'Definir foco da exploração espacial', custo: 0 },
    aceitar_oferta: { nome: 'Aceitar proposta de outro país', custo: 0 },
    recusar_oferta: { nome: 'Recusar proposta de outro país', custo: 0 },
    atacar: { nome: 'Atacar um país (guerra)', custo: 1.0, alvo: true },
    propor_paz: { nome: 'Propor cessar-fogo', custo: 0, alvo: true },
    embargo: { nome: 'Embargar exportações para', custo: 0, alvo: true },
    suspender_embargo: { nome: 'Suspender embargo', custo: 0, alvo: true },
    romper_relacoes: { nome: 'Romper relações diplomáticas', custo: 0, alvo: true },
    restabelecer_relacoes: { nome: 'Restabelecer relações', custo: 0, alvo: true },
    cupula: { nome: 'Cúpula diplomática', custo: 0.01, alvo: true },
    queixa_omc: { nome: 'Queixa na OMC contra tarifa', custo: 0, alvo: true },
    aumentar_impostos: { nome: 'Aumentar impostos', custo: -0.6, agora: { aprovacao: -2, choque: -0.15, 'eco.arrec': 0.8 } },
    investir_saude: { nome: 'Investir em saúde', custo: 0.3, atraso: 18, efeito: { 'soc.saude': 4, 'soc.expvida': 0.3 }, agora: { aprovacao: 0.6 } },
    reforma_educacional: { nome: 'Reforma educacional estrutural', custo: 0.4, atraso: 120, efeito: { 'soc.escolar': 0.6, potencial: 0.25, tec: 4 } },
    manter_infraestrutura: { nome: 'Manutenção da infraestrutura', custo: 0.15, efeito: { 'geo.infra.rodovias': 1.5, 'geo.infra.ferrovias': 1.5, 'geo.infra.energia': 1.5, 'geo.infra.portos': 1.5 } },
    explorar_recursos: { nome: 'Prospectar recursos naturais', custo: 0.1 },
    abrir_imigracao: { nome: 'Abrir a imigração', custo: 0.02, agora: { aprovacao: -0.8 } },
    restringir_imigracao: { nome: 'Restringir a imigração', custo: 0.02, agora: { aprovacao: 0.6 } },
    plano_emergencia: { nome: 'Plano de emergência contra crises', custo: 0.4 }
  };
  const TIPOS_ACORDO = { comercio: 'Comércio', tecnologia: 'Tecnologia', energia: 'Energia', defesa: 'Aliança de defesa', clima: 'Clima' };
  const MAX_ACOES = 3, DURACAO_ACORDO = 60, VALIDADE_PROPOSTA = 2;

  const inicial = () => Object.fromEntries(Object.entries(D.SUB).map(([k, r]) => [k, { BRA: 0, USA: 0, CHN: 0, RUS: 0, DEU: 0, ...r[1] }]));
  const dono = (s, k) => s.ocupacoes[k]?.por || Object.keys(s.influencia[k]).find((id) => s.influencia[k][id] >= D.DOMINIO) || null;
  const dominadas = (s, id) => Object.keys(D.SUB).filter((k) => dono(s, k) === id); // sub-regiões: dão benefícios, não vitória
  // Partidas antigas tinham oito regiões: cada uma é repartida entre as sub-regiões que a compõem, sem reiniciar nada.
  const ANTIGAS = { amlatina: ['am_central', 'caribe', 'am_sul'], amnorte: ['am_norte'], europa: ['eu_oeste', 'eu_norte', 'eu_sul', 'eu_leste'], africa: ['af_oeste', 'af_central', 'af_leste', 'af_austral'],
    orientemedio: ['as_oeste', 'af_norte'], asiacentral: ['as_central', 'as_sul'], asialeste: ['as_sudeste', 'as_leste'], oceania: ['oceania'] };
  function migrarRegioes(s) {
    if (!s.influencia?.amlatina) return;
    const novas = (k) => ANTIGAS[k] || [k], inf = inicial();
    for (const [k, r] of Object.entries(s.influencia)) for (const n of novas(k)) inf[n] = { ...inf[n], ...r };
    for (const r of Object.values(inf)) { // o que veio da partida antiga fica intacto; só as potências médias cedem espaço
      const extra = Object.keys(r).filter((o) => !IDS.includes(o)), antigos = IDS.reduce((t, o) => t + r[o], 0), soma = extra.reduce((t, o) => t + r[o], 0);
      if (antigos + soma > 100) for (const o of extra) r[o] *= Math.max(0, 100 - antigos) / soma;
    }
    s.influencia = inf;
    const mapear = (o) => Object.fromEntries(Object.entries(o || {}).flatMap(([k, v]) => novas(k).map((n) => [n, JSON.parse(JSON.stringify(v))])));
    s.ocupacoes = mapear(s.ocupacoes); s.coacao = mapear(s.coacao);
    s.autorizacoes = Object.fromEntries(Object.entries(s.autorizacoes || {}).flatMap(([c, v]) => { const [id, k] = c.split('>'); return novas(k).map((n) => [id + '>' + n, v]); }));
    for (const x of (s.resolucoes || []).concat(s.farsas || [])) if (x.regiao) x.regiao = novas(x.regiao)[0];
    for (const e of s.pendentes || []) delete e.efeito.espaco, delete e.efeito.nuclear;
    delete s.alvoInf;
    s.cronica.push([s.turno, 'sistema', null, 'O mapa passa a ter cinco grandes regiões; a influência anterior foi repartida entre as sub-regiões.']);
  }
  // Partidas salvas antes dos sistemas novos ganham os valores iniciais deles.
  function migrar(s) {
    G.Politica.iniciarDiplomacia(s);
    s.noticias ||= []; s.anais ||= []; s.cronica ||= (s.eventos || []).map((e) => [e.t, e.tipo, e.pais, e.texto]);
    migrarRegioes(s);
    for (const id of IDS) s.paises[id].nuclear ??= D.NUCLEARES.includes(id) ? 1 : 0;
    s.coacao ||= {}; s.farsas ||= []; s.segredos ||= [];
    s.influencia ||= inicial(); s.vencedores ||= []; s.ocupacoes ||= {}; s.autorizacoes ||= {}; s.condenacoes ||= {}; s.resolucoes ||= []; s.sancoes ||= {}; s.tarifas ||= {}; s.crises ||= [];
    for (const id of IDS) { G.Politica.iniciar(s, id); if (!s.paises[id].eco) G.Economia.iniciar(s, id); }
    G.Mundo.iniciar(s);
    return s;
  }

  function disputar(s, id, k) {
    const r = s.influencia[k], p = s.paises[id];
    r[id] = Math.min(95, r[id] + 2 + p.prestigio / 25);
    const soma = Object.values(r).reduce((a, b) => a + b, 0);
    if (soma > 100) for (const o of Object.keys(r)) if (o !== id) r[o] *= (100 - r[id]) / (soma - r[id]); // ganho de um sai dos outros
  }

  // Conselho de Segurança: o pedido fica em pauta e é votado no mês seguinte pelos outros quatro.
  // EUA, China e Rússia têm veto. Passa sem veto e com mais votos a favor do que contra.
  // Chance de cada cadeira de uma região votar a favor: sobe com a influência de quem pede e cai com a de quem é contra.
  function apoioRegional(s, de, k, contra = []) {
    const r = s.influencia[k], rival = Math.max(0, ...contra.map((o) => r[o]));
    return lim(0.2 + r[de] * 0.017 - rival * 0.012, 0.02, 0.95);
  }
  const votosEsperados = (s, de) => Object.entries(D.CADEIRAS).reduce((t, [k, n]) => t + n * apoioRegional(s, de, k), 0);
  function pedirONU(s, id, k) {
    if (s.resolucoes.some((r) => r.de === id && r.regiao === k)) return;
    s.resolucoes.push({ id: 'R' + s.seq++, de: id, regiao: k, t: s.turno });
    registrar(s, 'onu', `${D.PERFIS[id].nome} pede ao Conselho de Segurança autorização para intervir em ${D.SUB[k][0]}.`, id);
  }
  function apurar(s, votos) {
    s.resolucoes = s.resolucoes.filter((r) => {
      if (r.t >= s.turno) return true;
      const v = Object.fromEntries(IDS.filter((o) => o !== r.de).map((o) => [o, ['favor', 'contra'].includes(votos?.[o]?.[r.id]) ? votos[o][r.id] : 'abstencao']));
      const conta = (x) => Object.values(v).filter((y) => y === x).length;
      const vetos = D.VETO.filter((o) => v[o] === 'contra');
      const contra = Object.keys(v).filter((o) => v[o] === 'contra');
      let regionais = 0;
      for (const [k, n] of Object.entries(D.CADEIRAS)) for (let i = 0; i < n; i++) if (aleatorio(s) < apoioRegional(s, r.de, k, contra)) regionais++;
      const total = 1 + conta('favor') + regionais; // quem pede vota a favor
      const passou = !vetos.length && total >= D.MAIORIA_ONU;
      if (passou) s.autorizacoes[r.de + '>' + r.regiao] = s.turno + 12;
      registrar(s, 'onu', `Conselho de Segurança ${passou ? 'APROVA' : 'rejeita'} o pedido de ${D.PERFIS[r.de].nome} para ${D.SUB[r.regiao][0]}: ${Object.entries(v).map(([o, x]) => `${o} ${x === 'favor' ? 'a favor' : x === 'contra' ? 'contra' : 'abstém'}`).join(', ')}; outras regiões ${regionais} de 10. Total ${total} de 15, precisa de ${D.MAIORIA_ONU}${vetos.length ? ', mas houve veto' : ''}.`, r.de);
      return false;
    });
  }

  const aliados = (s, id) => IDS.filter((o) => o !== id && s.acordos.some((a) => a.tipo === 'defesa' && par(a.de, a.para) === par(id, o)));
  const NIVEIS = ['total', 'limitado', 'nenhum'];
  const compromisso = (s, de, para) => s.compromissos?.[de + '>' + para] || 'total';
  // Quem domina a região a defende, com ajuda dos seus aliados (a defesa mútua é automática; o ataque conjunto, não).
  function resistencia(s, id, k) {
    let r = D.BENEFICIOS[k].resistencia;
    const d = dono(s, k);
    if (d && d !== id) r += forca(s, d, k) * 0.25 + aliados(s, d).filter((o) => o !== id).reduce((t, o) => t + forca(s, o, k) * { total: 0.15, limitado: 0.07, nenhum: 0 }[compromisso(s, o, d)], 0);
    return r;
  }
  // Poder militar e tamanho da economia, reduzidos pela distância.
  function forca(s, id, k) {
    const p = s.paises[id], a = D.ALCANCE[id];
    return (p.defesa * 0.7 + Math.min(30, p.pib / 1000) + 1.5 * dominadas(s, id).length) * // influência dominante também é força
      (a.perto.includes(k) ? 1 : a.longe);
  }
  function chance(s, id, k, apoios = []) { // 0 = impossível
    const f = forca(s, id, k) + apoios.reduce((t, a) => t + forca(s, a.de, k) * (a.nivel === 'limitado' ? 0.12 : 0.35), 0), r = resistencia(s, id, k);
    return f < r * D.FORCA_MINIMA ? 0 : lim(0.5 + (f - r) / 60, 0.05, 0.9);
  }

  // Peso de uma ameaça: força militar, influência e arsenal nuclear (que só serve para intimidar; nunca é usado no jogo).
  const poder = (s, id) => { const p = s.paises[id]; return p.defesa * 0.7 + Math.min(30, p.pib / 1000) + 1.5 * dominadas(s, id).length + 2 * p.espaco + (p.nuclear ? 25 : 0); };
  const ganhar = (s, id, k, g) => {
    const r = s.influencia[k]; r[id] = lim((r[id] || 0) + g, 0, 95);
    const soma = Object.values(r).reduce((a, b) => a + b, 0);
    if (soma > 100) for (const o of Object.keys(r)) if (o !== id) r[o] *= (100 - r[id]) / (soma - r[id]);
  };

  // Ameaça a um país: ele cede (aproximação forçada) ou resiste. "blefe" finge mais força do que tem.
  function ameacar(s, id, a, blefe) {
    const p = s.paises[id], alvo = s.paises[a], nome = D.PERFIS[id].nome, outro = D.PERFIS[a].nome;
    const escudo = aliados(s, a).filter((o) => o !== id).reduce((t, o) => t + poder(s, o) * 0.2, 0);
    let chanceCeder = lim(0.6 + (poder(s, id) + (blefe ? 30 : 0) - poder(s, a) - escudo) / 80 - D.PERFIS[a].risco * 0.04, 0.02, 0.85);
    if (alvo.nuclear && !p.nuclear) chanceCeder *= 0.2;
    const cedeu = aleatorio(s) < chanceCeder;
    for (const o of IDS) if (o !== id && o !== a) mudaRelacao(s, id, o, -3);
    if (cedeu) {
      mudaRelacao(s, id, a, 10); delete s.sancoes[a + '>' + id]; delete s.tarifas[a + '>' + id];
      p.prestigio += 1; alvo.prestigio -= 3; alvo.aprovacao -= 2;
    } else { mudaRelacao(s, id, a, -20); p.prestigio -= 3; }
    Object.assign(registrar(s, 'ameaca', `${nome} ameaça ${outro}: ${cedeu ? outro + ' cede e recua' : outro + ' resiste'}.`, id) || {}, { alvo: a, acao: 'ameacar' });
    if (blefe) s.farsas.push({ de: id, alvo: a, t: s.turno });
  }

  function intimidar(s, id, k, blefe) {
    const p = s.paises[id], g = 4 + (poder(s, id) + (blefe ? 30 : 0)) / 12;
    ganhar(s, id, k, g);
    (s.coacao[k] ||= {})[id] = (s.coacao[k][id] || 0) + g;
    p.prestigio -= 1;
    for (const o of IDS) if (o !== id && s.influencia[k][o] >= 20) mudaRelacao(s, id, o, -5);
    registrar(s, 'ameaca', `${D.PERFIS[id].nome} intimida ${D.SUB[k][0]} e ganha influência à força.`, id);
    if (blefe) s.farsas.push({ de: id, regiao: k, ganho: g, t: s.turno });
  }

  function prometer(s, id, k) { // rende muito e barato; se descoberto, custa mais do que rendeu
    const g = 3 + s.paises[id].prestigio / 15;
    ganhar(s, id, k, g);
    s.farsas.push({ de: id, regiao: k, ganho: g, t: s.turno });
    registrar(s, 'acao', `${D.PERFIS[id].nome}: promete grandes vantagens a ${D.SUB[k][0]}.`, id);
  }

  function proteger(s, id, k) {
    const r = s.influencia[k], nome = D.PERFIS[id].nome;
    for (const [o, pts] of Object.entries(s.coacao[k] || {})) {
      if (o === id || pts < 1) continue;
      const ok = poder(s, id) >= poder(s, o) * 0.7;
      if (ok) {
        const perda = Math.min(r[o], pts + 10);
        r[o] -= perda; delete s.coacao[k][o]; s.paises[o].prestigio -= 3;
        ganhar(s, id, k, 4 + perda / 2); s.paises[id].prestigio += 1.5;
      }
      mudaRelacao(s, id, o, -8);
      Object.assign(registrar(s, 'ameaca', `${nome} oferece proteção a ${D.SUB[k][0]} contra ${D.PERFIS[o].nome}: ${ok ? D.PERFIS[o].nome + ' perde muita influência' : 'a região não confia na proteção'}.`, id) || {}, { alvo: o, acao: 'oferecer_protecao' });
    }
  }

  // Parceiro = quem tem qualquer acordo em vigor com o país.
  const parceiros = (s, id) => IDS.filter((o) => o !== id && s.acordos.some((a) => par(a.de, a.para) === par(id, o)));

  function expor(s, seg, por) {
    seg.publico = true;
    const autor = D.PERFIS[seg.autor].nome, vit = D.PERFIS[seg.vitima].nome;
    mudaRelacao(s, seg.autor, seg.vitima, seg.tipo === 'sabotagem' ? -30 : -18);
    s.paises[seg.autor].prestigio -= seg.tipo === 'sabotagem' ? 6 : 3;
    Object.assign(registrar(s, 'blefe', `${por ? D.PERFIS[por].nome + ' informa: ' : 'Descoberto: '}${autor} fez ${seg.tipo} contra ${vit}.`, seg.autor) || {}, { alvo: seg.vitima, acao: seg.tipo === 'sabotagem' ? 'sabotar' : 'espionar' });
  }

  // Operações secretas não geram registro público. Só viram notícia se forem descobertas ou contadas.
  function operar(s, id, a, tipo) {
    const p = s.paises[id], v = s.paises[a];
    const seg = { id: 'S' + s.seq++, autor: id, vitima: a, tipo: tipo === 'sabotar' ? 'sabotagem' : 'espionagem', t: s.turno, sabem: [], publico: false };
    seg.deuCerto = aleatorio(s) < lim(0.6 + (p.espaco - v.espaco) * 0.08 + (p.tec - v.tec) / 300, 0.2, 0.9);
    if (seg.deuCerto && tipo === 'sabotar') { v.tec -= 2; v.choque -= 0.4; v.industria -= 0.3; }
    s.segredos.push(seg);
    for (const o of parceiros(s, a)) if (o !== id && aleatorio(s) < 0.1 + s.paises[o].espaco * 0.1) seg.sabem.push(o);
    if (aleatorio(s) < (tipo === 'sabotar' ? 0.2 : 0.08) + v.espaco * 0.05) expor(s, seg);
  }
  function informar(s, id, a) {
    for (const seg of s.segredos) if (!seg.publico && seg.vitima === a && seg.sabem.includes(id)) { mudaRelacao(s, id, a, 8); mudaRelacao(s, id, seg.autor, -8); expor(s, seg, id); }
  }

  function descobrirFarsas(s) {
    s.segredos = s.segredos.filter((x) => s.turno - x.t < 12);
    s.farsas = s.farsas.filter((f) => {
      if (f.t >= s.turno) return true;
      // satélites de quem foi enganado, ou de rivais, ajudam a descobrir
      const vigia = Math.max(...IDS.filter((o) => o !== f.de && (!f.alvo || o === f.alvo)).map((o) => s.paises[o].espaco));
      if (aleatorio(s) >= 0.04 + 0.025 * vigia) return s.turno - f.t < 24; // depois de 2 anos, ninguém mais descobre
      const nome = D.PERFIS[f.de].nome;
      s.paises[f.de].prestigio -= 5; s.paises[f.de].aprovacao -= 1;
      if (f.regiao) {
        s.influencia[f.regiao][f.de] = Math.max(0, s.influencia[f.regiao][f.de] - f.ganho * 1.8);
        registrar(s, 'blefe', `Descoberto: ${nome} mentiu para ${D.SUB[f.regiao][0]} e perde influência.`, f.de);
      } else {
        mudaRelacao(s, f.de, f.alvo, -20);
        registrar(s, 'blefe', `Descoberto: a ameaça de ${nome} contra ${D.PERFIS[f.alvo].nome} era blefe.`, f.de);
      }
      return false;
    });
    for (const r of Object.values(s.coacao)) for (const o of Object.keys(r)) r[o] *= 0.95;
  }

  function invadir(s, id, k, apoios) {
    const p = s.paises[id], nome = D.PERFIS[id].nome, legal = (s.autorizacoes[id + '>' + k] || 0) > s.turno;
    const venceu = aleatorio(s) < chance(s, id, k, apoios);
    const anterior = s.ocupacoes[k]?.por;
    for (const o of aliados(s, id)) if (!apoios.some((a) => a.de === o)) mudaRelacao(s, id, o, -4); // o aliado que ficou de fora é cobrado
    for (const { de: o, nivel } of apoios) { // quem apoia divide o custo e a culpa; apoio limitado (logística) expõe menos
      s.paises[o].defesa -= nivel === 'limitado' ? 0.5 : 2;
      if (!legal && nivel === 'limitado') s.paises[o].prestigio -= 1;
      else if (!legal) { s.paises[o].prestigio -= 4; s.condenacoes[o] = Math.max(s.condenacoes[o] || 0, s.turno + 18); for (const x of IDS) if (x !== o && x !== id) mudaRelacao(s, o, x, -10); }
      registrar(s, 'guerra', `${D.PERFIS[o].nome} dá apoio ${nivel === 'limitado' ? 'limitado' : 'total'} à invasão de ${nome}.`, o);
    }
    p.defesa -= 4; // perdas do próprio invasor
    p.aprovacao -= legal ? 3 : 8;
    for (const o of IDS) if (o !== id) mudaRelacao(s, id, o, apoios.some((a) => a.de === o) ? 3 : aliados(s, id).includes(o) ? (legal ? 0 : -8) : legal ? -5 : -25);
    if (venceu) {
      s.ocupacoes[k] = { por: id, desde: s.turno, legal };
      const r = s.influencia[k];
      for (const o of Object.keys(r)) if (o !== id) r[o] *= 0.3;
      r[id] = Math.min(100 - Object.keys(r).reduce((t, o) => t + (o === id ? 0 : r[o]), 0), Math.max(r[id], 60));
    } else { p.defesa -= 4; p.prestigio -= 4; }
    registrar(s, 'guerra', `${nome} invade ${D.SUB[k][0]}${legal ? ' com' : ' SEM'} autorização da ONU: ${venceu ? (anterior ? 'expulsa o ocupante e toma o controle' : 'toma o controle') : 'a invasão fracassa'}.`, id);
    if (!legal) {
      p.prestigio -= 10; p.rupturas++;
      s.condenacoes[id] = s.turno + 36;
      registrar(s, 'onu', `Assembleia Geral condena ${nome}; sanções internacionais, ativos congelados e investigação no Tribunal Penal Internacional.`, id);
    }
  }

  function guerra(s) { // custos e ganhos que duram enquanto houver ocupação ou domínio
    for (const [k, o] of Object.entries(s.ocupacoes)) {
      const p = s.paises[o.por], meses = s.turno - o.desde, res = D.BENEFICIOS[k].resistencia;
      p.gastos.push({ c: res / 100 * 0.08, m: 1 }); // tropas e administração
      p.aprovacao -= Math.min(1.2, 0.2 + meses * 0.02);
      p.defesa -= res / 600;
      if (aleatorio(s) < res / 3000 + Math.max(0, 25 - p.aprovacao) / 500) {
        delete s.ocupacoes[k];
        s.influencia[k][o.por] *= 0.3; p.prestigio -= 5;
        registrar(s, 'guerra', `Resistência em ${D.SUB[k][0]} força a saída de ${D.PERFIS[o.por].nome}.`, o.por);
      }
    }
    for (const k of Object.keys(D.SUB)) {
      const id = dono(s, k);
      if (!id) continue;
      const p = s.paises[id], b = D.BENEFICIOS[k];
      p.tec += b.tec || 0; p.defesa += b.defesa || 0; p.prestigio += b.prestigio || 0; p.industria += b.industria || 0;
      if (b.energia && p.energiaImp > 0) p.energiaImp -= b.energia;
    }
  }
  const bonus = (s, id, campo) => dominadas(s, id).reduce((t, k) => t + (D.BENEFICIOS[k][campo] || 0), 0);

  function aleatorio(s) { // mulberry32 com o estado guardado na partida
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const data = (turno) => ({ ano: 2027 + Math.floor(turno / 12), mes: (turno % 12) + 1 });

  const NOMES = { BRA: ['Helena Vasques', 'Tomás Albuquerque', 'Marina Sertório', 'Caio Brandão'], USA: ['Morgan Hale', 'Dana Whitcomb', 'Ellis Carver', 'Jordan Pike'],
    CHN: ['Shen Weiyuan', 'Lu Anping', 'Qiao Mingde', 'He Zhilan'], RUS: ['Arkady Volnov', 'Irina Kalvesk', 'Pavel Drozhin', 'Vera Osmanova'], DEU: ['Lena Falkenrath', 'Jonas Weidlich', 'Ute Brandauer', 'Felix Ahrend'] };

  function novoEstado(semente) {
    const s = { versao: 1, semente, rng: semente | 0, turno: 0, paises: {}, relacoes: copia(D.RELACOES), tarifas: {}, sancoes: {},
      acordos: [], influencia: inicial(), coacao: {}, farsas: [], segredos: [], vencedores: [], ocupacoes: {}, autorizacoes: {}, resolucoes: [], condenacoes: {}, propostas: [], pendentes: [], crises: [], eventos: [], historico: [], seq: 1, cronica: [], anais: [], noticias: [] };
    for (const id of IDS) {
      const p = D.PERFIS[id], v = (k) => D.IND[k][1][id][0];
      s.paises[id] = {
        pop: v('pop'), pib: v('pib'), pib0: v('pib'), cresc: v('cresc'), inflacao: v('inflacao'), desemprego: v('desemprego'),
        divida: v('divida') * v('pib') / 100, militar: v('militar'), pd: v('pd'), industria: v('industria'), energiaImp: v('energiaImp'),
        potencial: p.potencial, tec: p.tec, defesa: p.defesa, prestigio: p.prestigio, aprovacao: p.aprovacao, estabilidade: p.estabilidade,
        juros: 0, choque: 0, nuclear: D.NUCLEARES.includes(id) ? 1 : 0, espaco: 0, gastos: [], governante: 0, rupturas: 0, exportacoes0: Object.values(D.COMERCIO[id]).reduce((a, b) => a + b, 0)
      };
    }
    // Vínculos que já existem hoje: OTAN (EUA e Alemanha) e a parceria de energia entre China e Rússia (sem defesa mútua).
    for (const [de, para, tipo, texto] of [['USA', 'DEU', 'defesa', 'OTAN: defesa mútua.'], ['CHN', 'RUS', 'energia', 'Parceria estratégica de energia, sem defesa mútua.']])
      s.acordos.push({ id: 'P' + s.seq++, de, para, tipo, texto, t: 0, desde: 0, ate: 1200 });
    migrar(s);
    registrar(s, 'inicio', 'Início da simulação.', null, 1);
    s.historico.push(foto(s));
    s.anais.push({ ...G.Historia.anual(s), mundo: G.Mundo.foto(s) });
    return s;
  }

  function registrar(s, tipo, texto, pais, dia) {
    if (s.eventos.some((e) => e.t === s.turno && e.texto === texto)) return;
    s.cronica.push([s.turno, tipo, pais, texto]);
    const novo = { t: s.turno, dia: dia || 1 + Math.floor(aleatorio(s) * 27), tipo, texto, pais };
    s.eventos.push(novo);
    if (s.eventos.length > 250) s.eventos.splice(0, s.eventos.length - 250);
    return novo;
  }

  function fluxo(s, de, para) {
    let f = D.COMERCIO[de][para] * (s.paises[para].pib / s.paises[para].pib0);
    f *= 1 - COEF.tarifa * (s.tarifas[para + '>' + de] || 0);
    if (s.sancoes[de + '>' + para] || s.sancoes[para + '>' + de]) f *= 1 - COEF.sancao;
    if (s.acordos.some((a) => a.tipo === 'comercio' && par(a.de, a.para) === par(de, para))) f *= 1 + COEF.acordo;
    if (s.embargos[de + '>' + para]) f = 0;
    if (s.rompidas[par(de, para)]) f *= 0.9;
    if (G.Economia.emGuerra(s, de, para)) f *= 0.03;
    return f;
  }
  const exportacoes = (s, id) => IDS.filter((o) => o !== id).reduce((t, o) => t + fluxo(s, id, o), 0);

  function mudaRelacao(s, a, b, d) { const k = par(a, b); s.relacoes[k] = lim((s.relacoes[k] || 0) + d, -100, 100); }

  function validar(s, id, acao) {
    const def = ACOES[acao && acao.tipo];
    if (!def) return 'ação fora do catálogo';
    if (def.regiao && !Object.hasOwn(D.SUB, acao.alvo)) return 'região inválida';
    if (acao.tipo === 'invadir' && aliados(s, id).includes(dono(s, acao.alvo))) return 'a região é de um aliado; rompa a aliança antes';
    if (acao.tipo === 'invadir' && !chance(s, id, acao.alvo, aliados(s, id).map((de) => ({ de })))) return 'diferença de poder grande demais para invadir essa região';
    if (['apoiar_aliado', 'definir_compromisso', 'romper_alianca'].includes(acao.tipo) && !aliados(s, id).includes(acao.alvo)) return 'não há aliança de defesa com esse país';
    if (acao.tipo === 'invadir' && s.ocupacoes[acao.alvo]?.por === id) return 'a região já está ocupada por você';
    if (acao.tipo === 'retirar_tropas' && s.ocupacoes[acao.alvo]?.por !== id) return 'não há tropas suas nessa região';
    if (acao.tipo === 'iniciar_projeto') return !G.Projetos.CAT[acao.alvo] ? 'projeto desconhecido' : G.Projetos.prog(s, id).lista.some((x) => x.k === acao.alvo) ? 'projeto já em andamento'
      : G.Projetos.prog(s, id).lista.length >= G.Projetos.slots(G.Mundo.cap(s, id)) ? 'sem orçamento e pessoal para mais um projeto' : G.Projetos.falta(s, id, acao.alvo, G.Mundo.cap(s, id));
    if (acao.tipo === 'encerrar_projeto') return G.Projetos.prog(s, id).lista.some((x) => x.k === acao.alvo) ? null : 'projeto não está em andamento';
    if (acao.tipo === 'propor_tratado') { const [iso, tipo] = String(acao.alvo).split(':'); return G.Mundo.BASE[iso] && iso !== id && G.Mundo.TRATADOS[tipo] ? null : 'alvo deve ser PAIS:tipo'; }
    if (acao.tipo === 'criar_organizacao') return G.Org.TIPOS[acao.alvo] ? null : 'tipo de organização desconhecido';
    if (acao.tipo === 'propor_multilateral') return G.Org.CATEGORIAS[acao.alvo] ? null : 'categoria desconhecida';
    if (acao.tipo === 'aderir_organizacao') return G.Org.ativas(s).some((o) => o.id === acao.alvo && !o.membros.includes(id)) ? null : 'organização não encontrada ou já é membro';
    if (acao.tipo === 'sair_organizacao') return G.Org.de(s, id).some((o) => o.id === acao.alvo && o.nome !== 'ONU') ? null : 'organização não encontrada';
    if (acao.tipo === 'apoiar_negociacao' || acao.tipo === 'recusar_negociacao') return s.multi.concat(s.inic || []).some((t) => t.id === acao.alvo && t.status === 'negociacao' && t.convidados.includes(id)) ? null : 'negociação não encontrada';
    if (acao.tipo === 'lancar_iniciativa') return G.Inic.falta(s, id, acao.alvo);
    if (acao.tipo === 'abandonar_iniciativa') return (s.inic || []).some((x) => x.id === acao.alvo && x.partes.includes(id) && x.fim === undefined) ? null : 'iniciativa não encontrada';
    if (acao.tipo === 'focar_exploracao') return G.Cosmos.FOCOS[acao.alvo] ? null : 'foco desconhecido';
    if (acao.tipo === 'encerrar_tratado') return G.Mundo.vigentes(s, id).some((x) => x.id === acao.alvo) ? null : 'tratado não encontrado';
    if (acao.tipo === 'aceitar_oferta' || acao.tipo === 'recusar_oferta') return s.ofertas.some((o) => o.id === acao.alvo && o.para === id) ? null : 'proposta não encontrada';
    if (acao.tipo === 'servicos_espaciais' && !s.paises[id].espaco) return 'precisa de um programa espacial';
    if (acao.tipo === 'informar_aliado' && !s.segredos.some((x) => !x.publico && x.vitima === acao.alvo && x.sabem.includes(id))) return 'você não viu nada contra esse país';
    if (acao.tipo === 'intimidar_regiao' && !s.paises[id].nuclear && Object.hasOwn(D.SUB, acao.alvo) && poder(s, id) < D.BENEFICIOS[acao.alvo].resistencia * 0.6) return 'força insuficiente para intimidar essa região';
    if (acao.tipo === 'oferecer_protecao' && !Object.entries(s.coacao[acao.alvo] || {}).some(([o, v]) => o !== id && v >= 1)) return 'ninguém está intimidando essa região';
    if (def.alvo && (!IDS.includes(acao.alvo) || acao.alvo === id)) return 'alvo inválido';
    if (acao.tipo === 'atacar') { const m = G.Politica.validarAtaque(s, id, acao.alvo); if (m) return m; }
    if (acao.tipo === 'propor_paz' && !G.Politica.guerraEntre(s, id, acao.alvo)) return 'não há guerra com esse país';
    if (acao.tipo === 'apoiar_aliado' && G.Politica.guerraEntre(s, id, acao.alvo)) return 'está em guerra com esse país';
    if (acao.tipo === 'embargo' && s.embargos[id + '>' + acao.alvo]) return 'embargo já está em vigor';
    if (acao.tipo === 'suspender_embargo' && !s.embargos[id + '>' + acao.alvo]) return 'não há embargo para suspender';
    if (acao.tipo === 'romper_relacoes' && s.rompidas[par(id, acao.alvo)]) return 'relações já estão rompidas';
    if (acao.tipo === 'restabelecer_relacoes' && (!s.rompidas[par(id, acao.alvo)] || G.Politica.guerraEntre(s, id, acao.alvo))) return 'não há o que restabelecer agora';
    if (acao.tipo === 'queixa_omc' && !(s.tarifas[acao.alvo + '>' + id] > 0)) return 'não há tarifa desse país contra você';
    if (acao.tipo === 'cupula' && (s.rompidas[par(id, acao.alvo)] || G.Politica.guerraEntre(s, id, acao.alvo))) return 'sem canal diplomático aberto';
    if (acao.tipo === 'plano_emergencia' && !s.crises.some((c) => c.pais === id)) return 'não há crise no país';
    const p = s.paises[id];
    if (def.custo > 0 && p.divida / p.pib * 100 >= COEF.dividaTeto) return 'sem espaço no orçamento (dívida no teto)';
    if (acao.tipo === 'suspender_sancao' && !s.sancoes[id + '>' + acao.alvo]) return 'não há sanção para suspender';
    if (acao.tipo === 'sancao' && s.sancoes[id + '>' + acao.alvo]) return 'sanção já está em vigor';
    if (acao.tipo === 'reduzir_tarifa' && !(s.tarifas[id + '>' + acao.alvo] > 0)) return 'não há tarifa extra para reduzir';
    if (acao.tipo === 'tarifa' && (s.tarifas[id + '>' + acao.alvo] || 0) >= 3) return 'tarifa já está no nível máximo';
    if (acao.tipo === 'romper_acordo' && !s.acordos.some((x) => par(x.de, x.para) === par(id, acao.alvo))) return 'não há acordo com esse país';
    return null;
  }

  function aplicarEfeito(p, ef) { // chaves com ponto entram em sub-sistemas ('geo.infra.portos')
    for (const [k, v] of Object.entries(ef)) { const c = k.split('.'), ult = c.pop(), o = c.reduce((x, y) => x[y], p); o[ult] += v; }
  }

  function executar(s, id, acao, apoios = []) {
    const def = ACOES[acao.tipo], p = s.paises[id], a = acao.alvo, nome = D.PERFIS[id].nome;
    if (def.custo) p.gastos.push({ c: def.custo, m: 12 });
    if (acao.tipo === 'informar_aliado') return informar(s, id, a);
    if (acao.tipo === 'criar_organizacao' || acao.tipo === 'propor_multilateral') { const erro = G.Org[acao.tipo === 'criar_organizacao' ? 'propor' : 'proporTratado'](s, id, a, acao); return erro ? { falhou: erro } : undefined; }
    if (acao.tipo === 'apoiar_negociacao' || acao.tipo === 'recusar_negociacao') { const t = s.multi.concat(s.inic).find((x) => x.id === a); if (t) (t.posicao ||= {})[id] = acao.tipo === 'apoiar_negociacao'; return; }
    if (acao.tipo === 'lancar_iniciativa') { const erro = G.Inic.propor(s, id, a, acao); return erro ? { falhou: erro } : undefined; }
    if (acao.tipo === 'abandonar_iniciativa') return void G.Inic.abandonar(s, id, a);
    if (acao.tipo === 'aderir_organizacao') return void G.Org.aderir(s, id, a);
    if (acao.tipo === 'sair_organizacao') return G.Org.sair(s, G.Org.ativas(s).find((o) => o.id === a), id, 'decisão do governo');
    if (acao.tipo === 'focar_exploracao') { G.Cosmos.programa(s, id).foco = a; return; }
    if (acao.tipo === 'iniciar_projeto') return void G.Mundo.iniciarProjeto(s, id, a);
    if (acao.tipo === 'encerrar_projeto') return G.Mundo.cancelarProjeto(s, id, a);
    if (acao.tipo === 'propor_tratado') return void G.Mundo.propor(s, id, ...String(a).split(':'));
    if (acao.tipo === 'encerrar_tratado') return G.Mundo.encerrar(s, G.Mundo.vigentes(s, id).find((x) => x.id === a), id, 'decisão do governo');
    if (acao.tipo === 'aceitar_oferta' || acao.tipo === 'recusar_oferta') return G.Mundo.responder(s, id, a, acao.tipo === 'aceitar_oferta');
    if (def.secreta) return operar(s, id, a, acao.tipo);
    if (def.agora) aplicarEfeito(p, def.agora);
    if (def.efeito) {
      if (def.atraso) s.pendentes.push({ em: s.turno + def.atraso, pais: id, efeito: def.efeito, nome: def.nome });
      else aplicarEfeito(p, def.efeito);
    }
    const outro = a ? (def.regiao ? D.SUB[a][0] : D.PERFIS[a].nome) : '';
    G.Politica.reagir(s, id, acao.tipo);
    if (acao.tipo === 'atacar') return G.Politica.atacar(s, id, a);
    if (acao.tipo === 'propor_paz') return G.Politica.proporPaz(s, id, a);
    if (acao.tipo === 'apoiar_aliado' && G.Politica.apoiarNaGuerra(s, id, a, acao.nivel)) return;
    if (acao.tipo === 'embargo') { s.embargos[id + '>' + a] = true; mudaRelacao(s, id, a, -20); }
    if (acao.tipo === 'suspender_embargo') { delete s.embargos[id + '>' + a]; mudaRelacao(s, id, a, 10); }
    if (acao.tipo === 'romper_relacoes') { s.rompidas[par(id, a)] = true; s.acordos = s.acordos.filter((x) => par(x.de, x.para) !== par(id, a)); mudaRelacao(s, id, a, -30); G.Politica.anotar(s, id, a, `${nome} rompe relações.`, -25); }
    if (acao.tipo === 'restabelecer_relacoes') { delete s.rompidas[par(id, a)]; mudaRelacao(s, id, a, 12); G.Politica.anotar(s, id, a, 'Relações restabelecidas.', 8); }
    if (acao.tipo === 'cupula') { const c = G.Politica.confianca(s, id, a); mudaRelacao(s, id, a, c > 35 ? 6 : 2); G.Politica.anotar(s, id, a, `Cúpula proposta por ${nome}.`, c > 35 ? 4 : 1); }
    if (acao.tipo === 'queixa_omc') { const ganhou = aleatorio(s) < 0.55; if (ganhou) { s.tarifas[a + '>' + id]--; s.paises[a].prestigio -= 1; } mudaRelacao(s, id, a, -3); return registrar(s, 'onu', `OMC ${ganhou ? 'dá razão a' : 'rejeita a queixa de'} ${nome} contra ${D.PERFIS[a].nome}.`, id); }
    if (acao.tipo === 'explorar_recursos') p.explorando = s.turno + 36;
    if (acao.tipo === 'abrir_imigracao') p.soc.politicaMig = Math.min(1, p.soc.politicaMig + 0.5);
    if (acao.tipo === 'restringir_imigracao') p.soc.politicaMig = Math.max(-1, p.soc.politicaMig - 0.5);
    if (acao.tipo === 'plano_emergencia') for (const c of s.crises) if (c.pais === id) c.meses = Math.ceil(c.meses / 2);
    if (acao.tipo === 'cortar_impostos') p.eco.arrec -= 0.6;
    if (acao.tipo === 'buscar_influencia') disputar(s, id, a);
    if (acao.tipo === 'retirar_tropas') { delete s.ocupacoes[a]; p.aprovacao += 3; for (const o of IDS) if (o !== id) mudaRelacao(s, id, o, 4); }
    if (acao.tipo === 'tarifa') { s.tarifas[id + '>' + a] = (s.tarifas[id + '>' + a] || 0) + 1; mudaRelacao(s, id, a, -7); }
    if (acao.tipo === 'reduzir_tarifa') { s.tarifas[id + '>' + a]--; mudaRelacao(s, id, a, 4); }
    if (acao.tipo === 'sancao') { s.sancoes[id + '>' + a] = true; mudaRelacao(s, id, a, -18); }
    if (acao.tipo === 'suspender_sancao') { delete s.sancoes[id + '>' + a]; mudaRelacao(s, id, a, 10); }
    if (acao.tipo === 'pressao_diplomatica') { mudaRelacao(s, id, a, -5); s.paises[a].prestigio -= 0.6; }
    if (acao.tipo === 'exercicio_militar') { mudaRelacao(s, id, a, -8); p.prestigio += 0.3; p.aprovacao += 0.5; }
    if (acao.tipo === 'ajuda_externa') { mudaRelacao(s, id, a, 6); p.prestigio += 0.8; s.paises[a].estabilidade += 0.5; }
    if (acao.tipo === 'romper_acordo') { // quem rompe perde confiança de todos, não só da parte traída
      s.acordos = s.acordos.filter((x) => par(x.de, x.para) !== par(id, a));
      mudaRelacao(s, id, a, -22); p.prestigio -= 4; p.rupturas++;
      G.Politica.anotar(s, id, a, `${nome} rompe os acordos.`, -30);
      for (const o of IDS) if (o !== id && o !== a) G.Politica.anotar(s, id, o, `${nome} quebrou um acordo com ${D.PERFIS[a].nome}.`, -5);
      for (const o of IDS) if (o !== id && o !== a) mudaRelacao(s, id, o, -3);
    }
    if (acao.tipo === 'pedir_autorizacao_onu') return pedirONU(s, id, a);
    if (acao.tipo === 'invadir') return invadir(s, id, a, apoios);
    if (acao.tipo === 'servicos_espaciais') ganhar(s, id, a, 2 + p.espaco * 1.2);
    if (acao.tipo === 'ameacar') return ameacar(s, id, a, acao.nivel === 'blefe');
    if (acao.tipo === 'intimidar_regiao') return intimidar(s, id, a, acao.nivel === 'blefe');
    if (acao.tipo === 'prometer_regiao') return prometer(s, id, a);
    if (acao.tipo === 'oferecer_protecao') return proteger(s, id, a);
    if (acao.tipo === 'apoiar_aliado') { // sem invasão no mês, reforça a ocupação do aliado
      mudaRelacao(s, id, a, 5);
      if (Object.values(s.ocupacoes).some((o) => o.por === a)) { p.defesa -= 1; s.paises[a].defesa += 1.5; }
    }
    if (acao.tipo === 'definir_compromisso') {
      const n = NIVEIS.includes(acao.nivel) ? acao.nivel : 'limitado';
      if (n !== compromisso(s, id, a)) mudaRelacao(s, id, a, { total: 5, limitado: -5, nenhum: -12 }[n]);
      (s.compromissos ||= {})[id + '>' + a] = n;
      return registrar(s, 'acordo', `${nome} passa a ${n === 'nenhum' ? 'não garantir a defesa de' : 'garantir apoio ' + n + ' à defesa de'} ${outro}.`, id);
    }
    if (acao.tipo === 'romper_alianca') {
      s.acordos = s.acordos.filter((x) => x.tipo !== 'defesa' || par(x.de, x.para) !== par(id, a));
      mudaRelacao(s, id, a, -15); p.prestigio -= 2; p.rupturas++;
    }
    const feito = registrar(s, 'acao', `${nome}: ${def.nome.toLowerCase()}${outro ? ' (' + outro + ')' : ''}.`, id);
    if (def.alvo && feito) Object.assign(feito, { alvo: a, acao: acao.tipo });
  }

  function impactoCrises(s, id) {
    const p = s.paises[id], i = { cresc: 0, inf: 0, estab: 0, aprov: 0 };
    for (const c of s.crises) {
      if (c.pais && c.pais !== id) continue;
      if (c.tipo === 'energia') { const dep = p.energiaImp / 100; i.cresc -= dep * 2; i.inf += 0.8 + dep * 4; }
      if (c.tipo === 'recessao') i.cresc -= 2.2;
      if (c.tipo === 'pandemia') { i.cresc -= 2.5; i.inf += 1; i.aprov -= 4; }
      if (c.tipo === 'financeira') { i.cresc -= 3; i.estab -= 8; i.aprov -= 6; }
      if (c.tipo === 'protestos') { i.estab -= 10; i.aprov -= 3; i.cresc -= 0.3; }
      if (c.tipo === 'desastre') { i.cresc -= 0.8; i.aprov -= 1; }
    }
    return i;
  }

  function potenciaDiplomatica(s, id) {
    const media = IDS.filter((o) => o !== id).reduce((t, o) => t + s.relacoes[par(id, o)], 0) / 4;
    return lim(50 + media / 2 + s.acordos.filter((a) => a.de === id || a.para === id).length * 5, 1, 150);
  }
  function hegemonia(s) {
    const brutos = {};
    for (const id of IDS) { const p = s.paises[id]; brutos[id] = { economia: p.pib, tecnologia: p.tec, industria: p.pib * p.industria / 100, diplomacia: potenciaDiplomatica(s, id), defesa: p.defesa, prestigio: p.prestigio }; }
    const r = {};
    for (const id of IDS) {
      const partes = {}; let total = 0;
      for (const k of Object.keys(PESOS)) { const soma = IDS.reduce((t, o) => t + brutos[o][k], 0); partes[k] = brutos[id][k] / soma * 100; total += partes[k] * PESOS[k]; }
      r[id] = { total, partes };
    }
    return r;
  }
  function foto(s) { const h = hegemonia(s); return IDS.map((id) => Math.round(h[id].total * 100) / 100); }

  // Acordo só existe se o destinatário aceitar exatamente a proposta registrada (mesmo id, texto imutável).
  function proporAcordos(s, lista) {
    for (const p of lista || []) {
      if (!p || !IDS.includes(p.de) || !IDS.includes(p.para) || p.de === p.para || !TIPOS_ACORDO[p.tipo]) continue;
      if (s.rompidas?.[par(p.de, p.para)] || G.Economia.emGuerra(s, p.de, p.para)) continue;
      if (s.propostas.some((q) => q.de === p.de && q.para === p.para && q.tipo === p.tipo)) continue;
      if (s.acordos.some((a) => a.tipo === p.tipo && par(a.de, a.para) === par(p.de, p.para))) continue;
      s.propostas.push({ id: 'P' + s.seq++, de: p.de, para: p.para, tipo: p.tipo, texto: String(p.texto || '').slice(0, 240), t: s.turno });
    }
  }
  function aceitar(s, pais, id) {
    const i = s.propostas.findIndex((p) => p.id === id && p.para === pais);
    if (i < 0) return false;
    const [p] = s.propostas.splice(i, 1);
    s.acordos.push({ ...p, desde: s.turno, ate: s.turno + DURACAO_ACORDO });
    mudaRelacao(s, p.de, p.para, 8);
    G.Politica.anotar(s, p.de, p.para, `Acordo de ${TIPOS_ACORDO[p.tipo].toLowerCase()} assinado.`, 6);
    registrar(s, 'acordo', `Acordo de ${TIPOS_ACORDO[p.tipo].toLowerCase()} entre ${D.PERFIS[p.de].nome} e ${D.PERFIS[p.para].nome}.`, p.de);
    return true;
  }

  // entradas = { propostas:[], aceites:[{pais,id}], acoes:{ID:[{tipo,alvo}]} }. Devolve estado novo e recusas.
  function resolverMes(anterior, entradas) {
    const { cronica, anais, com, ...resto } = anterior; // parceiros comerciais são substituídos inteiros, nunca alterados // o passado não muda: não precisa ser copiado item a item
    const base = copia(resto);
    if (com) base.com = { ...com };
    if (cronica) base.cronica = cronica.slice();
    if (anais) base.anais = anais.slice();
    const s = migrar(base), recusas = [];
    s.ia = !!entradas.ia; // governos conduzidos por IA recebem as propostas em vez de respondê-las por regra
    for (const d of entradas.nacoes || []) { // decisões da IA para outros países, validadas como qualquer outra
      if (!s.nac[d.pais]) continue;
      if (d.prioridade) s.nac[d.pais].prio[d.prioridade] = Math.min(1, s.nac[d.pais].prio[d.prioridade] + 0.2);
      if (d.projeto) G.Mundo.iniciarProjeto(s, d.pais, d.projeto);
      if (d.propor) G.Mundo.propor(s, d.pais, d.propor.para, d.propor.tipo);
      s.pauta = s.pauta.filter((x) => x.iso !== d.pais);
    }
    proporAcordos(s, entradas.propostas);
    for (const a of entradas.aceites || []) if (!aceitar(s, a.pais, a.id)) recusas.push({ pais: a.pais, motivo: `proposta ${a.id} não existe ou não é sua` });

    // ações simultâneas: validadas contra a mesma fotografia e aplicadas em ordem fixa
    const validas = [], foto0 = s; // nada é executado antes de todas serem validadas
    for (const id of IDS) {
      const vistas = new Set();
      for (const acao of (entradas.acoes?.[id] || [])) {
        const chave = acao?.tipo + '>' + (acao?.alvo || '');
        const motivo = vistas.has(chave) ? 'ação repetida' : vistas.size >= MAX_ACOES ? `limite de ${MAX_ACOES} ações por mês` : validar(foto0, id, acao);
        if (motivo) recusas.push({ pais: id, motivo: `${acao?.tipo || 'ação'}: ${motivo}` });
        else { vistas.add(chave); validas.push([id, acao]); }
      }
    }
    validas.sort((x, y) => (y[1].tipo === 'atacar') - (x[1].tipo === 'atacar')); // guerras primeiro, para os aliados poderem responder
    for (const [id, acao] of validas) {
      if (acao.tipo === 'atacar' && G.Politica.validarAtaque(s, id, acao.alvo)) continue;
      const placar = G.Politica.legislativo(s, id, acao.tipo);
      if (placar !== null) {
        recusas.push({ pais: id, motivo: `${acao.tipo}: barrado no Legislativo` });
        registrar(s, 'politica', `${D.PERFIS[id].nome}: o Legislativo barra a proposta de ${ACOES[acao.tipo].nome.toLowerCase()} (${placar}% de apoio).`, id);
        s.paises[id].aprovacao -= 0.5;
        continue;
      }
      const apoios = validas.filter(([o, x]) => x.tipo === 'apoiar_aliado' && x.alvo === id && aliados(s, o).includes(id)).map(([o, x]) => ({ de: o, nivel: x.nivel }));
      // sem o apoio necessário, a invasão não acontece
      if (acao.tipo === 'invadir' && !chance(s, id, acao.alvo, apoios)) { recusas.push({ pais: id, motivo: 'invadir: faltou o apoio dos aliados' }); continue; }
      const falha = executar(s, id, acao, apoios)?.falhou;
      if (falha) recusas.push({ pais: id, motivo: `${acao.tipo}: ${falha}`, acao });
    }

    if (!entradas.semVoto) apurar(s, entradas.votos);

    s.pendentes = s.pendentes.filter((e) => {
      if (e.em > s.turno) return true;
      aplicarEfeito(s.paises[e.pais], e.efeito);
      registrar(s, 'efeito', `${D.PERFIS[e.pais].nome}: ${e.nome.toLowerCase()} começa a dar resultado.`, e.pais);
      return false;
    });

    for (const ac of s.acordos) {
      for (const id of [ac.de, ac.para]) {
        const p = s.paises[id];
        if (ac.tipo === 'tecnologia') p.tec += 0.08;
        if (ac.tipo === 'energia') p.energiaImp -= p.energiaImp > 0 ? 0.15 : 0;
        if (ac.tipo === 'defesa') p.defesa += 0.08;
        if (ac.tipo === 'clima') p.prestigio += 0.08;
      }
    }

    descobrirFarsas(s);
    guerra(s);
    G.Politica.passoGuerra(s);
    for (const id of IDS) {
      const p = s.paises[id], perfil = D.PERFIS[id], c = impactoCrises(s, id), novos = G.Economia.termos(s, id);
      const causas = { cresc: {}, inf: {} };
      if (c.cresc) causas.cresc['crises em curso'] = c.cresc;
      if (c.inf) causas.inf['crises em curso'] = c.inf;
      for (const [k, v] of Object.entries(novos.cresc)) { c.cresc += v; if (Math.abs(v) >= 0.05) causas.cresc[k] = v; }
      for (const [k, v] of Object.entries(novos.inf)) { c.inf += v; if (Math.abs(v) >= 0.05) causas.inf[k] = v; }
      const fora = G.Comercio.choque(s, id); // parceiros e fornecedores do resto do mundo
      if (fora.cresc) { c.cresc += fora.cresc; causas.cresc['parceiros comerciais'] = fora.cresc; }
      if (fora.inf) { c.inf += fora.inf; causas.inf['fornecedores restringindo vendas'] = fora.inf; }
      const pressao = G.Politica.pressao(s, id), extra2 = G.Eventos.humor(s, id);
      c.aprov += pressao.aprov + extra2.aprov; c.estab += pressao.estab + extra2.estab;
      if (s.condenacoes[id] > s.turno) { // isolamento: pesa mais em quem depende de exportar
        const aberto = p.exportacoes0 / p.pib0;
        const peso = 1 - Math.min(0.5, aliados(s, id).length * 0.25); // aliados furam parte do isolamento
        causas.cresc['sanções internacionais'] = -(1.2 + aberto * 10) * peso; causas.inf['sanções internacionais'] = 2.5 * peso;
        c.cresc -= (1.2 + aberto * 10) * peso; c.inf += 2.5 * peso; c.aprov -= 3 * peso;
      }
      c.cresc += bonus(s, id, 'cresc'); c.inf += bonus(s, id, 'inf');
      const razao = p.divida / p.pib * 100;
      const comercio = (exportacoes(s, id) - p.exportacoes0 * (p.pib / p.pib0)) / p.pib * 100;
      const alvo = p.potencial + p.choque + c.cresc + comercio * COEF.comercio - p.juros * COEF.jurosCresc - Math.max(0, razao - 90) * COEF.arrasto + lim((p.tec - perfil.tec) * 0.008, -0.6, 0.6);
      for (const [k, v] of Object.entries({ comércio: comercio * COEF.comercio, 'juros': -p.juros * COEF.jurosCresc, 'peso da dívida': -Math.max(0, razao - 90) * COEF.arrasto, tecnologia: lim((p.tec - perfil.tec) * 0.008, -0.6, 0.6), 'estímulo ou aperto fiscal': p.choque })) if (Math.abs(v) >= 0.05) causas.cresc[k] = v;
      p.causas = causas;
      p.cresc = lim(p.cresc + (alvo - p.cresc) * COEF.inercia + (aleatorio(s) - 0.5) * 0.3, -9, 9);
      const normal = p.potencial + (causas.cresc['maturidade da economia'] || 0); // ritmo normal para o estágio da economia
      const alvoInf = perfil.metaInf + c.inf - p.juros * COEF.jurosInf + Math.max(0, p.cresc - normal) * 0.4;
      p.inflacao = lim(p.inflacao + (alvoInf - p.inflacao) * COEF.inercia, -2, 40);
      p.desemprego = lim(p.desemprego - (p.cresc - normal) * COEF.okun / 12 + (D.IND.desemprego[1][id][0] - p.desemprego) * 0.02, 1.5, 30);

      // orçamento: a dívida muda exatamente pelo déficit do mês
      const extra = p.gastos.reduce((t, g) => t + g.c, 0);
      const base = 0.02 * (D.IND.divida[1][id][0] - razao); // o orçamento corrente puxa a dívida de volta
      const deficit = (p.cresc / 100 * p.divida + (extra + base) / 100 * p.pib) / 12;
      p.ultimoDeficit = deficit;
      p.divida = Math.max(0, p.divida + deficit);
      p.gastos = p.gastos.filter((g) => --g.m > 0);
      p.pib *= 1 + p.cresc / 1200;
      G.Economia.antesDoPib(s, id);

      const humor = 45 + (p.cresc - normal) * 3 - Math.max(0, p.inflacao - perfil.metaInf) * 2 - (p.desemprego - D.IND.desemprego[1][id][0]) * 2.5 + (perfil.aprovacao - 45) * 0.8;
      p.aprovacao = lim(p.aprovacao + (humor + c.aprov - p.aprovacao) * 0.08, 5, 92);
      p.estabilidade = lim(p.estabilidade + (perfil.estabilidade + (p.aprovacao - perfil.aprovacao) * 0.5 + c.estab - p.estabilidade) * 0.06, 0, 100);
      p.tec = lim(p.tec + (p.pd - 2) * 0.01 - Math.max(0, p.tec - perfil.tec - 10) * 0.004, 5, 150); // perto da fronteira, avançar custa mais
      p.defesa = lim(p.defesa + (perfil.defesa + (p.militar - D.IND.militar[1][id][0]) * 10 - p.defesa) * 0.008, 5, 150); // o gasto militar sustenta um patamar
      p.prestigio = lim(p.prestigio + (perfil.prestigio - p.prestigio) * 0.01, 5, 150);
      p.industria = lim(p.industria, 5, 55);
      p.energiaImp = lim(p.energiaImp, -100, 100);
      if (s.turno > 480 && p.divida > p.pib * 1.2) p.divida *= 0.996; // décadas depois, dívidas enormes são renegociadas ou corroídas
      p.juros = lim(p.juros * 0.9, -3, 3);
      p.choque *= 0.9;
      p.potencial = lim(p.potencial + (perfil.potencial - p.potencial) * 0.012, -1, Math.min(6, perfil.potencial + 0.5)); // ganho de potencial é limitado e se desgasta
    }
    for (const id of IDS) G.Economia.atualizar(s, id);
    for (const k of Object.keys(s.relacoes)) s.relacoes[k] += ((D.RELACOES[k] - s.relacoes[k]) * 0.01);

    // todos os países vivem o mês: projetos, decisões, tratados, crises e influência por fatores estruturais
    G.Mundo.passo(s);
    // vitória: só as cinco grandes regiões contam
    for (const id of G.Mundo.ATORES) if (G.Mundo.regioesDe(s, id).length >= D.VITORIA && !s.vencedores.includes(id)) {
      s.vencedores.push(id);
      registrar(s, 'vitoria', `${G.Mundo.nome(id)} passa a dominar o mundo: as cinco grandes regiões.`, IDS.includes(id) ? id : null);
    }

    s.turno++;
    s.acordos = s.acordos.filter((a) => {
      if (a.ate > s.turno) return true;
      registrar(s, 'acordo', `Venceu o acordo de ${TIPOS_ACORDO[a.tipo].toLowerCase()} entre ${D.PERFIS[a.de].nome} e ${D.PERFIS[a.para].nome}.`, a.de, 1);
      return false;
    });
    s.propostas = s.propostas.filter((p) => s.turno - p.t < VALIDADE_PROPOSTA);
    G.Politica.passoPolitico(s);
    G.Eventos.sortear(s);
    G.Politica.passoDiplomatico(s);
    G.Imprensa.passo(s);
    if (s.turno % 12 === 0) { s.anais.push({ ...G.Historia.anual(s), mundo: G.Mundo.foto(s) }); resumirPassado(s); }
    s.historico.push(foto(s));
    if (s.historico.length > 361) s.historico.splice(0, 1);
    return { estado: s, recusas };
  }

  // Para partidas de séculos caberem no celular sem perder a memória do mundo: os últimos 100 anos ficam completos;
  // antes disso, os marcos continuam registrados palavra por palavra e o resto vira um resumo por década.
  const DETALHE = 1200;
  const marco = (e) => ['guerra', 'nuclear', 'vitoria', 'espaco', 'onu'].includes(e[1])
    || /Nasce a organização|entra em vigor|dissolvida|deixa a organização|assinado por|Acordo de (defesa|cooperação)|defesa|aliança|rompe|Venceu o acordo|Muda o governo|confirmam|tecnicamente possível|mapa passa/i.test(e[3])
    || (e[1] === 'acordo' && e[2]) || (e[1] === 'projeto' && e[2] && /concluído/.test(e[3]));
  function resumirPassado(s) {
    const corte = s.turno - DETALHE;
    if (corte <= 0) return;
    let mudou = false;
    const guardar = s.cronica.filter((e) => {
      if (e[0] >= corte || marco(e)) return true;
      s.decadas ||= {};
      const d = Math.floor(data(e[0]).ano / 10) * 10, r = (s.decadas[d] = { ...s.decadas[d] });
      r[e[1]] = (r[e[1]] || 0) + 1;
      return !(mudou = true);
    });
    if (mudou) s.cronica = guardar;
    const ano = data(corte).ano; // os dados de todos os países, antes disso, ficam de cinco em cinco anos
    s.anais = s.anais.map((a) => (a.ano < ano && a.ano % 5 && a.mundo?.todos ? { ...a, mundo: { ...a.mundo, todos: undefined, paises: [] } } : a));
  }

  // Auditoria de integridade: devolve a lista de contradições encontradas.
  function auditar(s) {
    const erros = [], ok = (c, m) => { if (!c) erros.push(m); };
    const numeros = (o, c) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'number') ok(Number.isFinite(v), `${c}.${k} não é número`); else if (v && typeof v === 'object') numeros(v, c + '.' + k); } };
    numeros(s.paises, 'paises'); numeros(s.relacoes, 'relacoes'); numeros(s.influencia, 'influencia');
    for (const id of IDS) {
      const p = s.paises[id], e = p.eco, so = p.soc;
      ok(p.pib > 0 && p.pop > 0 && p.divida >= 0, `${id}: PIB, população ou dívida inválidos`);
      ok(Math.abs(e.consumo + e.inv + e.gov + e.exp - e.imp - p.pib) < 1e-6 * p.pib, `${id}: PIB não fecha com consumo, investimento, governo e saldo externo`);
      ok(e.consumo > 0, `${id}: consumo negativo`);
      ok(Math.abs(Object.values(e.setores).reduce((a, b) => a + b, 0) - 100) < 1e-6, `${id}: setores não somam 100%`);
      ok(so.jovens > 0 && so.idosos > 0 && so.jovens + so.idosos < 100, `${id}: estrutura etária impossível`);
      ok(so.pobreza >= 0 && so.pobreza <= 100 && p.aprovacao >= 0 && p.aprovacao <= 100, `${id}: percentual fora da faixa`);
      ok(Math.abs(p.pol.partidos.reduce((a, x) => a + x.cadeiras, 0) - 100) < 2, `${id}: cadeiras não somam 100%`);
      ok(G.Politica.inimigos(s, id).every((o) => !s.acordos.some((a) => par(a.de, a.para) === par(id, o))), `${id}: acordo em vigor com inimigo em guerra`);
    }
    for (const [k, r] of Object.entries(s.influencia)) ok(D.SUB[k] && Object.values(r).reduce((a, b) => a + b, 0) <= 100.001 && Object.values(r).every((v) => v >= 0), `${k}: influência inválida`);
    ok(Object.keys(D.REGIOES).length === 5 && D.VITORIA === 5, 'a vitória deve exigir as cinco grandes regiões');
    numeros(s.nac, 'nac'); numeros(s.prog, 'prog');
    for (const [iso, n] of Object.entries(s.nac)) ok(n.pib > 0 && n.pop > 0 && n.estab >= 0 && n.estab <= 100, `${iso}: indicadores inválidos`);
    for (const [iso, g] of Object.entries(s.prog)) ok([...Object.values(g.nuc), ...Object.values(g.esp)].every((v) => v >= 0 && v <= 100) && g.lista.every((x) => x.f >= 0 && x.f <= 1), `${iso}: projeto fora da faixa`);
    for (const v of Object.values(s.relacoes)) ok(v >= -100 && v <= 100, 'relação fora da faixa');
    ok(s.orgs.every((o) => new Set(o.membros).size === o.membros.length && o.membros.every((m) => G.Mundo.BASE[m])), 'organização com membro inválido');
    ok(s.cronica.every((e, i) => !i || e[0] >= s.cronica[i - 1][0]), 'crônica fora de ordem');
    ok(new Set(s.cronica.map((e) => e[0] + e[3])).size === s.cronica.length, 'acontecimento duplicado');
    ok(s.anais.every((a, i) => !i || a.ano === s.anais[i - 1].ano + 1), 'anais com anos faltando');
    return erros;
  }

  const kit = { aleatorio, registrar, mudaRelacao };
  G.Motor = { kit, ganhar, expor, auditar, COEF, PESOS, ACOES, TIPOS_ACORDO, MAX_ACOES, NOMES, novoEstado, resolverMes, proporAcordos, hegemonia, migrar, parceiros, poder, votosEsperados, compromisso, aliados, resistencia, chance, dono, dominadas, fluxo, validar, data, par };
})(globalThis);
