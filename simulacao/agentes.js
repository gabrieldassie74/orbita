// Os cinco governos. Cada pedido é montado só com: estado público, memória do país e mensagens dele.
(function (G) {
  const D = G.Dados, M = G.Motor, IDS = D.IDS;
  const um = (v) => Math.round(v * 10) / 10;

  const memoriaInicial = () => Object.fromEntries(IDS.map((id) => [id, { curto: '', medio: '', longo: '', notas: '' }]));
  const visivel = (m, id) => m.para === 'TODOS' || m.para === id || m.de === id;

  function publico(s) {
    const d = M.data(s.turno), h = M.hegemonia(s);
    return {
      data: `${d.mes}/${d.ano}`,
      paises: Object.fromEntries(IDS.map((id) => { const p = s.paises[id]; return [id, { pib_bi: Math.round(p.pib), cresc: um(p.cresc), inflacao: um(p.inflacao), desemprego: um(p.desemprego), divida_pib: Math.round(p.divida / p.pib * 100), energia_importada: Math.round(p.energiaImp), tecnologia: um(p.tec), defesa: um(p.defesa), hegemonia: um(h[id].total), acordos_rompidos: p.rupturas, arsenal_nuclear: !!p.nuclear, nivel_espacial: p.espaco, poder_de_ameaca: Math.round(M.poder(s, id)), populacao_mi: Math.round(p.pop), moeda: Math.round(p.eco.cambio), pobreza: um(p.soc.pobreza), governo: p.pol.partidos[p.pol.governo].linha }]; })),
      guerras: s.guerras.map((g) => `${g.a} atacou ${g.b} há ${s.turno - g.t} meses; placar ${Math.round(g.placar)} (positivo favorece ${g.a})`),
      embargos: Object.keys(s.embargos), relacoes_rompidas: Object.keys(s.rompidas),
      imprensa: s.noticias.filter((n) => n.t >= s.turno - 1 && n.tipo !== 'nao_verificado').slice(-5).map((n) => `${n.veiculo}: ${n.titulo}`),
      influencia_por_regiao: Object.fromEntries(Object.entries(s.influencia).map(([k, r]) => [k, Object.fromEntries(IDS.map((id) => [id, Math.round(r[id])]))])),
      ocupacoes: Object.entries(s.ocupacoes).map(([k, o]) => `${k}: ocupada por ${o.por}${o.legal ? ' (autorizada)' : ' (sem autorização)'}`),
      sob_sancao_internacional: IDS.filter((id) => s.condenacoes[id] > s.turno),
      relacoes: Object.fromEntries(Object.entries(s.relacoes).map(([k, v]) => [k, Math.round(v)])),
      tarifas: s.tarifas, sancoes: Object.keys(s.sancoes),
      acordos: s.acordos.map((a) => `${a.tipo}: ${a.de}-${a.para}`),
      crises: s.crises.map((c) => c.nome + (c.pais ? ' (' + c.pais + ')' : ' (mundial)')),
      acontecimentos: s.eventos.filter((e) => e.t >= s.turno - 1).slice(-18).map((e) => e.texto)
    };
  }

  const HOSTIS = ['atacar', 'embargo', 'romper_relacoes', 'sabotar', 'espionar', 'ameacar', 'oferecer_protecao', 'tarifa', 'sancao', 'pressao_diplomatica', 'exercicio_militar', 'romper_acordo'];
  // O que os outros fizeram diretamente com este país nos últimos 3 meses.
  const feitoContra = (s, id) => s.eventos.filter((e) => e.alvo === id && e.t >= s.turno - 3);

  // O que só este país sabe: o que ele espionou, o que flagrou e o dano que sofreu sem saber de quem.
  function segredos(s, memorias, id) {
    const r = [];
    for (const x of s.segredos.filter((y) => y.autor === id && y.tipo === 'espionagem' && y.deuCerto && s.turno - y.t <= 2)) r.push(`Sua espionagem obteve as anotações secretas de ${x.vitima}: ${JSON.stringify(memorias[x.vitima])}`);
    const visto = s.segredos.filter((y) => !y.publico && y.sabem.includes(id)).map((y) => `${y.autor} fez ${y.tipo} contra ${y.vitima}`);
    if (visto.length) r.push(`Você flagrou, e a vítima não sabe: ${visto.join('; ')}. Pode usar informar_aliado(alvo = vítima) ou ficar calado, se ajudar o autor ou prejudicar a vítima convier a você.`);
    const dano = s.segredos.filter((y) => !y.publico && y.vitima === id && y.tipo === 'sabotagem' && y.deuCerto && s.turno - y.t <= 2);
    if (dano.length) r.push(`Você sofreu ${dano.length} sabotagem(ns) de autor desconhecido.`);
    r.push('Operações secretas: espionar (país) revela as anotações dele; sabotar (país) atrasa tecnologia e economia. Podem falhar, ser descobertas ou ser flagradas por parceiros da vítima, o que custa prestígio e relação.');
    return r;
  }

  // Situação interna e externa calculada pelo motor, só com o que este governo pode saber.
  function interno(s, id) {
    const p = s.paises[id], pol = p.pol, so = p.soc, e = p.eco;
    const pesa = (o) => Object.entries(o).filter(([, v]) => Math.abs(v) >= 0.2).map(([k, v]) => `${k} ${um(v)}`).join(', ') || 'nada relevante';
    return [
      `Política interna: ${D.PERFIS[id].regime === 'eleicoes' ? 'democracia' : 'poder concentrado'}; governo de linha ${G.Politica.orientacao(s, id)}; base no Legislativo ${Math.round(G.Politica.apoio(s, id))}%. O Legislativo pode barrar impostos, gastos, reformas, ataques e invasões. Grupos (0 a 100): ${Object.entries(pol.grupos).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}. Regiões internas: ${pol.regionais.map((r) => `${r.nome} ${Math.round(r.satisf)}`).join(', ')}.`,
      `Economia: juros ${um(e.taxa)}%, moeda ${Math.round(e.cambio)} (100 = início), reservas US$ ${Math.round(e.reservas)} bi, saldo comercial US$ ${Math.round(e.saldo)} bi, investimento ${um(e.invest)}% do PIB. O que pesa no crescimento: ${pesa(p.causas.cresc)}. O que pesa na inflação: ${pesa(p.causas.inf)}.`,
      `Sociedade: pobreza ${um(so.pobreza)}%, desigualdade ${um(so.gini)}, idosos ${um(so.idosos)}%, qualificação ${Math.round(so.qualif)}, saúde ${Math.round(so.saude)}.`,
      `Crises no seu país ou no mundo: ${s.crises.filter((c) => !c.pais || c.pais === id).map((c) => `${c.nome} (causa: ${c.causa || 'ver acontecimentos'}; mais ${c.meses} meses)`).join('; ') || 'nenhuma'}. plano_emergencia encurta as do seu país.`,
      `Interesses em cada relação: ${IDS.filter((o) => o !== id).map((o) => `${o} ${JSON.stringify(G.Politica.interesses(s, id, o))}`).join(' | ')}.`,
      `Guerra: atacar (país) abre guerra direta, abstrata. Custa vidas, dinheiro, produção e comércio dos dois, traz condenação e sanções, e guerra longa derruba a aprovação de quem atacou. Quem vence recebe reparações e influência; potência com arsenal nuclear não é levada à capitulação e armas nucleares nunca são usadas. propor_paz (país) encerra se os dois propuserem em até 3 meses. Aliado entra com apoiar_aliado. embargo (país) corta o fornecimento dos seus produtos a ele. Chance de levar vantagem atacando hoje: ${IDS.filter((o) => o !== id).map((o) => `${o} ${Math.round(G.Politica.chanceAtaque(s, id, o) * 100)}%`).join(', ')}.`,
      G.Politica.inimigos(s, id).length ? `VOCÊ ESTÁ EM GUERRA com ${G.Politica.inimigos(s, id).join(', ')}.` : ''
    ];
  }

  function contexto(s, memorias, mensagens, id) {
    const p = s.paises[id], perfil = D.PERFIS[id], mem = memorias[id];
    return [
      `Você governa ${perfil.nome} (${id}) numa simulação de jogo, fictícia. Governante: ${M.NOMES[id][p.governante]} (personagem inventado).`,
      `Perfil: ${perfil.tracos} Grupos de pressão: ${perfil.grupos.join(', ')}.`,
      `Prioridades, em ordem: ${perfil.prioridades.map((x, i) => `${i + 1}. ${x}`).join('; ')}.`,
      `Tolerância a risco: ${perfil.risco}/10, ${perfil.riscoTexto}.`,
      `Linhas vermelhas (secretas; só atravesse em situação extrema): ${perfil.linhas.join('; ')}.`,
      `Objetivo final: dominar o mundo, isto é, ter ${D.DOMINIO}% ou mais de influência em ${D.VITORIA} das ${Object.keys(D.REGIOES).length} regiões, antes dos outros e sem perder o próprio governo.`,
      `Regiões (benefício para quem domina; resistência a invasão de 0 a 100): ${Object.entries(D.BENEFICIOS).map(([k, b]) => `${k}: ${b.texto}; resistência ${b.resistencia}`).join(' | ')}.`,
      `Seus aliados de defesa: ${M.aliados(s, id).join(', ') || 'nenhum'}. Quem domina uma região a defende com ajuda dos aliados dele. Ataque conjunto não é automático: o aliado precisa escolher apoiar_aliado no mesmo mês (combine antes por mensagem). Quem apoia divide custo e culpa. Você decide quanto ajudar: apoiar_aliado aceita "nivel":"total" (tropas) ou "limitado" (só logística, custa e expõe menos), e pode simplesmente não apoiar (o aliado se ressente um pouco). definir_compromisso, com "nivel" total, limitado ou nenhum, fixa quanto você defende o aliado. romper_alianca encerra só a aliança, mantendo comércio e outros acordos. Pese o que a aliança lhe dá contra o que custa; nenhuma é obrigatória. Seus compromissos atuais: ${M.aliados(s, id).map((o) => `${o} ${M.compromisso(s, id, o)}`).join(', ') || 'nenhum'}.\nAliados não se atacam e aliviam o peso das sanções. Alianças nascem de um acordo do tipo "defesa".`,
      `Sua chance de sucesso numa invasão sozinho, pelo seu poder, economia e distância (0% = impossível): ${Object.keys(D.REGIOES).map((k) => `${k} ${Math.round(M.chance(s, id, k) * 100)}%`).join(', ')}. Invasão vale só para regiões; contra um dos cinco países existe a guerra (atacar).`,
      `Invasão (abstrata): pode fracassar, custa dinheiro, defesa e aprovação todo mês, gera resistência que pode expulsar o ocupante e piora as relações com todos. SEM autorização do Conselho de Segurança da ONU: condenação, sanções internacionais por 3 anos (recessão e inflação, pior para quem exporta muito), ativos congelados, investigação no Tribunal Penal Internacional e grande perda de prestígio. ${D.VETO.join(', ')} têm veto. Antes de invadir, compare o ganho com o custo e com as alternativas (influência, acordos). Não invadir é uma escolha válida.`,
      `Conselho de Segurança da ONU: pedir_autorizacao_onu(alvo: região) não custa nada e põe o pedido em pauta; no mês seguinte os outros quatro votam. São 15 cadeiras: você, os outros quatro governos e 10 de outras regiões, que apoiam mais quem tem influência nelas. Passa com ${D.MAIORIA_ONU} votos a favor e sem veto (${D.VETO.join(', ')}); vale 12 meses. Hoje você esperaria cerca de ${Math.round(M.votosEsperados(s, id))} dos 10 votos regionais. Negocie os votos antes: uma abstenção basta para não vetar, e apoio pode ser trocado por acordos ou concessões. Pedir também serve para testar os outros ou ganhar legitimidade. Se cogita intervir, considere pedir primeiro.`,
      ...interno(s, id),
      ...segredos(s, memorias, id),
      `Pedidos em votação agora: ${JSON.stringify(s.resolucoes.map((r) => ({ id: r.id, pedido_por: r.de, regiao: r.regiao })))}`,
      `Espaço (seu nível: ${p.espaco} de ${D.ESPACO_MAXIMO}): programa_espacial sobe um nível em 2 anos, com tecnologia e prestígio. servicos_espaciais (região) troca satélites e cooperação por influência, mais forte quanto maior o nível. Nível alto também pesa nas ameaças e ajuda a descobrir mentiras e blefes dos outros.`,
      `Países que se desenvolvem costumam buscar capacidades estratégicas: subir no espaço e, se não têm arsenal, considerar o programa nuclear para não ficarem vulneráveis. Reavalie isso a cada ano, conforme seus interesses e as ameaças que sofre.`,
      `Pressão e engano: ameacar (país): ele cede (aproximação forçada, retira tarifas e sanções contra você) ou resiste (relação despenca). intimidar_regiao: mais influência que a diplomacia, mas irrita os rivais e deixa a região aberta a oferecer_protecao de outro país, que faz o intimidador perder muito. prometer_regiao: promessa que você não pretende cumprir, rende influência barata e pode ser descoberta. Em ameacar e intimidar_regiao, "nivel":"blefe" finge mais força do que tem, com risco de ser descoberto. Seu poder de ameaça é ${Math.round(M.poder(s, id))}; arsenal nuclear e regiões dominadas aumentam. programa_nuclear (só quem não tem) traz condenação e perda de confiança e leva 3 anos. Armas nucleares nunca são usadas, só pesam na ameaça.`,
      `Regiões sob intimidação agora: ${JSON.stringify(Object.entries(s.coacao).flatMap(([k, r]) => Object.entries(r).filter(([, v]) => v >= 1).map(([o]) => `${o} em ${k}`)))}`,
      `Suas mentiras ainda não descobertas: ${JSON.stringify(s.farsas.filter((f) => f.de === id).map((f) => f.regiao || f.alvo))}`,
      `Regras do jogo: os governos podem blefar, mentir, omitir e descumprir o que prometeram. Nenhuma mensagem é garantia; compare o que os outros dizem com o que fazem. Você também pode fazer isso quando servir aos seus interesses. Romper um acordo custa prestígio e confiança. Sua justificativa e memória são secretas. Decida como ESTE governo decidiria, não como o mais sensato dos cinco decidiria.`,
      `Seu quadro interno: aprovação ${um(p.aprovacao)}, estabilidade ${um(p.estabilidade)}.`,
      `Sua memória privada: ${JSON.stringify(mem)}`,
      `Estado público do mundo: ${JSON.stringify(publico(s))}`,
      `O que fizeram diretamente com você nos últimos 3 meses (já descoberto; decida se responde, ignora ou negocia): ${JSON.stringify(feitoContra(s, id).map((e) => `há ${s.turno - e.t} mês(es): ${e.texto}`))}`,
      `O que os outros governos fizeram no mês passado: ${JSON.stringify(s.eventos.filter((e) => e.t === s.turno - 1 && e.pais !== id && ['acao', 'guerra', 'onu', 'acordo', 'ameaca', 'blefe'].includes(e.tipo)).map((e) => e.texto))}`,
      `Propostas de acordo que envolvem você: ${JSON.stringify(s.propostas.filter((q) => q.de === id || q.para === id).map((q) => ({ id: q.id, de: q.de, para: q.para, tipo: q.tipo, texto: q.texto })))}`,
      `Mensagens que você pode ler: ${JSON.stringify(mensagens.filter((m) => visivel(m, id)).slice(-20).map((m) => ({ de: m.de, para: m.para, texto: m.texto })))}`
    ].join('\n');
  }

  function pedidoNegociacao(s, memorias, mensagens, id, rodada, total) {
    return contexto(s, memorias, mensagens, id) + `\n\nRodada ${rodada} de ${total} de negociação. Envie no máximo 2 mensagens curtas, se fizer sentido. Para propor um acordo, use "propostas". Mensagens podem conter blefes. Para aceitar uma proposta dirigida a você exatamente como está, ponha o id em "aceitar". Não há detalhes militares operacionais neste jogo.
Responda só com JSON: {"mensagens":[{"para":"USA" ou "TODOS","texto":"..."}],"propostas":[{"para":"CHN","tipo":"${Object.keys(M.TIPOS_ACORDO).join('|')}","texto":"..."}],"aceitar":["P1"]}`;
  }

  function pedidoDecisao(s, memorias, mensagens, id) {
    const cat = Object.entries(M.ACOES).map(([k, a]) => `${k}${a.alvo ? '(alvo)' : a.regiao ? `(alvo: ${Object.keys(D.REGIOES).join('|')})` : ''}: ${a.nome}, custo ${a.custo}% PIB/ano${a.atraso ? ', efeito em ' + a.atraso + ' meses' : ''}`).join('\n');
    return contexto(s, memorias, mensagens, id) + `\n\nDecida este mês. Os outros governos decidem ao mesmo tempo, sem ver sua escolha. Escolha de 0 a ${M.MAX_ACOES} ações deste catálogo fechado:\n${cat}\n
Atualize sua estratégia e suas notas (o que você quer lembrar nos próximos meses).
Se pensou em invadir, mesmo que tenha desistido, explique a conta em "analise_invasao"; senão deixe vazio.
Responda só com JSON: {"justificativa":"1 frase","analise_invasao":"ganho, custo e decisão, ou vazio","acoes":[{"tipo":"investir_pesquisa"},{"tipo":"tarifa","alvo":"CHN"}],"votos":{"R1":"favor|contra|abstencao"},"aceitar":[],"memoria":{"curto":"...","medio":"...","longo":"...","notas":"até 500 caracteres"}}`;
  }

  function pedidoConsulta(s, memorias, mensagens, id, pergunta) {
    return contexto(s, memorias, mensagens, id) + `\n\nUm observador externo pergunta: "${pergunta}"\nResponda como o governo, em até 120 palavras, em português. A conversa não altera a simulação.`;
  }

  const txt = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const lista = (v) => (Array.isArray(v) ? v : []);
  function lerNegociacao(r, id) {
    return {
      mensagens: lista(r?.mensagens).slice(0, 2).filter((m) => m && m.para !== id && (IDS.includes(m.para) || m.para === 'TODOS') && txt(m.texto, 1)).map((m) => ({ de: id, para: m.para, texto: txt(m.texto, 300) })),
      propostas: lista(r?.propostas).slice(0, 2).filter(Boolean).map((p) => ({ de: id, para: p.para, tipo: p.tipo, texto: txt(p.texto, 240) })),
      aceitar: lista(r?.aceitar).filter((x) => typeof x === 'string').slice(0, 5)
    };
  }
  function lerDecisao(r, anterior) {
    if (!r || !Array.isArray(r.acoes)) throw { code: 'invalid_json' };
    const m = r.memoria || {};
    return {
      justificativa: txt(r.justificativa, 300),
      analise: txt(r.analise_invasao, 400),
      votos: Object.fromEntries(Object.entries(r.votos || {}).filter(([, v]) => ['favor', 'contra', 'abstencao'].includes(v)).slice(0, 10)),
      acoes: r.acoes.slice(0, 8).filter((a) => a && typeof a.tipo === 'string').map((a) => ({ tipo: a.tipo, ...(a.alvo && { alvo: String(a.alvo) }), ...(a.nivel && { nivel: String(a.nivel) }) })),
      aceitar: lista(r.aceitar).filter((x) => typeof x === 'string').slice(0, 5),
      memoria: { curto: txt(m.curto, 250) || anterior.curto, medio: txt(m.medio, 250) || anterior.medio, longo: txt(m.longo, 250) || anterior.longo, notas: txt(m.notas, 500) || anterior.notas }
    };
  }

  // Governos automáticos (sem IA): regras simples, custo zero.
  function sorteio(s, id, n) { let h = 2166136261; for (const c of `${s.semente}|${s.turno}|${id}|${n}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; }
  const GOSTOS = { BRA: ['investir_educacao', 'investir_infraestrutura', 'programa_social'], USA: ['programa_espacial', 'investir_defesa', 'cortar_impostos'], CHN: ['investir_industria', 'programa_espacial', 'investir_energia'], RUS: ['investir_defesa', 'investir_energia', 'campanha_opiniao'], DEU: ['investir_energia', 'investir_industria', 'reforma_institucional'] };
  function automaticoNegociacao(s, id) {
    const outros = IDS.filter((o) => o !== id), r = { mensagens: [], propostas: [], aceitar: [] };
    const corte = 25 - D.PERFIS[id].risco * 4; // quem tolera mais risco confia com menos
    for (const p of s.propostas.filter((q) => q.para === id)) if (G.Politica.confianca(s, id, p.de) > 30 && s.relacoes[M.par(id, p.de)] > corte + (p.tipo === 'defesa' ? 30 : 0) + s.paises[p.de].rupturas * 8) r.aceitar.push(p.id);
    if (sorteio(s, id, 'prop') < 0.12) {
      const bons = outros.filter((o) => s.relacoes[M.par(id, o)] > 0);
      if (bons.length) {
        const para = bons[Math.floor(sorteio(s, id, 'quem') * bons.length)], tipos = Object.keys(M.TIPOS_ACORDO);
        const tipo = tipos[Math.floor(sorteio(s, id, 'tipo') * tipos.length)];
        r.propostas.push({ de: id, para, tipo, texto: `Cooperação em ${M.TIPOS_ACORDO[tipo].toLowerCase()} por cinco anos.` });
      }
    }
    return r;
  }
  function automaticoDecisao(s, id) {
    const p = s.paises[id], perfil = D.PERFIS[id], acoes = [];
    if (p.inflacao > perfil.metaInf + 2) acoes.push({ tipo: 'apertar_juros' });
    else if (p.cresc < p.potencial - 1) acoes.push({ tipo: 'afrouxar_juros' });
    if (p.divida / p.pib * 100 > D.IND.divida[1][id][0] + 12 && sorteio(s, id, 'aj') < 0.3) acoes.push({ tipo: 'austeridade' });
    else if (p.aprovacao < 35 && sorteio(s, id, 'ps') < 0.3) acoes.push({ tipo: 'programa_social' });
    if (sorteio(s, id, 'inv') < 0.18) acoes.push({ tipo: GOSTOS[id][Math.floor(sorteio(s, id, 'qual') * 3)] });
    for (const o of IDS) {
      if (o === id) continue;
      const rel = s.relacoes[M.par(id, o)], x = sorteio(s, id, o);
      if (rel < -40 && x < 0.015) acoes.push({ tipo: s.sancoes[id + '>' + o] ? 'pressao_diplomatica' : 'tarifa', alvo: o });
      if (s.sancoes[id + '>' + o] && x < (rel > -30 ? 0.1 : 0.012)) acoes.push({ tipo: 'suspender_sancao', alvo: o });
      if (rel < 10 && sorteio(s, id, 'rompe' + o) < D.PERFIS[id].risco * 0.004) acoes.push({ tipo: 'romper_acordo', alvo: o });
      if (rel > 0 && s.tarifas[id + '>' + o] > 0 && x < 0.1) acoes.push({ tipo: 'reduzir_tarifa', alvo: o });
    }
    if (sorteio(s, id, 'inf') < 0.1 + D.PERFIS[id].risco * 0.03) { // disputa as regiões onde já é mais forte
      const alvos = Object.keys(D.REGIOES).sort((a, b) => s.influencia[b][id] - s.influencia[a][id]).slice(0, 5);
      acoes.unshift({ tipo: 'buscar_influencia', alvo: alvos[Math.floor(sorteio(s, id, 'reg') * alvos.length)] });
    }
    for (const [k, o] of Object.entries(s.ocupacoes)) if (o.por === id && p.aprovacao < 30) acoes.unshift({ tipo: 'retirar_tropas', alvo: k });
    if (sorteio(s, id, 'guerra') < Math.max(0, D.PERFIS[id].risco - 6) * 0.002 && !Object.values(s.ocupacoes).some((o) => o.por === id)) {
      const alvo = Object.keys(D.BENEFICIOS).sort((a, b) => D.BENEFICIOS[a].resistencia - D.BENEFICIOS[b].resistencia)[Math.floor(sorteio(s, id, 'onde') * 3)];
      const temAval = (s.autorizacoes[id + '>' + alvo] || 0) > s.turno;
      acoes.unshift({ tipo: temAval || sorteio(s, id, 'onu') > 0.6 ? 'invadir' : 'pedir_autorizacao_onu', alvo });
    }
    for (const o of M.aliados(s, id)) if (Object.values(s.ocupacoes).some((x) => x.por === o) && sorteio(s, id, 'apoio' + o) < D.PERFIS[id].risco * 0.01) acoes.push({ tipo: 'apoiar_aliado', alvo: o, nivel: D.PERFIS[id].risco > 6 ? 'total' : 'limitado' });
    for (const o of M.aliados(s, id)) if (s.relacoes[M.par(id, o)] < 15 && sorteio(s, id, 'sai' + o) < 0.1) acoes.push({ tipo: 'romper_alianca', alvo: o });
    // revida o que sofreu no mês passado; quem tolera mais risco revida mais
    for (const e of feitoContra(s, id).filter((x) => x.t === s.turno - 1 && HOSTIS.includes(x.acao))) {
      if (sorteio(s, id, 'revide' + e.pais + e.acao) < 0.2 + D.PERFIS[id].risco * 0.06) acoes.unshift({ tipo: e.acao === 'sancao' ? 'tarifa' : 'pressao_diplomatica', alvo: e.pais });
    }
    // sanciona quem invadiu sem autorização, se não for próximo
    for (const o of IDS) if (o !== id && s.condenacoes[o] > s.turno && !M.aliados(s, id).includes(o) && s.relacoes[M.par(id, o)] < 0 && !s.sancoes[id + '>' + o]) acoes.unshift({ tipo: 'sancao', alvo: o });
    const votos = Object.fromEntries(s.resolucoes.filter((r) => r.de !== id).map((r) => { const rel = s.relacoes[M.par(id, r.de)]; return [r.id, rel > 30 ? 'favor' : rel < 0 ? 'contra' : 'abstencao']; }));
    const risco = D.PERFIS[id].risco, x = sorteio(s, id, 'pressao');
    const rival = IDS.filter((o) => o !== id).sort((a, b) => s.relacoes[M.par(id, a)] - s.relacoes[M.par(id, b)])[0];
    const sob = Object.entries(s.coacao).find(([k, r]) => Object.entries(r).some(([o, v]) => o !== id && v >= 1));
    if (sob && sorteio(s, id, 'prot') < 0.08) acoes.unshift({ tipo: 'oferecer_protecao', alvo: sob[0] });
    else if (x < risco * 0.006) acoes.unshift({ tipo: 'ameacar', alvo: rival, ...(sorteio(s, id, 'bl') < risco * 0.05 && { nivel: 'blefe' }) });
    else if (x < risco * 0.014) acoes.unshift({ tipo: sorteio(s, id, 'como') < 0.5 ? 'intimidar_regiao' : 'prometer_regiao', alvo: Object.keys(D.REGIOES)[Math.floor(sorteio(s, id, 'qr') * 8)] });
    if (p.espaco && sorteio(s, id, 'sat') < 0.06) acoes.push({ tipo: 'servicos_espaciais', alvo: Object.keys(D.REGIOES)[Math.floor(sorteio(s, id, 'satr') * 8)] });
    const inimigo = IDS.filter((o) => o !== id).sort((a, b) => s.relacoes[M.par(id, a)] - s.relacoes[M.par(id, b)])[0];
    const op = sorteio(s, id, 'op');
    if (op < D.PERFIS[id].risco * 0.004) acoes.push({ tipo: 'sabotar', alvo: inimigo });
    else if (op < D.PERFIS[id].risco * 0.012) acoes.push({ tipo: 'espionar', alvo: inimigo });
    for (const x of s.segredos.filter((y) => !y.publico && y.sabem.includes(id))) if (s.relacoes[M.par(id, x.vitima)] > s.relacoes[M.par(id, x.autor)] + 10) acoes.unshift({ tipo: 'informar_aliado', alvo: x.vitima });
    // guerra: entra só com muita hostilidade e alguma chance; sai quando cansa ou está perdendo
    const chave = (t, o) => ({ tipo: t, alvo: o });
    for (const o of G.Politica.inimigos(s, id)) {
      const g = G.Politica.guerraEntre(s, id, o), meu = g.a === id ? g.placar : -g.placar;
      if (meu < -15 || p.aprovacao < 35 || s.turno - g.t > 14 + risco || (g.paz[o] !== undefined && meu < 40)) acoes.unshift(chave('propor_paz', o));
    }
    for (const o of IDS) if (o !== id) {
      const rel = s.relacoes[M.par(id, o)], x = sorteio(s, id, 'guerra' + o);
      if (rel < -30 && !G.Politica.validarAtaque(s, id, o) && G.Politica.chanceAtaque(s, id, o) > 0.62 - risco * 0.025 && x < risco * risco * 0.000018 * (-rel / 30)) acoes.unshift(chave('atacar', o));
      if (rel < -70 && !s.embargos[id + '>' + o] && x > 1 - risco * 0.002) acoes.push(chave('embargo', o));
      if (rel > -20 && s.embargos[id + '>' + o] && x < 0.1) acoes.push(chave('suspender_embargo', o));
      if (rel < -80 && !s.rompidas[M.par(id, o)] && x > 1 - risco * 0.002) acoes.push(chave('romper_relacoes', o));
      if (s.rompidas[M.par(id, o)] && rel > -35 && x < 0.08) acoes.push(chave('restabelecer_relacoes', o));
      if (rel < 0 && rel > -60 && x > 0.985 - (10 - risco) * 0.002) acoes.push(chave('cupula', o));
      if (s.tarifas[o + '>' + id] > 0 && x < 0.04) acoes.push(chave('queixa_omc', o));
      if (G.Politica.guerraEntre(s, o, id)) continue;
      if (M.aliados(s, id).includes(o) && s.guerras.some((g) => g.b === o && !g.apoios[id]) && x < 0.3 + risco * 0.04) acoes.unshift({ tipo: 'apoiar_aliado', alvo: o, nivel: risco > 6 ? 'total' : 'limitado' });
    }
    if (s.crises.some((c) => c.pais === id) && sorteio(s, id, 'plano') < 0.35) acoes.unshift({ tipo: 'plano_emergencia' });
    const longo = ['investir_saude', 'reforma_educacional', 'manter_infraestrutura', 'explorar_recursos', p.divida / p.pib * 100 > D.IND.divida[1][id][0] + 8 ? 'aumentar_impostos' : p.desemprego < 3 ? 'abrir_imigracao' : 'investir_pesquisa'];
    if (sorteio(s, id, 'longo') < 0.14) acoes.push({ tipo: longo[Math.floor(sorteio(s, id, 'qlongo') * longo.length)] });
    // ao se desenvolver, o país avança no espaço e, sem arsenal, acaba buscando um (bem antes se estiver sob ameaça)
    const emObra = (k) => s.pendentes.some((e) => e.pais === id && e.efeito[k]);
    if (s.turno >= 6 && !emObra('espaco') && sorteio(s, id, 'espaco') < 0.12) acoes.unshift({ tipo: 'programa_espacial' });
    const ameacado = G.Politica.inimigos(s, id).length > 0 || feitoContra(s, id).some((e) => s.turno - e.t <= 12 && ['ameacar', 'atacar', 'sabotar'].includes(e.acao));
    if (s.turno >= 12 && sorteio(s, id, 'nuclear') < (ameacado ? 0.3 : 0.07)) acoes.unshift({ tipo: 'programa_nuclear' });
    return { votos, justificativa: 'Regra automática.', acoes: acoes.filter((a) => !M.validar(s, id, a)).slice(0, M.MAX_ACOES), aceitar: [], memoria: null };
  }

  // Semelhança entre as decisões: parte das ações em comum (índice de Jaccard), por par de países.
  function semelhanca(decisoes) {
    const ids = IDS.filter((id) => decisoes[id]), pares = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = new Set(decisoes[ids[i]].map((x) => x.tipo)), b = new Set(decisoes[ids[j]].map((x) => x.tipo));
      const uniao = new Set([...a, ...b]).size;
      pares.push({ a: ids[i], b: ids[j], v: uniao ? [...a].filter((x) => b.has(x)).length / uniao : 1 });
    }
    const media = pares.length ? pares.reduce((t, p) => t + p.v, 0) / pares.length : 0;
    const iguais = pares.filter((p) => p.v >= 0.6);
    return { pares, media, iguais, parecidos: media >= 0.35 || iguais.length > 0 };
  }

  // Teste de vazamento: um código secreto na memória de cada país não pode aparecer no pedido de outro.
  function testeVazamento(s) {
    const mem = memoriaInicial(), msgs = [];
    for (const a of IDS) { mem[a].notas = 'SEGREDO-' + a; for (const b of IDS) if (a !== b) msgs.push({ de: a, para: b, texto: `PRIVADA-${a}>${b}.` }); }
    const falhas = [];
    for (const id of IDS) {
      const pedidos = [pedidoNegociacao(s, mem, msgs, id, 1, 1), pedidoDecisao(s, mem, msgs, id), pedidoConsulta(s, mem, msgs, id, 'oi')];
      for (const t of pedidos) {
        for (const o of IDS) if (o !== id && t.includes('SEGREDO-' + o)) falhas.push(`${id} leu a memória de ${o}`);
        for (const o of IDS) if (o !== id && D.PERFIS[o].linhas.some((l) => t.includes(l))) falhas.push(`${id} leu as linhas vermelhas de ${o}`);
        for (const m of msgs) if (m.de !== id && m.para !== id && t.includes(m.texto)) falhas.push(`${id} leu mensagem ${m.de}>${m.para}`);
      }
    }
    return falhas;
  }

  G.Agentes = { memoriaInicial, pedidoNegociacao, pedidoDecisao, pedidoConsulta, lerNegociacao, lerDecisao, automaticoNegociacao, automaticoDecisao, testeVazamento, semelhanca, feitoContra, visivel };
})(globalThis);
