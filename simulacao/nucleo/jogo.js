// Orquestrador: calendário e ordem das chamadas. Não decide resultados.
(function (G) {
  const D = G.Dados, M = G.Motor, A = G.Agentes, W = G.Mundo, P = G.Projetos, IDS = D.IDS;

  const novaPartida = (semente) => ({ estado: M.novoEstado(semente), memorias: A.memoriaInicial(), mensagens: [], log: [], chamadas: 0, curso: null, avisos: [] });
  const novoCurso = () => ({ rodada: 0, respostas: {}, propostas: [], aceites: [], mensagens: [] });

  async function emDupla(itens, fn, n = 2) { // no máximo n chamadas ao mesmo tempo
    const fila = [...itens];
    let erro = null;
    const um = async () => { while (fila.length && !erro) { try { await fn(fila.shift()); } catch (e) { erro = e; } } };
    await Promise.all(Array.from({ length: n }, um));
    if (erro) throw erro;
  }

  // Sem consulta, o motor mantém a política já decidida: juros por regra e o foco de influência da última decisão.
  // Nada estratégico (guerra, alianças, projetos novos, rupturas) é decidido no lugar do governo.
  function rotina(s, memoria, id) {
    const juros = A.automaticoDecisao(s, id).acoes.filter((a) => a.tipo === 'apertar_juros' || a.tipo === 'afrouxar_juros');
    const foco = s.turno % 3 === 0 && memoria.foco ? [{ tipo: 'buscar_influencia', alvo: memoria.foco }] : [];
    return { votos: {}, acoes: [...juros, ...foco], aceitar: [], memoria: null };
  }

  // Por que consultar este governo agora? Devolve o motivo ou null.
  function motivoConsulta(jogo, id, intervalo) {
    const s = jogo.estado, mem = jogo.memorias[id], desde = mem.consultado;
    if (desde === undefined) return 'primeira consulta';
    const passou = s.turno - desde;
    if (s.resolucoes.some((r) => r.de !== id)) return 'votação no Conselho de Segurança';
    const novos = s.eventos.filter((e) => e.t >= desde && (e.pais === id || e.alvo === id));
    if (novos.some((e) => e.tipo === 'guerra' || e.tipo === 'nuclear' || e.acao === 'ameacar')) return 'guerra, ameaça ou questão nuclear';
    if (passou < 3) return null;
    if (novos.some((e) => e.tipo === 'crise')) return 'crise';
    if (novos.some((e) => e.tipo === 'politica' && /assume/.test(e.texto))) return 'mudança de governo';
    if (novos.some((e) => e.tipo === 'projeto' && /cancelado|falha|paralisado/.test(e.texto))) return 'projeto com problema';
    if (novos.some((e) => ['romper_acordo', 'embargo', 'sancao', 'sabotar', 'romper_relacoes'].includes(e.acao) && e.alvo === id)) return 'ato hostil';
    if (s.ofertas.some((o) => o.para === id && o.t >= desde) || s.propostas.some((p) => p.para === id && p.t >= desde)) return 'proposta recebida';
    const p = s.paises[id];
    for (const g of mem.gatilhos || []) if (g.sentido === 'acima' ? p[g.indicador === 'estabilidade' ? 'estabilidade' : g.indicador] > g.valor : p[g.indicador] < g.valor) return `condição definida: ${g.indicador} ${g.sentido} de ${g.valor}`;
    if (p.inflacao > D.PERFIS[id].metaInf + 5 && passou >= 6) return 'inflação fora do controle';
    return passou >= intervalo ? 'relatório periódico' : null;
  }

  // Avança um mês. Cada resposta recebida é guardada; se cair no meio, continua sem pagar de novo.
  async function avancar(jogo, { ia, rodadas, teto, salvar, progresso, sinal, quem, nacoes }) {
    const consultar = ia ? quem || IDS : [];
    const c = jogo.curso || (jogo.curso = novoCurso());
    const s = jogo.estado;
    // fotografia: propostas feitas neste mês só entram no estado mostrado aos agentes na rodada seguinte
    const visao = () => { if (!c.propostas.length && !c.aceites.length) return s; const { cronica, anais, com, ...resto } = s; const v = { ...JSON.parse(JSON.stringify(resto)), com, cronica: cronica.slice(), anais }; M.proporAcordos(v, c.propostas); v.propostas = v.propostas.filter((p) => !c.aceites.some((a) => a.id === p.id)); return v; };
    const perguntar = async (texto) => {
      if (sinal?.aborted) throw { code: 'cancelled' };
      if (jogo.chamadas >= teto) throw { code: 'teto' };
      jogo.chamadas++;
      return ia(texto);
    };
    const coletar = async (chave, fazer, rotulo) => {
      const r = (c.respostas[chave] ||= {});
      await emDupla((ia ? consultar : IDS).filter((id) => !(id in r)), async (id) => {
        progresso?.(`${rotulo}: ${D.PERFIS[id].nome}`);
        try { r[id] = await fazer(id); }
        catch (e) {
          if (e?.code !== 'invalid_json' && e?.code !== 'refused' && e?.code !== 'empty_completion') throw e;
          r[id] = null;
          jogo.avisos.push({ t: s.turno, texto: `${D.PERFIS[id].nome} não respondeu de forma válida (${rotulo}). Ficou sem agir nesta etapa.` });
        }
        await salvar?.();
      });
      return r;
    };

    const total = ia ? (consultar.length ? rodadas : 0) : Math.min(rodadas, 1) || 1;
    while (c.rodada < total) {
      const n = c.rodada + 1, v = visao(), msgs = jogo.mensagens.concat(c.mensagens);
      const r = await coletar('n' + n, async (id) => (ia ? A.lerNegociacao(await perguntar(A.pedidoNegociacao(v, jogo.memorias, msgs, id, n, total)), id) : A.automaticoNegociacao(v, id)), `Negociação ${n}/${total}`);
      for (const id of IDS) {
        if (!r[id]) continue;
        c.mensagens.push(...r[id].mensagens.map((m) => ({ ...m, t: s.turno })));
        c.propostas.push(...r[id].propostas);
        c.aceites.push(...r[id].aceitar.filter((pid) => v.propostas.some((p) => p.id === pid && p.para === id)).map((pid) => ({ pais: id, id: pid })));
      }
      c.rodada = n;
      await salvar?.();
    }

    const v = visao(), msgs = jogo.mensagens.concat(c.mensagens);
    const dec = await coletar('d', async (id) => (ia ? A.lerDecisao(await perguntar(A.pedidoDecisao(v, jogo.memorias, msgs, id)), jogo.memorias[id]) : A.automaticoDecisao(v, id)), 'Decisão');

    if (ia) for (const id of IDS) if (!consultar.includes(id)) dec[id] = rotina(v, jogo.memorias[id], id);
    const entradas = { propostas: c.propostas, aceites: [...c.aceites], acoes: {}, votos: {}, ...(ia && { ia: true }), ...(nacoes && { nacoes }) };
    for (const id of IDS) {
      const d = dec[id];
      if (!d) continue;
      entradas.acoes[id] = d.acoes;
      if (d.votos && Object.keys(d.votos).length) entradas.votos[id] = d.votos;
      for (const pid of d.aceitar) if (!entradas.aceites.some((a) => a.id === pid) && v.propostas.some((p) => p.id === pid && p.para === id)) entradas.aceites.push({ pais: id, id: pid });
      if (ia && !consultar.includes(id)) continue;
      const foco = d.acoes.find((a) => a.tipo === 'buscar_influencia')?.alvo || jogo.memorias[id].foco;
      if (d.memoria) jogo.memorias[id] = { ...jogo.memorias[id], ...d.memoria }; // o plano do modo híbrido não se perde ao trocar de modo
      Object.assign(jogo.memorias[id], { ultima: d.justificativa, consultado: s.turno, foco });
      if (d.analise) jogo.memorias[id].invasao = d.analise;
    }
    const { estado, recusas } = M.resolverMes(s, entradas);
    jogo.avisos.push(...recusas.map((x) => ({ t: s.turno, texto: `${D.PERFIS[x.pais].nome}: ${x.motivo}.` })));
    jogo.avisos = jogo.avisos.slice(-40);
    jogo.mensagens = jogo.mensagens.concat(c.mensagens).slice(-80);
    if (jogo.semRefazer || jogo.log.length >= 600) { jogo.semRefazer = true; jogo.log = []; } // refazer do zero só nos primeiros 50 anos
    else jogo.log.push(entradas);
    jogo.estado = estado;
    jogo.curso = null;
    await salvar?.();
    return jogo;
  }

  // Outros países atingidos por acontecimentos importantes: uma só chamada para até seis, no máximo a cada 12 meses.
  async function consultarNacoes(jogo, { ia, teto, sinal }) {
    const s = jogo.estado;
    if (!ia || s.turno - (jogo.nacoesEm ?? -12) < 12 || !s.pauta.length || sinal?.aborted || jogo.chamadas >= teto) return null;
    const isos = [...new Map(s.pauta.map((x) => [x.iso, x])).values()].sort((a, b) => s.nac[b.iso].pib - s.nac[a.iso].pib).slice(0, 6);
    jogo.chamadas++; jogo.nacoesEm = s.turno;
    try { return A.lerNacoes(await ia(A.pedidoNacoes(s, isos)), isos); } catch (e) { if (e?.code === 'invalid_json' || e?.code === 'refused' || e?.code === 'empty_completion') return null; throw e; }
  }

  // Acontecimentos que justificam parar um avanço longo.
  function interrupcao(s, desde, sensibilidade) {
    if (sensibilidade === 'nenhuma') return null;
    const e = s.eventos.find((x) => x.t >= desde && (['guerra', 'vitoria'].includes(x.tipo) || (x.tipo === 'nuclear' && /militar/.test(x.texto)) || (x.pais && x.tipo === 'crise') || (x.pais && x.tipo === 'politica' && /assume/.test(x.texto))
      || x.acao === 'romper_relacoes' || (x.pais && x.tipo === 'projeto' && /cancelado/.test(x.texto)) || (sensibilidade === 'alta' && ['crise', 'nuclear', 'onu', 'ameaca'].includes(x.tipo))));
    return e ? e.texto : null;
  }

  // Retrato para comparar antes e depois de um avanço.
  function retrato(s) {
    return { t: s.turno, paises: Object.fromEntries(IDS.map((id) => { const p = s.paises[id]; return [id, { pib: p.pib, cresc: p.cresc, inflacao: p.inflacao, estab: p.estabilidade, tec: p.tec, infl: W.influencia(s, id).total }]; })),
      regioes: Object.fromEntries(Object.keys(D.REGIOES).map((r) => [r, W.placarRegiao(s, r).slice(0, 3)])), influencia: Object.fromEntries(W.ATORES.map((a) => [a, W.influencia(s, a).total])), cron: s.cronica.length };
  }
  const PESO = { vitoria: 10, guerra: 9, nuclear: 8, onu: 5, crise: 6, politica: 5, acordo: 4, projeto: 3, ameaca: 4, blefe: 3, efeito: 1, acao: 1 };
  // Relatório curto: só o que mudou a história. Em períodos longos, separado em fases.
  function relatorio(s, antes) {
    const depois = retrato(s), novos = s.cronica.filter((e) => e[0] >= antes.t), meses = depois.t - antes.t;
    const peso = (e) => (PESO[e[1]] || 0) + (e[2] ? 2 : 0) + (/concluído|assume|passa a ter|rompe|APROVA|cinco grandes/.test(e[3]) ? 3 : 0);
    const principais = (lista, n) => lista.map((e, i) => [peso(e), i, e]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).sort((a, b) => a[1] - b[1]).map((x) => x[2]);
    const fases = meses >= 60 ? Array.from({ length: Math.ceil(meses / 60) }, (_, i) => { const a = antes.t + i * 60, b = Math.min(depois.t, a + 60); return { de: a, ate: b, fatos: principais(novos.filter((e) => e[0] >= a && e[0] < b), 6) }; }) : [{ de: antes.t, ate: depois.t, fatos: principais(novos, 12) }];
    const contar = (f) => novos.filter(f);
    return { de: antes.t, ate: depois.t, fases,
      indicadores: IDS.map((id) => ({ id, antes: antes.paises[id], depois: depois.paises[id] })),
      influencia: W.ATORES.map((a) => [a, depois.influencia[a] - antes.influencia[a]]).sort((a, b) => b[1] - a[1]),
      regioes: Object.keys(D.REGIOES).map((r) => ({ r, antes: antes.regioes[r][0], depois: depois.regioes[r][0] })),
      concluidos: contar((e) => e[1] === 'projeto' && /concluído/.test(e[3])).length, problemas: contar((e) => e[1] === 'projeto' && /cancelado|falha|atraso|paralisado/.test(e[3])).length,
      tratados: contar((e) => e[1] === 'acordo' && !/rompe|encerra|Venceu/.test(e[3])).length, rompidos: contar((e) => e[1] === 'acordo' && /rompe|encerra/.test(e[3])).length,
      crises: contar((e) => e[1] === 'crise').length, organizacoes: contar((e) => /^Nasce a organização/.test(e[3])).map((e) => e[3].replace('Nasce a organização ', '').split(':')[0]), espaco: contar((e) => e[1] === 'espaco' && /alcança|primeira vez/.test(e[3])).map((e) => e[3]).slice(0, 8), multilaterais: contar((e) => /entra em vigor com/.test(e[3])).length, governos: contar((e) => e[1] === 'politica' && /assume/.test(e[3])).length };
  }

  // Modo híbrido: consulta só quem tem motivo (plano novo ou revisado) e executa os planos dos cinco.
  async function avancarHibrido(jogo, op) {
    const { ia, teto, intervalo = 24, sinal, salvar, progresso, nacoes } = op, G_ = G.Planos;
    const s = jogo.estado, c = jogo.curso || (jogo.curso = novoCurso());
    c.planos ||= {};
    let motivos = IDS.map((id) => [id, G_.motivo(jogo, id, intervalo)]).filter((x) => x[1] && !(x[0] in c.planos));
    // já que vai esperar a IA, aproveita para revisar quem estava perto da revisão periódica
    if (motivos.length) motivos = motivos.concat(IDS.filter((id) => !(id in c.planos) && !motivos.some((m) => m[0] === id) && s.turno - (jogo.memorias[id].consultado ?? 0) >= intervalo - 3).map((id) => [id, 'revisão estratégica periódica']));
    if (motivos.length && jogo.chamadas >= teto) { jogo.semIA = 'O teto de chamadas foi atingido: os governos seguem os planos que já têm.'; motivos = []; }
    // 1) todos os pedidos saem da mesma foto do mundo, cada um só com o contexto e a memória do próprio governo
    const pedidos = motivos.map(([id, razao]) => ({ id, razao, texto: G_.pedido(s, jogo.memorias, jogo.mensagens, id, razao) }));
    // 2) chamadas em paralelo; as respostas só são guardadas (se cair no meio, não se paga de novo)
    c.respostas ||= {};
    await emDupla(pedidos, async ({ id, razao, texto }) => {
      if (sinal?.aborted) throw { code: 'cancelled' };
      progresso?.(`Plano de ${D.PERFIS[id].nome}: ${razao}`);
      jogo.chamadas++;
      try {
        const r = await ia(texto);
        if (!r || !Array.isArray(r.iniciativas)) throw { code: 'invalid_json' };
        c.planos[id] = { razao, r };
        jogo.semIA = null;
      } catch (e) {
        // limite de uso ou permissão: parar em vez de insistir
        if (!['invalid_json', 'refused', 'empty_completion'].includes(e?.code) || !jogo.memorias[id].plano) throw e;
        jogo.memorias[id].consultado = s.turno; // tenta de novo depois; o plano anterior continua valendo
        jogo.semIA = 'Uma consulta falhou; o plano anterior continua em execução.';
        jogo.avisos.push({ t: s.turno, texto: `${D.PERFIS[id].nome} não revisou o plano (${e.code}).` });
      }
      await salvar?.();
    }, 5);
    // 3) com todas as respostas em mãos, instala em ordem fixa: a ordem de chegada não muda nada
    const agoraDe = {};
    for (const id of IDS) if (c.planos[id]) agoraDe[id] = G_.instalar(s, jogo.memorias, id, c.planos[id].r, c.planos[id].razao);
    const entradas = { propostas: [], aceites: [], acoes: {}, votos: {}, ia: true, ...(nacoes && { nacoes }) };
    const mensagens = [];
    for (const id of IDS) {
      const agora = agoraDe[id], d = G_.executar(s, jogo.memorias[id], id);
      entradas.acoes[id] = d.acoes;
      entradas.propostas.push(...(agora?.propostas || []));
      mensagens.push(...(agora?.mensagens || []).map((m) => ({ ...m, t: s.turno })));
      for (const pid of new Set([...d.aceitar, ...(agora?.aceitar || [])])) if (s.propostas.some((p) => p.id === pid && p.para === id)) entradas.aceites.push({ pais: id, id: pid });
      const votos = { ...d.votos, ...(agora?.votos || {}) };
      if (Object.keys(votos).length) entradas.votos[id] = votos;
    }
    const { estado, recusas } = M.resolverMes(s, entradas);
    for (const x of recusas) if (x.acao) G_.falhou(jogo.memorias[x.pais], x.acao, x.motivo);
    jogo.avisos.push(...recusas.map((x) => ({ t: s.turno, texto: `${D.PERFIS[x.pais].nome}: ${x.motivo}.` })));
    jogo.avisos = jogo.avisos.slice(-40);
    jogo.mensagens = jogo.mensagens.concat(mensagens).slice(-80);
    if (jogo.semRefazer || jogo.log.length >= 600) { jogo.semRefazer = true; jogo.log = []; }
    else jogo.log.push(entradas);
    jogo.estado = estado;
    jogo.curso = null;
    if (motivos.length) await salvar?.(); // gravar a cada mês sem novidade só atrasaria
    return jogo;
  }

  // Avança vários meses. Os processos contínuos são calculados pelo motor mês a mês; a IA só entra quando há motivo.
  async function avancarPeriodo(jogo, meses, op) {
    const { ia, hibrido, sensibilidade = 'grave', intervalo = 12, progresso, sinal, salvar } = op;
    const antes = retrato(jogo.estado), inicio = jogo.chamadas;
    let parou = null, feitos = 0;
    for (; feitos < meses && !sinal?.aborted; feitos++) {
      const motivos = ia && !hibrido ? IDS.map((id) => [id, motivoConsulta(jogo, id, intervalo)]).filter((x) => x[1]) : [];
      const t = jogo.estado.turno;
      progresso?.(`${feitos + 1} de ${meses} meses`);
      const nacoes = await consultarNacoes(jogo, op);
      if (ia && hibrido) await avancarHibrido(jogo, { ...op, nacoes });
      else await avancar(jogo, { ...op, salvar: ia ? salvar : null, progresso: null, quem: motivos.map((x) => x[0]), nacoes });
      if (feitos + 1 < meses) parou = interrupcao(jogo.estado, t, sensibilidade);
      if (parou) { feitos++; break; }
      if ((!ia || hibrido) && feitos % 6 === 5) await new Promise((r) => setTimeout(r));
    }
    await salvar?.();
    return { feitos, parou, chamadas: jogo.chamadas - inicio, relatorio: relatorio(jogo.estado, antes) };
  }

  function refazer(jogo) {
    let s = M.novoEstado(jogo.estado.semente);
    for (const e of jogo.log) s = M.resolverMes(s, e).estado;
    return s;
  }

  G.Jogo = { novaPartida, avancar, avancarHibrido, avancarPeriodo, motivoConsulta, relatorio, retrato, refazer };
})(globalThis);
