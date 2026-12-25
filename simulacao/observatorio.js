// Telas do observatório global, das cinco regiões e dos países fora do grupo dos cinco.
(function (G) {
  const D = G.Dados, W = G.Mundo, P = G.Projetos, Geo = G.Geo, IDS = D.IDS;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n1 = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const sinal = (v) => (v > 0 ? '+' : '') + n1(v);
  const bi = (v) => 'US$ ' + Math.round(v).toLocaleString('pt-BR') + ' bi';
  const tag = (id) => `<span class="tag" style="--c:var(--${id}, var(--suave))">${id}</span>`;
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const quando = (t) => { const d = G.Motor.data(t); return `${MESES[d.mes - 1]}/${d.ano}`; };
  const barra = (t, v, max = 100) => `<div class="linha"><span>${t}</span><span class="num">${Math.round(v)}</span></div><div class="barra" style="--c:var(--realce)"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></div>`;
  const sec = (id, t, corpo) => `<details id="d-${id}"><summary>${t}</summary>${corpo}</details>`;
  const tabela = (cab, linhas) => `<div class="rolar"><table><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const escolha = (id, rotulo, opcoes, atual) => `<label for="${id}">${rotulo}</label><select id="${id}">${opcoes.map(([v, t]) => `<option value="${v}" ${String(v) === String(atual) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;

  // ---------- programas e projetos, iguais para todos os países ----------
  function programas(s, iso) {
    const g = P.prog(s, iso);
    const andando = g.lista.length ? `<ul>${g.lista.map((x) => { const c = P.CAT[x.k]; return `<li><b>${c[0]}</b> ${x.pausa ? '<span class="ruim">parado</span>' : ''}<br><span class="suave">etapa ${Math.min(4, x.etapa + 1)} de 4 · ${Math.round(x.f * 100)}% do trabalho · começou em ${quando(x.ini)}, prazo de ${c[2]} anos · gasto ${bi(x.gasto)} · ${c[3]}% do PIB por ano${x.atraso ? ` · ${x.atraso} meses de atraso` : ''}${x.com ? ' · com ' + W.nome(x.com) : ''} · esperado 100%, obtido até agora ${Math.round(x.obtido * 100)}%</span><div class="barra" style="--c:var(--realce)"><i style="width:${x.f * 100}%"></i></div></li>`; }).join('')}</ul>` : '<p class="suave">Nenhum projeto em andamento.</p>';
    const situacao = s.arsenais.includes(iso) ? (P.RECONHECIDOS.includes(iso) ? 'potência nuclear reconhecida pelo tratado de não proliferação' : 'tem capacidade nuclear militar') : P.FORA_TNP.includes(iso) ? 'fora do tratado de não proliferação' : s.denuncias[iso] !== undefined ? 'abandonou os compromissos de não proliferação' : s.contido[iso] > s.turno ? `sob acordo de contenção até ${quando(s.contido[iso])}` : 'sem arsenal';
    const presos = W.compromissos(s, iso);
    return sec('proj', `Projetos nacionais (${g.lista.length})`, `${andando}<p class="suave">Concluídos: ${g.feitos}. Cancelados: ${g.falhas}.</p>`)
      + sec('nuc', 'Programa nuclear', `<p>${situacao[0].toUpperCase() + situacao.slice(1)}.</p>${presos.length ? `<p class="suave">O que segura este país: ${presos.join('; ')}.</p>` : ''}<p><b>Civil</b></p>${Object.entries(P.NUC).filter(([k]) => k !== 'estrategico').map(([k, t]) => barra(t, g.nuc[k])).join('')}<p><b>Estratégico (indicador abstrato)</b></p>${barra(P.NUC.estrategico, g.nuc.estrategico)}`)
      + sec('esp', 'Programa espacial', Object.entries(P.ESP).map(([k, t]) => barra(t, g.esp[k])).join(''));
  }
  function influencia(s, iso) {
    const i = W.influencia(s, iso);
    const regioes = Object.entries(D.SUB).map(([k, [t]]) => [t, s.influencia[k][iso] || 0]).filter((x) => x[1] >= 1).sort((a, b) => b[1] - a[1]);
    return sec('infl', `Influência internacional: ${n1(i.total)}`, Object.entries(i.partes).map(([k, v]) => barra(({ economia: 'Economia', diplomacia: 'Diplomacia', tecnologia: 'Tecnologia', cultura: 'Cultura*', credibilidade: 'Credibilidade', investimento: 'Investimento externo', organizacoes: 'Organizações', parceiros: 'Parceiros' })[k], v)).join('')
      + `<p><b>Por sub-região</b></p>${regioes.length ? regioes.map(([t, v]) => barra(t, v)).join('') : '<p class="suave">Sem presença relevante fora de casa.</p>'}`);
  }
  function tratados(s, iso) {
    const t = W.vigentes(s, iso), m = s.mem[iso];
    return sec('trat', `Tratados e memória (${t.length})`, `<ul>${t.map((x) => `<li>${W.TRATADOS[x.tipo]} com <b>${esc(W.nome(x.a === iso ? x.b : x.a))}</b> <span class="suave">desde ${quando(x.desde)}, revisão em ${quando(x.revisao)}, até ${quando(x.ate)}</span></li>`).join('') || '<li>Nenhum tratado.</li>'}</ul>
      <p><b>O que este país não esquece</b></p><ul>${(m?.fatos || []).slice().reverse().map(([t0, o, x]) => `<li><span class="suave">${quando(t0)}</span> ${esc(W.nome(o))}: ${esc(x)}</li>`).join('') || '<li>Nada ainda.</li>'}</ul>`);
  }
  const PRIO = { crescimento: 'Crescimento', estabilidade: 'Estabilidade', seguranca: 'Segurança', ciencia: 'Ciência', autonomia: 'Autonomia' };
  const prioridades = (s, iso) => sec('prio', 'Prioridades de agora', Object.entries(W.prioridades(s, iso)).map(([k, v]) => barra(PRIO[k], v * 100)).join(''));

  function seletorPais(s, atual) {
    return escolha('qualquer-pais', 'Outro país', [['', 'Escolher…']].concat(W.OUTROS.map((i) => [i, W.nome(i)]).sort((a, b) => a[1].localeCompare(b[1], 'pt'))), IDS.includes(atual) ? '' : atual);
  }
  function pais(s, iso) {
    const n = s.nac[iso], c = W.BASE[iso], terr = Geo.territorios.filter((x) => x[3] === iso);
    return `<div class="folha pais" style="--c:var(--suave)"><h3>${esc(c.nome)}</h3><p class="suave">${D.SUB[c.sub][0]} · governo de linha ${n.linha}${W.AUTORITARIOS.includes(iso) ? ', poder concentrado' : ''} · trocas de governo: ${n.trocas}${n.crise > s.turno ? ' · <b class="ruim">em crise</b>' : ''}${n.sancao > s.turno ? ' · <b class="ruim">sob sanções</b>' : ''}</p>
      <dl>${[['PIB', bi(n.pib)], ['Crescimento', n1(n.cresc) + '%'], ['População (mi)', n1(n.pop)], ['Estabilidade*', Math.round(n.estab)], ['Aprovação*', Math.round(n.aprov)], ['Tecnologia*', Math.round(n.tec)], ['Ensino superior', Math.round(n.sup) + '%'], ['Indústria', Math.round(n.ind) + '% PIB']].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <p>${IDS.map((g) => `${tag(g)} relação ${Math.round(W.rel(s, iso, g))}`).join(' · ')}</p>
      ${terr.length ? `<p class="suave">Territórios dependentes: ${terr.map((x) => esc(x[1])).join(', ')}.</p>` : ''}
      ${prioridades(s, iso)}${programas(s, iso)}${influencia(s, iso)}${tratados(s, iso)}</div>
      <p class="suave">PIB, população, educação, indústria, gasto militar e P&D de partida vêm do Banco Mundial${c.observado ? '' : ' (o PIB deste país é hipótese do modelo)'}; o resto é modelo.</p>`;
  }

  // ---------- observatório ----------
  const VISOES = { rankings: 'Rankings', regioes: 'Regiões', projetos: 'Projetos', relacoes: 'Alianças e comércio' };
  function graficoRegiao(s, reg) {
    const a = s.anais.filter((x) => x.mundo);
    if (a.length < 2) return '<p class="suave">A evolução aparece depois do primeiro ano.</p>';
    const atores = [...new Set(a.flatMap((x) => x.mundo.regioes[reg].slice(0, 3).map((y) => y[0])))].slice(0, 6);
    const v = (x, id) => (x.mundo.regioes[reg].find((y) => y[0] === id) || [0, 0])[1];
    const max = Math.max(60, ...a.flatMap((x) => atores.map((id) => v(x, id)))), y = (n) => 130 - n / max * 120;
    return `<svg viewBox="0 0 360 150" role="img" aria-label="Evolução da influência"><line x1="28" x2="356" y1="${y(D.DOMINIO)}" y2="${y(D.DOMINIO)}" stroke="var(--suave)" stroke-dasharray="4 4"/><text x="0" y="${y(D.DOMINIO) + 4}">${D.DOMINIO}%</text>${atores.map((id) => `<polyline fill="none" stroke="var(--${id}, var(--suave))" stroke-width="2" points="${a.map((x, i) => `${28 + i / (a.length - 1) * 328},${y(v(x, id))}`).join(' ')}"/>`).join('')}<text x="28" y="146">${a[0].ano}</text><text x="356" y="146" text-anchor="end">${a[a.length - 1].ano}</text></svg><p>${atores.map(tag).join(' ')}</p>`;
  }
  function tela(s, ui) {
    const anos = s.anais.filter((x) => x.mundo);
    let corpo = '';
    if (ui.visao === 'rankings') {
      const base = anos[Math.max(0, anos.length - 1 - ui.atras)].mundo, antes = Object.fromEntries(base.paises.map((x) => [x[0], x]));
      const todos = W.ISOS.map((i) => { const c = W.cap(s, i); return { i, pib: c.pib, infl: W.influencia(s, i).total, estab: c.estab, tec: c.tec, cresc: s.paises[i]?.cresc ?? s.nac[i].cresc, pop: s.paises[i]?.pop ?? s.nac[i].pop }; });
      const campo = { pib: ['PIB', bi, 1], infl: ['Influência', n1, 2], cresc: ['Crescimento', (v) => n1(v) + '%', 4], estab: ['Estabilidade', Math.round, 3], tec: ['Tecnologia', Math.round, 5], pop: ['População (mi)', n1, null] }[ui.ordem];
      const delta = (x) => (antes[x.i] && campo[2] ? x[ui.ordem] - antes[x.i][campo[2]] : null);
      const mud = todos.filter((x) => antes[x.i]).map((x) => [x.i, x.infl - antes[x.i][2]]).sort((a, b) => b[1] - a[1]);
      corpo = `<div class="folha">${escolha('obs-ordem', 'Ordenar por', [['pib', 'PIB'], ['infl', 'Influência internacional'], ['cresc', 'Crescimento'], ['estab', 'Estabilidade'], ['tec', 'Tecnologia'], ['pop', 'População']], ui.ordem)}${escolha('obs-atras', 'Comparar com', [[1, '1 ano atrás'], [5, '5 anos atrás'], [10, '10 anos atrás'], [999, 'o início']], ui.atras)}
        ${tabela(['', 'País', campo[0], 'Mudança'], [...todos].sort((a, b) => b[ui.ordem] - a[ui.ordem]).slice(0, 25).map((x, k) => [k + 1, `<button class="reg" data-ver="${x.i}">${esc(W.nome(x.i))}</button>`, campo[1](x[ui.ordem]), delta(x) === null ? '' : sinal(ui.ordem === 'pib' ? Math.round(delta(x)) : Math.round(delta(x) * 10) / 10)]))}</div>
        <div class="folha">${anos.length > 1 ? `<p><b>Ganhando influência:</b> ${mud.slice(0, 5).map(([i, v]) => `${esc(W.nome(i))} ${sinal(Math.round(v * 10) / 10)}`).join(', ')}.</p><p><b>Perdendo espaço:</b> ${mud.slice(-5).reverse().map(([i, v]) => `${esc(W.nome(i))} ${sinal(Math.round(v * 10) / 10)}`).join(', ')}.</p><p class="suave">Para saber por quê, abra o país (PIB, crises, tratados, memória) ou veja a cronologia em História.</p>` : 'As mudanças aparecem depois do primeiro ano.'}</div>`;
    } else if (ui.visao === 'regioes') {
      const reg = ui.regiao, r = D.REGIOES[reg];
      corpo = `<div class="folha">${escolha('obs-regiao', 'Grande região', Object.entries(D.REGIOES).map(([k, x]) => [k, x.nome]), reg)}
        <p><b>Influência consolidada</b> (domina quem chega a ${D.DOMINIO}%)</p>${W.placarRegiao(s, reg).slice(0, 6).map(([a, v]) => barra(`${tag(a)} ${esc(W.nome(a))}`, v)).join('')}
        <p><b>Evolução</b></p>${graficoRegiao(s, reg)}</div>
        ${r.subs.map((sub) => { const lista = Object.entries(s.influencia[sub]).filter((x) => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 5), membros = W.ISOS.filter((i) => W.BASE[i].sub === sub), terr = Geo.territorios.filter((x) => x[2] === sub); return `<div class="folha">${sec('s-' + sub, `${D.SUB[sub][0]}${lista[0] ? ': ' + lista[0][0] + ' ' + Math.round(lista[0][1]) + '%' : ''}`, `${lista.map(([a, v]) => barra(`${tag(a)} ${esc(W.nome(a))}`, v)).join('')}<p><b>Países (${membros.length})</b><br>${membros.map((i) => `<button data-ver="${i}">${esc(W.nome(i))}</button>`).join(' ')}</p>${terr.length ? `<p class="suave">Territórios: ${terr.map((x) => esc(x[1]) + (x[3] ? ` (${x[3]})` : '')).join(', ')}.</p>` : ''}`)}</div>`; }).join('')}
        <p class="suave">Sub-regiões servem para calcular e disputar. Só as cinco grandes regiões contam para a vitória.</p>`;
    } else if (ui.visao === 'projetos') {
      const lista = Object.entries(s.prog).flatMap(([i, g]) => g.lista.map((x) => [i, x]));
      const filtro = { nuclear: (k) => k.startsWith('nuc:'), espacial: (k) => k.startsWith('esp:'), nacionais: (k) => !k.includes(':') }[ui.tipo];
      const f = lista.filter(([, x]) => filtro(x.k)).sort((a, b) => W.cap(s, b[0]).pib - W.cap(s, a[0]).pib);
      corpo = `<div class="folha">${escolha('obs-tipo', 'Tipo', [['nacionais', 'Planos nacionais'], ['nuclear', 'Nuclear'], ['espacial', 'Espacial']], ui.tipo)}<p>${f.length} em andamento no mundo.</p>${tabela(['País', 'Projeto', 'Feito'], f.slice(0, 80).map(([i, x]) => [`<button class="reg" data-ver="${i}">${esc(W.nome(i))}</button>`, P.CAT[x.k][0] + (x.pausa ? ' (parado)' : ''), Math.round(x.f * 100) + '%']))}</div>
        <div class="folha"><p><b>Arsenais nucleares:</b> ${s.arsenais.map((i) => esc(W.nome(i))).join(', ')}.</p></div>`;
    } else {
      const t = s.tratados.filter((x) => x.status === 'vigente'), conta = {};
      for (const x of t) for (const i of [x.a, x.b]) conta[i] = (conta[i] || 0) + 1;
      const e = IDS.map((id) => [id, s.paises[id].eco]);
      corpo = `<div class="folha"><p><b>${t.length} tratados em vigor no mundo.</b> Mais conectados:</p>${Object.entries(conta).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([i, v]) => barra(esc(W.nome(i)), v, 20)).join('')}</div>
        <div class="folha"><p><b>Pactos de defesa</b></p><ul>${s.acordos.filter((a) => a.tipo === 'defesa').map((a) => `<li>${esc(W.nome(a.de))} e ${esc(W.nome(a.para))}</li>`).concat(t.filter((x) => x.tipo === 'defesa').map((x) => `<li>${esc(W.nome(x.a))} e ${esc(W.nome(x.b))}</li>`)).join('') || '<li>Nenhum.</li>'}</ul><p><b>Blocos de partida</b></p><ul>${Object.entries(W.BLOCOS).map(([b, m]) => `<li><b>${b}</b> <span class="suave">${m.length} países</span></li>`).join('')}</ul></div>
        <div class="folha"><p><b>Comércio dos cinco protagonistas</b></p>${tabela(['', 'Exporta', 'Importa', 'Saldo'], e.map(([id, x]) => [tag(id), bi(x.exp), bi(x.imp), bi(x.saldo)]))}<p class="suave">Os demais países ainda não têm comércio bilateral no modelo; o efeito vem dos tratados e das crises dos parceiros.</p></div>`;
    }
    return `<h2>Observatório global</h2><div class="botoes">${Object.entries(VISOES).map(([k, v]) => `<button data-obs="${k}" aria-pressed="${k === ui.visao}">${v}</button>`).join('')}</div>${corpo}`;
  }

  function relatorio(r) {
    if (!r) return '';
    const R = r.relatorio, fato = (e) => `<li><span class="suave">${quando(e[0])}</span> ${e[2] ? tag(e[2]) + ' ' : ''}${esc(e[3])}</li>`;
    return `<h2>O que aconteceu</h2><div class="folha">${r.parou ? `<p class="ruim"><b>A simulação parou:</b> ${esc(r.parou)}</p>` : ''}<p>${quando(R.de)} a ${quando(R.ate)} (${r.feitos} ${r.feitos === 1 ? 'mês' : 'meses'}), ${r.chamadas} chamada(s) ao Claude.</p>
      <p>Projetos: ${R.concluidos} concluídos, ${R.problemas} com problema. Tratados: ${R.tratados} novos, ${R.rompidos} desfeitos. Crises: ${R.crises}. Trocas de governo: ${R.governos}.</p>
      ${tabela(['', 'PIB', 'Inflação', 'Influência'], R.indicadores.map((x) => [tag(x.id), sinal(Math.round((x.depois.pib / x.antes.pib - 1) * 1000) / 10) + '%', n1(x.depois.inflacao) + '%', sinal(Math.round((x.depois.infl - x.antes.infl) * 10) / 10)]))}
      <p><b>Subiram:</b> ${R.influencia.slice(0, 3).map(([a, v]) => `${esc(W.nome(a))} ${sinal(Math.round(v * 10) / 10)}`).join(', ')}. <b>Caíram:</b> ${R.influencia.slice(-3).reverse().map(([a, v]) => `${esc(W.nome(a))} ${sinal(Math.round(v * 10) / 10)}`).join(', ')}.</p>
      <p><b>Regiões:</b> ${R.regioes.map((x) => `${D.REGIOES[x.r].nome}: ${x.antes[0] === x.depois[0] ? x.depois[0] + ' segue à frente' : x.depois[0] + ' passa ' + x.antes[0]} (${Math.round(x.depois[1])}%)`).join('; ')}.</p>
      ${R.fases.map((f) => `${R.fases.length > 1 ? `<p><b>${quando(f.de)} a ${quando(f.ate)}</b></p>` : ''}<ul>${f.fatos.map(fato).join('') || '<li>Sem fatos marcantes.</li>'}</ul>`).join('')}
      <div class="botoes"><button data-acao="fechar-relatorio">Fechar relatório</button></div></div>`;
  }

  G.Observatorio = { tela, pais, programas, influencia, tratados, prioridades, seletorPais, relatorio };
})(globalThis);
