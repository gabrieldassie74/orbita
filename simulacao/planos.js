// Modo híbrido: a IA formula o plano de cada um dos cinco governos; aqui ele é executado mês a mês, sem novas chamadas.
// Nada de estratégico é decidido no lugar do governo: só o que está no plano (além dos juros de rotina).
(function (G) {
  const D = G.Dados, M = G.Motor, A = G.Agentes, W = G.Mundo, IDS = D.IDS;
  const um = (v) => Math.round(v * 10) / 10;
  const txt = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const lista = (v) => (Array.isArray(v) ? v : []);
  const POSTURAS = ['parceiro', 'neutro', 'rival', 'hostil'];
  const INDICADORES = ['cresc', 'inflacao', 'desemprego', 'aprovacao', 'estabilidade', 'tec', 'defesa', 'influencia', 'divida_pib'];

  function valor(s, id, ind) {
    const p = s.paises[id];
    if (ind === 'influencia') return um(W.influencia(s, id).total);
    if (ind === 'divida_pib') return um(p.divida / p.pib * 100);
    if (ind.startsWith('regiao:')) return um(s.influencia[ind.slice(7)]?.[id] ?? 0);
    return um(p[ind]);
  }
  const indicadorValido = (i) => INDICADORES.includes(i) || (typeof i === 'string' && i.startsWith('regiao:') && Object.hasOwn(D.SUB, i.slice(7)));
  const condicao = (s, id, c) => !c || (c.sentido === 'abaixo' ? valor(s, id, c.indicador) < c.valor : valor(s, id, c.indicador) > c.valor);
  const lerCondicao = (c) => (c && indicadorValido(c.indicador) && Number.isFinite(c.valor) ? { indicador: c.indicador, sentido: c.sentido === 'abaixo' ? 'abaixo' : 'acima', valor: c.valor } : null);
  const lerAcao = (a) => (a && typeof a.tipo === 'string' && Object.hasOwn(M.ACOES, a.tipo) ? { tipo: a.tipo, ...(a.alvo && { alvo: String(a.alvo) }), ...(a.nivel && { nivel: String(a.nivel) }),
    ...(a.nome && { nome: txt(a.nome, 60) }), ...(a.proposito && { proposito: txt(a.proposito, 200) }), ...(Array.isArray(a.convidados) && { convidados: a.convidados.filter((x) => typeof x === 'string' && W.BASE[x]).slice(0, 40) }), ...(Number.isFinite(a.rigor) && { rigor: a.rigor }) } : null);

  // ---------- gatilhos: quando vale a pena pensar de novo ----------
  function motivo(jogo, id, intervalo = 24) {
    const s = jogo.estado, mem = jogo.memorias[id], pl = mem.plano;
    if (!pl) return 'primeiro plano';
    const passou = s.turno - (mem.consultado ?? pl.criado);
    if (passou < 1) return null;
    const novos = s.eventos.filter((e) => e.t >= (mem.consultado ?? pl.criado)), meus = novos.filter((e) => e.pais === id || e.alvo === id);
    // começar ou terminar uma guerra não espera; o resto respeita um intervalo mínimo
    if (inimigos(s, id) !== pl.base.inimigos) return 'guerra começou ou terminou';
    if (passou < 6) return null;
    if (meus.some((e) => (e.acao === 'ameacar' && e.alvo === id && passou >= 12) || (e.tipo === 'nuclear' && /militar/.test(e.texto)))) return 'ameaça ou questão nuclear';
    if (s.resolucoes.some((r) => r.de !== id && !pl.postura[r.de])) return 'votação no Conselho de Segurança';
    const p = s.paises[id];
    if (p.governante !== pl.base.governante || p.pol.governo !== pl.base.governo) return 'mudança de governo';
    if (G.Politica.inimigos(s, id).length) return 'guerra em curso';
    if (meus.some((e) => e.tipo === 'crise')) return 'crise interna';
    if (s.crises.length && s.crises.some((c) => !c.pais && !pl.base.crisesMundiais.includes(c.nome))) return 'crise mundial';
    if (meus.some((e) => e.alvo === id && ['embargo', 'sancao', 'sabotar', 'romper_relacoes', 'romper_acordo'].includes(e.acao))) return 'ato hostil';
    if (s.propostas.some((q) => q.para === id && (pl.postura[q.de] || 'neutro') === 'neutro' && !pl.aceitar.includes(q.tipo))) return 'proposta que o plano não cobre';
    if (s.multi.concat(s.inic).some((t) => t.status === 'negociacao' && (t.proponente || t.lider) !== id && t.convidados.includes(id) && !pl.visto.includes(t.id) && (passou >= 12 || t.prazo - s.turno <= 2))) return 'convite para negociação multilateral';
    if (pl.abandonar.some((c) => condicao(s, id, c))) return 'condição de abandono do plano atingida';
    if (pl.revisar.some((c) => condicao(s, id, c)) && passou >= 12) return 'condição de revisão do plano atingida';
    if (passou >= 12) {
      if (pl.iniciativas.length && pl.iniciativas.every((i) => i.estado !== 'ativa')) return 'plano concluído ou travado';
      if (Math.abs(valor(s, id, 'influencia') - pl.base.influencia) > 8 || lider(s) !== pl.base.lider) return 'mudança no equilíbrio de poder';
    }
    if (passou >= 12 && novos.some((e) => (e.tipo === 'espaco' && /primeira vez/.test(e.texto)) || /^Nasce a organização/.test(e.texto))) return 'descoberta ou nova organização no mundo';
    if (s.turno - pl.criado >= pl.duracao) return 'fim do horizonte do plano';
    return passou >= intervalo ? 'revisão estratégica periódica' : null;
  }
  const inimigos = (s, id) => G.Politica.inimigos(s, id).slice().sort().join();
  const lider = (s) => { const h = M.hegemonia(s); return IDS.reduce((a, b) => (h[b].total > h[a].total ? b : a)); };

  // ---------- o pedido à IA ----------
  function avaliar(s, id, pl) {
    const metas = pl.esperados.map((m) => ({ ...m, antes: pl.base.metas[m.indicador], agora: valor(s, id, m.indicador) }));
    const ok = metas.filter((m) => (m.meta >= m.antes ? m.agora >= m.meta : m.agora <= m.meta)).length;
    return { titulo: pl.titulo, de: pl.criado, ate: s.turno, resultado: !metas.length ? 'sem metas mensuráveis' : ok === metas.length ? 'cumprido' : ok ? 'parcial' : 'não alcançado',
      metas: metas.map((m) => `${m.indicador}: ${m.antes} → ${m.agora} (meta ${m.meta})`), feitas: pl.iniciativas.reduce((a, i) => a + i.vezes, 0), travadas: pl.iniciativas.filter((i) => i.estado === 'travada').map((i) => `${i.acao.tipo}${i.acao.alvo ? ' ' + i.acao.alvo : ''}: ${i.erro}`), licao: '' };
  }

  function pedido(s, memorias, mensagens, id, razao) {
    const mem = memorias[id], pl = mem.plano;
    const base = A.pedidoDecisao(s, memorias, mensagens, id);
    const corte = base.indexOf('\nDecida este mês.');
    const inicio = corte < 0 ? base : base.slice(0, corte);
    const catalogo = base.slice(base.indexOf('catálogo fechado:\n') + 18, base.indexOf('\nAtualize sua estratégia')); // inclui os tipos de iniciativa e os convites
    const atual = pl ? { titulo: pl.titulo, objetivo: pl.objetivo, justificativa: pl.justificativa, desde_meses: s.turno - pl.criado, andamento: avaliar(s, id, pl), iniciativas: pl.iniciativas.map((i) => `${i.acao.tipo} ${i.acao.alvo || ''}: ${i.estado}, ${i.vezes}x`) } : null;
    const negociacoes = s.multi.concat(s.inic).filter((t) => t.status === 'negociacao' && t.convidados.includes(id)).map((t) => ({ id: t.id, nome: t.nome, proponente: t.proponente, proposito: t.proposito }));
    return `${inicio}

Você está sendo consultado porque: ${razao}. Formule o PLANO ESTRATÉGICO do seu governo. O jogo o executará sozinho, mês a mês, até a próxima consulta: só acontece o que estiver nele.
Plano atual: ${JSON.stringify(atual)}
Planos anteriores e o que deram: ${JSON.stringify(mem.historicoPlanos || [])}
Não repita uma estratégia que fracassou sem dizer, em "licao", o que muda desta vez.
Negociações multilaterais que aguardam sua posição: ${JSON.stringify(negociacoes)} (responda com apoiar_negociacao ou recusar_negociacao, alvo = id).
Ações possíveis (catálogo do jogo):
${catalogo}
Iniciativas próprias: em lancar_iniciativa (projetos de anos, sozinho ou com parceiros) e em criar_organizacao você pode dar "nome", "proposito" e "convidados" (códigos de países); em propor_multilateral, "nome", "proposito", "convidados" e "rigor" 1 a 3. Invente o que fizer sentido para o SEU país; não há obrigação de fazer o que os outros fazem.
Indicadores para metas e condições: ${INDICADORES.join(', ')}, regiao:<sub-região>.
"iniciativas" (até 10, em ordem de importância): "cada" = repetir a cada N meses (0 = uma vez); "se" = só quando a condição valer. No máximo ${M.MAX_ACOES} ações são executadas por mês.
"postura" decide como responder sozinho a propostas e votações; "aceitar" são os tipos de acordo que interessam.
Responda só com JSON: {"titulo":"...","objetivo":"...","justificativa":"...","prioridade":"crescimento|estabilidade|seguranca|ciencia|autonomia","horizonte_meses":36,"prazos":{"curto":"...","medio":"...","longo":"..."},"notas":"até 500 caracteres","licao":"o que o plano anterior ensinou","postura":{"USA":"${POSTURAS.join('|')}"},"aceitar":["comercio"],"iniciativas":[{"acao":{"tipo":"buscar_influencia","alvo":"af_norte"},"cada":3,"porque":"..."}],"resultados_esperados":[{"indicador":"influencia","meta":30}],"revisar_se":[{"indicador":"inflacao","sentido":"acima","valor":10}],"abandonar_se":[],"agora":{"mensagens":[{"para":"TODOS","texto":"..."}],"propostas":[{"para":"CHN","tipo":"${Object.keys(M.TIPOS_ACORDO).join('|')}","texto":"..."}],"aceitar":[],"votos":{},"analise_invasao":""}}`;
  }

  // Lê a resposta e instala o plano. Devolve o que deve acontecer já neste mês.
  function instalar(s, memorias, id, r, razao) {
    if (!r || !Array.isArray(r.iniciativas)) throw { code: 'invalid_json' };
    const mem = memorias[id], antes = mem.plano;
    if (antes) {
      const a = avaliar(s, id, antes);
      a.licao = txt(r.licao, 200);
      mem.historicoPlanos = [...(mem.historicoPlanos || []), a].slice(-6);
    }
    const p = s.paises[id];
    const esperados = lista(r.resultados_esperados).filter((m) => m && indicadorValido(m.indicador) && Number.isFinite(m.meta)).slice(0, 5).map((m) => ({ indicador: m.indicador, meta: m.meta }));
    const iniciativas = lista(r.iniciativas).slice(0, 10).map((i) => { const acao = lerAcao(i?.acao); return acao && { acao, cada: Math.max(0, Math.min(60, Math.round(i.cada) || 0)), se: lerCondicao(i.se), porque: txt(i.porque, 160), estado: 'ativa', vezes: 0, falhas: 0 }; }).filter(Boolean);
    mem.plano = {
      titulo: txt(r.titulo, 80) || 'Plano sem título', objetivo: txt(r.objetivo, 300), justificativa: txt(r.justificativa, 400), prioridade: txt(r.prioridade, 20), razao, criado: s.turno,
      duracao: Math.max(6, Math.min(120, Math.round(r.horizonte_meses) || 36)),
      postura: Object.fromEntries(Object.entries(r.postura || {}).filter(([k, v]) => IDS.includes(k) && k !== id && POSTURAS.includes(v))),
      aceitar: lista(r.aceitar).filter((x) => Object.hasOwn(M.TIPOS_ACORDO, x)),
      iniciativas, esperados, revisar: lista(r.revisar_se).map(lerCondicao).filter(Boolean).slice(0, 4), abandonar: lista(r.abandonar_se).map(lerCondicao).filter(Boolean).slice(0, 4),
      visto: s.multi.concat(s.inic).filter((t) => t.status === 'negociacao').map((t) => t.id),
      base: { inimigos: inimigos(s, id), governante: p.governante, governo: p.pol.governo, influencia: valor(s, id, 'influencia'), lider: lider(s), crisesMundiais: s.crises.filter((c) => !c.pais).map((c) => c.nome), metas: Object.fromEntries(esperados.map((m) => [m.indicador, valor(s, id, m.indicador)])) }
    };
    Object.assign(mem, { curto: txt(r.prazos?.curto, 250) || mem.curto, medio: txt(r.prazos?.medio, 250) || mem.medio, longo: txt(r.prazos?.longo, 250) || mem.longo, notas: txt(r.notas, 500) || mem.notas, ultima: mem.plano.objetivo, consultado: s.turno });
    const g = r.agora || {};
    if (g.analise_invasao) mem.invasao = txt(g.analise_invasao, 400);
    return {
      ...A.lerNegociacao(g, id),
      votos: Object.fromEntries(Object.entries(g.votos || {}).filter(([, v]) => ['favor', 'contra', 'abstencao'].includes(v)).slice(0, 10))
    };
  }

  // ---------- execução mensal ----------
  function executar(s, memoria, id) {
    const pl = memoria.plano;
    const acoes = A.automaticoDecisao(s, id).acoes.filter((a) => a.tipo === 'apertar_juros' || a.tipo === 'afrouxar_juros');
    if (!pl) return { acoes, aceitar: [], votos: {} };
    for (const i of pl.iniciativas) {
      if (acoes.length >= M.MAX_ACOES) break;
      if (i.estado !== 'ativa' || (i.ultima !== undefined && s.turno - i.ultima < Math.max(1, i.cada)) || !condicao(s, id, i.se)) continue;
      const erro = M.validar(s, id, i.acao);
      if (erro) { i.erro = erro; i.ultima = s.turno; if (++i.falhas >= 4) i.estado = 'travada'; continue; }
      if (acoes.some((a) => a.tipo === i.acao.tipo && a.alvo === i.acao.alvo)) continue;
      acoes.push(i.acao); i.ultima = s.turno; i.vezes++; i.falhas = 0;
      if (!i.cada) i.estado = 'feita';
    }
    const aceitar = s.propostas.filter((q) => {
      if (q.para !== id) return false;
      const post = pl.postura[q.de] || 'neutro';
      return (post === 'parceiro' || (post === 'neutro' && pl.aceitar.includes(q.tipo))) && G.Politica.confianca(s, id, q.de) > 25;
    }).map((q) => q.id);
    const votos = Object.fromEntries(s.resolucoes.filter((r) => r.de !== id && pl.postura[r.de]).map((r) => [r.id, { parceiro: 'favor', neutro: 'abstencao', rival: 'contra', hostil: 'contra' }[pl.postura[r.de]]]));
    return { acoes, aceitar, votos };
  }

  // o motor recusou na hora de executar: o plano registra e, se insistir em falhar, desiste
  function falhou(memoria, acao, erro) {
    const i = memoria.plano?.iniciativas.find((x) => x.acao === acao);
    if (!i) return;
    i.erro = erro; i.vezes--; i.falhas = (i.recusas = (i.recusas || 0) + 1);
    i.estado = i.recusas >= 3 ? 'travada' : 'ativa';
  }

  G.Planos = { falhou, motivo, pedido, instalar, executar, avaliar, INDICADORES };
})(globalThis);
