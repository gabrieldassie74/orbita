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

  const SITUACAO = { negociacao: 'em negociação', financiamento: 'em financiamento', execucao: 'em execução', concluida: 'concluída', parcial: 'concluída em parte', abandonada: 'abandonada', rejeitada: 'rejeitada', fracassada: 'fracassou' };
  const MEDIDAS = { pib: 'PIB', industria: 'indústria', tecnologia: 'tecnologia', estabilidade: 'estabilidade', qualificacao: 'qualificação', pobreza: 'pobreza' };
  // etapas, registro e o que a própria iniciativa mudou em quem ela beneficia
  const andamento = (x) => { const F = G.Inic.fases(x.k), g = Object.entries(x.ganhos || {}).filter(([, v]) => Math.abs(v) >= 0.05);
    return `${x.superou ? '<br><span class="suave">Superou o esperado.</span>' : ''}${x.origemNome ? `<br><span class="suave">Continuação de: ${esc(x.origemNome)}</span>` : ''}${x.org ? `<br><span class="suave">Apresentada no âmbito de: ${esc(x.org)}</span>` : ''}${x.investidor ? `<br><span class="suave">Investidor: ${esc(W.nome(x.investidor))}</span>` : ''}${x.status === 'financiamento' ? `<br><span class="suave">Recursos captados: ${Math.round((x.captado || 0) * 100)}%</span>` : ''}${x.status === 'execucao' ? `<br><span class="suave">Etapa ${Math.min(F.length, (x.fase || 0) + 1)} de ${F.length}: ${F[Math.min(F.length - 1, x.fase || 0)]}${x.falhas ? ' · já falhou uma vez' : ''}</span>` : ''}${x.diario?.length ? `<br><span class="suave">${x.diario.slice(-5).map(([t, v]) => `${quando(t)}: ${v}`).join('<br>')}</span>` : ''}${g.length ? `<br><span class="suave">Efeito em ${esc(W.nome(G.Inic.alvoDe(x)))}: ${g.map(([k, v]) => `${MEDIDAS[k]} ${v > 0 ? '+' : ''}${k === 'pib' ? bi(v) : n1(v)}`).join(', ')}</span>` : ''}`; };
  const item = (x) => `<li><b>${esc(x.nome)}</b>${andamento(x)}<br><span class="suave">${esc(G.Inic.T[x.k][0])} · ${SITUACAO[x.status]}${x.status === 'execucao' ? ` · ${Math.round(x.f * 100)}% feito` : ''}${x.atraso ? ` · atraso de ${x.atraso / 12} ano(s)` : ''} · lidera ${esc(W.nome(x.lider))}${x.partes.length > 1 ? `, com ${x.partes.filter((i) => i !== x.lider).map((i) => esc(W.nome(i))).join(', ')}` : ''}${x.status === 'negociacao' && x.convidados.length ? ` · convidados: ${x.convidados.map((i) => esc(W.nome(i))).join(', ')}` : ''}</span>${x.proposito ? `<br>${esc(x.proposito)}` : ''}</li>`;
  const listaInic = (l) => (l.length ? `<ul>${l.map(item).join('')}</ul>` : '<p class="suave">Nenhuma.</p>');
  function iniciativas(s) {
    const com5 = (x) => IDS.some((i) => x.partes.includes(i)), peso = (a, b) => com5(b) - com5(a) || b.desde - a.desde;
    const l = s.inic || [], ativas = l.filter((x) => x.fim === undefined).sort(peso), feitas = l.filter((x) => x.fim !== undefined && x.status !== 'rejeitada').sort(peso);
    return `<div class="folha"><p><b>${ativas.length} iniciativas em andamento no mundo</b> (até 30 mostradas, as dos cinco primeiro).</p>${listaInic(ativas.slice(0, 30))}</div>
      <div class="folha"><p><b>Encerradas</b></p>${listaInic(feitas.slice(0, 30))}</div>`;
  }
  const iniciativasDe = (s, iso) => { const l = (s.inic ? G.Inic.doPais(s, iso) : []).filter((x) => x.status !== 'rejeitada').sort((a, b) => b.desde - a.desde);
    return `<details id="d-inic"><summary>Iniciativas (${l.length})</summary>${listaInic(l.slice(0, 15))}</details>`; };

  function seletorPais(s, atual) {
    return escolha('qualquer-pais', 'Outro país', [['', 'Escolher…']].concat(W.OUTROS.map((i) => [i, W.nome(i)]).sort((a, b) => a[1].localeCompare(b[1], 'pt'))), IDS.includes(atual) ? '' : atual);
  }
  function pais(s, iso) {
    const n = s.nac[iso], c = W.BASE[iso], terr = Geo.territorios.filter((x) => x[3] === iso);
    return `<div class="folha pais" style="--c:var(--suave)"><h3>${esc(c.nome)}</h3><p class="suave">${D.SUB[c.sub][0]} · governo de linha ${n.linha}${W.AUTORITARIOS.includes(iso) ? ', poder concentrado' : ''} · trocas de governo: ${n.trocas}${n.crise > s.turno ? ' · <b class="ruim">em crise</b>' : ''}${n.sancao > s.turno ? ' · <b class="ruim">sob sanções</b>' : ''}</p>
      <dl>${[['PIB', bi(n.pib)], ['Crescimento', n1(n.cresc) + '%'], ['População (mi)', n1(n.pop)], ['Estabilidade*', Math.round(n.estab)], ['Aprovação*', Math.round(n.aprov)], ['Tecnologia*', Math.round(n.tec)], ['Ensino superior', Math.round(n.sup) + '%'], ['Indústria', Math.round(n.ind) + '% PIB']].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <p>${IDS.map((g) => `${tag(g)} relação ${Math.round(W.rel(s, iso, g))}`).join(' · ')}</p>
      ${terr.length ? `<p class="suave">Territórios dependentes: ${terr.map((x) => esc(x[1])).join(', ')}.</p>` : ''}
      ${politica(s, iso)}${cosmosDe(s, iso)}${lacos(s, iso)}${prioridades(s, iso)}${programas(s, iso)}${iniciativasDe(s, iso)}${influencia(s, iso)}${tratados(s, iso)}</div>
      <p class="suave">PIB, população, educação, indústria, gasto militar e P&D de partida vêm do Banco Mundial${c.observado ? '' : ' (o PIB deste país é hipótese do modelo)'}; o resto é modelo.</p>`;
  }

  // ---------- observatório ----------
  const VISOES = { rankings: 'Rankings', iniciativas: 'Iniciativas', espaco: 'Espaço', orgs: 'Organizações', comparar: 'Comparar', comercio: 'Comércio', regioes: 'Regiões', projetos: 'Projetos', relacoes: 'Alianças' };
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
    } else if (ui.visao === 'orgs') corpo = organizacoes(s);
    else if (ui.visao === 'iniciativas') corpo = iniciativas(s);
    else if (ui.visao === 'espaco') corpo = espaco(s);
    else if (ui.visao === 'comercio') corpo = comercio(s, ui);
    else if (ui.visao === 'comparar') corpo = comparar(s, ui);
    else if (ui.visao === 'regioes') {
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
        <div class="folha"><p><b>Comércio dos cinco protagonistas</b></p>${tabela(['', 'Exporta', 'Importa', 'Saldo'], e.map(([id, x]) => [tag(id), bi(x.exp), bi(x.imp), bi(x.saldo)]))}<p class="suave">O comércio de todos os países está na aba Comércio.</p></div>`;
    }
    return `<h2>Observatório global</h2><div class="botoes">${Object.entries(VISOES).map(([k, v]) => `<button data-obs="${k}" aria-pressed="${k === ui.visao}">${v}</button>`).join('')}</div>${corpo}`;
  }

  // ---------- organizações e tratados multilaterais ----------
  const membros = (lista) => lista.map((i) => `<button data-ver="${i}">${esc(W.nome(i))}</button>`).join(' ');
  function cartaoOrg(s, o) {
    const O = G.Org;
    return sec('o-' + o.id, `${esc(o.nome)} (${o.membros.length})${o.fundadores ? ' <span class="suave">· nova</span>' : ''}${o.dormente ? ' <span class="suave">· sem relevância</span>' : ''}`, `${o.proposito ? `<p>${esc(o.proposito)}</p>` : ''}<p class="suave">${O.TIPOS[o.tipo]}${o.desde === null ? ', existente no início' : `, criada em ${quando(o.desde)}`}. Decide por ${O.REGRAS[o.regra]}. Efetividade* ${o.efet} de 100.${G.Instituicoes.competencia(o).length ? ` Pode propor por conta própria: ${G.Instituicoes.competencia(o).map((k) => G.Instituicoes.TIPOS[k].rotulo).join(', ')}.` : ''}${o.lider ? ` Liderança: ${esc(W.nome(o.lider))}.` : ''}${o.fundadores ? ` Fundadores: ${o.fundadores.map((i) => esc(W.nome(i))).join(', ')}. Contribuição dos membros: ${n1(o.contrib)}% do PIB ao ano.` : ''}${o.suspensos.length ? ` Suspensos: ${o.suspensos.map((i) => esc(W.nome(i))).join(', ')}.` : ''}</p>
      ${o.hist.length ? `<ul>${o.hist.slice().reverse().map(([t, x]) => `<li><span class="suave">${quando(t)}</span> ${esc(x.replace(/\b([A-Z]{3})\b$/, (m) => (W.BASE[m] ? W.nome(m) : m)))}</li>`).join('')}</ul>` : ''}<p><b>Membros</b><br>${membros(o.membros)}</p>`);
  }
  function organizacoes(s) {
    const ativas = G.Org.ativas(s), novas = ativas.filter((o) => o.fundadores), antigas = ativas.filter((o) => !o.fundadores), extintas = s.orgs.filter((o) => o.fim);
    const estado = { negociacao: 'em negociação', ratificacao: 'em ratificação', vigente: 'em vigor', encerrado: 'encerrado' };
    const situ = { negociacao: 'em votação', em_execucao: 'em execução', concluido: 'encerrado', rejeitado: 'rejeitado', suspenso: 'suspenso' };
    const proc = (p) => sec('p-' + p.id, `${esc(p.nome)} <span class="suave">· ${situ[p.status]}</span>`, `<p>Motivo: ${esc(p.causa)}. Aberto em ${quando(p.desde)}.${p.votos ? ` Votos a favor: ${p.votos}.` : ''}${p.resultado ? ` Resultado: ${esc(p.resultado)}.` : ''}${p.status === 'em_execucao' ? ` Vai até ${quando(p.ate)}.` : ''}</p>`);
    const abertos = s.procs.filter(G.Processos.aberto).reverse(), fechados = s.procs.filter((p) => !G.Processos.aberto(p)).sort((a, b) => b.fim - a.fim).slice(0, 25);
    return `<div class="folha"><p><b>Em pauta e em execução (${abertos.length})</b></p>${abertos.map(proc).join('') || '<p class="suave">Nada no momento.</p>'}<p><b>Encerrados recentemente</b></p>${fechados.map(proc).join('') || '<p class="suave">Nenhum ainda.</p>'}</div>
      <div class="folha"><p><b>Criadas na partida (${novas.length})</b></p>${novas.map((o) => cartaoOrg(s, o)).join('') || '<p class="suave">Nenhuma ainda. Elas nascem quando governos com interesses em comum conseguem pelo menos três fundadores.</p>'}
      ${extintas.length ? `<p class="suave">Dissolvidas: ${extintas.map((o) => esc(o.nome)).join(', ')}.</p>` : ''}</div>
      <div class="folha"><p><b>Tratados multilaterais</b></p>${s.multi.slice().reverse().map((t) => sec('t-' + t.id, `${esc(t.nome)} <span class="suave">· ${estado[t.status]}</span>`, `${t.proposito ? `<p>${esc(t.proposito)}</p>` : ''}<p class="suave">Tema: ${G.Org.CATEGORIAS[t.cat] || G.Org.TIPOS[t.org]}.${t.proponente ? ` Proposto por ${esc(W.nome(t.proponente))} em ${quando(t.desde)}.` : ''} ${t.status === 'negociacao' ? `Convidados: ${t.convidados.length}.` : `Assinaturas pendentes de ratificação: ${Math.max(0, t.assinaram.length - t.partes.filter((i) => t.assinaram.includes(i)).length)}.`} Cláusulas ${['', 'brandas', 'moderadas', 'rígidas'][t.rigor]}, ${t.fiscal ? 'com' : 'sem'} fiscalização.${t.ate ? ` Revisão em ${quando(t.ate)}.` : ''}</p><p><b>Participantes (${t.partes.length})</b><br>${membros(t.status === 'negociacao' ? t.convidados : t.partes)}</p>`)).join('')}</div>
      <div class="folha"><p><b>Existentes no início</b></p>${antigas.map((o) => cartaoOrg(s, o)).join('')}<p class="suave">Composição de partida conforme 2025/2026; muda durante a simulação.</p></div>`;
  }
  // ---------- além da órbita da Terra ----------
  const quemE = (i) => (i === 'ESA' ? 'ESA' : esc(W.nome(i)));
  function espaco(s) {
    const C = s.cosmos, X = G.Cosmos, D2 = X.DESTINOS;
    const destino = ([k, d]) => {
      const alc = Object.entries(C.prog).filter(([, p]) => p.nivel[k]).sort((a, b) => b[1].nivel[k] - a[1].nivel[k]);
      return sec('c-' + k, `${d.nome[0].toUpperCase()}${d.nome.slice(1)}`, `<ul>${alc.map(([i, p]) => `<li><b>${quemE(i)}</b>: ${d.degraus[p.nivel[k] - 1][0]}${p.feito[k] < p.nivel[k] ? ' <span class="suave">(capacidade perdida)</span>' : ''}</li>`).join('') || '<li>Ninguém chegou.</li>'}</ul>
        ${C.recursos[k] ? `<p><b>Recursos</b></p><ul>${C.recursos[k].map((r) => `<li>${r.nome} <span class="suave">${r.viavel ? 'aproveitável em tese' : r.saber >= 50 ? 'confirmado, ainda fora de alcance' : r.saber >= 25 ? 'indícios' : 'hipótese'}</span></li>`).join('')}</ul>` : ''}`);
    };
    const bases = C.bases.filter((b) => !b.fim), emp = C.empresas.filter((c) => !c.fim), regras = s.multi.filter((t) => t.cat === 'espaco' && t.status !== 'encerrado');
    return `<div class="folha">${Object.entries(D2).map(destino).join('')}</div>
      <div class="folha"><p><b>Maturidade mundial*</b></p>${Object.entries(X.TECNOLOGIAS).map(([k, t]) => barra(t, C.tec[k])).join('')}<p class="suave">Avança em décadas. Missões tripuladas e bases dependem destes níveis, além de verba e experiência de cada país.</p>
      <p><b>Instalações ativas</b></p><ul>${bases.map((b) => `<li>${quemE(b.dono)}: ${D2[b.d].degraus[b.tipo - 1][0]} em ${D2[b.d].nome}, desde ${quando(b.desde)}</li>`).join('') || '<li>Nenhuma.</li>'}</ul>
      <p><b>Empresas privadas</b></p><ul>${emp.map((c) => `<li>${esc(c.nome)} (${esc(W.nome(c.pais))})</li>`).join('') || '<li>Nenhuma.</li>'}</ul>
      <p><b>Regras internacionais</b></p><ul>${regras.map((t) => `<li>${esc(t.nome)}: ${t.partes.length} países</li>`).join('')}</ul><p class="suave">Nenhum país pode reivindicar soberania sobre um corpo celeste.</p></div>`;
  }
  function cosmosDe(s, iso) {
    const p = s.cosmos.prog[iso], X = G.Cosmos;
    if (!p) return '';
    const l = Object.entries(X.DESTINOS).filter(([k]) => p.nivel[k]);
    return sec('cosmos', 'Além da Terra', `<p class="suave">Foco: ${X.FOCOS[X.focoDe(s, iso)]}. Experiência* ${Math.round(p.exp)} de 100. Fracassos: ${p.falhas}.${X.esforco(s, iso) ? '' : ' Sem programa próprio ativo.'}</p><ul>${l.map(([k, d]) => `<li><b>${d.nome}:</b> ${d.degraus[p.nivel[k] - 1][0]}</li>`).join('') || '<li>Nenhuma missão própria concluída.</li>'}</ul>`);
  }
  // ---------- comércio ----------
  function comercioDe(s, iso) {
    const c = s.com[iso], ab = G.Comercio.abertura(s, iso), ch = G.Comercio.choque(s, iso), N = G.Comercio.SETORES;
    return `<p class="suave">Exportações estimadas: ${bi(c.x)} (${Math.round(ab * 100)}% do PIB).${ch.causa ? ` <b class="ruim">Afetado: ${esc(ch.causa)}.</b>` : ''}</p>
      <p><b>Principais parceiros</b></p>${c.p.slice(0, 6).map(([o, w]) => barra(`${esc(W.nome(o))} <span class="suave">${n1(w * ab * 100)}% do PIB</span>`, w * 100, 60)).join('')}
      <p><b>De quem depende para comprar</b></p><ul>${Object.entries(c.f).map(([k, l]) => `<li><b>${N[k]}:</b> ${l.map(([o, w]) => `${esc(W.nome(o))} ${Math.round(w * 100)}%`).join(', ')}</li>`).join('') || '<li>Produz um pouco de tudo.</li>'}</ul>`;
  }
  function comercio(s, ui) {
    const todos = W.ISOS.map((i) => [i, W.nome(i)]).sort((a, b) => a[1].localeCompare(b[1], 'pt'));
    return `<div class="folha">${escolha('obs-pais', 'País', todos, ui.pais)}${comercioDe(s, ui.pais)}<p class="suave">Valores e perfis de comércio são estimativas do modelo, não estatísticas. A barra mostra a parcela do comércio do país.</p></div>
      <div class="folha"><p><b>Restrições de venda em vigor</b></p><ul>${s.restricoes.map((r) => `<li>${esc(W.nome(r.de))} segura ${G.Comercio.SETORES[r.setor].toLowerCase()} desde ${quando(r.t)}</li>`).join('') || '<li>Nenhuma.</li>'}</ul></div>`;
  }
  // ---------- comparação entre países e no tempo ----------
  const SERIE = { pib: ['PIB (US$ bi)', 0], cresc: ['Crescimento (%)', 1], estab: ['Estabilidade*', 2], tec: ['Tecnologia*', 3], pop: ['População (mi)', 4], infl: ['Influência*', 5] };
  function comparar(s, ui) {
    const todos = W.ISOS.map((i) => [i, W.nome(i)]).sort((a, b) => a[1].localeCompare(b[1], 'pt')), a = s.anais.filter((x) => x.mundo?.todos), k = SERIE[ui.ind][1];
    const par = [[ui.a, 'var(--realce)'], [ui.b, 'var(--DEU)']];
    const v = a.flatMap((x) => par.map(([i]) => x.mundo.todos[W.ISOS.indexOf(i)][k])), min = Math.min(0, ...v), max = Math.max(1, ...v);
    const linhas = par.map(([i, cor]) => `<polyline fill="none" stroke="${cor}" stroke-width="2.5" points="${a.map((x, n) => `${8 + n / Math.max(1, a.length - 1) * 344},${126 - (x.mundo.todos[W.ISOS.indexOf(i)][k] - min) / (max - min) * 110}`).join(' ')}"/>`).join('');
    const anos = a.map((x) => [x.ano, x.ano]), de = a.find((x) => x.ano === Number(ui.de)) || a[0], ate = a.find((x) => x.ano === Number(ui.ate)) || a[a.length - 1];
    const linha = (i, x) => x.mundo.todos[W.ISOS.indexOf(i)];
    const aliancas = (i) => G.Org.de(s, i).map((o) => o.nome).join(', ') || 'nenhuma';
    return `<div class="folha">${escolha('obs-a', 'País 1', todos, ui.a)}${escolha('obs-b', 'País 2', todos, ui.b)}${escolha('obs-ind', 'Gráfico', Object.entries(SERIE).map(([x, y]) => [x, y[0]]), ui.ind)}
      ${a.length > 1 ? `<svg viewBox="0 0 360 145" role="img" aria-label="Evolução dos dois países">${linhas}<text x="8" y="12">${Math.round(max).toLocaleString('pt-BR')}</text><text x="8" y="142">${a[0].ano}</text><text x="352" y="142" text-anchor="end">${a[a.length - 1].ano}</text></svg>` : '<p class="suave">O gráfico aparece depois do primeiro ano.</p>'}
      <p><span style="color:var(--realce)">● ${esc(W.nome(ui.a))}</span> · <span style="color:var(--DEU)">● ${esc(W.nome(ui.b))}</span></p></div>
      <div class="folha">${de ? `${escolha('obs-de', 'Ano do país 1', anos, de.ano)}${escolha('obs-ate', 'Ano do país 2', anos, ate.ano)}${tabela(['', `${esc(W.nome(ui.a))} ${de.ano}`, `${esc(W.nome(ui.b))} ${ate.ano}`], Object.values(SERIE).map(([t, n]) => [t, linha(ui.a, de)[n].toLocaleString('pt-BR'), linha(ui.b, ate)[n].toLocaleString('pt-BR')]))}` : ''}
        <p><b>Hoje</b></p><p class="suave">Relação entre os dois: ${Math.round(W.rel(s, ui.a, ui.b))}. Comércio de ${esc(W.nome(ui.a))} que passa pelo outro: ${Math.round(G.Comercio.parcela(s, ui.a, ui.b) * 100)}%.</p><p class="suave">${esc(W.nome(ui.a))}: ${esc(aliancas(ui.a))}.</p><p class="suave">${esc(W.nome(ui.b))}: ${esc(aliancas(ui.b))}.</p>
        <p class="suave">O primeiro ano da série é o ponto de partida (dados e hipóteses); os seguintes são resultados da simulação. * é índice do modelo.</p></div>`;
  }
  // ---------- política, organizações e comércio na página de um país ----------
  function politica(s, iso) {
    const n = s.nac[iso], S = G.Sociedade;
    return sec('pint', 'Política interna', `<p class="suave">${S.sistema(iso)}; base do governo: ${Math.round(S.base(n))}%. Aprovação ${Math.round(n.aprov)}. Inflação ${n1(n.infl)}%, dívida ${Math.round(n.divida)}% do PIB.*</p><ul>${n.part.map(([l, v], i) => `<li>${S.PARTIDO[l]} <span class="suave">${l}${n.coal.includes(i) ? ', no governo' : ', oposição'}</span> <b class="num">${n1(v)}%</b></li>`).join('')}</ul>
      <p><b>O que move a aprovação:</b> ${n.causas.map(([k, v]) => `${k} ${sinal(v)}`).join(', ') || 'nada relevante'}.</p>${n.ultima ? `<p class="suave">${quando(n.ultima.t)}: proposta de ${n.ultima.proposta}, ${n.ultima.resultado}.</p>` : ''}<p class="suave">Partidos genéricos, hipótese do modelo.</p>`);
  }
  function lacos(s, iso) {
    const o = G.Org.de(s, iso), t = G.Org.tratadosDe(s, iso);
    return sec('orgs', `Organizações e tratados mundiais (${o.length + t.length})`, `<ul>${o.map((x) => `<li>${esc(x.nome)}${x.lider === iso ? ' <b>(lidera)</b>' : ''}${x.suspensos.includes(iso) ? ' <span class="ruim">(suspenso)</span>' : ''}</li>`).join('')}${t.map((x) => `<li>${esc(x.nome)}</li>`).join('')}</ul>`)
      + sec('com', 'Comércio', comercioDe(s, iso));
  }

  function relatorio(r) {
    if (!r) return '';
    const R = r.relatorio, fato = (e) => `<li><span class="suave">${quando(e[0])}</span> ${e[2] ? tag(e[2]) + ' ' : ''}${esc(e[3])}</li>`;
    return `<h2>O que aconteceu</h2><div class="folha">${r.parou ? `<p class="ruim"><b>A simulação parou:</b> ${esc(r.parou)}</p>` : ''}<p>${quando(R.de)} a ${quando(R.ate)} (${r.feitos} ${r.feitos === 1 ? 'mês' : 'meses'}), ${r.chamadas} chamada(s) ao Claude.</p>
      <p>${R.organizacoes?.length ? `Novas organizações: ${R.organizacoes.map(esc).join(', ')}. ` : ''}Tratados multilaterais em vigor no período: ${R.multilaterais || 0}.</p>${R.espaco?.length ? `<p><b>Exploração espacial</b></p><ul>${R.espaco.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<p>Projetos: ${R.concluidos} concluídos, ${R.problemas} com problema. Tratados: ${R.tratados} novos, ${R.rompidos} desfeitos. Crises: ${R.crises}. Trocas de governo: ${R.governos}.</p>
      ${tabela(['', 'PIB', 'Inflação', 'Influência'], R.indicadores.map((x) => [tag(x.id), sinal(Math.round((x.depois.pib / x.antes.pib - 1) * 1000) / 10) + '%', n1(x.depois.inflacao) + '%', sinal(Math.round((x.depois.infl - x.antes.infl) * 10) / 10)]))}
      <p><b>Subiram:</b> ${R.influencia.slice(0, 3).map(([a, v]) => `${esc(W.nome(a))} ${sinal(Math.round(v * 10) / 10)}`).join(', ')}. <b>Caíram:</b> ${R.influencia.slice(-3).reverse().map(([a, v]) => `${esc(W.nome(a))} ${sinal(Math.round(v * 10) / 10)}`).join(', ')}.</p>
      <p><b>Regiões:</b> ${R.regioes.map((x) => `${D.REGIOES[x.r].nome}: ${x.antes[0] === x.depois[0] ? x.depois[0] + ' segue à frente' : x.depois[0] + ' passa ' + x.antes[0]} (${Math.round(x.depois[1])}%)`).join('; ')}.</p>
      ${R.fases.map((f) => `${R.fases.length > 1 ? `<p><b>${quando(f.de)} a ${quando(f.ate)}</b></p>` : ''}<ul>${f.fatos.map(fato).join('') || '<li>Sem fatos marcantes.</li>'}</ul>`).join('')}
      <div class="botoes"><button data-acao="fechar-relatorio">Fechar relatório</button></div></div>`;
  }

  G.Observatorio = { iniciativasDe, lacos, tela, pais, programas, influencia, tratados, prioridades, seletorPais, relatorio };
})(globalThis);
