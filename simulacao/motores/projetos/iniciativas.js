// Motor de iniciativas nacionais e internacionais: proposta, negociação, aprovação, financiamento, execução, resultado e consequências.
// Não repete o que já existe: programas nuclear e espacial (projetos.js), organizações e tratados (organizacoes.js), sanções e alianças (motor.js).
// Todos os custos, prazos e efeitos são hipóteses do modelo.
(function (G) {
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const AREAS = { governo: 'Governo e instituições', sociedade: 'Sociedade e população', financas: 'Finanças e economia', obras: 'Obras e infraestrutura', recursos: 'Alimentos, água, energia e ambiente',
    saber: 'Saúde, educação e ciência', empresas: 'Empresas e investimentos', diplomacia: 'Diplomacia e direito', integracao: 'Integração', cooperacao: 'Cooperação e influência' };

  // chave: [nome, área, tema, anos, % do PIB por ano (cada participante), mín. de participantes (1 = pode ser só nacional), efeitos, requisitos]
  // efeitos: pot (crescimento potencial), tec, ind, estab, aprov, prest, rel (entre participantes), infl (na região do beneficiado),
  //          qualif, saude, pobreza, gini, idosos, energia (dependência), pop (% da população), infra
  const T = {
    reforma_estado: ['Reforma do Estado e da administração', 'governo', 'estabilidade', 4, 0.1, 1, { estab: 5, pot: 0.1, aprov: -1 }],
    reforma_constitucional: ['Reforma constitucional e do parlamento', 'governo', 'estabilidade', 3, 0.02, 1, { estab: 7, aprov: -2 }],
    reforma_judiciario: ['Reforma do judiciário e combate à corrupção', 'governo', 'estabilidade', 6, 0.08, 1, { estab: 5, pot: 0.08, prest: 2, aprov: 2 }],
    governo_digital: ['Governo digital e sistemas de dados', 'governo', 'crescimento', 5, 0.1, 1, { pot: 0.12, tec: 2, infra: 5 }, { tec: 30 }],
    plano_nacional: ['Plano de desenvolvimento com metas e estatísticas', 'governo', 'crescimento', 8, 0.05, 1, { pot: 0.1, estab: 3 }],
    natalidade: ['Programa de natalidade e famílias', 'sociedade', 'estabilidade', 15, 0.3, 1, { pop: 1.5, idosos: -1, aprov: 2 }],
    imigracao: ['Política de imigração e integração', 'sociedade', 'crescimento', 8, 0.08, 1, { pop: 2, idosos: -1.5, pot: 0.12, aprov: -2 }],
    povoamento: ['Ocupação de regiões pouco povoadas', 'sociedade', 'autonomia', 12, 0.2, 1, { pot: 0.1, estab: 2 }],
    previdencia: ['Reforma da previdência e programas de emprego', 'sociedade', 'estabilidade', 4, 0.05, 1, { pot: 0.1, aprov: -3, pobreza: -1 }],
    protecao_social: ['Proteção social e habitação popular', 'sociedade', 'estabilidade', 8, 0.5, 1, { pobreza: -4, gini: -2, estab: 4, aprov: 4 }],
    cidades: ['Cidades planejadas, transporte urbano e saneamento', 'sociedade', 'estabilidade', 12, 0.4, 1, { pot: 0.1, saude: 4, aprov: 2, infra: 6 }],
    reforma_bancaria: ['Reforma bancária e tributária', 'financas', 'crescimento', 3, 0.05, 1, { pot: 0.15, estab: 2, aprov: -2 }],
    fundo_soberano: ['Fundo soberano de investimentos', 'financas', 'autonomia', 10, 0.4, 1, { pot: 0.12, prest: 3, estab: 2 }, { pib: 100 }],
    centro_financeiro: ['Centro financeiro internacional', 'financas', 'crescimento', 12, 0.15, 1, { pot: 0.15, prest: 4 }, { pib: 200, estab: 45 }],
    zonas_especiais: ['Zonas econômicas e polos regionais', 'financas', 'crescimento', 7, 0.2, 1, { pot: 0.15, ind: 2 }],
    ambiente_negocios: ['Concorrência, leis empresariais e pequenas empresas', 'financas', 'crescimento', 4, 0.05, 1, { pot: 0.12, gini: -0.5 }],
    canal: ['Canal ou grande obra de travessia', 'obras', 'autonomia', 12, 0.5, 1, { pot: 0.2, prest: 4, rel: 4, infra: 6 }, { pib: 100 }],
    corredor: ['Ferrovia ou corredor comercial continental', 'obras', 'crescimento', 10, 0.4, 2, { pot: 0.2, rel: 10, infl: 5, infra: 8 }],
    portos: ['Portos, aeroportos e rotas compartilhadas', 'obras', 'crescimento', 6, 0.25, 2, { pot: 0.12, rel: 7, infra: 7 }],
    seguranca_alimentar: ['Irrigação, armazenagem e segurança alimentar', 'recursos', 'estabilidade', 7, 0.2, 1, { pobreza: -1.5, estab: 3, pot: 0.06 }],
    agua: ['Abastecimento de água e dessalinização', 'recursos', 'estabilidade', 8, 0.2, 1, { saude: 4, estab: 3 }],
    rede_energia: ['Rede internacional de energia', 'recursos', 'autonomia', 10, 0.3, 2, { energia: -8, pot: 0.1, rel: 10 }],
    reflorestamento: ['Reflorestamento e recuperação ambiental', 'recursos', 'estabilidade', 15, 0.15, 1, { prest: 4, estab: 2, rel: 4 }],
    desastres: ['Prevenção de desastres e monitoramento ambiental', 'recursos', 'estabilidade', 5, 0.08, 1, { estab: 3, saude: 2, rel: 3 }],
    oceanos: ['Proteção e exploração dos oceanos', 'recursos', 'ciencia', 9, 0.08, 2, { tec: 2, prest: 3, rel: 6 }],
    saude_publica: ['Sistema de saúde e hospitais', 'saber', 'estabilidade', 8, 0.4, 1, { saude: 8, aprov: 3, pobreza: -1 }],
    saude_global: ['Pesquisa médica, vacinas e alerta de epidemias', 'saber', 'ciencia', 7, 0.08, 2, { saude: 5, tec: 2, prest: 3, rel: 6 }],
    universidades: ['Universidades e formação profissional', 'saber', 'ciencia', 10, 0.25, 1, { qualif: 7, tec: 3, pot: 0.12 }],
    universidade_internacional: ['Universidades internacionais e intercâmbio', 'saber', 'ciencia', 8, 0.08, 2, { qualif: 4, tec: 3, rel: 8, infl: 3 }],
    lider_tecnologica: ['Liderança em semicondutores, IA, robótica ou biotecnologia', 'saber', 'ciencia', 10, 0.35, 1, { tec: 7, ind: 2, pot: 0.15, prest: 3 }, { tec: 45, pib: 200 }],
    consorcio_tecnologico: ['Projeto tecnológico e laboratórios conjuntos', 'saber', 'ciencia', 7, 0.15, 2, { tec: 5, rel: 7 }, { tec: 35 }],
    antartida: ['Expedições e base científica na Antártida', 'saber', 'ciencia', 8, 0.02, 1, { tec: 1.5, prest: 4, rel: 3 }, { pib: 80 }],
    estatal: ['Empresa estatal com atuação no exterior', 'empresas', 'autonomia', 6, 0.2, 1, { ind: 2, infl: 4, prest: 2 }, { pib: 50 }],
    multinacionais: ['Expansão de multinacionais e fábricas no exterior', 'empresas', 'crescimento', 8, 0.1, 1, { pot: 0.1, infl: 6, prest: 2 }, { pib: 300 }],
    atrair_capital: ['Atração de multinacionais e investimento estrangeiro', 'empresas', 'crescimento', 5, 0.05, 1, { pot: 0.15, ind: 1.5 }, { estab: 40 }],
    consorcio: ['Empresa conjunta e consórcio industrial', 'empresas', 'crescimento', 7, 0.2, 2, { ind: 2.5, pot: 0.1, rel: 8, tec: 2 }],
    tribunal: ['Tribunal, arbitragem ou mediação internacional', 'diplomacia', 'seguranca', 4, 0.005, 3, { prest: 4, rel: 7, estab: 1 }],
    fronteiras: ['Negociação de fronteiras e território compartilhado', 'diplomacia', 'seguranca', 4, 0.01, 2, { rel: 18, estab: 3 }],
    neutralidade: ['Neutralidade, prevenção de conflitos e missão de paz', 'diplomacia', 'seguranca', 5, 0.05, 2, { rel: 10, estab: 2, prest: 3 }],
    conferencia: ['Conferência internacional e missões diplomáticas conjuntas', 'diplomacia', 'seguranca', 1, 0.005, 3, { rel: 5, prest: 3, infl: 3 }],
    mercado_comum: ['Mercado comum com livre circulação', 'integracao', 'crescimento', 8, 0.05, 2, { pot: 0.2, rel: 12, aprov: -1 }],
    moeda_comum: ['Moeda compartilhada', 'integracao', 'crescimento', 10, 0.1, 2, { pot: 0.1, estab: 3, rel: 12 }, { estab: 45, rel: 30 }],
    uniao_politica: ['Parlamento conjunto e união política', 'integracao', 'seguranca', 20, 0.1, 2, { estab: 4, prest: 6, rel: 20, infl: 6 }, { estab: 50, rel: 50 }],
    emprestimo: ['Empréstimos e obras em outro país', 'cooperacao', 'seguranca', 6, 0.15, 2, { infl: 9, rel: 12, prest: 2, pot: 0.04 }, { pib: 100 }],
    fundo_desenvolvimento: ['Fundo internacional de desenvolvimento', 'cooperacao', 'crescimento', 10, 0.15, 3, { pot: 0.1, pobreza: -1.5, rel: 8, infl: 6 }],
    cultura: ['Cultura, turismo e exposições internacionais', 'cooperacao', 'crescimento', 6, 0.08, 1, { prest: 6, infl: 5, pot: 0.05 }],
    rede_global: ['Rede global de comunicação ou navegação', 'cooperacao', 'ciencia', 9, 0.1, 3, { tec: 3, rel: 6, pot: 0.08, infra: 5 }, { tec: 40 }]
  };

  const M = () => G.Motor, W = () => G.Mundo;
  const abertas = (s) => s.inic.filter((x) => ['negociacao', 'financiamento', 'execucao'].includes(x.status));
  const doPais = (s, iso) => s.inic.filter((x) => x.partes.includes(iso) || (x.status === 'negociacao' && x.convidados.includes(iso)));
  const capacidade = (s, iso) => { const pib = W().cap(s, iso).pib; return pib > 5000 ? 5 : pib > 1000 ? 4 : pib > 200 ? 3 : pib > 30 ? 2 : 1; };
  const sub = (iso) => W().BASE[iso].sub;
  const nome = (iso) => W().nome(iso);
  const anotar = (s, texto, iso) => M().kit.registrar(s, 'projeto', texto, G.Dados.IDS.includes(iso) ? iso : null);
  const relevante = (s, x) => G.Dados.IDS.some((i) => x.partes.includes(i) || x.lider === i) || W().cap(s, x.lider).pib > 1000;

  function iniciar(s) { s.inic ||= []; s.seqInic ||= 1; s.oportunidades ||= []; }

  function falta(s, iso, k) {
    const t = T[k];
    if (!t) return 'tipo de iniciativa desconhecido';
    const c = W().cap(s, iso), req = t[7] || {};
    for (const q of ['pib', 'tec', 'estab']) if (req[q] !== undefined && c[q] < req[q]) return `requer ${{ pib: 'economia maior', tec: 'mais tecnologia', estab: 'mais estabilidade' }[q]} (${req[q]})`;
    if (c.dividaAlta && t[4] >= 0.1) return 'sem espaço no orçamento';
    if (abertas(s).some((x) => x.k === k && x.partes.includes(iso))) return 'já participa de uma iniciativa desse tipo';
    if (abertas(s).filter((x) => x.partes.includes(iso)).length >= capacidade(s, iso)) return 'sem orçamento e pessoal para mais uma iniciativa';
    if (abertas(s).filter((x) => x.lider === iso && x.status === 'negociacao').length) return 'já tem uma negociação de iniciativa aberta';
    return null;
  }

  // Quanto este país quer entrar: prioridade do tema, relação com quem propõe, peso no orçamento e situação interna.
  function vontade(s, x, iso) {
    const t = T[x.k], c = W().cap(s, iso), prio = W().prioridades(s, iso)[t[2]] ?? 0.4;
    const rel = W().rel(s, iso, x.lider), ind = G.Dados.IDS.includes(iso) && s.paises[iso].divida / s.paises[iso].pib > 1.1 ? 0.15 : 0;
    const peso = t[4] * (x.cotas?.[iso] ?? 1) * 0.5;
    return prio * 0.7 + rel / 120 + (c.crise ? -0.25 : 0) - peso - ind - (c.estab < 30 ? 0.2 : 0) + (rnd(s) - 0.5) * 0.3;
  }

  // Parceiros naturais: vizinhos de região e quem tem boa relação, sem hostis.
  function candidatos(s, lider) {
    const reg = W().regiaoDe(sub(lider));
    return W().ISOS.filter((i) => i !== lider && W().rel(s, lider, i) > 0 && (W().ATORES.includes(i) || W().regiaoDe(sub(i)) === reg))
      .map((i) => [i, W().rel(s, lider, i) + (sub(i) === sub(lider) ? 20 : 0) + rnd(s) * 30]).sort((a, b) => b[1] - a[1]).slice(0, 6).map((a) => a[0]);
  }

  function propor(s, lider, k, ideia = {}) {
    iniciar(s);
    const erro = falta(s, lider, k);
    if (erro) return erro;
    const t = T[k], min = t[5], req = t[7] || {};
    const regra = G.Inic.REGRAS?.[k];
    const naturais = regra?.parceiros?.(s, lider); // algumas só fazem sentido com certos países
    let convidados = (ideia.convidados || []).filter((i) => i !== lider && W().BASE[i] && W().rel(s, lider, i) > -30).slice(0, 20);
    if (regra?.serve && convidados.length) { // o parceiro pedido vale, se a iniciativa fizer sentido para ele
      convidados = convidados.filter((i) => regra.serve(s, lider, i));
      if (!convidados.length) return 'o parceiro escolhido não se enquadra nesta iniciativa';
    } else if (naturais && !naturais.some((i) => convidados.includes(i))) convidados = naturais;
    else if (min > 1 && convidados.length < min - 1) convidados = candidatos(s, lider);
    if (req.rel !== undefined) convidados = convidados.filter((i) => W().rel(s, lider, i) >= req.rel);
    if (convidados.length < min - 1) return 'não há parceiros próximos o bastante';
    const x = { id: 'I' + s.seqInic++, k, nome: typeof ideia.nome === 'string' && ideia.nome && !s.inic.some((y) => y.nome === ideia.nome) ? ideia.nome.slice(0, 60) : `${t[0]} (${nome(lider)}, ${M().data(s.turno).ano})`,
      proposito: ideia.proposito, lider, convidados, partes: [lider], cotas: {}, status: 'negociacao', desde: s.turno, prazo: s.turno + (convidados.length ? 4 : 1), rodada: 1, meses: t[3] * 12, f: 0, parado: 0 };
    const o = s.oportunidades.findIndex((y) => y.iso === lider && y.k === k); // continuação de algo já feito
    if (o >= 0) { const [y] = s.oportunidades.splice(o, 1); Object.assign(x, { origem: y.origem, origemNome: y.origemNome, nivel: y.nivel }); }
    s.inic.push(x);
    if (relevante(s, x)) anotar(s, `${nome(lider)} propõe: ${x.nome}${convidados.length ? `, com convite a ${convidados.length} país(es)` : ''}.`, lider);
    return null;
  }

  function fecharNegociacao(s, x) {
    const t = T[x.k], D = G.Dados;
    const aceitos = x.convidados.filter((i) => G.Negociacao.decidir(x, i, () => {
      if (s.ia && D.IDS.includes(i)) return false; // governo com IA só entra se disser que entra
      return abertas(s).filter((y) => y.partes.includes(i)).length < capacidade(s, i) && vontade(s, x, i) > 0.35;
    }));
    if (aceitos.length + 1 >= t[5]) {
      x.partes = [x.lider, ...aceitos]; x.status = 'financiamento'; x.aprovada = s.turno;
      if (relevante(s, x)) anotar(s, `Aprovada: ${x.nome}, com ${x.partes.map(nome).slice(0, 5).join(', ')}${x.partes.length > 5 ? ' e outros' : ''}.`, x.lider);
      return;
    }
    // renegociação: quem propõe assume uma parte maior do custo para atrair os outros
    if (x.rodada === 1 && x.convidados.length) {
      x.rodada = 2; x.prazo = s.turno + 4; x.cotas = { [x.lider]: 2, ...Object.fromEntries(x.convidados.map((i) => [i, 0.4])) };
      if (relevante(s, x)) anotar(s, `${x.nome}: sem adesão suficiente, ${nome(x.lider)} oferece pagar uma parte maior.`, x.lider);
      return;
    }
    x.status = 'rejeitada'; x.fim = s.turno;
    if (relevante(s, x)) anotar(s, `Rejeitada: ${x.nome} não reuniu participantes.`, x.lider);
  }

  function aplicar(s, x, fracao) {
    const e = T[x.k][6], D = G.Dados;
    const beneficiados = x.k === 'emprestimo' || G.Inic.REGRAS?.[x.k]?.recebe ? x.partes.slice(1) : x.partes; // no empréstimo, quem financia ganha influência; quem recebe, a obra
    for (const iso of x.partes) {
      const p = s.paises[iso], n = s.nac[iso], recebe = beneficiados.includes(iso), v = (q) => (e[q] || 0) * fracao;
      const interno = recebe ? 1 : 0;
      if (p) {
        p.potencial += v('pot') * interno; p.tec = lim(p.tec + v('tec') * interno, 0, 100); p.industria = lim(p.industria + v('ind') * interno, 5, 55);
        p.estabilidade = lim(p.estabilidade + v('estab') * interno, 0, 100); p.aprovacao = lim(p.aprovacao + v('aprov'), 5, 92); p.prestigio = lim(p.prestigio + v('prest'), 5, 150);
        p.soc.qualif = lim(p.soc.qualif + v('qualif') * interno, 0, 100); p.soc.saude = lim(p.soc.saude + v('saude') * interno, 0, 100); p.soc.pobreza = lim(p.soc.pobreza + v('pobreza') * interno, 0.5, 90);
        p.soc.gini = lim(p.soc.gini + v('gini') * interno, 22, 70); p.soc.idosos = lim(p.soc.idosos + v('idosos') * interno, 3, 45);
        p.energiaImp = lim(p.energiaImp + v('energia') * interno, -100, 100); p.pop *= 1 + v('pop') * interno / 100;
        if (e.infra) for (const q of Object.keys(p.geo.infra)) p.geo.infra[q] = Math.min(100, p.geo.infra[q] + v('infra') * interno);
      } else if (n) {
        n.apr.ganho = Math.min(1.5, (n.apr.ganho || 0) + v('pot') * interno); n.tec = lim(n.tec + v('tec') * interno, 0, 100); n.ind = lim(n.ind + v('ind') * interno, 1, 60);
        n.estab = lim(n.estab + (v('estab') + v('saude') * 0.2 - v('pobreza') * 0.5) * interno, 5, 92); n.aprov = lim(n.aprov + v('aprov'), 5, 92); n.pop *= 1 + v('pop') * interno / 100;
      }
    }
    if (e.rel) for (const a of x.partes) for (const b of x.partes) if (a < b) W().mudaRel(s, a, b, e.rel * fracao);
    if (e.infl) {
      const onde = x.partes[1] ? sub(x.partes[1]) : sub(x.lider);
      M().ganhar(s, x.lider, onde, e.infl * fracao);
    }
    if (D.IDS.includes(x.lider) && s.paises[x.lider].divida !== undefined) x.entregue = Math.round(fracao * 100);
  }

  function encerrar(s, x, motivo) {
    x.fim = s.turno;
    if (x.f >= 0.5) { x.status = 'parcial'; } else { // o que as etapas concluídas entregaram permanece
      x.status = 'abandonada';
      for (const i of x.partes) if (s.paises[i]) { s.paises[i].aprovacao = lim(s.paises[i].aprovacao - 1.5, 5, 92); s.paises[i].prestigio -= 1; }
      for (const i of x.partes.slice(1)) W().mudaRel(s, x.lider, i, -4);
    }
    if (relevante(s, x)) anotar(s, `${x.status === 'parcial' ? 'Concluída só em parte' : 'Abandonada'}: ${x.nome} (${motivo}, com ${Math.round(x.f * 100)}% feito).`, x.lider);
  }

  function sair(s, x, iso, motivo) {
    x.partes = x.partes.filter((i) => i !== iso);
    if (relevante(s, x)) anotar(s, `${nome(iso)} sai de ${x.nome}: ${motivo}.`, iso);
    if (iso !== x.lider) W().mudaRel(s, x.lider, iso, -5);
    if (!x.partes.length || x.partes.length < T[x.k][5]) return encerrar(s, x, 'faltam participantes');
    if (iso === x.lider) x.lider = x.partes[0];
  }

  function abandonar(s, iso, id) {
    const x = s.inic.find((y) => y.id === id && ['execucao', 'financiamento', 'negociacao'].includes(y.status) && y.partes.includes(iso));
    if (!x) return 'iniciativa não encontrada';
    if (x.status === 'negociacao') { x.status = 'rejeitada'; x.fim = s.turno; return null; }
    sair(s, x, iso, 'decisão do governo');
    return null;
  }

  function executarMes(s, x) {
    const t = T[x.k];
    for (const iso of [...x.partes]) {
      const c = W().cap(s, iso);
      if (iso !== x.lider && W().rel(s, x.lider, iso) < -30) sair(s, x, iso, 'ruptura com quem lidera');
      else if (c.crise && rnd(s) < 0.015) sair(s, x, iso, 'crise interna');
      if (x.status !== 'execucao') return;
    }
    G.Inic.revisarGovernos(s, x, sair);
    if (x.status !== 'execucao') return;
    const cap = W().cap(s, x.lider), velocidade = G.Inic.ritmo(s, x);
    if (cap.estab < 25 || velocidade < 0.35) { // parado: procura quem financie antes de desistir
      if (++x.parado === 6) G.Inic.buscarInvestidor(s, x);
      if (x.parado >= 24) encerrar(s, x, cap.estab < 25 ? 'instabilidade política' : 'falta de dinheiro');
      return;
    }
    x.parado = 0;
    if (rnd(s) < 0.004) { x.meses += 12; x.atraso = (x.atraso || 0) + 12; if (relevante(s, x)) anotar(s, `Atraso de um ano em ${x.nome}.`, x.lider); }
    for (const iso of x.partes) if (s.paises[iso]) s.paises[iso].gastos.push({ c: t[4] * (x.cotas[iso] ?? 1), m: 1 });
    x.f = Math.min(1, x.f + velocidade / x.meses);
    const r = G.Inic.REGRAS?.[x.k];
    if (r?.mensal) G.Inic.contar(s, x, () => r.mensal(s, x));
    if (!G.Inic.avancarFases(s, x, aplicar, (texto) => relevante(s, x) && anotar(s, texto, x.lider))) {
      x.status = 'fracassada'; x.fim = s.turno;
      for (const i of x.partes) if (s.paises[i]) { s.paises[i].aprovacao = lim(s.paises[i].aprovacao - 2, 5, 92); s.paises[i].prestigio -= 1.5; }
      for (const i of x.partes.slice(1)) W().mudaRel(s, x.lider, i, -5);
      if (relevante(s, x)) anotar(s, `Fracassa: ${x.nome} não cumpre as metas pela segunda vez.`, x.lider);
      return;
    }
    if (x.f >= 1 - 1e-9) {
      x.f = 1; x.fim = s.turno;
      x.status = x.qualidade < 60 ? 'parcial' : 'concluida'; // sucesso parcial ou pleno
      x.superou = x.qualidade >= 85 && !x.falhas;
      if (x.status === 'concluida') G.Inic.abrirCaminho(s, x);
      r?.concluir?.(s, x);
      if (r?.vigora) x.vigente = s.turno + r.vigora;
      if (relevante(s, x)) anotar(s, `${x.status === 'parcial' ? 'Sucesso parcial' : x.superou ? 'Resultado acima do esperado' : 'Iniciativa concluída'}: ${x.nome}.`, x.lider);
    }
  }

  // Os outros países também têm iniciativa própria: a cada mês, alguns avaliam propor algo, pela prioridade deles.
  function propostasDoMundo(s) {
    const lista = W().OUTROS;
    if (abertas(s).length >= 90) return;
    for (let n = 0; n < 6; n++) {
      const iso = lista[(s.turno * 6 + n) % lista.length];
      if (rnd(s) > 0.06) continue;
      const prio = W().prioridades(s, iso);
      const chaves = Object.keys(T).filter((k) => !falta(s, iso, k));
      if (!chaves.length) continue;
      const pesos = chaves.map((k) => (prio[T[k][2]] ?? 0.3) ** 2 + 0.02), total = pesos.reduce((a, b) => a + b, 0);
      let r = rnd(s) * total, i = 0;
      while ((r -= pesos[i]) > 0 && i < chaves.length - 1) i++;
      propor(s, iso, chaves[i]);
    }
  }

  function passo(s) {
    iniciar(s);
    for (const x of s.inic) {
      if (x.status === 'negociacao' && s.turno >= x.prazo) fecharNegociacao(s, x);
      else if (x.status === 'financiamento') { if (!G.Inic.financiar(s, x)) encerrar(s, x, 'não conseguiu financiamento'); }
      else if (x.status === 'execucao') executarMes(s, x);
    }
    G.Inic.vigentesMes(s);
    G.Inic.seguir(s);
    G.Inic.daOrganizacao(s);
    propostasDoMundo(s);
    // histórico leve: recusadas saem em 2 anos; as demais ficam 40 anos, no máximo 250
    for (const x of s.inic) if (x.fim !== undefined && x.gov !== false) { // encerrada: guarda só o que se consulta depois (mantém a partida leve)
      x.gov = false; delete x.atrasando; delete x.coberto; delete x.captado; delete x.posicao; delete x.cotas; x.cotas = {};
      if (!relevante(s, x)) { delete x.diario; delete x.ganhos; delete x.proposito; x.convidados = []; }
    }
    const fim = s.inic.filter((x) => x.fim !== undefined && s.turno - x.fim < (x.status === 'rejeitada' ? 24 : 480));
    const guardar = new Set(fim.slice(-150).concat(s.inic.filter((x) => x.vigente)));
    s.inic = s.inic.filter((x) => x.fim === undefined || guardar.has(x));
  }

  G.Inic = { T, AREAS, iniciar, falta, propor, abandonar, passo, abertas, doPais, vontade };
})(globalThis);
