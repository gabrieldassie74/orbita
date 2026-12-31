(async function () {
  const D = Dados, M = Motor, A = Agentes, J = Jogo, W = Mundo, Org = window.Org, IDS = D.IDS;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CHAVE = 'cinco-potencias';
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const n1 = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const nome = (id) => (id === 'TODOS' ? 'Todos' : W.nome(id));
  const tag = (id) => `<span class="tag" style="--c:var(--${id}, var(--suave))">${id}</span>`;
  const quando = (t) => { const d = M.data(t); return `${MESES[d.mes - 1]}/${d.ano}`; };

  let jogo = J.novaPartida(2027), aba = 'mundo', ocupado = false, sinal = null, sample = null, banco = null;
  let cfg = { modo: 'auto', revisao: 24, rodadas: 1, tier: 'default', teto: 2000, periodo: 1, sensibilidade: 'grave', intervalo: 12 };
  let obs = { visao: 'rankings', ordem: 'pib', atras: 999, regiao: 'america', tipo: 'nacionais', pais: 'BRA', a: 'BRA', b: 'IND', ind: 'pib', de: 0, ate: 0 }, ultimo = null;
  let filtroTipo = '', filtroPais = '';
  const telaPlano = (s, id) => {
    const pl = jogo.memorias[id].plano;
    if (!pl) return '';
    const hist = (jogo.memorias[id].historicoPlanos || []).slice().reverse();
    return `<details id="d-plano"><summary>Plano: ${esc(pl.titulo)}</summary><p>${esc(pl.objetivo)}</p><p class="suave">${esc(pl.justificativa)} Criado em ${quando(pl.criado)} (${esc(pl.razao)}).</p>
      <ul>${pl.iniciativas.map((i) => `<li>${esc(M.ACOES[i.acao.tipo].nome)}${i.acao.alvo ? ` <span class="suave">${esc(D.SUB[i.acao.alvo]?.[0] || D.PERFIS[i.acao.alvo]?.nome || i.acao.nome || Inic.T[i.acao.alvo]?.[0] || i.acao.alvo)}</span>` : ''}: ${i.estado}, ${i.vezes}x${i.porque ? `<br><span class="suave">${esc(i.porque)}</span>` : ''}${i.estado === 'travada' ? `<br><span class="ruim">${esc(i.erro)}</span>` : ''}</li>`).join('')}</ul>
      ${hist.length ? `<p><b>Planos anteriores</b></p><ul>${hist.map((h) => `<li>${esc(h.titulo)}: ${h.resultado}${h.licao ? `<br><span class="suave">${esc(h.licao)}</span>` : ''}</li>`).join('')}</ul>` : ''}</details>`;
  };
  const resumoDecada = (s, ano) => {
    const d = Math.floor(ano / 10) * 10, r = s.decadas?.[d];
    const rotulos = { acordo: 'acordos menores', crise: 'crises', politica: 'fatos políticos', projeto: 'projetos', acao: 'ações de governo' };
    return r ? `<p class="suave">Período antigo: só os marcos estão listados. Na década de ${d} houve ainda ${Object.entries(r).map(([k, n]) => `${n} ${rotulos[k] || k}`).join(', ')}.</p>` : '';
  };
  let camada = 'regioes', ampliado = false, regiao = null;
  let paisAtual = 'BRA', parAtual = 'RUS-USA', visao = 'cronologia', anoVisto = null, periodo = null, filtroImprensa = 'todos';
  let consulta = { pais: 'BRA', pergunta: '', resposta: '' }, teste = '';

  // ---------- salvar ----------
  let conferido = false; // a cópia da conta já foi conferida nesta abertura
  // Enquanto não for, o que fica no aparelho guarda a data da partida de origem (aguardando), para a próxima
  // abertura não confundir esses avanços com uma cópia mais nova que a da conta.
  const pacote = () => ({ jogo, cfg, quando: Date.now(), ...(!conferido && { aguardando: origem }) });
  const valido = (p) => p && p.jogo && p.jogo.estado && p.jogo.estado.versao === 1;
  function carregar(p) { jogo = p.jogo; M.migrar(jogo.estado); cfg = { ...cfg, ...p.cfg }; if (p.cfg && !p.cfg.revisao) { if (cfg.modo === 'ia') cfg.modo = 'hibrido'; cfg.teto = Math.max(cfg.teto, 2000); } }
  let local = null;
  try { local = JSON.parse(localStorage.getItem(CHAVE)); if (valido(local)) carregar(local); } catch (e) {}
  const origem = valido(local) ? local.aguardando ?? local.quando ?? 0 : 0; // 0: não havia partida no aparelho
  const avancouAntes = valido(local) && local.aguardando !== undefined, naAbertura = JSON.stringify(jogo);

  // A fila começa esperando a conta: o que for salvo antes disso é gravado depois, na ordem.
  let semConta = !window.claude?.use, atrasada = false, conectar, pendente = null;
  let fila = new Promise((r) => (conectar = r)).then(() => { repeticoes = 1; return banco && conferir(); });
  let salvoNoAparelho = true, repeticoes = 0; // repetições que restam à gravação em andamento
  const gravarLocal = (p) => { try { localStorage.setItem(CHAVE, JSON.stringify(p)); salvoNoAparelho = true; } catch (e) { salvoNoAparelho = false; } };
  const falhou = () => ($('status').textContent = salvoNoAparelho ? 'Partida salva só neste aparelho (a cópia na conta falhou).' : 'Partida não salva: falharam a cópia na conta e a do aparelho.');
  async function salvar() {
    const p = pacote();
    gravarLocal(p);
    // sem conta ou sem resposta dela: o aviso volta a cada gravação, mesmo depois de um avanço limpar o anterior
    if (atrasada || (semConta && window.claude?.use)) $('status').textContent = SO_APARELHO;
    if (semConta) return;
    const primeiro = !pendente;
    pendente = JSON.parse(JSON.stringify(p));
    if (primeiro) fila = fila.then(gravarNuvem);
  }
  // Documentos têm tamanho limitado: a partida é gravada em pedaços, em dois conjuntos (p0-*, p1-*).
  // O índice só passa a apontar para o conjunto novo depois que ele é relido e conferido, e guarda os dados
  // da cópia anterior, que não é tocada durante a gravação.
  let boa = null, proximo = 0; // última cópia conferida na conta e conjunto onde gravar a próxima
  const soma = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; }; // FNV-1a
  const SO_APARELHO = 'Partida salva só neste aparelho.';
  // Se a conta demora, avisa sem desistir: repetir por cima de uma gravação pendente poderia embaralhá-la.
  async function esperar(promessa) {
    const aviso = setTimeout(() => { atrasada = true; $('status').textContent = SO_APARELHO; }, 15000);
    try { return await promessa; }
    finally { clearTimeout(aviso); atrasada = false; if ($('status').textContent === SO_APARELHO) $('status').textContent = ''; }
  }
  // Indisponibilidade passageira do banco: repete a operação uma vez, depois de uma pausa. Outros erros, não.
  async function tentar(operacao) {
    try { return await esperar(operacao()); }
    catch (e) {
      if (e?.code !== 'unavailable' || !repeticoes) throw e;
      repeticoes--;
      await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1000));
      return await esperar(operacao());
    }
  }
  const lerPartes = async (col, versao, partes, nome = 'p' + versao) => {
    let texto = '';
    for (let i = 0; i < partes; i++) {
      const d = await tentar(() => col.doc(`${nome}-${i}`).get()), t = d.exists ? d.data()?.t : null;
      if (typeof t !== 'string') return null;
      texto += t;
    }
    return texto;
  };
  // Devolve a cópia se estiver completa e íntegra. Índices antigos não têm soma: basta o texto ser legível.
  async function lerCopia(col, c) {
    const texto = await lerPartes(col, c.versao, c.partes);
    if (texto === null || (c.soma !== undefined && (texto.length !== c.tamanho || soma(texto) !== c.soma))) return null;
    let p; try { p = JSON.parse(texto); } catch (e) { return null; }
    return valido(p) ? { p, texto, meta: { versao: c.versao, partes: c.partes, quando: c.quando, tamanho: texto.length, soma: soma(texto) } } : null;
  }
  async function gravarPartes(nome, texto) {
    const partes = Math.ceil(texto.length / 60000);
    for (let i = 0; i < partes; i++) await tentar(() => banco.doc(`${nome}-${i}`).set({ t: texto.slice(i * 60000, (i + 1) * 60000) }));
    if (await lerPartes(banco, 0, partes, nome) !== texto) throw new Error('cópia não confere');
    return partes;
  }
  // Guarda à parte uma versão que seria substituída (outro aparelho, ou partida aberta sem a conta).
  async function reservar(nome, texto, quando) {
    const partes = await gravarPartes(nome, texto);
    await tentar(() => banco.doc(nome).set({ partes, quando, tamanho: texto.length, soma: soma(texto) }));
  }
  const pausa = () => new Promise((r) => setTimeout(r, 200));
  // Roda na fila, antes da primeira gravação. Se falhar, nada é gravado na conta e tenta de novo depois.
  async function conferir() {
    try {
      const ind = await tentar(() => banco.doc('indice').get());
      let copia = null;
      const atual = ind.exists ? ind.data() : null;
      for (const c of atual ? [atual, atual.anterior] : []) if (c && (copia = await lerCopia(banco, c))) break; // a atual; se estragada, a anterior
      boa = copia?.meta || null;
      proximo = atual ? 1 - (boa || atual).versao : 0; // nunca grava por cima da cópia conferida
      if (copia && boa.quando > origem) { // a conta tem uma partida mais nova que a de origem deste aparelho
        while (ocupado) await pausa();
        const mudou = avancouAntes || JSON.stringify(jogo) !== naAbertura;
        // jogo já avançado sobre uma partida do aparelho: ele fica, e a versão da conta vai para a reserva
        if (mudou && origem) await reservar('reserva-' + boa.quando, copia.texto, boa.quando);
        else {
          // sem partida no aparelho, vale a da conta; o que se avançou enquanto isso vai para a reserva
          let visto = null;
          while (ocupado || (mudou && visto !== JSON.stringify(jogo))) {
            if (ocupado) { await pausa(); continue; }
            visto = JSON.stringify(jogo);
            await reservar('reserva-sessao-' + boa.quando, JSON.stringify({ jogo, cfg, quando: Date.now() }), Date.now());
          }
          carregar(copia.p); pendente = null; gravarLocal(copia.p); desenhar();
          conferido = true;
          return true;
        }
      }
      conferido = true;
      gravarLocal(pacote()); // já conferida: o aparelho deixa de marcar "aguardando"
      return true;
    } catch (e) { falhou(); return false; }
  }
  async function gravarNuvem() {
    repeticoes = 1;
    if (banco && !conferido && !(await conferir())) pendente = null; // o aparelho já tem a partida
    const p = pendente; pendente = null;
    if (!p || !banco) return;
    delete p.aguardando;
    try {
      const texto = JSON.stringify(p), versao = proximo;
      const meta = { versao, partes: Math.ceil(texto.length / 60000), quando: p.quando, tamanho: texto.length, soma: soma(texto) };
      await gravarPartes('p' + versao, texto);
      await tentar(() => banco.doc('indice').set(boa ? { ...meta, anterior: boa } : meta));
      boa = meta; proximo = 1 - versao;
    } catch (e) { falhou(); }
  }

  // ---------- telas ----------
  const lider = (r) => Object.keys(r).reduce((a, b) => (r[b] > r[a] ? b : a));
  const cor = (id) => `var(--${id}, var(--suave))`;
  const SUB_DE = Object.fromEntries(Geo.paises.map((x) => [x[0], x[2]]).concat(Geo.territorios.map((x) => [x[0], x[2]])));
  const BANDEIRAS = { BRA: ['🇧🇷', 256, 188], USA: ['🇺🇸', 164, 90], CHN: ['🇨🇳', 566, 100], RUS: ['🇷🇺', 540, 46], DEU: ['🇩🇪', 381, 66] };
  const CAMADAS = { regioes: 'Regiões', influencia: 'Influência', aliancas: 'Alianças', conflitos: 'Conflitos', territorio: 'Territórios' };
  // países sem contorno nesta escala aparecem como pontos [longitude, latitude]
  const PONTOS = { AND: [1.6, 42.5], ATG: [-61.8, 17.1], BHR: [50.6, 26], BRB: [-59.5, 13.2], COM: [43.9, -11.9], CPV: [-23.6, 15.1], DMA: [-61.4, 15.4], FSM: [158.2, 6.9], GRD: [-61.7, 12.1], KIR: [173, 1.4], KNA: [-62.7, 17.3], LCA: [-61, 13.9], LIE: [9.5, 47.2], MCO: [7.4, 43.7], MDV: [73.5, 4.2], MHL: [171.2, 7.1], MLT: [14.4, 35.9], MUS: [57.6, -20.3], NRU: [166.9, -0.5], PLW: [134.6, 7.5], SGP: [103.8, 1.35], SMR: [12.5, 43.9], STP: [6.7, 0.3], SYC: [55.5, -4.7], TON: [-175.2, -21.1], TUV: [179.2, -8.5], VAT: [12.45, 41.9], VCT: [-61.2, 13.2], WSM: [-172.1, -13.8] };
  let orgMapa = 'H4';
  function territorio() {
    const s = jogo.estado;
    const orgs = Org.ativas(s), org = orgs.find((o) => o.id === orgMapa) || orgs[0];
    const emGuerra = new Set(s.guerras.flatMap((g) => [g.a, g.b])), emIncidente = new Set(s.incidentes?.filter((x) => x.fase !== 'acordo').flatMap((x) => [x.a, x.b]));
    const especial = (k) => (camada === 'aliancas' ? (org.membros.includes(k) ? (org.lider === k ? 'fill:var(--DEU)' : 'fill:var(--realce)') : 'fill:var(--terra)')
      : camada === 'conflitos' ? (emGuerra.has(k) ? 'fill:var(--CHN)' : emIncidente.has(k) ? 'fill:#d98a2b' : s.nac[k]?.crise > s.turno ? 'fill:#8d6f3a' : 'fill:var(--terra)') : null);
    const pontos = Object.entries(PONTOS).map(([k, [lon, lat]]) => `<circle cx="${(lon + 180) * 2}" cy="${(84 - lat) * 2}" r="2.6" data-regiao="${SUB_DE[k]}" stroke="var(--tinta)" stroke-width=".6" style="${especial(k) || `fill:var(--r-${W.regiaoDe(SUB_DE[k])})`}"/>`).join('');
    const areas = Object.keys(Mapa).map((k) => {
      if (especial(k)) return `<path d="${Mapa[k]}" data-regiao="${SUB_DE[k] || 'af_norte'}" style="${especial(k)}"/>`;
      const sub = SUB_DE[k] || 'af_norte', o = s.ocupacoes[sub], l = lider(s.influencia[sub]), v = s.influencia[sub][l];
      let estilo = IDS.includes(k) ? `fill:var(--${k})` : 'fill:var(--terra)';
      if (!IDS.includes(k) && camada === 'regioes') estilo = `fill:var(--r-${W.regiaoDe(sub)})`;
      if (!IDS.includes(k) && camada === 'influencia') estilo = `fill:${cor(l)};fill-opacity:${v >= D.DOMINIO ? 0.75 : 0.15 + v / 160}`;
      if (!IDS.includes(k) && o) estilo = `fill:${cor(o.por)};fill-opacity:.6;stroke:var(--ruim);stroke-width:1.2;stroke-dasharray:3 2`;
      return `<path d="${Mapa[k]}" data-regiao="${sub}" style="${estilo}"/>`;
    }).join('');
    const marcas = Object.entries(BANDEIRAS).map(([id, [b, x, y]]) => `<g data-pais="${id}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="13" fill="var(--folha)" stroke="var(--${id})" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" style="font-size:14px">${b}</text></g>`).join('');
    const legenda = camada === 'aliancas' ? '<span><i style="background:var(--realce)"></i>Membro</span><span><i style="background:var(--DEU)"></i>Lidera</span>'
      : camada === 'conflitos' ? '<span><i style="background:var(--CHN)"></i>Guerra</span><span><i style="background:#d98a2b"></i>Incidente diplomático</span><span><i style="background:#8d6f3a"></i>Em crise</span>'
      : camada === 'regioes' ? Object.entries(D.REGIOES).map(([k, r]) => `<span><i style="background:var(--r-${k})"></i>${r.nome}</span>`).join('')
      : IDS.map((id) => `<span><i style="background:var(--${id})"></i>${nome(id)}</span>`).join('');
    let detalhe = 'Toque no mapa para ver a sub-região, ou numa bandeira para escolher o país.';
    if (regiao && D.SUB[regiao]) detalhe = `<b>${D.SUB[regiao][0]}</b> (${D.REGIOES[W.regiaoDe(regiao)].nome}): ${Object.entries(s.influencia[regiao]).filter((x) => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => `${tag(id)} ${Math.round(v)}%`).join(' · ')}<br><span class="suave">Benefício: ${D.BENEFICIOS[regiao].texto}. Resistência a invasão: ${D.BENEFICIOS[regiao].resistencia}/100. Chance de sucesso hoje: ${IDS.map((id) => { const c = M.chance(s, id, regiao); return `${id} ${c ? Math.round(c * 100) + '%' : 'sem poder'}`; }).join(', ')}.${Object.entries(s.coacao?.[regiao] || {}).filter(([, v]) => v >= 1).map(([o]) => ` Sob intimidação de ${nome(o)}.`).join('')}${s.ocupacoes[regiao] ? ` Ocupada por ${nome(s.ocupacoes[regiao].por)}${s.ocupacoes[regiao].legal ? ' com autorização' : ' sem autorização'} da ONU.` : ''}</span>`;
    return `<div class="mapa-caixa"><div class="rolar" id="rolagem"><svg class="mundo" style="width:${ampliado ? 260 : 100}%" viewBox="0 0 720 284" role="img" aria-label="Mapa-múndi por país">${areas}${pontos}${camada === 'regioes' || camada === 'influencia' ? marcas : ''}</svg></div>
      <div class="camadas">${Object.entries(CAMADAS).map(([k, t]) => `<button data-camada="${k}" aria-pressed="${k === camada}">${t}</button>`).join('')}<button data-acao="ampliar">${ampliado ? '−' : '+'}</button></div>
      ${camada === 'aliancas' ? `<div class="folha"><select id="org-mapa" aria-label="Organização no mapa">${orgs.map((o) => `<option value="${o.id}" ${o.id === org.id ? 'selected' : ''}>${esc(o.nome)} (${o.membros.length})</option>`).join('')}</select></div>` : ''}
      <div class="legenda">${legenda}</div></div>
      <p class="detalhe">${detalhe}</p>`;
  }
  function numerosGlobais() {
    const s = jogo.estado, c = W.ISOS.map((i) => W.cap(s, i)), soma = (f) => c.reduce((a, x) => a + f(x), 0), pib = soma((x) => x.pib);
    return [['PIB mundial', 'US$ ' + n1(pib / 1000) + ' tri'], ['População', n1(W.ISOS.reduce((a, i) => a + (s.paises[i]?.pop ?? s.nac[i].pop), 0) / 1000) + ' bi'], ['Tecnologia*', Math.round(soma((x) => x.tec * x.pib) / pib)], ['Estabilidade*', Math.round(soma((x) => x.estab * x.pib) / pib) + '%']]
      .map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  }
  function cartaoPais() {
    const s = jogo.estado, id = IDS.includes(paisAtual) ? paisAtual : 'BRA', p = s.paises[id], a = s.anais.slice(-30), v = a.map((x) => x.p[id].pib).concat(p.pib);
    const min = Math.min(...v), max = Math.max(...v), pts = v.map((n, i) => `${i / Math.max(1, v.length - 1) * 300},${56 - (n - min) / (max - min || 1) * 50}`).join(' ');
    return `<div class="folha cartao" style="--c:var(--${id})"><h3>${BANDEIRAS[id][0]} ${nome(id)}</h3>
      ${dl([['PIB', bi(p.pib)], ['Crescimento ao ano', sinal2(p.cresc) + '%'], ['População (mi)', n1(p.pop)], ['Influência (0 a 100)', n1(W.influencia(s, id).total)], ['Estabilidade*', Math.round(p.estabilidade)], ['Aprovação*', Math.round(p.aprovacao)]])}
      ${a.length ? `<p class="suave">PIB de ${a[0].ano} até hoje</p><svg viewBox="0 0 300 60" role="img" aria-label="Evolução do PIB"><polyline fill="none" stroke="var(--${id})" stroke-width="2.5" points="${pts}"/></svg>` : ''}
      <div class="botoes"><button data-ver="${id}">Ver o país completo</button></div></div>`;
  }
  function cartoes() {
    const s = jogo.estado, id = IDS.includes(paisAtual) ? paisAtual : 'BRA', g = Projetos.prog(s, id);
    const top = W.ISOS.map((i) => [i, W.influencia(s, i).total]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return `${cartaoPais()}
      <div class="folha"><h3>Projetos em andamento, ${nome(id)}</h3>${g.lista.slice(0, 5).map((x) => `<div class="linha"><span>${Projetos.CAT[x.k][0]}</span><span class="num">${Math.round(x.f * 100)}%</span></div><div class="barra" style="--c:var(--realce)"><i style="width:${x.f * 100}%"></i></div>`).join('') || '<p class="suave">Nenhum agora.</p>'}</div>
      <div class="folha"><h3>Influência mundial</h3><ol class="ranking">${top.map(([i, v]) => `<li><button class="reg" data-ver="${i}"><span>${esc(nome(i))}</span><span class="num">${n1(v)}</span></button></li>`).join('')}</ol></div>
      <div class="folha"><h3>As cinco grandes regiões</h3><ul>${Object.entries(D.REGIOES).map(([k, r]) => { const [l, v] = W.placarRegiao(s, k)[0]; return `<li><button class="reg" data-grande="${k}"><span><i class="ponto" style="background:var(--r-${k})"></i>${r.nome}</span><span>${tag(l)} ${Math.round(v)}% ${v >= D.DOMINIO ? 'domina' : 'lidera'}</span></button></li>`; }).join('')}</ul>
        <p class="suave">Vence quem dominar as cinco, com ${D.DOMINIO}% ou mais em cada. ${IDS.map((i) => `${tag(i)} ${W.regioesDe(s, i).length}/${D.VITORIA}`).join(' · ')}</p></div>
      <div class="folha"><h3>Últimos acontecimentos</h3><ul>${s.eventos.slice(-6).reverse().map((e) => `<li><span class="suave">${quando(e.t)}</span><br>${esc(e.texto)}</li>`).join('') || '<li>Nada ainda. Toque em Avançar.</li>'}</ul></div>`;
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
    return `${jogo.curso ? '<p class="folha aviso">Este mês ficou pela metade. Toque em “Continuar o mês”; o que já foi respondido não é pedido de novo.</p>' : ''}${s.vencedores.length ? `<p class="folha"><b>Domínio mundial:</b> ${s.vencedores.map(nome).join(', ')}.</p>` : ''}${guerras()}${Observatorio.relatorio(ultimo)}${territorio()}${cartoes()}
    <details id="d-rel"><summary>Relações e hegemonia</summary>${mapa()}
    <h2>Hegemonia</h2><div class="folha">${ordem.map((id) => `<div class="linha"><span>${tag(id)} ${nome(id)}</span><b class="num">${n1(h[id].total)}</b></div><div class="barra" style="--c:var(--${id})"><i style="width:${Math.min(100, h[id].total * 2)}%"></i></div>`).join('')}
    ${grafico()}<p class="suave">Índice de 0 a 100 dividido entre os cinco. Pesos: ${Object.entries(M.PESOS).map(([k, v]) => `${({ industria: 'indústria', prestigio: 'prestígio' })[k] || k} ${v * 100}%`).join(', ')}.</p></div>
    </details><h2>Crises em curso</h2><div class="folha">${s.crises.length ? `<ul>${s.crises.map((c) => `<li>${esc(c.nome)}, ${c.pais ? nome(c.pais) : 'mundial'} <span class="suave">(mais ${c.meses} meses)</span></li>`).join('')}</ul>` : 'Nenhuma agora.'}</div>`;
  }
  const dl = (campos) => `<dl>${campos.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const bi = (v) => 'US$ ' + Math.round(v).toLocaleString('pt-BR') + ' bi';
  const pct = (v) => n1(v) + '%';
  const sinal2 = (v) => (v > 0 ? '+' : '') + n1(v);
  const sec = (id, t, corpo) => `<details id="d-${id}"><summary>${t}</summary>${corpo}</details>`;
  const barra = (t, v) => `<div class="linha"><span>${t}</span><span class="num">${Math.round(v)}</span></div><div class="barra" style="--c:var(--realce)"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div>`;
  const escolhaPais = (attr, atual) => `<div class="botoes">${IDS.map((id) => `<button data-${attr}="${id}" aria-pressed="${id === atual}">${id}</button>`).join('')}</div>`;
  function telaPaises() {
    const s = jogo.estado, id = paisAtual;
    if (!IDS.includes(id)) return `${escolhaPais('pais', id)}<div class="folha">${Observatorio.seletorPais(s, id)}</div>${Observatorio.pais(s, id)}`;
    const p = s.paises[id], perfil = D.PERFIS[id], mem = jogo.memorias[id], e = p.eco, so = p.soc, pol = p.pol, W = MundoDados;
    const causas = (o) => Object.entries(o).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k, v]) => `<li>${esc(k)}: <b class="num">${sinal2(v)}</b></li>`).join('') || '<li>Nada relevante.</li>';
    const inimigos = Politica.inimigos(s, id);
    return `${escolhaPais('pais', id)}<div class="folha">${Observatorio.seletorPais(s, id)}</div><div class="folha pais" style="--c:var(--${id})"><h3>${perfil.nome}</h3>
      <p class="suave">${esc(M.NOMES[id][p.governante])}, personagem fictício. ${W.POLITICA[id].sistema}; governo de ${pol.partidos[pol.governo].nome}. Risco ${perfil.risco}/10. Aliados: ${M.aliados(s, id).map(nome).join(', ') || 'nenhum'}.${inimigos.length ? ` <b>Em guerra com ${inimigos.map(nome).join(', ')}.</b>` : ''}</p>
      ${dl([['PIB real', bi(p.pib)], ['PIB por paridade', bi(e.ppp)], ['Crescimento', pct(p.cresc)], ['Inflação', pct(p.inflacao)], ['Desemprego', pct(p.desemprego)], ['População (mi)', n1(p.pop)], ['Aprovação*', Math.round(p.aprovacao)], ['Estabilidade*', Math.round(p.estabilidade)]])}
      ${sec('eco', 'Economia', dl([['PIB nominal', bi(e.nominal)], ['Juros', pct(e.taxa)], ['Câmbio (100 = início)*', Math.round(e.cambio)], ['Reservas', bi(e.reservas)], ['Dívida pública', Math.round(p.divida / p.pib * 100) + '% PIB'], ['Dívida externa*', Math.round(e.divExt) + '% PIB'], ['Exportações', bi(e.exp)], ['Importações', bi(e.imp)], ['Saldo comercial', bi(e.saldo)], ['Consumo', bi(e.consumo)], ['Investimento', pct(e.invest) + ' PIB'], ['Invest. estrangeiro', bi(e.ied)], ['Impostos (gov. central)', pct(e.arrec) + ' PIB'], ['Gastos*', pct(e.gasto) + ' PIB'], [e.fiscal >= 0 ? 'Superávit fiscal' : 'Déficit fiscal', pct(Math.abs(e.fiscal)) + ' PIB'], ['Produtividade*', Math.round(e.produtividade)]]) +
        `<p><b>Setores (% do PIB)*</b></p>${Object.entries(e.setores).map(([k, v]) => barra(({ agro: 'Agro', industria: 'Indústria', servicos: 'Serviços', energia: 'Energia', tecnologia: 'Tecnologia' })[k], v)).join('')}
        <p><b>Dependências de fora</b></p><ul>${Object.entries(W.BENS).filter(([, b]) => b.dep[id] >= 0.3).map(([k, b]) => `<li>${b.nome}: precisa ${Math.round(b.dep[id] * 100)}%${e.falta[k] > 0.005 ? `, <b class="ruim">faltando ${Math.round(e.falta[k] * 100)}%</b>` : ''}</li>`).join('') || '<li>Pouca.</li>'}</ul>`)}
      ${sec('porque', 'Por que mudou', `<p><b>No crescimento (pontos ao ano)</b></p><ul>${causas(p.causas.cresc)}</ul><p><b>Na inflação</b></p><ul>${causas(p.causas.inf)}</ul>`)}
      ${sec('soc', 'Sociedade', dl([['Nascimentos por mil', n1(so.nasc)], ['Mortes por mil', n1(so.mort)], ['Expectativa de vida', n1(so.expvida)], ['0 a 14 anos', pct(so.jovens)], ['65 ou mais', pct(so.idosos)], ['Migração líquida por mil', sinal2(so.migracao)], ['Urbanização', pct(so.urban)], ['Anos de estudo*', n1(so.escolar)], ['Qualificação*', Math.round(so.qualif)], ['Desigualdade (Gini)', n1(so.gini)], ['Pobreza*', pct(so.pobreza)], ['Renda média (PPC, US$)', Math.round(so.renda).toLocaleString('pt-BR')], ['Acesso à saúde*', Math.round(so.saude)], ['Condições de vida*', Math.round(so.condicoes)], ['Participação no trabalho*', pct(so.particip)]]))}
      ${sec('pol', 'Política interna', `<p><b>${W.POLITICA[id].legislativo}</b> (base do governo: ${Math.round(Politica.apoio(s, id))}%)</p><ul>${pol.partidos.map((x, i) => `<li>${esc(x.nome)} <span class="suave">${x.linha}${pol.coalizao.includes(i) ? ', na base' : ', oposição'}</span> <b class="num">${n1(x.cadeiras)}%</b></li>`).join('')}</ul>
        <p><b>Ministros:</b> ${Object.entries(pol.ministros).map(([k, v]) => `${k}: ${esc(v)}`).join('; ')}.</p><p><b>Grupos (0 a 100)</b></p>${Object.entries(pol.grupos).map(([k, v]) => barra(k, v)).join('')}<p><b>Regiões internas</b></p>${pol.regionais.map((r) => barra(r.nome, r.satisf)).join('')}`)}
      ${sec('geo', 'Geografia e infraestrutura', `<p>${W.GEOGRAFIA[id].texto}</p><p><b>Recursos*</b></p>${Object.entries(p.geo.recursos).map(([k, v]) => barra(({ petroleo: 'Petróleo', gas: 'Gás', minerais: 'Minerais', agro: 'Agricultura', agua: 'Água' })[k], v)).join('')}<p><b>Infraestrutura*</b></p>${Object.entries(p.geo.infra).map(([k, v]) => barra(({ portos: 'Portos', ferrovias: 'Ferrovias', rodovias: 'Rodovias', energia: 'Rede de energia', digital: 'Rede digital' })[k], v)).join('')}`)}
      ${sec('forca', 'Forças e tecnologia', dl([['Tecnologia*', n1(p.tec)], ['Defesa*', n1(p.defesa)], ['Gasto militar', pct(p.militar) + ' PIB'], ['Indústria', pct(p.industria) + ' PIB'], ['Acordos rompidos', p.rupturas], ['Poder de ameaça*', Math.round(M.poder(s, id))], ['Arsenal nuclear', p.nuclear ? 'sim' : 'não']]))}
      ${Observatorio.prioridades(s, id)}${Observatorio.programas(s, id)}${Observatorio.iniciativasDe(s, id)}${Observatorio.influencia(s, id)}${telaPlano(s, id)}${Observatorio.tratados(s, id)}${Observatorio.lacos(s, id)}
      ${sec('car', 'Caráter e memória secreta', `<p><b>Prioridades:</b> ${perfil.prioridades.map(esc).join('; ')}.</p><p><b>Linhas vermelhas:</b> ${perfil.linhas.map(esc).join('; ')}.</p>
      ${[['Última justificativa', mem.ultima], ['Última conta sobre guerra ou invasão', mem.invasao], ['Curto prazo', mem.curto], ['Médio prazo', mem.medio], ['Longo prazo', mem.longo], ['Notas', mem.notas]].filter((x) => x[1]).map(([k, v]) => `<p><b>${k}:</b> ${esc(v)}</p>`).join('')}`)}</div>
      <p class="suave">* Índice ou hipótese do modelo, não é dado coletado.</p>` +
    `<h2>Perguntar a um governo</h2><div class="folha">${sample ? `<label for="c-pais">Governo</label><select id="c-pais">${IDS.map((o) => `<option value="${o}" ${o === consulta.pais ? 'selected' : ''}>${nome(o)}</option>`).join('')}</select>
    <label for="c-perg">Pergunta</label><input id="c-perg" maxlength="300" value="${esc(consulta.pergunta)}"><div class="botoes"><button data-acao="perguntar">Perguntar</button></div><p id="c-resp">${esc(consulta.resposta)}</p><p class="suave">Ele também pode blefar. A conversa não muda a simulação.</p>` : 'Disponível quando esta página é aberta no Claude.'}</div>`;
  }

  function guerras() {
    const s = jogo.estado;
    return s.guerras.map((g) => `<p class="folha aviso"><b>Guerra:</b> ${nome(g.a)} atacou ${nome(g.b)} em ${quando(g.t)}. ${Math.abs(g.placar) < 10 ? 'Equilibrada' : (g.placar > 0 ? nome(g.a) : nome(g.b)) + ' leva vantagem'} (${Math.round(Math.abs(g.placar))} de 100). Baixas estimadas: ${[g.a, g.b].map((o) => `${o} ${Math.round(g.baixas[o])} mil`).join(', ')}.${Object.entries(g.apoios).map(([o, x]) => ` ${nome(o)} apoia ${nome(x.lado)}.`).join('')}</p>`).join('');
  }
  function relacoesBilaterais() {
    const s = jogo.estado, [a, b] = parAtual.split('-'), x = s.bil[parAtual], i = Politica.interesses(s, a, b), j = Politica.interesses(s, b, a);
    const situacao = Politica.guerraEntre(s, a, b) ? 'em guerra' : s.rompidas[parAtual] ? 'relações rompidas' : (s.treguas[parAtual] || 0) > s.turno ? 'trégua até ' + quando(s.treguas[parAtual]) : 'relações reconhecidas';
    const dep = (o, v) => `${nome(o)}: exporta ${n1(v.exporta_para_ele_pct_pib)}% do PIB para o outro${v.depende_dele_em.length ? '; depende dele em ' + v.depende_dele_em.join(', ') : ''}.`;
    return `<h2>Relação entre dois países</h2><div class="folha"><select id="par" aria-label="Par de países">${Object.keys(s.bil).map((k) => `<option value="${k}" ${k === parAtual ? 'selected' : ''}>${k.split('-').map(nome).join(' e ')}</option>`).join('')}</select>
      ${dl([['Afinidade', Math.round(s.relacoes[parAtual])], ['Confiança', Math.round(x.confianca)], ['Situação', situacao]])}<p>${dep(a, i)}<br>${dep(b, j)}</p>
      <p>${i.disputa_regioes.length ? 'Disputam: ' + i.disputa_regioes.join(', ') + '.' : 'Sem disputa de influência relevante.'}</p>
      <p><b>Histórico</b></p><ul>${x.hist.slice().reverse().slice(0, 20).map(([t, txt]) => `<li><span class="suave">${quando(t)}</span> ${esc(txt)}</li>`).join('') || '<li>Sem episódios ainda.</li>'}</ul></div>
      <h2>Organizações</h2><div class="folha"><p>${Org.ativas(s).filter((o) => o.fundadores).length} criadas nesta partida; ${s.multi.filter((x) => x.status !== 'encerrado').length} tratados multilaterais.</p><div class="botoes"><button data-acao="ver-orgs">Ver organizações, membros e tratados mundiais</button></div></div>`;
  }
  const TIPO_NOTICIA = { fato: 'Fato confirmado', declaracao: 'Declaração oficial', analise: 'Análise', editorial: 'Editorial', nao_verificado: 'Não verificado' };
  function telaImprensa() {
    const s = jogo.estado, lista = s.noticias.filter((n) => filtroImprensa === 'todos' || n.tipo === filtroImprensa).slice().reverse().slice(0, 60);
    return `<h2>Imprensa mundial</h2><div class="folha"><label for="filtro">Mostrar</label><select id="filtro"><option value="todos">Tudo</option>${Object.entries(TIPO_NOTICIA).map(([k, v]) => `<option value="${k}" ${k === filtroImprensa ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      ${lista.map((n) => `<div class="folha"><p class="suave">${esc(n.veiculo)} · ${esc(n.editoria)} · ${quando(n.t)} · <b${n.tipo === 'nao_verificado' ? ' class="ruim"' : ''}>${TIPO_NOTICIA[n.tipo]}</b></p><h3>${esc(n.titulo)}</h3><p>${esc(n.texto)}</p></div>`).join('') || '<div class="folha">Nenhuma publicação ainda. Avance um mês.</div>'}
      <h2>Veículos</h2><div class="folha"><ul>${MundoDados.IMPRENSA.map((v) => `<li><b>${v.nome}</b> ${v.pais ? tag(v.pais) : ''}<br><span class="suave">Linha ${v.linha}; público: ${v.publico}; credibilidade ${Math.round(v.cred * 100)}, alcance ${Math.round(v.alcance * 100)}.</span></li>`).join('')}</ul></div>`;
  }

  function telaDiplomacia() {
    const s = jogo.estado, msgs = jogo.mensagens.concat(jogo.curso?.mensagens || []).slice().reverse();
    return `${guerras()}${relacoesBilaterais()}<h2>Acordos em vigor</h2><div class="folha">${s.acordos.length ? `<ul>${s.acordos.map((a) => `<li>${tag(a.de)} ${tag(a.para)} <b>${M.TIPOS_ACORDO[a.tipo]}</b> <span class="suave">até ${quando(a.ate)}</span><br>${esc(a.texto)}</li>`).join('')}</ul>` : 'Nenhum ainda.'}</div>
    <h2>Propostas esperando resposta</h2><div class="folha">${s.propostas.length ? `<ul>${s.propostas.map((p) => `<li>${tag(p.de)} para ${tag(p.para)} <b>${M.TIPOS_ACORDO[p.tipo]}</b><br>${esc(p.texto)}</li>`).join('')}</ul>` : 'Nenhuma.'}</div>
    <h2>Propostas de outros países</h2><div class="folha">${s.ofertas.length ? `<ul>${s.ofertas.map((o) => `<li>${esc(nome(o.de))} propõe ${W.TRATADOS[o.tipo].toLowerCase()} a ${tag(o.para)}</li>`).join('')}</ul>` : 'Nenhuma esperando.'}<p class="suave">Os tratados com o resto do mundo aparecem em cada país e no Observatório.</p></div>
    <h2>Mentiras não descobertas</h2><div class="folha">${(s.farsas || []).length ? `<ul>${s.farsas.map((f) => `<li>${tag(f.de)} ${f.regiao ? 'enganou ' + D.SUB[f.regiao][0] : 'blefou contra ' + nome(f.alvo)} <span class="suave">${quando(f.t)}</span></li>`).join('')}</ul>` : 'Nenhuma.'}<p class="suave">Só você vê. Os outros só ficam sabendo se for descoberto.</p></div>
    <h2>Operações secretas</h2><div class="folha">${(s.segredos || []).length ? `<ul>${s.segredos.slice().reverse().map((x) => `<li>${tag(x.autor)} ${x.tipo} contra ${tag(x.vitima)} <span class="suave">${quando(x.t)}, ${x.deuCerto ? 'deu certo' : 'falhou'}</span><br>${x.publico ? 'Já é público.' : x.sabem.length ? 'Flagrado por ' + x.sabem.map(nome).join(', ') + '.' : 'Ninguém sabe.'}</li>`).join('')}</ul>` : 'Nenhuma.'}<p class="suave">Só você vê tudo. Ficam aqui por 12 meses.</p></div>
    <h2>Conselho de Segurança</h2><div class="folha">${window.ONU.conselho(s) ? `<p class="suave">Órgão de ${esc(window.ONU.conselho(s).org.nome)}. Veto: ${window.ONU.conselho(s).veto.map(tag).join(' ') || 'ninguém'}.</p>` : '<p>Não existe no momento: não há organização universal.</p>'}<p>Passa com ${D.MAIORIA_ONU} de 15 votos e sem veto. Apoio esperado das 10 cadeiras regionais, pela influência de cada um: ${IDS.map((id) => `${tag(id)} ${n1(M.votosEsperados(s, id))}`).join(' · ')}</p>${(s.resolucoes || []).map((r) => `<p>${tag(r.de)} pede para intervir em ${D.SUB[r.regiao][0]}. Votação no próximo mês.</p>`).join('')}
      <ul>${s.eventos.filter((e) => e.tipo === 'onu').reverse().slice(0, 8).map((e) => `<li><span class="suave">${quando(e.t)}</span><br>${esc(e.texto)}</li>`).join('') || '<li>Nenhum pedido ainda.</li>'}</ul></div>
    <h2>Sanções e tarifas</h2><div class="folha">${Object.keys(s.sancoes).length + Object.values(s.tarifas).filter(Boolean).length ? `<ul>${Object.keys(s.sancoes).map((k) => { const [a, b] = k.split('>'); return `<li>${nome(a)} sanciona ${nome(b)}</li>`; }).join('')}${Object.entries(s.tarifas).filter((x) => x[1]).map(([k, v]) => { const [a, b] = k.split('>'); return `<li>${nome(a)} tarifa ${nome(b)} (nível ${v})</li>`; }).join('')}</ul>` : 'Nada em vigor.'}</div>
    <h2>Mensagens</h2><div class="folha">${msgs.length ? `<ul>${msgs.map((m) => `<li>${tag(m.de)} para ${m.para === 'TODOS' ? 'todos' : tag(m.para)} <span class="suave">${quando(m.t)}</span><br>${esc(m.texto)}</li>`).join('')}</ul>` : 'Só há mensagens quando os governos usam o Claude.'}<p class="suave">Você vê tudo, inclusive as privadas. O que é dito pode ser falso: compare com a linha do tempo.</p></div>`;
  }
  const VISOES = { cronologia: 'Cronologia', rankings: 'Rankings', relatorio: 'Relatório', consequencias: 'Consequências' };
  function graficoAnual(campo, titulo) {
    const a = jogo.estado.anais;
    if (a.length < 2) return '';
    const v = a.flatMap((x) => IDS.map((id) => x.p[id][campo])), min = Math.min(...v), max = Math.max(...v) || 1, y = (n) => 130 - (n - min) / (max - min || 1) * 120;
    return `<p><b>${titulo}</b></p><svg viewBox="0 0 360 150" role="img" aria-label="${titulo} ao longo dos anos"><text x="0" y="12">${Math.round(max).toLocaleString('pt-BR')}</text><text x="0" y="132">${Math.round(min).toLocaleString('pt-BR')}</text>${IDS.map((id) => `<polyline fill="none" stroke="var(--${id})" stroke-width="2" points="${a.map((x, i) => `${40 + i / (a.length - 1) * 316},${y(x.p[id][campo])}`).join(' ')}"/>`).join('')}<text x="40" y="146">${a[0].ano}</text><text x="356" y="146" text-anchor="end">${a[a.length - 1].ano}</text></svg>`;
  }
  function telaHistoria() {
    const s = jogo.estado, anos = Historia.anos(s), ano = anos.includes(anoVisto) ? anoVisto : anos[anos.length - 1];
    let corpo = '';
    if (visao === 'cronologia') {
      const avisos = jogo.avisos.slice().reverse().slice(0, 12);
      corpo = `<div class="folha"><label for="h-tipo">Tipo</label><select id="h-tipo">${Object.entries({ '': 'Tudo', guerra: 'Guerras', acordo: 'Tratados e organizações', politica: 'Eleições e governos', crise: 'Crises', nuclear: 'Nuclear', projeto: 'Projetos', espaco: 'Espaço' }).map(([k, v]) => `<option value="${k}" ${k === filtroTipo ? 'selected' : ''}>${v}</option>`).join('')}</select><label for="h-pais">País</label><select id="h-pais"><option value="">Todos</option>${W.ISOS.map((i) => [i, W.nome(i)]).sort((a, b) => a[1].localeCompare(b[1], 'pt')).map(([i, n]) => `<option value="${i}" ${i === filtroPais ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><label for="ano-visto">Ano</label><select id="ano-visto">${anos.slice().reverse().map((a) => `<option ${a === ano ? 'selected' : ''}>${a}</option>`).join('')}</select>
        ${resumoDecada(s, ano)}<ul>${Historia.cronologia(s, ano, filtroTipo ? [filtroTipo] : null).filter((e) => !filtroPais || e[3].includes(W.nome(filtroPais))).slice().reverse().slice(0, 150).map(([t, tipo, pais, texto]) => `<li><span class="suave">${quando(t)}</span><br>${pais ? tag(pais) + ' ' : ''}${esc(texto)}</li>`).join('') || '<li>Nada registrado.</li>'}</ul></div>
        ${avisos.length ? `<details id="d-avisos" class="folha"><summary>Recusas e falhas recentes</summary><ul>${avisos.map((a) => `<li><span class="suave">${quando(a.t)}</span> ${esc(a.texto)}</li>`).join('')}</ul></details>` : ''}`;
    } else if (visao === 'rankings') {
      const rank = (t, f, fmt) => `<p><b>${t}</b></p><ol>${[...IDS].sort((a, b) => f(b) - f(a)).map((id) => `<li>${nome(id)} <span class="num">${fmt(f(id))}</span></li>`).join('')}</ol>`;
      const h = M.hegemonia(s);
      corpo = `<div class="folha">${rank('PIB', (id) => s.paises[id].pib, bi)}${rank('PIB por paridade', (id) => s.paises[id].eco.ppp, bi)}${rank('Grandes regiões dominadas', (id) => W.regioesDe(s, id).length, (v) => v)}${rank('Poder (hegemonia)', (id) => h[id].total, n1)}</div>
        <div class="folha">${graficoAnual('pib', 'PIB real (US$ bi)')}${graficoAnual('poder', 'Hegemonia')}${graficoAnual('pop', 'População (mi)')}${graficoAnual('pobreza', 'Pobreza (%)')}<p>${IDS.map(tag).join(' ')}</p></div>`;
    } else if (visao === 'relatorio') {
      const lista = s.anais.map((x) => x.ano);
      const [de, ate] = periodo && lista.includes(periodo[0]) ? periodo : [lista[Math.max(0, lista.length - 11)], lista[lista.length - 1]];
      const r = Historia.relatorio(s, de, ate);
      const op = (atual) => lista.map((a) => `<option ${a === atual ? 'selected' : ''}>${a}</option>`).join('');
      corpo = `<div class="folha"><label for="de">De</label><select id="de">${op(de)}</select><label for="ate">Até</label><select id="ate">${op(ate)}</select></div>` + (lista.length < 2 || de >= ate ? '<div class="folha">O relatório precisa de pelo menos um ano completo de história.</div>' :
        `<div class="folha"><p><b>${r.de} a ${r.ate}</b></p><ul>${IDS.map((id) => `<li>${tag(id)} PIB ${sinal2(r.mudancas[id].pib)}%, poder ${sinal2(r.mudancas[id].poder)}, população ${sinal2(r.mudancas[id].pop)} mi</li>`).join('')}</ul>
          <p>Ascensão: <b>${nome([...IDS].sort((a, b) => r.mudancas[b].poder - r.mudancas[a].poder)[0])}</b>. Declínio: <b>${nome([...IDS].sort((a, b) => r.mudancas[a].poder - r.mudancas[b].poder)[0])}</b>.</p></div>
        <div class="folha"><p><b>Acontecimentos marcantes (${r.marcos.length})</b></p><ul>${r.marcos.slice(-60).reverse().map(([t, , p, x]) => `<li><span class="suave">${quando(t)}</span> ${p ? tag(p) + ' ' : ''}${esc(x)}</li>`).join('') || '<li>Nenhum.</li>'}</ul></div>`);
    } else {
      const c = Historia.consequencias(s).reverse();
      corpo = c.map((x) => `<div class="folha"><p><span class="suave">${quando(x.t)}</span><br>${esc(x.texto)}</p>${x.antes && x.depois ? `<p class="suave">${nome(x.pais)}, um ano antes e dois depois: PIB ${bi(x.antes.pib)} → ${bi(x.depois.pib)}; pobreza ${pct(x.antes.pobreza)} → ${pct(x.depois.pobreza)}; poder ${n1(x.antes.poder)} → ${n1(x.depois.poder)}. Outros fatores também agiram no período.</p>` : '<p class="suave">Ainda não passou tempo para comparar.</p>'}</div>`).join('') || '<div class="folha">Nenhuma guerra, invasão ou ruptura até agora.</div>';
    }
    return `<h2>História</h2><div class="botoes">${Object.entries(VISOES).map(([k, v]) => `<button data-visao="${k}" aria-pressed="${k === visao}">${v}</button>`).join('')}</div>
      ${corpo}`;
  }
  function telaAjustes() {
    const op = (v, t, atual) => `<option value="${v}" ${v == atual ? 'selected' : ''}>${t}</option>`;
    return `<h2>Quem governa</h2><div class="folha">
      <label for="modo">Governos</label><select id="modo">${op('auto', 'Automáticos, por regras (sem gastar nada)', cfg.modo)}${sample ? op('hibrido', 'Claude planeja, o jogo executa (recomendado)', cfg.modo) + op('ia', 'Claude mês a mês (lento)', cfg.modo) : ''}</select>
      ${sample ? '' : '<p class="suave">Os governos com Claude aparecem quando a página é aberta no Claude.</p>'}
      <label for="revisao">Revisão dos planos sem acontecimento novo</label><select id="revisao">${[12, 24, 36, 60].map((v) => op(v, `a cada ${v} meses`, cfg.revisao)).join('')}</select>
      <p class="suave">Em "Claude planeja", cada governo cria um plano próprio e o jogo o executa. Ele só é consultado de novo quando algo importante muda ou na revisão. As opções abaixo de rodadas e relatório valem para o modo mês a mês.</p>
      <label for="rodadas">Rodadas de negociação por mês</label><select id="rodadas">${[0, 1, 2, 3].map((v) => op(v, v, cfg.rodadas)).join('')}</select>
      <label for="tier">Modelo</label><select id="tier">${op('haiku', 'Haiku 5.5, esforço baixo (mais rápido, planos mais simples)', cfg.tier)}${op('default', 'Equilibrado', cfg.tier)}${op('complex', 'Mais capaz (mais lento, gasta mais)', cfg.tier)}</select>
      <label for="teto">Teto de chamadas ao Claude nesta partida</label><input id="teto" type="number" min="0" step="10" value="${cfg.teto}">
      <label for="intervalo">Relatório periódico aos governos (meses sem acontecimento)</label><select id="intervalo">${[6, 12, 24, 60].map((v) => op(v, v, cfg.intervalo)).join('')}</select>
      <p class="suave">Com o Claude, um governo só é consultado quando há motivo (crise, guerra, proposta, troca de governo, projeto com problema, condição que ele definiu) ou no relatório periódico. Cada consulta usa ${cfg.rodadas + 1} chamada(s); os outros países usam no máximo uma por ano, em conjunto. Já usadas: ${jogo.chamadas}. No modo automático, se as rodadas forem 0, ainda há uma troca de propostas.</p></div>
    <h2>Testes</h2><div class="folha"><div class="botoes">
      <button data-acao="t-auditoria">Auditar os dados</button>
      <button data-acao="t-vazamento">Vazamento entre países</button><button data-acao="t-refazer">Refazer a partida</button>${sample ? '<button data-acao="t-diferenca">Decidem diferente? (5 chamadas)</button>' : ''}</div>
      <div id="t-saida">${teste}</div></div>
    <h2>Partida</h2><div class="folha"><label for="semente">Semente da nova partida</label><input id="semente" type="number" value="${jogo.estado.semente}">
      <div class="botoes"><button data-acao="nova">Começar de novo</button></div><p id="nova-conf" class="suave">A semente define os imprevistos.</p></div>
    <h2>Dados iniciais</h2><div class="folha">${Object.entries(D.IND).map(([k, [t, v]]) => `<details id="d-i-${k}"><summary>${t}</summary><div class="rolar"><table>${IDS.map((id) => `<tr><td>${id}</td><td class="num">${n1(v[id][0])}</td><td>${v[id][1]}, ${v[id][2]}</td><td>${D.FONTES[v[id][3]]}</td></tr>`).join('')}</table></div></details>`).join('')}
    <details id="d-com"><summary>Comércio entre os cinco, 2024 (US$ bi)</summary><div class="rolar"><table><tr><th>de \\ para</th>${IDS.map((i) => `<th>${i}</th>`).join('')}</tr>${IDS.map((a) => `<tr><th>${a}</th>${IDS.map((b) => `<td class="num">${a === b ? '' : n1(D.COMERCIO[a][b])}</td>`).join('')}</tr>`).join('')}</table></div><p class="suave">${D.FONTES.ct}. Rússia: ${D.FONTES.ctm}.</p></details>
    <details id="d-novos"><summary>Demografia e economia (Banco Mundial)</summary><div class="rolar"><table><tr><th></th>${IDS.map((i) => `<th>${i}</th>`).join('')}</tr>${Object.values(MundoDados.OBS).map(([t, v, a]) => `<tr><th>${t} <span class="suave">${a}</span></th>${IDS.map((i) => `<td class="num">${n1(v[i])}</td>`).join('')}</tr>`).join('')}</table></div></details>
    <p class="suave">Partidos, recursos, infraestrutura, cadeias produtivas, veículos, ministros e personagens são hipóteses ou invenções do modelo.</p>
    <p class="suave">Sem dado coletado (instituições V-Dem, aprovação, estabilidade, grupos de pressão, relações, prioridades): hipóteses do modelo. Fórmulas e coeficientes também são hipóteses, não previsões. Invasões são abstratas e não mudam as fronteiras oficiais. Na vida real a reação a uma invasão sem aval varia muito (a do Iraque em 2003 não gerou sanções amplas; a da Ucrânia em 2022 gerou); aqui a punição é igual para todos, o que é uma simplificação.</p></div>`;
  }

  const ABAS = { mundo: ['Mundo', telaMundo], global: ['Global', () => Observatorio.tela(jogo.estado, obs)], paises: ['Países', telaPaises], diplomacia: ['Diplomacia', telaDiplomacia], imprensa: ['Imprensa', telaImprensa], historia: ['História', telaHistoria], ajustes: ['Ajustes', telaAjustes] };
  function desenhar() {
    const abertos = [...document.querySelectorAll('details[open]')].map((d) => d.id);
    const usaIA = cfg.modo !== 'auto' && sample;
    $('quando').textContent = `${quando(jogo.estado.turno)} · mês ${jogo.estado.turno + 1} · ${usaIA ? (cfg.modo === 'hibrido' ? 'planos do Claude' : 'Claude mês a mês') : 'governos automáticos'}`;
    $('avancar').textContent = jogo.curso ? 'Continuar o mês' : 'Avançar';
    $('avancar').disabled = $('periodo').disabled = $('sens').disabled = ocupado;
    $('periodo').value = cfg.periodo; $('sens').value = cfg.sensibilidade;
    $('parar').hidden = !ocupado;
    $('tela').innerHTML = ABAS[aba][1]();
    abertos.forEach((id) => $(id) && ($(id).open = true));
    $('globais').innerHTML = numerosGlobais();
    $('menu').textContent = `☰ ${ABAS[aba][0]}`;
    $('abas').innerHTML = Object.entries(ABAS).map(([k, [t]]) => `<button data-aba="${k}" ${k === aba ? 'aria-current="page"' : ''}>${t}</button>`).join('');
  }

  // ---------- ações ----------
  const ERROS = { teto: 'O teto de chamadas desta partida foi atingido. Aumente em Ajustes.', not_granted: 'Sem permissão para usar o Claude. Use os governos automáticos em Ajustes.', rate_limited: 'Limite de uso do Claude atingido. Espere e toque em continuar.', cancelled: 'Parado. Toque em continuar quando quiser.', session_expired: 'Sua sessão expirou. Entre de novo no Claude.', sampling_disabled: 'O Claude não está disponível nesta conta.' };
  const mensagemErro = (e) => ERROS[e?.code] || 'A chamada falhou. Toque em continuar para tentar de novo.';
  // o modelo escolhido em Ajustes; se o Haiku não estiver disponível, o Claude usa o nível rápido
  const modelo = () => (cfg.tier === 'haiku' ? { model: 'claude-haiku-5-5', effort: 'low', modelTier: 'quick' } : { modelTier: cfg.tier });
  const ia = (texto) => sample.json(texto, { ...modelo(), cache: false, signal: sinal.signal });

  async function avancar(meses) {
    if (ocupado) return;
    ocupado = true; sinal = new AbortController(); ultimo = null; desenhar();
    const usaIA = cfg.modo !== 'auto' && sample, hibrido = usaIA && cfg.modo === 'hibrido';
    let erro = '';
    jogo.semIA = null;
    try {
      const r = await J.avancarPeriodo(jogo, meses, { hibrido, ia: usaIA ? ia : null, rodadas: cfg.rodadas, teto: cfg.teto, sensibilidade: cfg.sensibilidade, intervalo: hibrido ? cfg.revisao : cfg.intervalo, salvar: usaIA || meses === 1 ? salvar : null, sinal: sinal.signal, progresso: (t) => { $('status').textContent = t + '…'; } });
      if (meses > 1) { ultimo = r; aba = 'mundo'; }
    } catch (e) { erro = mensagemErro(e); if (!e?.code) console.error(e); }
    ocupado = false; $('status').textContent = erro || jogo.semIA || ''; await salvar(); desenhar();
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
      <ul>${IDS.map((id) => `<li>${tag(id)} ${esc(dec[id].map((a) => (M.ACOES[a.tipo]?.nome || a.tipo) + (a.alvo ? ' → ' + (D.SUB[a.alvo]?.[0] || a.alvo) : '') + (a.nivel === 'blefe' ? ' (blefe)' : '')).join(', ') || 'nada')}<br><span class="suave">${esc(just[id])}</span></li>`).join('')}</ul>
      <p class="suave">Mesma situação inicial, sem memória. Uma rodada só; repita para ver a variação.</p>`;
    }
    await salvar(); desenhar();
  }

  document.addEventListener('click', async (ev) => {
    const area = ev.target.closest('[data-regiao]');
    const ver = ev.target.closest('[data-ver]');
    if (ver) { paisAtual = ver.dataset.ver; aba = 'paises'; desenhar(); scrollTo(0, 0); return; }
    const grande = ev.target.closest('[data-grande]');
    if (grande) { obs.regiao = grande.dataset.grande; obs.visao = 'regioes'; aba = 'global'; desenhar(); scrollTo(0, 0); return; }
    if (area) { const x = $('rolagem')?.scrollLeft; regiao = area.dataset.regiao; desenhar(); if ($('rolagem')) $('rolagem').scrollLeft = x; return; }
    const marca = ev.target.closest('g[data-pais]');
    if (marca) { paisAtual = marca.dataset.pais; desenhar(); return; }
    const b = ev.target.closest('button');
    if (b?.id === 'menu') { document.body.classList.toggle('menu-aberto'); return; }
    document.body.classList.remove('menu-aberto');
    if (!b) return;
    if (b.dataset.aba) { aba = b.dataset.aba; desenhar(); scrollTo(0, 0); return; }
    if (b.id === 'avancar') return avancar(cfg.periodo);
    if (b.id === 'parar') return sinal?.abort();
    if (b.dataset.obs) { obs.visao = b.dataset.obs; desenhar(); return; }
    const a = b.dataset.acao;
    if (b.dataset.camada) { camada = b.dataset.camada; desenhar(); return; }
    if (a === 'ampliar') { ampliado = !ampliado; desenhar(); return; }
    if (a === 'ver-orgs') { obs.visao = 'orgs'; aba = 'global'; desenhar(); scrollTo(0, 0); return; }
    if (a === 'fechar-relatorio') { ultimo = null; desenhar(); return; }
    if (a === 't-vazamento') { const f = A.testeVazamento(jogo.estado); teste = f.length ? `<p>Falhou: ${esc(f.slice(0, 5).join('; '))}</p>` : '<p>Passou: nenhum país recebe memória, linhas vermelhas ou mensagem privada de outro.</p>'; desenhar(); }
    if (a === 't-auditoria') { const f = M.auditar(jogo.estado); teste = f.length ? `<p>Encontrou: ${esc(f.slice(0, 8).join('; '))}</p>` : `<p>Passou: nenhuma contradição nos indicadores, na crônica (${jogo.estado.cronica.length} registros) e nos anais (${jogo.estado.anais.length} anos).</p>`; desenhar(); }
    if (b.dataset.pais) { paisAtual = b.dataset.pais; desenhar(); return; }
    if (b.dataset.visao) { visao = b.dataset.visao; desenhar(); return; }
    if (a === 't-refazer' && jogo.semRefazer) { teste = '<p>Depois de 50 anos a partida é longa demais para refazer do zero no celular.</p>'; return desenhar(); }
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
      try { await sample(A.pedidoConsulta(copia.estado, copia.memorias, copia.mensagens, id, q), { ...modelo(), cache: false, onText: ({ text }) => saida(text) }); }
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
    if (id === 'par') { parAtual = value; return desenhar(); }
    if (id === 'org-mapa') { orgMapa = value; return desenhar(); }
    if (id === 'qualquer-pais') { if (value) paisAtual = value; return desenhar(); }
    if (id.startsWith('obs-')) { obs[id.slice(4)] = id === 'obs-atras' ? Number(value) : value; return desenhar(); }
    if (id === 'periodo' || id === 'intervalo') cfg[id] = Number(value); else if (id === 'sens') cfg.sensibilidade = value;
    else if (id === 'filtro') { filtroImprensa = value; return desenhar(); }
    else if (id === 'h-tipo') { filtroTipo = value; return desenhar(); }
    else if (id === 'h-pais') { filtroPais = value; return desenhar(); }
    else if (id === 'ano-visto') { anoVisto = Number(value); return desenhar(); }
    else if (id === 'de' || id === 'ate') { periodo = [Number($('de').value), Number($('ate').value)]; return desenhar(); }
    else if (id === 'modo' || id === 'tier') cfg[id] = value;
    else if (id === 'revisao') cfg.revisao = Number(value);
    else if (id === 'rodadas' || id === 'teto') cfg[id] = Math.max(0, Number(value) || 0);
    else return;
    salvar(); desenhar();
  });

  desenhar();

  // ---------- capacidades do Claude ----------
  if (!window.claude?.use) return;
  window.claude.use('sample').then((s) => { sample = s; if (s && !local) cfg.modo = 'hibrido'; if (!ocupado) desenhar(); });
  try {
    const [db, user] = await esperar(Promise.all([window.claude.use('db'), window.claude.use('user')]));
    if (db && user) banco = db.collection(`data/users/${await esperar(user.id())}`);
    else $('status').textContent = SO_APARELHO;
  } catch (e) { $('status').textContent = SO_APARELHO; }
  semConta = !banco;
  conectar();
})();
