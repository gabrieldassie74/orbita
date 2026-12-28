// Organizações internacionais e tratados multilaterais. Um só registro para as históricas e as criadas na partida.
(function (G) {
  const D = G.Dados, W = G.Mundo, Geo = G.Geo, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const L = (t) => t.split(' ');
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const anotar = (s, tipo, texto, pais) => G.Motor.kit.registrar(s, tipo, texto, IDS.includes(pais) ? pais : null);
  const nome = (i) => W.nome(i);

  const TIPOS = { economico: 'Bloco econômico', politico: 'Aliança política', defesa: 'Aliança de defesa', ciencia: 'Organização científica', tecnologia: 'Organização tecnológica', financeiro: 'Instituição financeira', ambiental: 'Organização ambiental', coalizao: 'Coalizão diplomática' };
  const REGRAS = { consenso: 'consenso', maioria: 'maioria simples', qualificada: 'maioria de dois terços', veto: 'maioria com veto dos fundadores maiores' };
  const CATEGORIAS = { comercio: 'comércio', defesa: 'defesa', ambiente: 'meio ambiente', ciencia: 'ciência', tecnologia: 'tecnologia', energia: 'energia', direitos: 'direitos internacionais', naoprolif: 'não proliferação', economia: 'cooperação econômica', espaco: 'uso do espaço e de seus recursos' };

  // ---------- composição real das organizações de partida (2025/2026) ----------
  const TODOS = Geo.paises.map((x) => x[0]);
  const ONU = TODOS.filter((i) => !['TWN', 'UNK', 'PSE', 'VAT'].includes(i));
  const AFRICA = TODOS.filter((i) => W.BASE[i].sub.startsWith('af_'));
  const HISTORICAS = [
    ['ONU', 'coalizao', ONU, 'veto', ['USA', 'CHN', 'RUS', 'GBR', 'FRA']],
    ['OMC', 'economico', ONU.filter((i) => !L('BLR IRN IRQ ETH SDN SSD SOM SYR LBY DZA PRK TKM UZB ERI BHS BTN LBN SRB BIH AZE SMR MCO AND PLW MHL FSM KIR TUV NRU').includes(i)).concat('TWN'), 'consenso'],
    ['G20', 'coalizao', L('ARG AUS BRA CAN CHN FRA DEU IND IDN ITA JPN MEX RUS SAU ZAF KOR TUR GBR USA'), 'consenso'],
    ['G7', 'politico', L('USA CAN GBR FRA DEU ITA JPN'), 'consenso'],
    ['OTAN', 'defesa', W.BLOCOS.OTAN, 'consenso'],
    ['União Europeia', 'economico', W.BLOCOS['União Europeia'], 'qualificada'],
    ['Mercosul', 'economico', W.BLOCOS.Mercosul, 'consenso'],
    ['ASEAN', 'economico', W.BLOCOS.ASEAN, 'consenso'],
    ['BRICS', 'coalizao', W.BLOCOS.BRICS, 'consenso'],
    ['União Africana', 'politico', AFRICA, 'qualificada'],
    ['Liga Árabe', 'politico', W.BLOCOS['Liga Árabe'], 'consenso'],
    ['OPEP', 'economico', L('DZA COG GNQ GAB IRN IRQ KWT LBY NGA SAU ARE VEN'), 'consenso'],
    ['Organização de Cooperação de Xangai', 'politico', L('CHN RUS KAZ KGZ TJK UZB IND PAK IRN BLR'), 'consenso'],
    ['Tratado de Segurança Coletiva (CSTO)', 'defesa', L('RUS BLR KAZ KGZ TJK ARM'), 'consenso'],
    ['CPLP', 'politico', L('BRA PRT AGO MOZ CPV GNB STP TLS GNQ'), 'consenso']
  ];
  const HISTORICOS = [
    ['Tratado de Não Proliferação Nuclear', 'naoprolif', ONU.filter((i) => !L('IND PAK ISR PRK SSD').includes(i)).concat('VAT', 'PSE')],
    ['Acordo de Paris sobre o clima', 'ambiente', ONU.filter((i) => !L('USA IRN LBY YEM').includes(i)).concat('VAT', 'PSE')]
  ];

  function iniciar(s) {
    if (!s.orgs) {
      s.orgs = HISTORICAS.map(([n, tipo, membros, regra, veto], i) => ({ id: 'H' + i, nome: n, tipo, membros: membros.slice(), fundadores: null, desde: null, lider: null, regra, veto: veto || [], efet: n === 'ONU' ? 45 : 60, contrib: 0.05, suspensos: [], hist: [], fim: null }));
      s.multi = HISTORICOS.map(([n, cat, partes], i) => ({ id: 'M' + i, nome: n, cat, proponente: null, convidados: [], assinaram: [], partes: partes.slice(), status: 'vigente', rigor: 2, fiscal: cat === 'naoprolif', desde: null, ate: null, efet: 55, hist: [] }));
      s.seqOrg = 1;
    }
    G.Processos?.iniciar(s); // agências e pauta das instituições, também em partidas antigas
  }

  const ativas = (s) => s.orgs.filter((o) => !o.fim);
  const de = (s, iso) => ativas(s).filter((o) => o.membros.includes(iso));
  const tratadosDe = (s, iso) => s.multi.filter((t) => t.status === 'vigente' && t.partes.includes(iso));
  const votosDe = (o) => o.membros.filter((i) => !o.suspensos.includes(i));
  const historico = (s, o, texto) => { o.hist.push([s.turno, texto]); if (o.hist.length > 10) o.hist.shift(); };

  // Quanto um país quer entrar: interesse próprio, afinidade, ameaça e o custo em autonomia.
  function interesse(s, iso, tipo, membros) {
    const p = W.prioridades(s, iso), outros = membros.filter((m) => m !== iso);
    if (!outros.length) return 0;
    const amostra = outros.slice(0, 15), afinidade = amostra.reduce((a, m) => a + W.rel(s, iso, m), 0) / amostra.length / 100;
    const ganho = { economico: p.crescimento, politico: p.estabilidade * 0.6 + p.autonomia * 0.3, defesa: p.seguranca * (W.ameacado(s, iso) ? 1.3 : 0.5) - p.autonomia * 0.25, ciencia: p.ciencia, tecnologia: p.ciencia * 0.8 + p.autonomia * 0.2,
      financeiro: p.estabilidade * 0.5 + (W.cap(s, iso).estab < 45 ? 0.4 : 0.1), ambiental: 0.35 + p.estabilidade * 0.3, coalizao: p.autonomia * 0.5 + 0.2 }[tipo] ?? 0.4;
    return ganho + afinidade * 1.4;
  }
  const hostil = (s, iso, membros) => membros.some((m) => m !== iso && W.rel(s, iso, m) < -35);

  function nomear(s, tipo, membros) {
    const subs = [...new Set(membros.map((i) => W.BASE[i].sub))], regs = [...new Set(subs.map(W.regiaoDe))];
    const onde = subs.length === 1 ? 'do ' + D.SUB[subs[0]][0] : regs.length === 1 ? 'da região ' + D.REGIOES[regs[0]].nome : 'Internacional';
    const base = { economico: 'Comunidade Econômica', politico: 'Liga Política', defesa: 'Aliança de Defesa', ciencia: 'Consórcio Científico', tecnologia: 'Pacto Tecnológico', financeiro: 'Banco de Desenvolvimento', ambiental: 'Aliança Ambiental', coalizao: 'Fórum Diplomático' }[tipo];
    let n = `${base} ${onde.replace(/^do (América|África|Europa|Ásia|Oceania)/, 'da $1')}`, k = 2;
    while (s.orgs.some((o) => o.nome === n)) n = `${n.replace(/ \d+$/, '')} ${k++}`;
    return n;
  }
  // Fundadores possíveis: vizinhos, mesma região, parceiros com boa relação e, para temas globais, potências médias.
  function candidatos(s, iso, tipo) {
    const c = W.BASE[iso], global = ['ciencia', 'tecnologia', 'coalizao', 'ambiental'].includes(tipo);
    const pool = [...new Set([...c.viz, ...W.ISOS.filter((i) => W.regiaoDe(W.BASE[i].sub) === W.regiaoDe(c.sub)), ...(global ? W.ATORES : [])])].filter((i) => i !== iso && W.BASE[i] && W.rel(s, iso, i) > -5);
    return pool.map((i) => [i, interesse(s, i, tipo, [iso]) + (W.BASE[i].sub === c.sub ? 0.25 : 0)]).filter(([i, v]) => v > 0.95 && !ativas(s).some((o) => o.tipo === tipo && o.membros.includes(i) && (o.fundadores || o.membros.includes(iso)))).sort((a, b) => b[1] - a[1]).slice(0, global ? 14 : 10).map((x) => x[0]);
  }

  // Um governo propõe uma organização. A negociação leva meses; só nasce se houver pelo menos três países.
  // nome, propósito e convidados podem vir do próprio governo; sem eles, o motor escolhe
  const inedito = (s, n) => n && !s.orgs.some((o) => o.nome === n) && !s.multi.some((t) => t.nome === n);
  function propor(s, iso, tipo, ideia = {}) {
    if (!TIPOS[tipo] || !W.BASE[iso]) return 'tipo de organização desconhecido';
    if (ativas(s).filter((o) => o.fundadores?.[0] === iso).length >= 2 || s.multi.some((t) => t.proponente === iso && t.status === 'negociacao')) return 'o governo já tem iniciativas em andamento';
    if (de(s, iso).some((o) => o.tipo === tipo && o.fundadores)) return 'já participa de uma organização criada com esse objetivo';
    const pedidos = (ideia.convidados || []).filter((i) => i !== iso && W.BASE[i] && W.rel(s, iso, i) > -30);
    const convidados = pedidos.length >= 2 ? pedidos : candidatos(s, iso, tipo);
    if (convidados.length < 2) return 'não há países interessados o bastante';
    if (!ideia.convidados && ativas(s).some((o) => o.tipo === tipo && !o.dormente && o.efet > 35 && convidados.filter((i) => o.membros.includes(i)).length > convidados.length / 2)) return 'já existe uma organização que atende esses países';
    s.multi.push({ id: 'N' + s.seqOrg++, nome: inedito(s, ideia.nome) ? ideia.nome : nomear(s, tipo, [iso, ...convidados]), proposito: ideia.proposito, org: tipo, cat: null, proponente: iso, convidados, assinaram: [], partes: [], status: 'negociacao', rigor: 2, fiscal: false, desde: s.turno, prazo: s.turno + 6 + Math.floor(rnd(s) * 8), ate: null, efet: 50, hist: [] });
    anotar(s, 'acordo', `${nome(iso)} convida ${convidados.length} países para criar: ${s.multi.at(-1).nome}.`, iso);
    return null;
  }
  function proporTratado(s, iso, cat, ideia = {}) {
    if (!CATEGORIAS[cat] || !W.BASE[iso]) return 'categoria desconhecida';
    if (s.multi.some((t) => t.proponente === iso && t.status === 'negociacao')) return 'o governo já tem uma negociação aberta';
    if (s.multi.some((t) => t.cat === cat && t.status !== 'encerrado' && t.partes.concat(t.convidados).includes(iso) && t.proponente)) return 'já participa de um tratado desse tema';
    const mundial = ['ambiente', 'direitos', 'naoprolif', 'espaco'].includes(cat);
    const pedidos = (ideia.convidados || []).filter((i) => i !== iso && W.BASE[i] && W.rel(s, iso, i) > -30);
    const convidados = pedidos.length >= 2 ? pedidos : W.ISOS.filter((i) => i !== iso && W.rel(s, iso, i) > -20 && (mundial || W.ATORES.includes(i) || W.regiaoDe(W.BASE[i].sub) === W.regiaoDe(W.BASE[iso].sub)));
    const n = inedito(s, ideia.nome) ? ideia.nome : `Tratado ${mundial ? 'Mundial' : 'Internacional'} sobre ${CATEGORIAS[cat]} (${G.Motor.data(s.turno).ano})`;
    if (s.multi.some((t) => t.nome === n)) return 'já há um tratado igual neste ano';
    s.multi.push({ id: 'N' + s.seqOrg++, nome: n, proposito: ideia.proposito, cat, proponente: iso, convidados, assinaram: [], partes: [], status: 'negociacao', rigor: ideia.rigor >= 1 && ideia.rigor <= 3 ? Math.round(ideia.rigor) : 2 + (rnd(s) < 0.4 ? 1 : 0), fiscal: rnd(s) < 0.5, desde: s.turno, prazo: s.turno + 8 + Math.floor(rnd(s) * 12), ate: null, efet: 50, hist: [] });
    anotar(s, 'acordo', `${nome(iso)} propõe o ${n} e convida ${convidados.length} países a negociar.`, iso);
    return null;
  }
  const vontadeTratado = (s, t, i) => {
    const p = W.prioridades(s, i), tema = { comercio: p.crescimento, defesa: p.seguranca - 0.2, ambiente: 0.45 + p.estabilidade * 0.3, ciencia: p.ciencia + 0.15, tecnologia: p.ciencia, energia: p.autonomia * 0.5 + p.crescimento * 0.4, espaco: 0.45 + p.ciencia * 0.4, direitos: 0.6 - (W.AUTORITARIOS.includes(i) ? 0.45 : 0), naoprolif: 0.75 - (G.Projetos.FORA_TNP.includes(i) ? 0.6 : 0), economia: p.crescimento * 0.9 }[t.cat];
    return tema + W.rel(s, i, t.proponente) / 120 - (t.rigor - 1) * 0.15 * (p.autonomia + 0.3) - (t.fiscal && W.AUTORITARIOS.includes(i) ? 0.2 : 0);
  };

  function fecharNegociacao(s, t) {
    if (t.org) {
      const membros = [t.proponente, ...t.convidados.filter((i) => G.Negociacao.decidir(t, i, () => !hostil(s, i, [t.proponente]) && interesse(s, i, t.org, [t.proponente, ...t.convidados]) + rnd(s) * 0.3 > 1.15))];
      s.multi.splice(s.multi.indexOf(t), 1);
      if (membros.length < 3) return anotar(s, 'acordo', `Fracassa a criação de ${t.nome}: só ${membros.length} país(es) aceitaram.`, t.proponente);
      const regra = t.org === 'defesa' || membros.length < 6 ? 'consenso' : t.org === 'financeiro' ? 'veto' : 'qualificada';
      const lider = membros.reduce((a, b) => (W.cap(s, b).pib > W.cap(s, a).pib ? b : a));
      const o = { proposito: t.proposito, id: 'O' + s.seqOrg++, nome: t.nome, tipo: t.org, membros, fundadores: membros.slice(), desde: s.turno, lider, regra, veto: regra === 'veto' ? [lider, t.proponente] : [], efet: 40, contrib: t.org === 'financeiro' ? 0.2 : t.org === 'defesa' ? 0.1 : 0.03, suspensos: [], hist: [], fim: null };
      s.orgs.push(o);
      historico(s, o, 'fundação');
      for (const a of membros) for (const b of membros) if (a < b) W.mudaRel(s, a, b, 4);
      return anotar(s, 'acordo', `Nasce a organização ${o.nome}: ${membros.length} membros, liderança de ${nome(lider)}, decisões por ${REGRAS[regra]}.`, t.proponente);
    }
    let apoio = t.convidados.filter((i) => G.Negociacao.decidir(t, i, () => vontadeTratado(s, t, i) > 0.55));
    if (apoio.length < t.convidados.length * 0.4 && t.rigor > 1 && !t.contra) { // contraproposta: cláusulas mais brandas
      t.rigor--; t.fiscal = false; t.contra = true; t.prazo = s.turno + 6;
      return anotar(s, 'acordo', `${t.nome}: a maioria pede cláusulas mais brandas e a negociação continua.`, t.proponente);
    }
    if (apoio.length < 2) { s.multi.splice(s.multi.indexOf(t), 1); return anotar(s, 'acordo', `Fracassa a negociação do ${t.nome}.`, t.proponente); }
    t.assinaram = [t.proponente, ...apoio];
    t.status = 'ratificacao';
    anotar(s, 'acordo', `${t.nome} é assinado por ${t.assinaram.length} países; agora depende de ratificação.`, t.proponente);
  }
  // Ratificação separada: cada signatário ratifica no seu tempo, se o parlamento (ou o governo) sustentar.
  function ratificar(s, t) {
    for (const i of t.assinaram) {
      if (t.partes.includes(i) || rnd(s) > 0.12) continue;
      if (rnd(s) < G.Sociedade.apoio(s, i) + (vontadeTratado(s, t, i) - 0.55) * 0.5) t.partes.push(i);
      else { t.assinaram = t.assinaram.filter((x) => x !== i); if (W.ATORES.includes(i)) anotar(s, 'politica', `${nome(i)} não ratifica o ${t.nome}.`, i); }
    }
    if (t.status === 'ratificacao' && t.partes.length >= Math.max(3, Math.ceil(t.assinaram.length * 0.5))) {
      t.status = 'vigente'; t.desde = s.turno; t.ate = s.turno + 240;
      anotar(s, 'acordo', `${t.nome} entra em vigor com ${t.partes.length} países.`, t.proponente);
    } else if (s.turno - t.desde > 96 && t.status === 'ratificacao') { t.status = 'encerrado'; t.fim = s.turno; anotar(s, 'acordo', `${t.nome} é abandonado sem ratificações suficientes.`, t.proponente); }
  }

  function sair(s, o, iso, motivo) {
    o.membros = o.membros.filter((x) => x !== iso); o.suspensos = o.suspensos.filter((x) => x !== iso);
    historico(s, o, `saída: ${iso}`);
    for (const m of o.membros.slice(0, 20)) W.mudaRel(s, iso, m, -3);
    if (o.lider === iso) o.lider = o.membros[0];
    if (W.ATORES.includes(iso) || o.fundadores) anotar(s, 'acordo', `${nome(iso)} deixa a organização ${o.nome} (${motivo}).`, iso);
  }
  function aderir(s, iso, id) {
    const o = ativas(s).find((x) => x.id === id);
    if (!o) return 'organização não encontrada';
    if (o.membros.includes(iso)) return 'já é membro';
    if (['União Europeia', 'ASEAN', 'Mercosul', 'União Africana', 'Liga Árabe', 'OPEP', 'CPLP'].includes(o.nome) && !o.membros.some((m) => W.regiaoDe(W.BASE[m].sub) === W.regiaoDe(W.BASE[iso].sub))) return 'as regras de adesão exigem ser da região';
    if (['G7', 'G20'].includes(o.nome)) return 'grupo fechado, só por convite';
    const contra = votosDe(o).filter((m) => W.rel(s, m, iso) < -15);
    const barrado = (o.regra === 'consenso' && contra.length) || contra.some((m) => o.veto.includes(m)) || contra.length > votosDe(o).length / 3;
    if (barrado) { if (W.ATORES.includes(iso)) anotar(s, 'acordo', `${o.nome} recusa a entrada de ${nome(iso)}: ${nome(contra[0])} se opõe.`, iso); return 'a entrada foi vetada'; }
    o.membros.push(iso); historico(s, o, `adesão: ${iso}`);
    if (W.ATORES.includes(iso) || o.fundadores) anotar(s, 'acordo', `${nome(iso)} entra na organização ${o.nome}.`, iso);
    return null;
  }

  // Decisão coletiva segundo as regras da organização.
  function votar(s, o, favor) {
    const v = votosDe(o), a = v.filter(favor);
    if (o.veto.length && v.some((m) => o.veto.includes(m) && !favor(m))) return { passou: false, veto: v.find((m) => o.veto.includes(m) && !favor(m)) };
    const min = o.regra === 'consenso' ? v.length : o.regra === 'qualificada' ? Math.ceil(v.length * 2 / 3) : Math.floor(v.length / 2) + 1;
    return { passou: a.length >= min, veto: o.regra === 'consenso' ? v.find((m) => !favor(m)) : null, a: a.length, n: v.length };
  }

  const papel = (o) => o.funcao || o.nome;
  // Quanto a distribuição de poder atual está fora da mesa de decisão: maiores economias sem peso de comando.
  function desajuste(s, o) {
    if (!o.veto.length && !o.lider) return 0;
    const top = o.membros.slice().sort((a, b) => W.cap(s, b).pib - W.cap(s, a).pib).slice(0, o.veto.length || 3);
    const comando = o.veto.length ? o.veto : [o.lider];
    return top.filter((i) => !comando.includes(i)).length / top.length;
  }
  function reformar(s, o) {
    // quem manda hoje pode travar a reforma; quanto pior a crise, mais difícil recusar
    const trava = o.veto.filter((v) => rnd(s) < 0.06 + o.efet / 500);
    const r = o.veto.length && trava.length ? { passou: false, veto: trava[0] } : votar(s, { ...o, veto: [], regra: 'qualificada' }, (m) => interesse(s, m, o.tipo, o.membros) + rnd(s) * 0.5 > 0.8);
    o.tentativa = s.turno;
    if (!r.passou) { historico(s, o, 'reforma barrada'); anotar(s, 'acordo', `Reforma de ${o.nome} fracassa${r.veto ? `: ${nome(r.veto)} barra a mudança` : ''}.`, r.veto || o.lider); return false; }
    o.reforma = s.turno; o.efet = Math.min(95, o.efet + 25); o.desgaste = 0;
    const top = o.membros.slice().sort((a, b) => W.cap(s, b).pib - W.cap(s, a).pib);
    if (o.veto.length) o.veto = top.slice(0, o.veto.length);
    o.lider = top[0]; if (o.regra === 'consenso' && o.membros.length > 5) o.regra = 'qualificada';
    historico(s, o, 'reforma institucional');
    anotar(s, 'acordo', `${o.nome} se reforma e redistribui o poder de decisão.`, o.lider);
    return true;
  }
  const nova = (s, base, membros, extra) => {
    const lider = membros.reduce((a, b) => (W.cap(s, b).pib > W.cap(s, a).pib ? b : a));
    const o = { id: 'O' + s.seqOrg++, tipo: base.tipo, membros: membros.slice(), fundadores: membros.slice(), desde: s.turno, lider, regra: membros.length < 6 ? 'consenso' : base.regra, veto: [], efet: 55, contrib: base.contrib, suspensos: [], hist: [], fim: null, desgaste: 0, ...extra };
    s.orgs.push(o);
    return o;
  };
  // Dissidência: quem se dá mal com o comando sai junto e cria uma concorrente.
  function cindir(s, o) {
    if (!o.lider) return; // sem comando não há de quem discordar
    const fora = o.membros.filter((i) => i !== o.lider && W.rel(s, i, o.lider) < 5 && !o.veto.includes(i)).slice(0, Math.floor(o.membros.length / 2));
    if (fora.length < 3) return;
    for (const i of fora) sair(s, o, i, 'dissidência');
    const d = nova(s, o, fora, { nome: nomear(s, o.tipo, fora), rival: o.nome });
    historico(s, d, `dissidência de ${o.nome}`); historico(s, o, `dissidência: ${d.nome}`);
    anotar(s, 'acordo', `${fora.length} países rompem com ${o.nome} e fundam a concorrente ${d.nome}.`, d.lider);
  }
  // Fim de uma organização que perdeu a razão de existir; quando a função ainda importa, outra a assume.
  function encerrarOrg(s, o) {
    o.fim = s.turno;
    const herdeiros = o.membros.filter((i) => interesse(s, i, o.tipo, o.membros) + rnd(s) * 0.4 > (o.tipo === 'defesa' ? 1.15 : 0.9));
    if (herdeiros.length >= 3 && rnd(s) < (G.Instituicoes.competencia(o).length ? 0.9 : 0.55)) {
      const eraDe = papel(o), ano = G.Motor.data(s.turno).ano;
      const d = nova(s, o, herdeiros, { nome: `${nomear(s, o.tipo, herdeiros)} (${ano})`, funcao: eraDe, funcoes: G.Instituicoes.competencia(o).slice(), antecessora: o.nome, fundadores: herdeiros.slice() });
      if (o.veto.length) { d.veto = herdeiros.slice().sort((a, b) => W.cap(s, b).pib - W.cap(s, a).pib).slice(0, o.veto.length); d.regra = 'veto'; }
      d.tecnica = o.tecnica; o.sucessora = d.nome; historico(s, d, `sucede ${o.nome}`);
      return anotar(s, 'acordo', `${o.nome} é extinta; ${d.nome} assume suas funções com ${herdeiros.length} membros.`, d.lider);
    }
    anotar(s, 'acordo', `A organização ${o.nome} é dissolvida.`, o.fundadores?.[0] || o.lider);
  }

  // Função sem dono: uma organização existente pode assumi-la, se tiver capacidade (tipo, efetividade, peso dos membros)
  // e interesse (os membros votam). Sem candidata apta, a lacuna fica: cooperação não nasce por decreto.
  const APTOS = { sancao: 'politico coalizao defesa economico', paz: 'politico coalizao defesa', missao: 'politico coalizao defesa', mediacao: 'politico coalizao economico',
    resgate: 'financeiro economico', obra: 'financeiro economico', coesao: 'economico politico', estimulo: 'economico coalizao', cota: 'economico', painel: 'economico', saude: 'ciencia politico' };
  function assumirFuncoes(s) {
    const vivas = ativas(s), feitas = new Set(vivas.flatMap((o) => G.Instituicoes.competencia(o)));
    const orfas = Object.keys(APTOS).filter((f) => !feitas.has(f));
    if (!orfas.length) return;
    const pib = (m) => m.reduce((t, i) => t + W.cap(s, i).pib, 0), mundo = pib(W.ISOS);
    for (const f of orfas) {
      const aptas = vivas.filter((o) => APTOS[f].split(' ').includes(o.tipo) && o.efet >= 45 && o.membros.length >= 5 && pib(o.membros) >= mundo * 0.1)
        .sort((a, b) => b.efet * pib(b.membros) - a.efet * pib(a.membros));
      const o = aptas.find((x) => votar(s, { ...x, veto: [], regra: 'qualificada' }, (m) => interesse(s, m, x.tipo, x.membros) + rnd(s) * 0.5 > 0.9).passou);
      if (!o) continue;
      o.funcoes = [...G.Instituicoes.competencia(o), f];
      historico(s, o, `assume função: ${f}`);
      anotar(s, 'acordo', `${o.nome} passa a exercer a função que estava sem responsável: ${G.Instituicoes.TIPOS[f].rotulo}.`, o.lider);
    }
  }

  // Sem organização universal, as potências podem negociar outra (como a Liga deu lugar à ONU). Leva anos, é mais
  // provável com o mundo em guerra e só nasce se a maioria das cinco maiores economias aderir.
  function refundar(s) {
    if (ativas(s).some((o) => papel(o) === 'ONU')) return void delete s.semUniversal;
    s.semUniversal ??= s.turno;
    if (s.turno - s.semUniversal < 60 || rnd(s) >= (s.guerras.length ? 0.15 : 0.04)) return;
    const grandes = W.ISOS.slice().sort((a, b) => W.cap(s, b).pib - W.cap(s, a).pib).slice(0, 5);
    const membros = W.ISOS.filter((i) => interesse(s, i, 'coalizao', grandes) + rnd(s) * 0.5 > 0.8);
    const veto = grandes.filter((i) => membros.includes(i));
    if (veto.length < 3 || membros.length < W.ISOS.length / 2) return anotar(s, 'acordo', 'Fracassa a negociação de uma nova organização universal: faltam as grandes potências ou a maioria dos países.', grandes[0]);
    const o = nova(s, { tipo: 'coalizao', contrib: 0.05 }, membros, { nome: `Organização das Nações (${G.Motor.data(s.turno).ano})`, funcao: 'ONU', funcoes: ['sancao', 'paz', 'missao'], fundadores: membros.slice() });
    o.veto = veto; o.regra = 'veto'; delete s.semUniversal;
    historico(s, o, 'fundação');
    anotar(s, 'acordo', `Nasce a ${o.nome}, nova organização universal com ${membros.length} membros. Veto: ${veto.map(nome).join(', ')}.`, o.lider);
  }

  // Relevância é diferente de efetividade: um clube pode se entender muito bem e já não pesar nem servir para nada.
  // Três condições: o peso dos membros no mundo (comparado ao que a organização já teve), quantos ainda têm interesse
  // nela e se há uso (processos abertos nos últimos dez anos; numa aliança militar, ameaça a algum membro).
  function relevancia(s, o) {
    const soma = (m) => m.reduce((t, i) => t + W.cap(s, i).pib, 0), parte = soma(o.membros) / soma(W.ISOS);
    o.parte0 ??= parte;
    const todos = [...new Set(o.membros)];
    const apoio = todos.filter((i) => interesse(s, i, o.tipo, o.membros) > 0.7).length / (todos.length || 1);
    const uso = G.Instituicoes.competencia(o).length ? ((s.procs || []).some((p) => p.org === o.id) ? 1 : 0.3)
      : o.tipo === 'defesa' ? (todos.some((i) => W.ameacado(s, i)) ? 1 : 0.2) : apoio;
    return Math.round(100 * (0.4 * Math.min(1, parte / Math.max(0.001, o.parte0)) + 0.3 * apoio + 0.3 * uso));
  }
  // Perder relevância não é acabar: a organização dormente continua existindo, sem peso nem efeitos, e pode voltar.
  function avaliarRelevancia(s, o) {
    const agora = relevancia(s, o);
    o.relev = Math.round((o.relev ?? agora) * 0.7 + agora * 0.3);
    o.fraca = o.relev < 50 ? (o.fraca || 0) + 1 : 0;
    if (!o.dormente && o.fraca >= 10) { o.dormente = s.turno; historico(s, o, 'perde relevância'); anotar(s, 'acordo', `${o.nome} perde relevância e passa a existir quase só no papel.`, o.lider); }
    else if (o.dormente && o.relev >= 60) { delete o.dormente; historico(s, o, 'volta a ter relevância'); anotar(s, 'acordo', `${o.nome} volta a ter relevância.`, o.lider); }
  }
  // Os membros decidem se ainda vale manter uma organização dormente ou que repete o trabalho de outra maior.
  // Cada um pesa o próprio interesse; quem já está na maior ganha pouco em manter as duas. Sem maioria contra, fica.
  function decidirContinuidade(s, o) {
    if (o.tecnica || papel(o) === 'ONU' || s.turno - (o.consulta ?? o.desde ?? 0) < 60) return false;
    // repetir o trabalho é ter quase a mesma composição, nos dois sentidos: um fórum pequeno não é repetido por uma organização mundial
    const dentro = (x) => { const comuns = o.membros.filter((i) => x.membros.includes(i)).length; return comuns >= 0.6 * (o.membros.length + x.membros.length - comuns); };
    const maior = ativas(s).find((x) => x !== o && !x.dormente && x.tipo === o.tipo && x.membros.length >= o.membros.length && x.efet >= o.efet && dentro(x));
    const parada = o.dormente && s.turno - o.dormente >= 120;
    if (!maior && !parada) return false;
    o.consulta = s.turno;
    const manter = o.membros.filter((i) => interesse(s, i, o.tipo, o.membros) + rnd(s) * 0.3 - (maior?.membros.includes(i) ? 0.4 : 0) > 0.85).length;
    if (manter * 2 >= o.membros.length) return false;
    if (!maior) { encerrarOrg(s, o); return true; }
    o.fim = s.turno; o.sucessora = maior.nome;
    const funcoes = [...new Set([...G.Instituicoes.competencia(maior), ...G.Instituicoes.competencia(o)])];
    if (funcoes.length) maior.funcoes = funcoes;
    historico(s, maior, `absorve ${o.nome}`); historico(s, o, `absorvida por ${maior.nome}`);
    anotar(s, 'acordo', `Os membros decidem encerrar ${o.nome}; ${maior.nome} fica com o trabalho.`, maior.lider);
    return true;
  }
  const atuantes = (s, iso) => de(s, iso).filter((o) => !o.dormente);

  // Vida anual de cada organização: disputas, suspensões, saídas, adesões, liderança, reforma, dissolução.
  function revisarOrg(s, o) {
    if (o.membros.length < 2) return;
    avaliarRelevancia(s, o);
    if (decidirContinuidade(s, o)) return;
    const todos = [...new Set(o.membros)];
    for (let k = 0; k < 48; k++) rnd(s); // o antigo sorteio de pares consumia 48 números; mantidos para as partidas seguirem a mesma sequência
    // cada par de membros conta uma vez; "brigas" continua na escala de 0 a 24
    let brigas = 0, clima = 0, pares = 0;
    for (let i = 0; i < todos.length; i++) for (let k = i + 1; k < todos.length; k++) { const r = W.rel(s, todos[i], todos[k]); clima += r; pares++; if (r < -25) brigas++; }
    clima /= pares || 1; brigas *= 24 / (pares || 1);
    const crises = todos.filter((i) => W.cap(s, i).crise).length / todos.length;
    // a instituição envelhece: o desgaste cresce quando o poder no mundo muda e o comando não acompanha
    o.desgaste = lim((o.desgaste || 0) + desajuste(s, o) * (o.tecnica ? 0.3 : 0.9) + (rnd(s) < 0.02 ? 18 : 0) - 0.4, 0, 45);
    const alvo = 62 + clima * 0.4 - (brigas / 24) * 35 - crises * 40 - o.desgaste + (!o.lider ? 0 : W.cap(s, o.lider).estab > 55 ? 4 : -6) - Math.min(4, o.membros.length / 40);
    o.efet = Math.round(lim(o.efet + (alvo - o.efet) * 0.2 + (rnd(s) - 0.5) * 8, 0, 95));
    o.mal = o.efet < 22 ? (o.mal || 0) + 1 : 0;
    const visivel = o.fundadores || ['ONU', 'OTAN', 'União Europeia', 'BRICS', 'Mercosul'].includes(o.nome);
    if (o.efet < 42 && s.turno - (o.tentativa ?? -999) > 72 && rnd(s) < 0.3) {
      if (!reformar(s, o) && o.membros.length > 8 && brigas >= 2 && rnd(s) < 0.6) cindir(s, o);
    }
    if (o.mal >= 12 || o.membros.length < 3) return encerrarOrg(s, o);
    if (o.nome === 'ONU' || papel(o) === 'ONU') {
      for (const c of W.ISOS) if (!o.membros.includes(c) && rnd(s) < 0.03) o.membros.push(c);
      return;
    }
    for (const i of o.membros.slice()) {
      const guerraInterna = IDS.includes(i) && s.guerras.some((g) => g.a === i && o.membros.includes(g.b));
      if (!o.suspensos.includes(i) && guerraInterna) { o.suspensos.push(i); anotar(s, 'acordo', `${o.nome} suspende ${nome(i)} por atacar outro membro.`, i); }
      else if (o.suspensos.includes(i) && !guerraInterna && rnd(s) < 0.3) { o.suspensos = o.suspensos.filter((x) => x !== i); }
      // saída voluntária: benefício baixo, relações ruins e governo que quer autonomia
      const nac = s.nac[i];
      if (o.membros.length > 2 && !o.tecnica && rnd(s) < (nac?.linha === 'nacionalista' ? 0.03 : 0.006) * (o.efet < 35 ? 3 : 1) && interesse(s, i, o.tipo, o.membros) < (o.efet < 35 ? 1.1 : 0.7)) sair(s, o, i, 'o governo concluiu que o custo supera o benefício');
    }
    if (rnd(s) < 0.2 && o.efet > 45 && !o.tecnica && !['G7', 'G20'].includes(o.nome)) { // novas adesões
      const dentro = o.membros[Math.floor(rnd(s) * o.membros.length)];
      const c = (W.BASE[dentro]?.viz || []).find((v) => W.BASE[v] && !o.membros.includes(v) && interesse(s, v, o.tipo, o.membros) > 1.2);
      if (c) aderir(s, c, o.id);
    }
    if (s.turno % 48 < 12) {
      const novo = votosDe(o).reduce((a, b) => (!a || W.cap(s, b).pib > W.cap(s, a).pib ? b : a), o.lider);
      if (novo && novo !== o.lider) { const antes = o.lider; o.lider = novo; historico(s, o, `liderança: ${novo}`); if (antes) anotar(s, 'acordo', `${nome(novo)} assume a liderança de ${o.nome}.`, novo); }
    }
  }
  function revisarTratado(s, t) {
    if (!t.proponente) return;
    for (const i of t.partes.slice()) if (rnd(s) < (s.nac[i]?.linha === 'nacionalista' ? 0.02 : 0.002) && vontadeTratado(s, t, i) < 0.45) {
      t.partes = t.partes.filter((x) => x !== i);
      if (W.ATORES.includes(i)) anotar(s, 'acordo', `${nome(i)} abandona o ${t.nome}.`, i);
    }
    for (const c of W.ISOS) if (!t.partes.includes(c) && rnd(s) < 0.004 && vontadeTratado(s, t, c) > 0.7) t.partes.push(c); // adesão posterior
    if (s.turno >= t.ate) {
      if (t.partes.length >= 3 && t.partes.filter((i) => vontadeTratado(s, t, i) > 0.5).length > t.partes.length / 2) { t.ate += 120; anotar(s, 'acordo', `${t.nome} é revisto e renovado.`, t.proponente); }
      else { t.status = 'encerrado'; t.fim = s.turno; anotar(s, 'acordo', `${t.nome} chega ao fim sem renovação.`, t.proponente); }
    }
    if (t.partes.length < 2) { t.status = 'encerrado'; t.fim = s.turno; }
  }

  // Iniciativa espontânea: o motivo sai da situação do próprio país.
  function motivo(s, iso) {
    const c = W.cap(s, iso), p = W.prioridades(s, iso), pc = c.pib * 1000 / (s.paises[iso]?.pop ?? s.nac[iso].pop);
    if (W.ameacado(s, iso) && p.seguranca > 0.6) return 'defesa';
    if (s.crises.some((x) => x.pais === iso && x.tipo === 'financeira') || (s.nac[iso]?.divida > 90)) return 'financeiro';
    if (s.crises.some((x) => x.pais === iso && (x.tipo === 'seca' || x.tipo === 'enchente')) || s.nac[iso]?.desastre > s.turno) return 'ambiental';
    if (p.ciencia > 0.6) return c.tec > 55 ? 'tecnologia' : 'ciencia';
    if (p.crescimento > 0.75 || pc < 8000) return 'economico';
    return p.autonomia > 0.7 ? 'coalizao' : 'politico';
  }
  const TEMA_DO_MOTIVO = { defesa: 'defesa', financeiro: 'economia', ambiental: 'ambiente', tecnologia: 'tecnologia', ciencia: 'ciencia', economico: 'comercio', coalizao: 'energia', politico: 'direitos' };

  function passo(s) {
    // duas iniciativas possíveis por mês, em rodízio: cada país é avaliado a cada oito anos, mais os que têm motivo urgente
    const fila = [W.ISOS[(s.turno * 2) % W.ISOS.length], W.ATORES[s.turno % W.ATORES.length]];
    for (const [k, iso] of fila.entries()) {
      if (s.ia && IDS.includes(iso)) continue; // com IA, os protagonistas decidem criar pela própria escolha
      if (rnd(s) > (k ? 0.12 : 0.05)) continue;
      const tipo = motivo(s, iso);
      if (rnd(s) < 0.65) propor(s, iso, tipo); else proporTratado(s, iso, TEMA_DO_MOTIVO[tipo]);
    }
    for (const t of s.multi.slice()) {
      if (t.status === 'negociacao' && s.turno >= t.prazo) fecharNegociacao(s, t);
      else if (t.status === 'ratificacao' || (t.status === 'vigente' && t.proponente && t.assinaram.length > t.partes.length)) ratificar(s, t);
    }
    s.orgs.forEach((o, i) => { if (!o.fim && i % 12 === s.turno % 12) revisarOrg(s, o); });
    s.multi.forEach((t, i) => { if (t.status === 'vigente' && i % 12 === s.turno % 12) revisarTratado(s, t); });
    s.multi = s.multi.filter((t) => t.status !== 'encerrado' || s.turno - t.fim < 120);
    s.orgs = s.orgs.filter((o) => !o.fim || s.turno - o.fim < 240);
    if (s.turno % 12 === 5) efeitos(s);
    if (s.turno % 12 === 8 && s.agencias) { refundar(s); assumirFuncoes(s); }
    G.Processos.passo(s);
    G.Defesa.passo(s);
    G.Fiscalizacao.passo(s);
  }
  // Efeitos anuais, proporcionais à efetividade.
  function efeitos(s) {
    for (const o of ativas(s)) {
      if (o.dormente || !o.fundadores || o.antecessora || o.funcao === 'ONU') continue; // as históricas já estão refletidas no ponto de partida, e quem as sucede continua o mesmo trabalho, sem ganho extra
      const f = o.efet / 100;
      for (const i of votosDe(o)) {
        const p = s.paises[i], n = s.nac[i];
        if (p) p.gastos.push({ c: o.contrib, m: 12 });
        if (o.tipo === 'ciencia' || o.tipo === 'tecnologia') { if (p) p.tec += 0.15 * f; else n.tec = lim(n.tec + 0.3 * f, 0, 100); }
        if (o.tipo === 'financeiro' && n) { if (n.crise > s.turno) { n.crise -= Math.round(6 * f); n.divida = Math.max(0, (n.divida || 50) - 5 * f); } }
        if (o.tipo === 'ambiental' && n && n.desastre > s.turno) n.desastre -= Math.round(6 * f);
      }
    }
  }
  // Peso na influência: quantas organizações atuantes, com bônus para quem lidera.
  const peso = (s, iso) => atuantes(s, iso).filter((o) => !o.tecnica && !o.suspensos.includes(iso)).reduce((a, o) => a + (o.efet / 60) * (o.lider === iso ? 1.6 : 1), 0);

  G.Org = { atuantes, relevancia, papel, TIPOS, REGRAS, CATEGORIAS, iniciar, ativas, de, tratadosDe, propor, proporTratado, aderir, sair, votar, passo, peso, interesse };
})(globalThis);
