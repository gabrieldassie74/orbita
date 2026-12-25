(async function () {
  const D = Dados, M = Motor, A = Agentes, J = Jogo, IDS = D.IDS;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CHAVE = 'cinco-potencias';
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const n1 = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const nome = (id) => (id === 'TODOS' ? 'Todos' : D.PERFIS[id].nome);
  const tag = (id) => `<span class="tag" style="--c:var(--${id})">${id}</span>`;
  const quando = (t) => { const d = M.data(t); return `${MESES[d.mes - 1]}/${d.ano}`; };

  let jogo = J.novaPartida(2027), aba = 'mundo', ocupado = false, sinal = null, sample = null, banco = null;
  let cfg = { modo: 'auto', rodadas: 1, tier: 'default', teto: 300 };
  let camada = 'influencia', ampliado = false, regiao = null;
  let consulta = { pais: 'BRA', pergunta: '', resposta: '' }, teste = '';

  // ---------- salvar ----------
  const pacote = () => ({ jogo, cfg, quando: Date.now() });
  const valido = (p) => p && p.jogo && p.jogo.estado && p.jogo.estado.versao === 1;
  function carregar(p) { jogo = p.jogo; M.migrar(jogo.estado); cfg = { ...cfg, ...p.cfg }; }
  let local = null;
  try { local = JSON.parse(localStorage.getItem(CHAVE)); if (valido(local)) carregar(local); } catch (e) {}

  let fila = Promise.resolve(), pendente = null;
  async function salvar() {
    const p = pacote();
    try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch (e) {}
    if (!banco) return;
    const primeiro = !pendente;
    pendente = JSON.parse(JSON.stringify(p));
    if (primeiro) fila = fila.then(gravarNuvem);
  }
  // Documentos têm tamanho limitado: a partida é gravada em pedaços.
  async function gravarNuvem() {
    const p = pendente; pendente = null;
    if (!p) return;
    try {
      const texto = JSON.stringify(p), partes = Math.ceil(texto.length / 60000), versao = p.quando % 2; // dois conjuntos alternados: o índice só aponta para um completo
      for (let i = 0; i < partes; i++) await banco.doc(`p${versao}-${i}`).set({ t: texto.slice(i * 60000, (i + 1) * 60000) });
      await banco.doc('indice').set({ versao, partes, quando: p.quando });
    } catch (e) { $('status').textContent = 'Partida salva só neste aparelho (a cópia na conta falhou).'; }
  }

  // ---------- telas ----------
  const lider = (r) => IDS.reduce((a, b) => (r[b] > r[a] ? b : a));
  function territorio() {
    const s = jogo.estado, inf = camada === 'influencia';
    const areas = Object.keys(Mapa).map((k) => {
      if (IDS.includes(k)) return `<path d="${Mapa[k]}" data-regiao="${k}" style="fill:var(--${k})"/>`;
      const o = s.ocupacoes[k];
      if (o) return `<path d="${Mapa[k]}" data-regiao="${k}" style="fill:var(--${o.por});fill-opacity:.55;stroke:var(--ruim);stroke-width:1.5;stroke-dasharray:3 2"/>`;
      const l = lider(s.influencia[k]), v = s.influencia[k][l];
      return `<path d="${Mapa[k]}" data-regiao="${k}" style="fill:${inf ? `var(--${l})` : 'var(--linha)'};fill-opacity:${inf ? (v >= D.DOMINIO ? 0.65 : 0.12 + v / 200) : 1}"/>`;
    }).join('');
    let detalhe = 'Toque numa área do mapa ou num nome abaixo.';
    if (regiao && IDS.includes(regiao)) detalhe = `<b>${nome(regiao)}</b>: território próprio. Domina ${M.dominadas(s, regiao).length} de ${D.VITORIA} regiões necessárias.`;
    else if (regiao) detalhe = `<b>${D.REGIOES[regiao][0]}</b>: ${[...IDS].sort((a, b) => s.influencia[regiao][b] - s.influencia[regiao][a]).map((id) => `${tag(id)} ${Math.round(s.influencia[regiao][id])}%`).join(' · ')}<br><span class="suave">Benefício: ${D.BENEFICIOS[regiao].texto}. Resistência a invasão: ${D.BENEFICIOS[regiao].resistencia}/100. Chance de sucesso hoje: ${IDS.map((id) => { const c = M.chance(s, id, regiao); return `${id} ${c ? Math.round(c * 100) + '%' : 'sem poder'}`; }).join(', ')}.${Object.entries(s.coacao?.[regiao] || {}).filter(([, v]) => v >= 1).map(([o]) => ` Sob intimidação de ${nome(o)}.`).join('')}${s.ocupacoes[regiao] ? ` Ocupada por ${nome(s.ocupacoes[regiao].por)}${s.ocupacoes[regiao].legal ? ' com autorização' : ' sem autorização'} da ONU.` : ''}</span>`;
    return `<h2>Mapa do mundo</h2><div class="folha">
      <div class="botoes topo"><button data-camada="territorio" aria-pressed="${!inf}">Território atual</button><button data-camada="influencia" aria-pressed="${inf}">Influência</button><button data-acao="ampliar">${ampliado ? 'Reduzir' : 'Ampliar'}</button></div>
      <div class="rolar" id="rolagem"><svg class="mundo" style="width:${ampliado ? 260 : 100}%" viewBox="0 0 720 284" role="img" aria-label="Mapa-múndi com os territórios dos cinco países">${areas}</svg></div>
      <p>${detalhe}</p>
      <ul>${Object.entries(D.REGIOES).map(([k, [t]]) => { const o = s.ocupacoes[k], l = o ? o.por : lider(s.influencia[k]), v = s.influencia[k][l]; return `<li><button class="reg" data-regiao="${k}"><span>${t}</span><span>${tag(l)} ${Math.round(v)}% ${o ? 'ocupa' : v >= D.DOMINIO ? 'domina' : 'lidera'}</span></button></li>`; }).join('')}</ul>
      <p>${IDS.map((id) => `${tag(id)} ${M.dominadas(s, id).length}/${D.VITORIA}`).join(' · ')}</p>
      <p class="suave">Domina uma região quem chega a ${D.DOMINIO}% de influência; domina o mundo quem domina ${D.VITORIA}. Contorno tracejado é ocupação militar. As cores cheias são o território atual de cada país. Fronteiras de fato da base Natural Earth, o que não significa reconhecimento (ela mostra a Crimeia com a Rússia). As parcelas iniciais são hipótese do modelo.</p></div>`;
  }
  function mapa() {
    const pos = { USA: [62, 70], BRA: [130, 190], DEU: [190, 55], RUS: [268, 40], CHN: [300, 125] }, s = jogo.estado, h = M.hegemonia(s);
    const linhas = Object.entries(s.relacoes).map(([k, v]) => {
      const [a, b] = k.split('-'), acordo = s.acordos.some((x) => M.par(x.de, x.para) === k);
      return `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}" stroke="var(--${v >= 0 ? 'bom' : 'ruim'})" stroke-width="${1 + Math.abs(v) / 18}" opacity="${0.25 + Math.abs(v) / 160}" ${acordo ? '' : 'stroke-dasharray="4 4"'}/>`;
    }).join('');
    const nos = IDS.map((id) => `<circle cx="${pos[id][0]}" cy="${pos[id][1]}" r="${10 + h[id].total / 2.5}" fill="var(--folha)" stroke="var(--${id})" stroke-width="4"/><text x="${pos[id][0]}" y="${pos[id][1] + 4}" text-anchor="middle">${id}</text>`).join('');
    return `<div class="folha"><svg viewBox="0 0 360 225" role="img" aria-label="Mapa esquemático das relações entre os cinco países">${linhas}${nos}</svg><p class="suave">Verde: relação boa. Vermelho: ruim. Linha contínua: há acordo. Círculo maior: mais hegemonia.</p></div>`;
  }
  function grafico() {
    const h = jogo.estado.historico;
    if (h.length < 2) return '<p class="suave">A evolução aparece depois do primeiro mês.</p>';
    const todos = h.flat(), min = Math.floor(Math.min(...todos) - 1), max = Math.ceil(Math.max(...todos) + 1);
    const y = (v) => 140 - (v - min) / (max - min) * 130;
    const t0 = jogo.estado.turno - h.length + 1;
    return `<svg viewBox="0 0 360 160" role="img" aria-label="Evolução da hegemonia">${[min, max].map((v) => `<text x="0" y="${y(v) + 4}">${v}</text>`).join('')}
      ${IDS.map((id, i) => `<polyline fill="none" stroke="var(--${id})" stroke-width="2.5" points="${h.map((l, t) => `${28 + t / (h.length - 1) * 328},${y(l[i])}`).join(' ')}"/>`).join('')}
      <text x="28" y="156">${quando(t0)}</text><text x="360" y="156" text-anchor="end">${quando(jogo.estado.turno)}</text></svg>`;
  }
  function telaMundo() {
    const h = M.hegemonia(jogo.estado), ordem = [...IDS].sort((a, b) => h[b].total - h[a].total), s = jogo.estado;
    return `${jogo.curso ? '<p class="folha aviso">Este mês ficou pela metade. Toque em “Continuar o mês”; o que já foi respondido não é pedido de novo.</p>' : ''}${s.vencedores.length ? `<p class="folha"><b>Domínio mundial:</b> ${s.vencedores.map(nome).join(', ')}.</p>` : ''}${territorio()}
    <h2>Relações</h2>${mapa()}
    <h2>Hegemonia</h2><div class="folha">${ordem.map((id) => `<div class="linha"><span>${tag(id)} ${nome(id)}</span><b class="num">${n1(h[id].total)}</b></div><div class="barra" style="--c:var(--${id})"><i style="width:${Math.min(100, h[id].total * 2)}%"></i></div>`).join('')}
    ${grafico()}<p class="suave">Índice de 0 a 100 dividido entre os cinco. Pesos: ${Object.entries(M.PESOS).map(([k, v]) => `${({ industria: 'indústria', prestigio: 'prestígio' })[k] || k} ${v * 100}%`).join(', ')}.</p></div>
    <h2>Crises em curso</h2><div class="folha">${s.crises.length ? `<ul>${s.crises.map((c) => `<li>${esc(c.nome)}, ${c.pais ? nome(c.pais) : 'mundial'} <span class="suave">(mais ${c.meses} meses)</span></li>`).join('')}</ul>` : 'Nenhuma agora.'}</div>`;
  }
  function telaPaises() {
    const s = jogo.estado;
    return IDS.map((id) => {
      const p = s.paises[id], perfil = D.PERFIS[id], mem = jogo.memorias[id];
      const campos = [['PIB (US$ bi de 2025)', n1(Math.round(p.pib))], ['Crescimento', n1(p.cresc) + '%'], ['Inflação', n1(p.inflacao) + '%'], ['Desemprego', n1(p.desemprego) + '%'], ['Dívida/PIB', Math.round(p.divida / p.pib * 100) + '%'], ['População (mi)', n1(p.pop)], ['Aprovação*', Math.round(p.aprovacao)], ['Estabilidade*', Math.round(p.estabilidade)], ['Tecnologia*', n1(p.tec)], ['Defesa*', n1(p.defesa)], ['Indústria', n1(p.industria) + '% PIB'], ['Acordos rompidos', p.rupturas], ['Programa espacial*', `nível ${p.espaco} de ${D.ESPACO_MAXIMO}`], ['Arsenal nuclear', p.nuclear ? 'sim' : 'não'], ['Poder de ameaça*', Math.round(M.poder(s, id))]];
      return `<div class="folha pais" style="--c:var(--${id})"><h3>${perfil.nome}</h3><p class="suave">${esc(M.NOMES[id][p.governante])}, personagem fictício. Risco ${perfil.risco}/10. Aliados: ${M.aliados(s, id).map(nome).join(', ') || 'nenhum'}.</p>
      <dl>${campos.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <details id="d-${id}"><summary>Caráter e memória secreta</summary>
      <p><b>Prioridades:</b> ${perfil.prioridades.map(esc).join('; ')}.</p><p><b>Linhas vermelhas:</b> ${perfil.linhas.map(esc).join('; ')}.</p>
      ${[['Última justificativa', mem.ultima], ['Última conta sobre invasão', mem.invasao], ['Curto prazo', mem.curto], ['Médio prazo', mem.medio], ['Longo prazo', mem.longo], ['Notas', mem.notas]].filter((x) => x[1]).map(([k, v]) => `<p><b>${k}:</b> ${esc(v)}</p>`).join('')}</details></div>`;
    }).join('') + '<p class="suave">* Índices do modelo, não são dados coletados.</p>' +
    `<h2>Perguntar a um governo</h2><div class="folha">${sample ? `<label for="c-pais">Governo</label><select id="c-pais">${IDS.map((id) => `<option value="${id}" ${id === consulta.pais ? 'selected' : ''}>${nome(id)}</option>`).join('')}</select>
    <label for="c-perg">Pergunta</label><input id="c-perg" maxlength="300" value="${esc(consulta.pergunta)}"><div class="botoes"><button data-acao="perguntar">Perguntar</button></div><p id="c-resp">${esc(consulta.resposta)}</p><p class="suave">Ele também pode blefar. A conversa não muda a simulação.</p>` : 'Disponível quando esta página é aberta no Claude.'}</div>`;
  }
  function telaDiplomacia() {
    const s = jogo.estado, msgs = jogo.mensagens.concat(jogo.curso?.mensagens || []).slice().reverse();
    return `<h2>Acordos em vigor</h2><div class="folha">${s.acordos.length ? `<ul>${s.acordos.map((a) => `<li>${tag(a.de)} ${tag(a.para)} <b>${M.TIPOS_ACORDO[a.tipo]}</b> <span class="suave">até ${quando(a.ate)}</span><br>${esc(a.texto)}</li>`).join('')}</ul>` : 'Nenhum ainda.'}</div>
    <h2>Propostas esperando resposta</h2><div class="folha">${s.propostas.length ? `<ul>${s.propostas.map((p) => `<li>${tag(p.de)} para ${tag(p.para)} <b>${M.TIPOS_ACORDO[p.tipo]}</b><br>${esc(p.texto)}</li>`).join('')}</ul>` : 'Nenhuma.'}</div>
    <h2>Mentiras não descobertas</h2><div class="folha">${(s.farsas || []).length ? `<ul>${s.farsas.map((f) => `<li>${tag(f.de)} ${f.regiao ? 'enganou ' + D.REGIOES[f.regiao][0] : 'blefou contra ' + nome(f.alvo)} <span class="suave">${quando(f.t)}</span></li>`).join('')}</ul>` : 'Nenhuma.'}<p class="suave">Só você vê. Os outros só ficam sabendo se for descoberto.</p></div>
    <h2>Operações secretas</h2><div class="folha">${(s.segredos || []).length ? `<ul>${s.segredos.slice().reverse().map((x) => `<li>${tag(x.autor)} ${x.tipo} contra ${tag(x.vitima)} <span class="suave">${quando(x.t)}, ${x.deuCerto ? 'deu certo' : 'falhou'}</span><br>${x.publico ? 'Já é público.' : x.sabem.length ? 'Flagrado por ' + x.sabem.map(nome).join(', ') + '.' : 'Ninguém sabe.'}</li>`).join('')}</ul>` : 'Nenhuma.'}<p class="suave">Só você vê tudo. Ficam aqui por 12 meses.</p></div>
    <h2>Conselho de Segurança</h2><div class="folha"><p>Passa com ${D.MAIORIA_ONU} de 15 votos e sem veto. Apoio esperado das 10 cadeiras regionais, pela influência de cada um: ${IDS.map((id) => `${tag(id)} ${n1(M.votosEsperados(s, id))}`).join(' · ')}</p>${(s.resolucoes || []).map((r) => `<p>${tag(r.de)} pede para intervir em ${D.REGIOES[r.regiao][0]}. Votação no próximo mês.</p>`).join('')}
      <ul>${s.eventos.filter((e) => e.tipo === 'onu').reverse().slice(0, 8).map((e) => `<li><span class="suave">${quando(e.t)}</span><br>${esc(e.texto)}</li>`).join('') || '<li>Nenhum pedido ainda.</li>'}</ul></div>
    <h2>Sanções e tarifas</h2><div class="folha">${Object.keys(s.sancoes).length + Object.values(s.tarifas).filter(Boolean).length ? `<ul>${Object.keys(s.sancoes).map((k) => { const [a, b] = k.split('>'); return `<li>${nome(a)} sanciona ${nome(b)}</li>`; }).join('')}${Object.entries(s.tarifas).filter((x) => x[1]).map(([k, v]) => { const [a, b] = k.split('>'); return `<li>${nome(a)} tarifa ${nome(b)} (nível ${v})</li>`; }).join('')}</ul>` : 'Nada em vigor.'}</div>
    <h2>Mensagens</h2><div class="folha">${msgs.length ? `<ul>${msgs.map((m) => `<li>${tag(m.de)} para ${m.para === 'TODOS' ? 'todos' : tag(m.para)} <span class="suave">${quando(m.t)}</span><br>${esc(m.texto)}</li>`).join('')}</ul>` : 'Só há mensagens quando os governos usam o Claude.'}<p class="suave">Você vê tudo, inclusive as privadas. O que é dito pode ser falso: compare com a linha do tempo.</p></div>`;
  }
  function telaTempo() {
    const avisos = jogo.avisos.slice().reverse().slice(0, 12);
    return `<h2>Linha do tempo</h2><div class="folha"><ul>${jogo.estado.eventos.slice().reverse().slice(0, 120).map((e) => `<li><span class="suave num">${String(e.dia).padStart(2, '0')}/${quando(e.t)}</span><br>${e.pais ? tag(e.pais) + ' ' : ''}${esc(e.texto)}</li>`).join('')}</ul></div>
    ${avisos.length ? `<h2>Recusas e falhas</h2><div class="folha"><ul>${avisos.map((a) => `<li><span class="suave">${quando(a.t)}</span> ${esc(a.texto)}</li>`).join('')}</ul></div>` : ''}`;
  }
  function telaAjustes() {
    const op = (v, t, atual) => `<option value="${v}" ${v == atual ? 'selected' : ''}>${t}</option>`;
    const porMes = (cfg.rodadas + 1) * 5;
    return `<h2>Quem governa</h2><div class="folha">
      <label for="modo">Governos</label><select id="modo">${op('auto', 'Automáticos, por regras (sem gastar nada)', cfg.modo)}${sample ? op('ia', 'Claude, cinco chamadas separadas', cfg.modo) : ''}</select>
      ${sample ? '' : '<p class="suave">Os governos com Claude aparecem quando a página é aberta no Claude.</p>'}
      <label for="rodadas">Rodadas de negociação por mês</label><select id="rodadas">${[0, 1, 2, 3].map((v) => op(v, v, cfg.rodadas)).join('')}</select>
      <label for="tier">Modelo</label><select id="tier">${op('default', 'Equilibrado', cfg.tier)}${op('complex', 'Mais capaz (mais lento, gasta mais)', cfg.tier)}</select>
      <label for="teto">Teto de chamadas ao Claude nesta partida</label><input id="teto" type="number" min="0" step="10" value="${cfg.teto}">
      <p class="suave">Com o Claude, cada mês usa ${porMes} chamadas do limite da sua conta. Já usadas: ${jogo.chamadas}. No modo automático, se as rodadas forem 0, ainda há uma troca de propostas.</p></div>
    <h2>Testes</h2><div class="folha"><div class="botoes">
      <button data-acao="t-vazamento">Vazamento entre países</button><button data-acao="t-refazer">Refazer a partida</button>${sample ? '<button data-acao="t-diferenca">Decidem diferente? (5 chamadas)</button>' : ''}</div>
      <div id="t-saida">${teste}</div></div>
    <h2>Partida</h2><div class="folha"><label for="semente">Semente da nova partida</label><input id="semente" type="number" value="${jogo.estado.semente}">
      <div class="botoes"><button data-acao="nova">Começar de novo</button></div><p id="nova-conf" class="suave">A semente define os imprevistos.</p></div>
    <h2>Dados iniciais</h2><div class="folha">${Object.entries(D.IND).map(([k, [t, v]]) => `<details id="d-i-${k}"><summary>${t}</summary><div class="rolar"><table>${IDS.map((id) => `<tr><td>${id}</td><td class="num">${n1(v[id][0])}</td><td>${v[id][1]}, ${v[id][2]}</td><td>${D.FONTES[v[id][3]]}</td></tr>`).join('')}</table></div></details>`).join('')}
    <details id="d-com"><summary>Comércio entre os cinco, 2024 (US$ bi)</summary><div class="rolar"><table><tr><th>de \\ para</th>${IDS.map((i) => `<th>${i}</th>`).join('')}</tr>${IDS.map((a) => `<tr><th>${a}</th>${IDS.map((b) => `<td class="num">${a === b ? '' : n1(D.COMERCIO[a][b])}</td>`).join('')}</tr>`).join('')}</table></div><p class="suave">${D.FONTES.ct}. Rússia: ${D.FONTES.ctm}.</p></details>
    <p class="suave">Sem dado coletado (instituições V-Dem, aprovação, estabilidade, grupos de pressão, relações, prioridades): hipóteses do modelo. Fórmulas e coeficientes também são hipóteses, não previsões. Invasões são abstratas e não mudam as fronteiras oficiais. Na vida real a reação a uma invasão sem aval varia muito (a do Iraque em 2003 não gerou sanções amplas; a da Ucrânia em 2022 gerou); aqui a punição é igual para todos, o que é uma simplificação.</p></div>`;
  }

  const ABAS = { mundo: ['Mundo', telaMundo], paises: ['Países', telaPaises], diplomacia: ['Diplomacia', telaDiplomacia], tempo: ['Linha do tempo', telaTempo], ajustes: ['Ajustes', telaAjustes] };
  function desenhar() {
    const abertos = [...document.querySelectorAll('details[open]')].map((d) => d.id);
    const usaIA = cfg.modo === 'ia' && sample;
    $('quando').textContent = `${quando(jogo.estado.turno)} · mês ${jogo.estado.turno + 1} · ${usaIA ? 'governos com Claude' : 'governos automáticos'}`;
    $('avancar').textContent = jogo.curso ? 'Continuar o mês' : 'Avançar 1 mês';
    $('avancar').disabled = ocupado;
    $('ano').disabled = ocupado;
    $('parar').hidden = !ocupado;
    $('tela').innerHTML = ABAS[aba][1]();
    abertos.forEach((id) => $(id) && ($(id).open = true));
    $('abas').innerHTML = Object.entries(ABAS).map(([k, [t]]) => `<button data-aba="${k}" ${k === aba ? 'aria-current="page"' : ''}>${t}</button>`).join('');
  }

  // ---------- ações ----------
  const ERROS = { teto: 'O teto de chamadas desta partida foi atingido. Aumente em Ajustes.', not_granted: 'Sem permissão para usar o Claude. Use os governos automáticos em Ajustes.', rate_limited: 'Limite de uso do Claude atingido. Espere e toque em continuar.', cancelled: 'Parado. Toque em continuar quando quiser.', session_expired: 'Sua sessão expirou. Entre de novo no Claude.', sampling_disabled: 'O Claude não está disponível nesta conta.' };
  const mensagemErro = (e) => ERROS[e?.code] || 'A chamada falhou. Toque em continuar para tentar de novo.';
  const ia = (texto) => sample.json(texto, { modelTier: cfg.tier, cache: false, signal: sinal.signal });

  async function avancar(meses, rapido) {
    if (ocupado) return;
    ocupado = true; sinal = new AbortController(); $('escolha').hidden = true; desenhar();
    let erro = '';
    try {
      for (let i = 0; i < meses && !sinal.signal.aborted; i++) {
        // no ano rápido os governos decidem a cada 3 meses (um mês pela metade é sempre terminado)
        if (rapido && i % 3 && !jogo.curso) { await J.manterRumo(jogo, null); continue; }
        await J.avancar(jogo, { ia: cfg.modo === 'ia' && sample ? ia : null, rodadas: cfg.rodadas, teto: cfg.teto, salvar: meses > 1 && !(cfg.modo === 'ia' && sample) ? null : salvar, sinal: sinal.signal, progresso: (t) => { $('status').textContent = t + '…'; } });
      }
    } catch (e) { erro = mensagemErro(e); if (!e?.code) console.error(e); }
    ocupado = false; $('status').textContent = erro; await salvar(); desenhar();
  }

  async function testarDiferenca() {
    const saida = () => { if ($('t-saida')) $('t-saida').innerHTML = teste; };
    if (ocupado) return;
    if (jogo.chamadas + 5 > cfg.teto) { teste = `<p>${ERROS.teto}</p>`; return saida(); }
    ocupado = true; sinal = new AbortController(); desenhar();
    const s = M.novoEstado(jogo.estado.semente), mem = A.memoriaInicial(), dec = {}, just = {};
    let erro = '';
    try {
      for (const id of IDS) {
        teste = `<p>Consultando ${nome(id)}…</p>`; saida(); jogo.chamadas++;
        const r = A.lerDecisao(await ia(A.pedidoDecisao(s, mem, [], id)), mem[id]);
        dec[id] = r.acoes; just[id] = r.justificativa;
      }
    } catch (e) { erro = mensagemErro(e); }
    ocupado = false; $('status').textContent = '';
    if (erro) teste = `<p>${erro}</p>`;
    else {
      const r = A.semelhanca(dec);
      teste = `<p><b>${r.parecidos ? 'Atenção: há decisões parecidas.' : 'Os cinco decidiram de formas diferentes.'}</b> Em média, ${Math.round(r.media * 100)}% das ações em comum entre dois países.</p>
      ${r.iguais.length ? `<p>Pares muito parecidos: ${r.iguais.map((p) => `${nome(p.a)} e ${nome(p.b)} (${Math.round(p.v * 100)}%)`).join(', ')}.</p>` : ''}
      <ul>${IDS.map((id) => `<li>${tag(id)} ${esc(dec[id].map((a) => (M.ACOES[a.tipo]?.nome || a.tipo) + (a.alvo ? ' → ' + (D.REGIOES[a.alvo]?.[0] || a.alvo) : '') + (a.nivel === 'blefe' ? ' (blefe)' : '')).join(', ') || 'nada')}<br><span class="suave">${esc(just[id])}</span></li>`).join('')}</ul>
      <p class="suave">Mesma situação inicial, sem memória. Uma rodada só; repita para ver a variação.</p>`;
    }
    await salvar(); desenhar();
  }

  document.addEventListener('click', async (ev) => {
    const area = ev.target.closest('[data-regiao]');
    if (area) { const x = $('rolagem')?.scrollLeft; regiao = area.dataset.regiao; desenhar(); if ($('rolagem')) $('rolagem').scrollLeft = x; return; }
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.aba) { aba = b.dataset.aba; desenhar(); scrollTo(0, 0); return; }
    if (b.id === 'avancar') return avancar(1);
    if (b.id === 'parar') return sinal?.abort();
    if (b.id === 'ano') {
      if (!(cfg.modo === 'ia' && sample)) return avancar(12);
      const porConsulta = (cfg.rodadas + 1) * 5, resta = Math.max(0, cfg.teto - jogo.chamadas);
      $('escolha').innerHTML = `<button data-acao="ano-rapido" class="principal">Rápido: ${porConsulta * 4} chamadas</button><button data-acao="ano-todo">Completo: ${porConsulta * 12} chamadas</button><button data-acao="ano-nao">Cancelar</button><p class="suave">Rápido: decidem a cada 3 meses. Completo: todo mês, bem mais demorado. Restam ${resta} chamadas no teto.</p>`;
      $('escolha').hidden = false; return;
    }
    const a = b.dataset.acao;
    if (b.dataset.camada) { camada = b.dataset.camada; desenhar(); return; }
    if (a === 'ampliar') { ampliado = !ampliado; desenhar(); return; }
    if (a === 'ano-rapido') return avancar(12, true);
    if (a === 'ano-todo') return avancar(12);
    if (a === 'ano-nao') { $('escolha').hidden = true; return; }
    if (a === 't-vazamento') { const f = A.testeVazamento(jogo.estado); teste = f.length ? `<p>Falhou: ${esc(f.slice(0, 5).join('; '))}</p>` : '<p>Passou: nenhum país recebe memória, linhas vermelhas ou mensagem privada de outro.</p>'; desenhar(); }
    if (a === 't-refazer') { const igual = JSON.stringify(J.refazer(jogo)) === JSON.stringify(jogo.estado); teste = `<p>${igual ? `Passou: refazer a partida (meses: ${jogo.log.length}) deu exatamente o mesmo mundo.` : 'Falhou: a partida refeita ficou diferente.'}</p>`; desenhar(); }
    if (a === 't-diferenca') return testarDiferenca();
    if (a === 'nova') {
      if (ocupado) return;
      if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Apagar a partida atual e começar'; return; }
      jogo = J.novaPartida(Number($('semente').value) || 1); teste = ''; consulta.resposta = ''; $('status').textContent = ''; aba = 'mundo'; await salvar(); desenhar();
    }
    if (a === 'perguntar') {
      const q = consulta.pergunta.trim(), id = consulta.pais, saida = (t) => { consulta.resposta = t; if ($('c-resp')) $('c-resp').textContent = t; };
      if (!q) return saida('Escreva uma pergunta.');
      if (jogo.chamadas >= cfg.teto) return saida(ERROS.teto);
      b.disabled = true; saida('Pensando…'); jogo.chamadas++;
      const copia = JSON.parse(JSON.stringify(jogo));
      try { await sample(A.pedidoConsulta(copia.estado, copia.memorias, copia.mensagens, id, q), { modelTier: cfg.tier, cache: false, onText: ({ text }) => saida(text) }); }
      catch (e) { saida(mensagemErro(e)); }
      b.disabled = false; salvar();
    }
  });
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'c-perg') consulta.pergunta = ev.target.value;
    if (ev.target.id === 'c-pais') consulta.pais = ev.target.value;
  });
  document.addEventListener('change', (ev) => {
    const { id, value } = ev.target;
    if (id === 'modo' || id === 'tier') cfg[id] = value;
    else if (id === 'rodadas' || id === 'teto') cfg[id] = Math.max(0, Number(value) || 0);
    else return;
    salvar(); desenhar();
  });

  desenhar();

  // ---------- capacidades do Claude ----------
  if (!window.claude?.use) return;
  window.claude.use('sample').then((s) => { sample = s; if (s && !local) cfg.modo = 'ia'; if (!ocupado) desenhar(); });
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const col = db.collection(`data/users/${await user.id()}`);
    const ind = await col.doc('indice').get();
    if (ind.exists) {
      const { versao, partes, quando: q } = ind.data();
      if (q > (local?.quando || 0) && !ocupado) {
        let texto = '';
        for (let i = 0; i < partes; i++) texto += (await col.doc(`p${versao}-${i}`).get()).data().t;
        const p = JSON.parse(texto);
        if (valido(p) && !ocupado) { carregar(p); desenhar(); }
      }
    }
    banco = col;
  } catch (e) { $('status').textContent = 'Partida salva só neste aparelho.'; }
})();
