// Política interna dos países fora do grupo dos cinco (partidos, parlamento, propostas, eleições, protestos)
// e crises ou oportunidades que nascem da situação do mundo. Partidos e números são hipóteses do modelo.
(function (G) {
  const D = G.Dados, W = G.Mundo, P = G.Projetos, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const um = (v) => Math.round(v * 10) / 10;
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const anotar = (s, tipo, texto, pais) => G.Motor.kit.registrar(s, tipo, texto, IDS.includes(pais) ? pais : null);
  const notavel = (i) => W.ATORES.includes(i) || W.BASE[i].pib > 250;
  const PARLAMENTARES = 'JPN GBR IND CAN AUS NZL ITA ESP NLD BEL SWE NOR DNK FIN AUT GRC POL CZE HUN SVK SVN EST LVA ISR ZAF ETH IRQ PAK BGD MYS SGP THA IRL ISL HRV BGR ALB MNE MKD MDA ARM GEO JAM TTO'.split(' ');
  const LINHAS = ['centro', 'esquerda', 'direita', 'nacionalista'];
  const PARTIDO = { centro: 'União Democrática', esquerda: 'Partido do Povo', direita: 'Aliança Liberal', nacionalista: 'Movimento Nacional' };
  const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const sistema = (i) => (W.AUTORITARIOS.includes(i) ? 'poder concentrado' : PARLAMENTARES.includes(i) ? 'parlamentarismo' : 'presidencialismo');

  function partidos(iso, n) {
    if (W.AUTORITARIOS.includes(iso)) return [[n.linha, 82], ['nacionalista' === n.linha ? 'centro' : 'nacionalista', 18]];
    const h = hash(iso), outras = LINHAS.filter((l) => l !== n.linha), a = 32 + (h % 20), b = 22 + (h % 9);
    return [[n.linha, a], [outras[h % 3], b], [outras[(h + 1) % 3], um((100 - a - b) * 0.65)], [outras[(h + 2) % 3], um((100 - a - b) * 0.35)]];
  }
  function iniciar(s) {
    for (const iso of W.OUTROS) {
      const n = s.nac[iso];
      if (n.part) continue;
      n.part = partidos(iso, n); n.coal = [0]; n.divida ??= 30 + (hash(iso + 'd') % 70); n.infl ??= 2 + (hash(iso + 'i') % 40) / 10; n.causas = [];
      if (sistema(iso) !== 'presidencialismo') formar(n);
    }
  }
  const lado = (l) => ({ esquerda: -1, centro: 0, direita: 1, nacionalista: 1.6 }[l]);
  function formar(n) { // coalizão: o maior partido atrai os mais próximos até ter maioria
    n.coal = [0];
    for (const i of n.part.map((_, i) => i).slice(1).sort((a, b) => Math.abs(lado(n.part[a][0]) - lado(n.part[0][0])) - Math.abs(lado(n.part[b][0]) - lado(n.part[0][0])))) {
      if (base(n) > 50) break;
      n.coal.push(i);
    }
  }
  const base = (n) => n.coal.reduce((a, i) => a + n.part[i][1], 0);
  // Chance de um governo passar algo no legislativo, entre 0,2 e 0,95. Vale para qualquer país.
  const apoio = (s, iso) => lim((s.paises[iso] ? G.Politica.apoio(s, iso) : W.AUTORITARIOS.includes(iso) ? 90 : base(s.nac[iso])) / 100 + 0.2, 0.2, 0.95);

  // Por que a aprovação está onde está.
  function causasDe(s, iso) {
    const n = s.nac[iso];
    return [['economia', um((n.cresc - (n.cresc0 ?? 2.5)) * 3)], ['inflação', um(-Math.max(0, n.infl - 5) * 1.2)], ['segurança', s.guerras.some((g) => g.a === iso || g.b === iso) ? -6 : 0],
      ['serviços e educação', um((n.sup - 40) / 20)], ['estabilidade', um((n.estab - 50) / 8)], ['crise', n.crise > s.turno ? -10 : 0]].filter((x) => Math.abs(x[1]) >= 0.5);
  }
  const AGENDA = {
    esquerda: [['um pacote de gasto social', { aprov: 4, divida: 4, estab: 2 }], ['a ampliação da educação pública', { sup: 2, divida: 2 }]],
    direita: [['uma reforma fiscal com corte de gastos', { divida: -6, aprov: -4, cresc: 0.3 }], ['a abertura comercial', { cresc: 0.4, aprov: -1 }]],
    centro: [['uma reforma administrativa', { estab: 3, cresc: 0.2 }], ['um plano de infraestrutura', { cresc: 0.3, divida: 3 }]],
    nacionalista: [['o reforço das fronteiras e da defesa', { aprov: 3, divida: 3 }], ['a proteção da indústria local', { ind: 1.5, cresc: -0.1, aprov: 2 }]]
  };
  function legislar(s, iso) {
    const n = s.nac[iso], agenda = AGENDA[n.linha], [proposta, efeito] = agenda[Math.floor(rnd(s) * agenda.length)];
    const votos = apoio(s, iso);
    let f = rnd(s) < votos ? 1 : 0;
    if (!f && rnd(s) < 0.4) f = 0.5; // oposição negocia e aprova uma versão menor
    for (const [k, v] of Object.entries(efeito)) {
      if (!f) break;
      if (k === 'aprov') n.aprov = lim(n.aprov + v * f, 5, 92);
      else if (k === 'estab') n.estab = lim(n.estab + v * f, 5, 92);
      else if (k === 'divida') n.divida = lim(n.divida + v * f, 0, 250);
      else if (k === 'cresc') n.cresc += v * f;
      else n[k] = lim(n[k] + v * f, 0, 120);
    }
    n.ultima = { t: s.turno, proposta, resultado: f === 1 ? 'aprovada' : f ? 'aprovada com mudanças' : 'rejeitada' };
    if (!f) n.aprov = lim(n.aprov - 3, 5, 92);
    if (W.ATORES.includes(iso) && !f && rnd(s) < 0.35) anotar(s, 'politica', `${W.nome(iso)}: o governo propõe ${proposta}; a proposta é ${n.ultima.resultado}.`, iso);
  }
  function eleger(s, iso, motivo) {
    const n = s.nac[iso];
    if (!n.coal.length) n.coal = [0]; // partidas salvas com o defeito antigo
    const antes = n.part[n.coal[0]][0];
    // o voto pune ou premia o governo; a oposição disputa o que ele perde
    const giro = lim((n.aprov - 47) / 2 + (rnd(s) - 0.5) * 14, -18, 12);
    n.part.forEach((p, i) => { p[1] = Math.max(3, p[1] + (n.coal.includes(i) ? giro / n.coal.length : -giro / (n.part.length - n.coal.length || 1)) + (rnd(s) - 0.5) * 6); });
    const t = n.part.reduce((a, p) => a + p[1], 0);
    n.part.forEach((p) => { p[1] = um(p[1] * 100 / t); });
    n.part.sort((a, b) => b[1] - a[1]);
    if (sistema(iso) === 'presidencialismo') n.coal = [0]; else formar(n);
    n.eleicao = s.turno + 48;
    if (n.part[0][0] !== antes) { mudarGoverno(s, iso, n.part[0][0], motivo); }
    else if (notavel(iso)) anotar(s, 'politica', `Eleição em ${W.nome(iso)}: o governo é reeleito (${motivo}).`, iso);
    if (rnd(s) < 0.04 && n.estab < 45) { n.estab = lim(n.estab - 10, 5, 92); anotar(s, 'crise', `Eleição contestada em ${W.nome(iso)} provoca impasse. Causa: instituições fracas e resultado apertado.`, iso); }
  }
  // Muda o governo: prioridades e política externa mudam; a memória e os tratados não somem sozinhos.
  function mudarGoverno(s, iso, linha, motivo) {
    const n = s.nac[iso];
    n.linha = linha; n.trocas++; n.aprov = 52; n.prio.autonomia = linha === 'nacionalista' ? 0.85 : 0.45;
    for (const x of [...P.prog(s, iso).lista]) if (x.f < 0.2 && rnd(s) < 0.35) W.cancelarProjeto(s, iso, x.k);
    if (linha === 'nacionalista') for (const t of W.vigentes(s, iso)) if (['defesa', 'investimento', 'compromisso', 'cooperacao'].includes(t.tipo) && rnd(s) < 0.35) W.encerrar(s, t, iso, 'o novo governo mudou a política externa');
    for (const g of IDS) { // as potências reagem conforme a afinidade com o novo governo
      const d = linha === 'nacionalista' ? -4 : linha === 'centro' ? 3 : 0;
      if (d) W.mudaRel(s, iso, g, d);
    }
    if (notavel(iso)) { anotar(s, 'politica', `Muda o governo em ${W.BASE[iso].nome}: assume o ${PARTIDO[linha]}, de linha ${linha} (${motivo}).`, iso); s.pauta.push({ iso, motivo: 'novo governo', t: s.turno }); }
  }

  function politica(s, iso, mes) {
    const n = s.nac[iso], sis = sistema(iso), i = W.OUTROS.indexOf(iso);
    n.cresc0 ??= n.cresc;
    if (i % 12 === mes) { n.causas = causasDe(s, iso); legislar(s, iso); }
    if (i % 3 === s.turno % 3) {
      if (n.aprov < 30 && n.crise <= s.turno && rnd(s) < 0.02) { // protestos com causa
        const c = causasDe(s, iso).filter((x) => x[1] < 0).sort((a, b) => a[1] - b[1])[0]?.[0] || 'descontentamento';
        n.estab = lim(n.estab - 7, 5, 92); if (notavel(iso)) anotar(s, 'crise', `Protestos em ${W.nome(iso)}. Causa: ${c}.`, iso);
      }
      if (sis === 'parlamentarismo' && n.coal.length > 1 && base(n) > 50 && n.aprov < 32 && rnd(s) < 0.02) { // coalizão racha
        const saiu = n.coal.pop();
        if (saiu && base(n) < 50) { anotar(s, 'politica', `Crise parlamentar em ${W.nome(iso)}: um partido deixa o governo, que perde a maioria.`, iso); if (rnd(s) < 0.6) eleger(s, iso, 'eleição antecipada'); else formar(n); }
      }
    }
    if (s.turno >= n.eleicao) {
      if (sis === 'poder concentrado') {
        n.eleicao = s.turno + 60;
        if (n.estab < 30 && rnd(s) < 0.6) (mudarGoverno(s, iso, LINHAS.filter((l) => l !== n.linha)[Math.floor(rnd(s) * 3)], 'ruptura interna'), G.Reconhecimento.ruptura(s, iso));
      } else eleger(s, iso, 'calendário eleitoral');
    }
  }

  // ---------- economia dos demais: inflação, dívida e crises que se espalham ----------
  function economia(s, iso) {
    const n = s.nac[iso], c = G.Comercio.choque(s, iso);
    n.infl = um(lim(n.infl + (3 + c.inf + (n.estab < 30 ? 6 : 0) - n.infl) * 0.2 + (rnd(s) - 0.5) * 0.6, -1, 60));
    n.divida = um(lim(n.divida + (n.cresc < 0 ? 1.2 : n.cresc > 3 ? -0.5 : 0.1) + (n.crise > s.turno ? 1 : 0) - (n.divida - 55) * 0.004, 5, 250));
    if (c.cresc) n.cresc += c.cresc * 0.2;
    if (n.infl > 7) n.cresc -= Math.min(0.4, (n.infl - 7) * 0.02);
    if (n.crise <= s.turno && rnd(s) < (n.divida > 110 ? 0.012 : 0) + (n.infl > 15 ? 0.02 : 0)) {
      const causa = n.divida > 110 ? `dívida de ${Math.round(n.divida)}% do PIB` : `inflação de ${Math.round(n.infl)}%`;
      n.crise = s.turno + 18; n.estab = lim(n.estab - 8, 5, 92); n.cicatriz = s.turno + 60; // os efeitos duram além da crise
      if (notavel(iso)) anotar(s, 'crise', `Crise ${n.divida > 110 ? 'de dívida' : 'de inflação'} em ${W.nome(iso)}. Causa: ${causa}.`, iso);
      socorrer(s, iso);
    }
    if (n.cicatriz > s.turno && n.crise <= s.turno) n.cresc -= 0.08;
  }
  // Outro país decide ajudar, aproveitar ou ficar de fora.
  function socorrer(s, iso) {
    const g = ['USA', 'CHN', 'DEU', 'JPN', 'SAU', 'IND', 'FRA', 'GBR'].filter((o) => o !== iso && W.rel(s, iso, o) > 10).sort((a, b) => W.rel(s, iso, b) - W.rel(s, iso, a) + (G.Comercio.dependencia(s, iso, b) - G.Comercio.dependencia(s, iso, a)) * 3)[0];
    const n = s.nac[iso];
    if (g && rnd(s) < 0.6) {
      n.crise -= 8; n.divida = lim(n.divida - 8, 5, 250);
      W.mudaRel(s, iso, g, 10); W.lembrar(s, iso, g, 12, 'ajudou na crise');
      for (const sub of [W.BASE[iso].sub]) if (W.ATORES.includes(g)) G.Motor.ganhar(s, g, sub, 0.6);
      if (notavel(iso)) anotar(s, 'acordo', `${W.nome(g)} oferece um pacote de ajuda a ${W.nome(iso)} e ganha influência.`, g);
    }
  }

  // ---------- incidentes, mediação e cooperação ----------
  const RIVAIS = () => W.ISOS.flatMap((a) => W.BASE[a].viz.filter((b) => a < b && W.BASE[b]).map((b) => [a, b]));
  let vizinhos;
  function diplomacia(s) {
    vizinhos ||= RIVAIS().concat([['CHN', 'TWN'], ['KOR', 'PRK'], ['IRN', 'ISR'], ['IND', 'PAK'], ['GRC', 'TUR'], ['USA', 'VEN'], ['CHN', 'PHL'], ['JPN', 'CHN']]);
    s.incidentes ||= [];
    if (rnd(s) < 0.12) { // só entre quem já tem atrito
      const tensos = vizinhos.filter(([a, b]) => W.rel(s, a, b) <= -18 && !s.incidentes.some((x) => x.a === a && x.b === b));
      if (tensos.length) {
        const [a, b] = tensos[Math.floor(rnd(s) * tensos.length)];
        const tema = W.BASE[a].viz.includes(b) ? 'disputa de fronteira' : 'acusações públicas';
        s.incidentes.push({ a, b, tema, t: s.turno, fase: 'aberta' });
        W.mudaRel(s, a, b, -8); W.lembrar(s, a, b, -8, tema); W.lembrar(s, b, a, -8, tema);
        anotar(s, 'crise', `Incidente entre ${W.nome(a)} e ${W.nome(b)}: ${tema}. Causa: relação já hostil (${Math.round(W.rel(s, a, b))}).`, IDS.includes(a) ? a : b);
      }
    }
    for (const x of s.incidentes) {
      if (x.fase === 'aberta' && s.turno - x.t >= 3) {
        const med = W.ATORES.filter((m) => m !== x.a && m !== x.b && W.rel(s, m, x.a) > 5 && W.rel(s, m, x.b) > 5);
        const m = med.length ? med[Math.floor(rnd(s) * med.length)] : null;
        if (m && rnd(s) < 0.45) { x.fase = 'acordo'; W.mudaRel(s, x.a, x.b, 14); G.Motor.ganhar(s, m, W.BASE[x.a].sub, 0.8); anotar(s, 'acordo', `${W.nome(m)} media um acordo entre ${W.nome(x.a)} e ${W.nome(x.b)}.`, m); }
        else if (rnd(s) < 0.3) { x.fase = 'agravada'; W.mudaRel(s, x.a, x.b, -15); anotar(s, 'crise', `A crise entre ${W.nome(x.a)} e ${W.nome(x.b)} se agrava. Causa: ${m ? 'a mediação de ' + W.nome(m) + ' fracassou' : 'ninguém conseguiu mediar'}.`, x.a); }
        else { x.fase = 'congelada'; anotar(s, 'crise', `A disputa entre ${W.nome(x.a)} e ${W.nome(x.b)} fica congelada, sem solução.`, x.a); }
      }
    }
    s.incidentes = s.incidentes.filter((x) => s.turno - x.t < (x.fase === 'acordo' ? 6 : 36));
    // desastre com cooperação regional
    if (rnd(s) < 0.05) {
      const lista = W.OUTROS.filter(notavel), i = lista[Math.floor(rnd(s) * lista.length)], n = s.nac[i];
      if (n && !(n.desastre > s.turno)) {
        n.desastre = s.turno + 18; n.cresc -= 1.5; n.estab = lim(n.estab - 3, 5, 92);
        const ajuda = W.BASE[i].viz.filter((v) => W.BASE[v] && W.rel(s, i, v) > 5).slice(0, 4);
        for (const a of ajuda) W.mudaRel(s, i, a, 6);
        anotar(s, 'crise', `Desastre climático em ${W.nome(i)}. Causa: eventos extremos cada vez mais frequentes.${ajuda.length ? ' Vizinhos enviam ajuda: ' + ajuda.map(W.nome).join(', ') + '.' : ' Nenhum vizinho ajuda.'}`, i);
      }
    }
    // grande investimento conjunto entre parceiros próximos
    if (rnd(s) < 0.05) {
      const a = W.ATORES[Math.floor(rnd(s) * W.ATORES.length)], b = (W.BASE[a].viz || []).concat(W.ATORES).find((o) => o !== a && W.BASE[o] && W.rel(s, a, o) > 45);
      if (b) {
        const obra = ['um corredor de transporte', 'uma rede de energia', 'um cabo digital', 'um centro de pesquisa'][Math.floor(rnd(s) * 4)];
        for (const i of [a, b]) { if (s.nac[i]) s.nac[i].cresc += 0.6; else s.paises[i].potencial += 0.02; }
        W.mudaRel(s, a, b, 5);
        anotar(s, 'acordo', `${W.nome(a)} e ${W.nome(b)} investem juntos em ${obra}. Causa: relação próxima e interesse comum.`, a);
      }
    }
  }

  function passo(s) {
    const mes = s.turno % 12;
    W.OUTROS.forEach((iso, i) => { politica(s, iso, mes); if (i % 3 === s.turno % 3) economia(s, iso); });
    diplomacia(s);
  }
  G.Sociedade = { iniciar, passo, apoio, base, sistema, causasDe, mudarGoverno, PARTIDO };
})(globalThis);
