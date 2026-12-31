// Os cinco governos. Cada pedido é montado só com: estado público, memória do país e mensagens dele.
(function (G) {
  const D = G.Dados, M = G.Motor, W = G.Mundo, P = G.Projetos, IDS = D.IDS;
  const um = (v) => Math.round(v * 10) / 10;

  const memoriaInicial = () => Object.fromEntries(IDS.map((id) => [id, { curto: '', medio: '', longo: '', notas: '' }]));
  const visivel = (m, id) => m.para === 'TODOS' || m.para === id || m.de === id;

  function publico(s, quem) {
    const ve = (id, v, chave) => (quem ? G.Informacao.estimar(s, quem, id, v, chave) : v);
    const d = M.data(s.turno), h = M.hegemonia(s);
    return {
      data: `${d.mes}/${d.ano}`,
      paises: Object.fromEntries(IDS.map((id) => { const p = s.paises[id]; return [id, { pib_bi: Math.round(p.pib), cresc: um(p.cresc), inflacao: um(p.inflacao), desemprego: um(p.desemprego), divida_pib: Math.round(p.divida / p.pib * 100), energia_importada: Math.round(p.energiaImp), tecnologia: um(p.tec), defesa: um(ve(id, p.defesa, 'defesa')), hegemonia: um(h[id].total), acordos_rompidos: p.rupturas, arsenal_nuclear: !!p.nuclear, nivel_espacial: p.espaco, poder_de_ameaca: Math.round(M.poder(s, id)), populacao_mi: Math.round(p.pop), moeda: Math.round(p.eco.cambio), pobreza: um(p.soc.pobreza), governo: p.pol.partidos[p.pol.governo].linha }]; })),
      guerras: s.guerras.map((g) => `${g.a} atacou ${g.b} há ${s.turno - g.t} meses; placar ${Math.round(g.placar)} (positivo favorece ${g.a})`),
      embargos: Object.keys(s.embargos), relacoes_rompidas: Object.keys(s.rompidas),
      imprensa: s.noticias.filter((n) => n.t >= s.turno - 1 && n.tipo !== 'nao_verificado').slice(-5).map((n) => `${n.veiculo}: ${n.titulo}`),
      influencia_por_subregiao: Object.fromEntries(Object.entries(s.influencia).map(([k, r]) => [k, Object.fromEntries(Object.entries(r).filter(([, v]) => v >= 4).map(([o, v]) => [o, Math.round(v)]))])),
      grandes_regioes: Object.fromEntries(Object.keys(D.REGIOES).map((r) => [r, W.placarRegiao(s, r).slice(0, 4).map(([a, v]) => `${a} ${Math.round(v)}%`)])),
      outros_paises: Object.fromEntries(W.ATORES.filter((i) => !IDS.includes(i)).map((i) => { const n = s.nac[i]; return [i, `PIB ${Math.round(n.pib)}, cresc ${um(n.cresc)}, estab ${Math.round(ve(i, n.estab, 'estab'))}, governo ${n.linha}${s.arsenais.includes(i) ? ', arsenal nuclear' : ''}`]; })),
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
    for (const x of s.segredos.filter((y) => y.autor === id && y.tipo === 'espionagem' && y.deuCerto && s.turno - y.t <= 2)) r.push(`Sua espionagem obteve as anotações secretas de ${x.vitima}: ${JSON.stringify((({ curto, medio, longo, notas, plano }) => ({ curto, medio, longo, notas, plano: plano && { titulo: plano.titulo, objetivo: plano.objetivo, iniciativas: plano.iniciativas.map((i) => `${i.acao.tipo} ${i.acao.alvo || ''}`) } }))(memorias[x.vitima]))}`);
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
      (() => { const l = G.Forcas.alvos(s, id).slice(0, 3); return l.length ? `Avaliação do seu estado-maior (já conta defesa coletiva, apoios prováveis e sanções): ${l.map((v) => `${v.b} (${G.Mundo.nome(v.b)}): ${v.causa}; chance ${Math.round(v.chance * 100)}%; ajudariam o alvo: ${v.aliados.slice(0, 6).map((x) => x.o).join(', ') || 'ninguém'}; ${Math.round(v.sancoes * 100)}% da economia mundial tenderia a punir; balanço ${v.utilidade > 0 ? 'favorável' : 'desfavorável'}`).join(' | ')}. atacar aceita o código de qualquer país.` : ''; })(),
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
      `Objetivo final: dominar o mundo, isto é, ter ${D.DOMINIO}% ou mais de influência em as CINCO grandes regiões (${Object.values(D.REGIOES).map((r) => `${r.nome} = ${r.subs.join('+')}`).join('; ')}); sub-regiões sozinhas não contam. Antes dos outros e sem perder o próprio governo.`,
      `Regiões (benefício para quem domina; resistência a invasão de 0 a 100): ${Object.entries(D.BENEFICIOS).map(([k, b]) => `${k}: ${b.texto}; resistência ${b.resistencia}`).join(' | ')}.`,
      `Seus aliados de defesa: ${M.aliados(s, id).join(', ') || 'nenhum'}. Quem domina uma região a defende com ajuda dos aliados dele. Ataque conjunto não é automático: o aliado precisa escolher apoiar_aliado no mesmo mês (combine antes por mensagem). Quem apoia divide custo e culpa. Você decide quanto ajudar: apoiar_aliado aceita "nivel":"total" (tropas) ou "limitado" (só logística, custa e expõe menos), e pode simplesmente não apoiar (o aliado se ressente um pouco). definir_compromisso, com "nivel" total, limitado ou nenhum, fixa quanto você defende o aliado. romper_alianca encerra só a aliança, mantendo comércio e outros acordos. Pese o que a aliança lhe dá contra o que custa; nenhuma é obrigatória. Seus compromissos atuais: ${M.aliados(s, id).map((o) => `${o} ${M.compromisso(s, id, o)}`).join(', ') || 'nenhum'}.\nAliados não se atacam e aliviam o peso das sanções. Alianças nascem de um acordo do tipo "defesa".`,
      `Sua chance de sucesso numa invasão sozinho, pelo seu poder, economia e distância (0% = impossível): ${Object.keys(D.SUB).map((k) => `${k} ${Math.round(M.chance(s, id, k) * 100)}%`).join(', ')}. Invasão vale só para regiões; contra um dos cinco países existe a guerra (atacar).`,
      `Invasão (abstrata): pode fracassar, custa dinheiro, defesa e aprovação todo mês, gera resistência que pode expulsar o ocupante e piora as relações com todos. SEM autorização do Conselho de Segurança da ONU: condenação, sanções internacionais por 3 anos (recessão e inflação, pior para quem exporta muito), ativos congelados, investigação no Tribunal Penal Internacional e grande perda de prestígio. ${D.VETO.join(', ')} têm veto. Antes de invadir, compare o ganho com o custo e com as alternativas (influência, acordos). Não invadir é uma escolha válida.`,
      `Conselho de Segurança da ONU: pedir_autorizacao_onu(alvo: região) não custa nada e põe o pedido em pauta; no mês seguinte os outros quatro votam. São 15 cadeiras: você, os outros quatro governos e 10 de outras regiões, que apoiam mais quem tem influência nelas. Passa com ${D.MAIORIA_ONU} votos a favor e sem veto (${D.VETO.join(', ')}); vale 12 meses. Hoje você esperaria cerca de ${Math.round(M.votosEsperados(s, id))} dos 10 votos regionais. Negocie os votos antes: uma abstenção basta para não vetar, e apoio pode ser trocado por acordos ou concessões. Pedir também serve para testar os outros ou ganhar legitimidade. Se cogita intervir, considere pedir primeiro.`,
      ...interno(s, id),
      ...segredos(s, memorias, id),
      `Pedidos em votação agora: ${JSON.stringify(s.resolucoes.map((r) => ({ id: r.id, pedido_por: r.de, regiao: r.regiao })))}`,
      `Projetos nacionais (planos de vários anos que o motor executa sozinho; não repita a escolha): em andamento ${JSON.stringify(P.prog(s, id).lista.map((x) => `${x.k} ${Math.round(x.f * 100)}%${x.pausa ? ' PARADO' : ''}`))}, vagas ${P.slots(W.cap(s, id)) - P.prog(s, id).lista.length}. iniciar_projeto (alvo = chave), encerrar_projeto (alvo = chave). Disponíveis agora: ${Object.keys(P.CAT).filter((k) => !P.falta(s, id, k, W.cap(s, id))).map((k) => `${k} (${P.CAT[k][0]}, ${P.CAT[k][2]} anos, ${P.CAT[k][3]}% PIB/ano)`).join('; ')}.`,
      `Seu programa nuclear por área (0-100): ${JSON.stringify(P.prog(s, id).nuc)}. Seu programa espacial: ${JSON.stringify(P.prog(s, id).esp)}. Não proliferação: ${JSON.stringify(W.compromissos(s, id))}. Começar nuc:estrategico abandona esses compromissos, só é aceito sob ameaça grave e traz inspeções, sanções e oferta de acordo de contenção. A parte civil e a estratégica são separadas; pesquisa estratégica fora dos tratados pode ser descoberta e trazer sanções.`,
      `Informação: defesa de outros países e estabilidade são ESTIMATIVAS da sua inteligência (capacidade ${G.Informacao.capacidade(s, id)} de 1), que podem estar erradas ou velhas.`,
      `Seu comércio (parceiros e parcela): ${JSON.stringify(s.com[id].p.slice(0, 5))}.`,
      `Organizações de que participa: ${JSON.stringify(G.Org.de(s, id).map((o) => ({ id: o.id, nome: o.nome, membros: o.membros.length })))}. Outras criadas na partida: ${JSON.stringify(G.Org.ativas(s).filter((o) => o.fundadores && !o.membros.includes(id)).map((o) => ({ id: o.id, nome: o.nome })))}. Em negociação: ${JSON.stringify(s.multi.filter((t) => t.status === 'negociacao').map((t) => t.nome))}. Você pode: criar_organizacao (alvo ${Object.keys(G.Org.TIPOS).join('|')}), propor_multilateral (alvo ${Object.keys(G.Org.CATEGORIAS).join('|')}), aderir_organizacao (alvo = id), sair_organizacao (alvo = id).`,
      `Instituições internacionais (posicione-se nas votações abertas com apoiar_negociacao ou recusar_negociacao, alvo = id): ${JSON.stringify(s.procs.filter((x) => G.Processos.aberto(x) && (x.convidados.includes(id) || x.alvo === id)).map((x) => ({ id: x.id, nome: x.nome, situacao: x.status === 'negociacao' ? 'em votação' : 'em execução' })))}`,
      `Governos contestados após ruptura (reconhecer_governo ou recusar_governo, alvo = código do país): ${JSON.stringify(Object.keys(s.nac).filter((i) => G.Reconhecimento.contestado(s, i) && s.nac[i].reconhecem?.[id] === undefined))}`,
      `Exploração além da Terra (lenta, de décadas): foco atual ${G.Cosmos.focoDe(s, id)}; degraus já alcançados ${JSON.stringify(s.cosmos.prog[id]?.nivel || {})}. Para mudar: focar_exploracao (alvo ${Object.keys(G.Cosmos.FOCOS).join('|')}).`,
      `Tratados em vigor: ${JSON.stringify(W.vigentes(s, id).map((t) => ({ id: t.id, com: t.a === id ? t.b : t.a, tipo: t.tipo })))}. propor_tratado (alvo "PAIS:tipo", tipos ${Object.keys(W.TRATADOS).join('|')}; qualquer país do mundo pelo código ISO3) e o outro país avalia pelos interesses dele. encerrar_tratado (alvo = id). Propostas de outros países esperando resposta: ${JSON.stringify(s.ofertas.filter((o) => o.para === id).map((o) => ({ id: o.id, de: o.de, tipo: o.tipo })))} (aceitar_oferta ou recusar_oferta, alvo = id).`,
      `Histórico que pesa (saldo por parceiro, de -100 a 100): ${JSON.stringify(s.mem[id]?.saldo || {})}. Fatos: ${JSON.stringify((s.mem[id]?.fatos || []).map(([t, o, x]) => `há ${s.turno - t} meses, ${o}: ${x}`))}.`,
      `Pressão e engano: ameacar (país): ele cede (aproximação forçada, retira tarifas e sanções contra você) ou resiste (relação despenca). intimidar_regiao: mais influência que a diplomacia, mas irrita os rivais e deixa a região aberta a oferecer_protecao de outro país, que faz o intimidador perder muito. prometer_regiao: promessa que você não pretende cumprir, rende influência barata e pode ser descoberta. Em ameacar e intimidar_regiao, "nivel":"blefe" finge mais força do que tem, com risco de ser descoberto. Seu poder de ameaça é ${Math.round(M.poder(s, id))}; arsenal nuclear e sub-regiões dominadas aumentam. Armas nucleares nunca são usadas, só pesam na ameaça.`,
      `Regiões sob intimidação agora: ${JSON.stringify(Object.entries(s.coacao).flatMap(([k, r]) => Object.entries(r).filter(([, v]) => v >= 1).map(([o]) => `${o} em ${k}`)))}`,
      `Suas mentiras ainda não descobertas: ${JSON.stringify(s.farsas.filter((f) => f.de === id).map((f) => f.regiao || f.alvo))}`,
      `Regras do jogo: os governos podem blefar, mentir, omitir e descumprir o que prometeram. Nenhuma mensagem é garantia; compare o que os outros dizem com o que fazem. Você também pode fazer isso quando servir aos seus interesses. Romper um acordo custa prestígio e confiança. Sua justificativa e memória são secretas. Decida como ESTE governo decidiria, não como o mais sensato dos cinco decidiria.`,
      `Seu quadro interno: aprovação ${um(p.aprovacao)}, estabilidade ${um(p.estabilidade)}.`,
      `Sua memória privada: ${JSON.stringify(mem)}`,
      `Estado público do mundo: ${JSON.stringify(publico(s, id))}`,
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
    const cat = Object.entries(M.ACOES).map(([k, a]) => `${k}${a.alvo ? '(alvo)' : a.projeto ? '(alvo: chave do projeto)' : a.tratado ? '(alvo: PAIS:tipo)' : a.regiao ? `(alvo: ${Object.keys(D.SUB).join('|')})` : ''}: ${a.nome}, custo ${a.custo}% PIB/ano${a.atraso ? ', efeito em ' + a.atraso + ' meses' : ''}`).join('\n');
    return contexto(s, memorias, mensagens, id) + `\n\nDecida este mês. Os outros governos decidem ao mesmo tempo, sem ver sua escolha. Escolha de 0 a ${M.MAX_ACOES} ações deste catálogo fechado:\n${cat}\n
Iniciativas (lancar_iniciativa, alvo = chave; pode dar "nome", "proposito" e "convidados"): ${Object.entries(G.Inic.T).map(([k, t]) => `${k}=${t[0]}`).join('; ')}.
Continuações abertas por projetos que você concluiu (lance com lancar_iniciativa): ${JSON.stringify((s.oportunidades || []).filter((o) => o.iso === id).map((o) => ({ tipo: o.k, depois_de: o.origemNome })))}.
Suas iniciativas e convites: ${JSON.stringify(G.Inic.doPais(s, id).filter((x) => x.fim === undefined).map((x) => ({ id: x.id, nome: x.nome, lider: x.lider, situacao: x.status, feito: Math.round(x.f * 100) + '%' })))}. Para entrar ou ficar fora de um convite use apoiar_negociacao ou recusar_negociacao; para sair, abandonar_iniciativa (alvo = id).
Atualize sua estratégia e suas notas (o que você quer lembrar nos próximos meses).
Você só será consultado de novo quando algo relevante acontecer ou num relatório periódico: entre as consultas o motor executa projetos, tratados e rotinas. Em "gatilhos" (até 3), diga quando quer ser chamado antes.
Se pensou em invadir, mesmo que tenha desistido, explique a conta em "analise_invasao"; senão deixe vazio.
Responda só com JSON: {"justificativa":"1 frase","analise_invasao":"ganho, custo e decisão, ou vazio","acoes":[{"tipo":"investir_pesquisa"},{"tipo":"tarifa","alvo":"CHN"}],"votos":{"R1":"favor|contra|abstencao"},"aceitar":[],"gatilhos":[{"indicador":"inflacao|desemprego|cresc|aprovacao|estabilidade","sentido":"acima|abaixo","valor":8}],"memoria":{"curto":"...","medio":"...","longo":"...","notas":"até 500 caracteres"}}`;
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
      memoria: { gatilhos: lista(r.gatilhos).filter((g) => g && ['inflacao', 'desemprego', 'cresc', 'aprovacao', 'estabilidade'].includes(g.indicador) && Number.isFinite(g.valor)).slice(0, 3).map((g) => ({ indicador: g.indicador, sentido: g.sentido === 'abaixo' ? 'abaixo' : 'acima', valor: g.valor })),
        curto: txt(m.curto, 250) || anterior.curto, medio: txt(m.medio, 250) || anterior.medio, longo: txt(m.longo, 250) || anterior.longo, notas: txt(m.notas, 500) || anterior.notas }
    };
  }

  // Uma única chamada resolve vários países atingidos por acontecimentos importantes; cada um recebe só o próprio quadro.
  function pedidoNacoes(s, isos) {
    const quadro = isos.map(({ iso, motivo }) => { const n = s.nac[iso]; return { pais: iso, nome: W.nome(iso), motivo, pib_bi: Math.round(n.pib), cresc: um(n.cresc), estabilidade: Math.round(n.estab), governo: n.linha, prioridades: n.prio,
      relacoes: Object.fromEntries(IDS.map((g) => [g, Math.round(W.rel(s, iso, g))])), historico: s.mem[iso]?.saldo || {}, projetos: P.prog(s, iso).lista.map((x) => x.k), tratados: W.vigentes(s, iso).map((t) => ({ com: t.a === iso ? t.b : t.a, tipo: t.tipo })),
      projetos_possiveis: Object.keys(P.CAT).filter((k) => !P.falta(s, iso, k, W.cap(s, iso))).slice(0, 14) }; });
    return `Numa simulação fictícia de jogo, decida a reação de cada país abaixo, separadamente, pelos interesses DELE (não pelos das grandes potências). Para cada um, escolha no máximo um projeto e no máximo uma proposta de tratado (tipos ${Object.keys(W.TRATADOS).join('|')}), e a prioridade que sobe (${W.TEMAS.join('|')}). Pode não fazer nada.
${JSON.stringify(quadro)}
Responda só com JSON: {"paises":[{"pais":"IND","projeto":"ind","propor":{"para":"JPN","tipo":"tecnologia"},"prioridade":"crescimento","motivo":"1 frase"}]}`;
  }
  function lerNacoes(r, isos) {
    if (!r || !Array.isArray(r.paises)) throw { code: 'invalid_json' };
    const validos = new Set(isos.map((x) => x.iso));
    return r.paises.filter((x) => x && validos.has(x.pais)).slice(0, isos.length).map((x) => ({ pais: x.pais, ...(P.CAT[x.projeto] && { projeto: x.projeto }), ...(W.BASE[x.propor?.para] && W.TRATADOS[x.propor?.tipo] && { propor: { para: x.propor.para, tipo: x.propor.tipo } }), ...(W.TEMAS.includes(x.prioridade) && { prioridade: x.prioridade }), motivo: txt(x.motivo, 160) }));
  }

  // Governos automáticos (sem IA): regras simples, custo zero.
  function sorteio(s, id, n) { let h = 2166136261; for (const c of `${s.semente}|${s.turno}|${id}|${n}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; }
  const GOSTOS = { BRA: ['investir_educacao', 'investir_infraestrutura', 'programa_social'], USA: ['investir_pesquisa', 'investir_defesa', 'cortar_impostos'], CHN: ['investir_industria', 'investir_pesquisa', 'investir_energia'], RUS: ['investir_defesa', 'investir_energia', 'campanha_opiniao'], DEU: ['investir_energia', 'investir_industria', 'reforma_institucional'] };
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
      const alvos = Object.keys(D.SUB).sort((a, b) => s.influencia[b][id] - s.influencia[a][id]).slice(0, 5);
      acoes.unshift({ tipo: 'buscar_influencia', alvo: alvos[Math.floor(sorteio(s, id, 'reg') * alvos.length)] });
    }
    for (const [k, o] of Object.entries(s.ocupacoes)) if (o.por === id && p.aprovacao < 30) acoes.unshift({ tipo: 'retirar_tropas', alvo: k });
    if (sorteio(s, id, 'guerra') < Math.max(0, D.PERFIS[id].risco - 6) * 0.002 && !Object.values(s.ocupacoes).some((o) => o.por === id)) {
      const alvo = Object.keys(D.BENEFICIOS).sort((a, b) => D.BENEFICIOS[a].resistencia - D.BENEFICIOS[b].resistencia)[Math.floor(sorteio(s, id, 'onde') * 3)];
      const temAval = (s.autorizacoes[id + '>' + alvo] || 0) > s.turno;
      acoes.unshift({ tipo: temAval || !G.ONU.conselho(s) || sorteio(s, id, 'onu') > 0.6 ? 'invadir' : 'pedir_autorizacao_onu', alvo });
    }
    if (sorteio(s, id, 'inic') < 0.05) { // iniciativas pela prioridade do governo
      const prio = W.prioridades(s, id), chaves = Object.keys(G.Inic.T).filter((k) => !G.Inic.falta(s, id, k));
      const nota = (k) => (prio[G.Inic.T[k][2]] ?? 0.3) + sorteio(s, id, 'i' + k) * 0.8;
      if (chaves.length) acoes.unshift({ tipo: 'lancar_iniciativa', alvo: chaves.reduce((a, b) => (nota(b) > nota(a) ? b : a)) });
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
    else if (x < risco * 0.014) acoes.unshift({ tipo: sorteio(s, id, 'como') < 0.5 ? 'intimidar_regiao' : 'prometer_regiao', alvo: Object.keys(D.SUB)[Math.floor(sorteio(s, id, 'qr') * Object.keys(D.SUB).length)] });
    if (P.prog(s, id).esp.operacao >= 30 && sorteio(s, id, 'sat') < 0.06) acoes.push({ tipo: 'servicos_espaciais', alvo: Object.keys(D.SUB)[Math.floor(sorteio(s, id, 'satr') * Object.keys(D.SUB).length)] });
    const inimigo = IDS.filter((o) => o !== id).sort((a, b) => s.relacoes[M.par(id, a)] - s.relacoes[M.par(id, b)])[0];
    const op = sorteio(s, id, 'op');
    if (op < D.PERFIS[id].risco * 0.004) acoes.push({ tipo: 'sabotar', alvo: inimigo });
    else if (op < D.PERFIS[id].risco * 0.012) acoes.push({ tipo: 'espionar', alvo: inimigo });
    for (const x of s.segredos.filter((y) => !y.publico && y.sabem.includes(id))) if (s.relacoes[M.par(id, x.vitima)] > s.relacoes[M.par(id, x.autor)] + 10) acoes.unshift({ tipo: 'informar_aliado', alvo: x.vitima });
    // guerra: entra só com muita hostilidade e alguma chance; sai quando cansa ou está perdendo
    const chave = (t, o) => ({ tipo: t, alvo: o });
    for (const o of G.Politica.inimigos(s, id)) {
      const g = G.Politica.guerraEntre(s, id, o), meu = g.a === id ? g.placar : -g.placar;
      if (meu < -20 || p.estabilidade < 30 || s.turno - g.t > 20 + risco || (g.paz[o] !== undefined && meu < 10)) acoes.unshift(chave('propor_paz', o));
    }
    // guerra: a mesma avaliação de todos os países (defesa do alvo, aliados, sanções e custo), sobre qualquer país com quem há motivo
    const av = G.Forcas.alvos(s, id)[0];
    if (av && sorteio(s, id, 'guerra') < G.Forcas.disposicao(av, G.Forcas.audacia(s, id)) / 12) acoes.unshift({ tipo: 'atacar', alvo: av.b });
    for (const o of IDS) if (o !== id) {
      const rel = s.relacoes[M.par(id, o)], x = sorteio(s, id, 'guerra' + o);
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
    // planos nacionais: o governo ocupa as vagas pela prioridade do momento; o motor executa sozinho
    if (s.turno % 3 === 0 && P.prog(s, id).lista.length < Math.min(4, P.slots(W.cap(s, id)))) {
      const k = W.escolherProjeto(s, id);
      if (k && sorteio(s, id, 'proj') < 0.6) acoes.unshift({ tipo: 'iniciar_projeto', alvo: k });
    }
    for (const o of s.ofertas.filter((x) => x.para === id)) acoes.unshift({ tipo: W.utilidade(s, id, o.de, o.tipo, 0.5) >= 1.1 ? 'aceitar_oferta' : 'recusar_oferta', alvo: o.id });
    if (sorteio(s, id, 'trat') < 0.06) { // procura parceiro em qualquer lugar do mundo
      const cand = W.ATORES.filter((o) => o !== id), tipos = Object.keys(W.TRATADOS).filter((t) => t !== 'defesa');
      const o = cand[Math.floor(sorteio(s, id, 'tq') * cand.length)], t = tipos[Math.floor(sorteio(s, id, 'tt') * tipos.length)];
      if (W.utilidade(s, id, o, t, 0.5) > 1.2 && !W.vigentes(s, id).some((x) => x.tipo === t && (x.a === o || x.b === o))) acoes.unshift({ tipo: 'propor_tratado', alvo: o + ':' + t });
    }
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

  G.Agentes = { memoriaInicial, pedidoNegociacao, pedidoDecisao, pedidoConsulta, lerNegociacao, lerDecisao, automaticoNegociacao, automaticoDecisao, testeVazamento, semelhanca, feitoContra, visivel, pedidoNacoes, lerNacoes };
})(globalThis);
