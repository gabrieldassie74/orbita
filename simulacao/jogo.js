// Orquestrador: calendário e ordem das chamadas. Não decide resultados.
(function (G) {
  const D = G.Dados, M = G.Motor, A = G.Agentes, IDS = D.IDS;

  const novaPartida = (semente) => ({ estado: M.novoEstado(semente), memorias: A.memoriaInicial(), mensagens: [], log: [], chamadas: 0, curso: null, avisos: [] });
  const novoCurso = () => ({ rodada: 0, respostas: {}, propostas: [], aceites: [], mensagens: [] });

  async function emDupla(itens, fn) { // no máximo duas chamadas ao mesmo tempo
    const fila = [...itens];
    let erro = null;
    const um = async () => { while (fila.length && !erro) { try { await fn(fila.shift()); } catch (e) { erro = e; } } };
    await Promise.all([um(), um()]);
    if (erro) throw erro;
  }

  // Mês sem consulta: os governos só mantêm a disputa de influência da última decisão. Votações esperam a próxima consulta.
  async function manterRumo(jogo, salvar) {
    const ultimo = jogo.log[jogo.log.length - 1]?.acoes || {};
    const entradas = { acoes: Object.fromEntries(IDS.map((id) => [id, (ultimo[id] || []).filter((a) => a.tipo === 'buscar_influencia')])), semVoto: true };
    jogo.estado = M.resolverMes(jogo.estado, entradas).estado;
    jogo.log.push(entradas);
    await salvar?.();
    return jogo;
  }

  // Avança um mês. Cada resposta recebida é guardada; se cair no meio, continua sem pagar de novo.
  async function avancar(jogo, { ia, rodadas, teto, salvar, progresso, sinal }) {
    const c = jogo.curso || (jogo.curso = novoCurso());
    const s = jogo.estado;
    // fotografia: propostas feitas neste mês só entram no estado mostrado aos agentes na rodada seguinte
    const visao = () => { const v = JSON.parse(JSON.stringify(s)); M.proporAcordos(v, c.propostas); v.propostas = v.propostas.filter((p) => !c.aceites.some((a) => a.id === p.id)); return v; };
    const perguntar = async (texto) => {
      if (sinal?.aborted) throw { code: 'cancelled' };
      if (jogo.chamadas >= teto) throw { code: 'teto' };
      jogo.chamadas++;
      return ia(texto);
    };
    const coletar = async (chave, fazer, rotulo) => {
      const r = (c.respostas[chave] ||= {});
      await emDupla(IDS.filter((id) => !(id in r)), async (id) => {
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

    const total = ia ? rodadas : Math.min(rodadas, 1) || 1;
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

    const entradas = { propostas: c.propostas, aceites: [...c.aceites], acoes: {}, votos: {} };
    for (const id of IDS) {
      const d = dec[id];
      if (!d) continue;
      entradas.acoes[id] = d.acoes;
      if (d.votos && Object.keys(d.votos).length) entradas.votos[id] = d.votos;
      for (const pid of d.aceitar) if (!entradas.aceites.some((a) => a.id === pid) && v.propostas.some((p) => p.id === pid && p.para === id)) entradas.aceites.push({ pais: id, id: pid });
      if (d.memoria) jogo.memorias[id] = d.memoria;
      jogo.memorias[id].ultima = d.justificativa;
      if (d.analise) jogo.memorias[id].invasao = d.analise;
    }
    const { estado, recusas } = M.resolverMes(s, entradas);
    jogo.avisos.push(...recusas.map((x) => ({ t: s.turno, texto: `${D.PERFIS[x.pais].nome}: ${x.motivo}.` })));
    jogo.avisos = jogo.avisos.slice(-40);
    jogo.mensagens = jogo.mensagens.concat(c.mensagens).slice(-80);
    jogo.log.push(entradas);
    jogo.estado = estado;
    jogo.curso = null;
    await salvar?.();
    return jogo;
  }

  function refazer(jogo) {
    let s = M.novoEstado(jogo.estado.semente);
    for (const e of jogo.log) s = M.resolverMes(s, e).estado;
    return s;
  }

  G.Jogo = { novaPartida, avancar, manterRumo, refazer };
})(globalThis);
