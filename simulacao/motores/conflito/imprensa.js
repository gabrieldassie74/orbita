// Imprensa mundial e observador histórico. A imprensa só publica o que está registrado no mundo; o observador só lê.
(function (G) {
  const D = G.Dados, W = G.MundoDados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const nome = (id) => G.Mundo.nome(id);
  const MANCHETES = 120;
  const PESO = { guerra: 10, vitoria: 10, crise: 6, politica: 6, onu: 5, blefe: 7, ameaca: 5, acordo: 4, avanco: 3, acao: 1, efeito: 1 };
  const EDITORIA = { guerra: 'Internacional', crise: 'Economia', politica: 'Política', onu: 'Diplomacia', acordo: 'Diplomacia', blefe: 'Investigação', ameaca: 'Diplomacia', avanco: 'Economia', vitoria: 'Internacional', acao: 'Governo', efeito: 'Economia' };
  const BOM = new Set(['acordo', 'avanco', 'efeito', 'vitoria']), RUIM = new Set(['crise', 'blefe', 'ameaca', 'guerra']);
  const n1 = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');

  const publicar = (s, v, tipo, editoria, titulo, texto, pais) => s.noticias.push({ t: s.turno, veiculo: v.nome, tipo, editoria, titulo, texto, pais });
  function repercutir(s, v, pais, sinal) { // a cobertura mexe na opinião pública e na reputação
    if (!pais) return;
    const p = s.paises[pais], f = v.cred * v.alcance * sinal;
    if (!p) return; // países fora dos cinco não têm opinião pública modelada em detalhe
    if (v.pais === pais) p.aprovacao = lim(p.aprovacao + f * (v.estatal && f < 0 ? 0 : 0.35), 5, 92);
    else p.prestigio = lim(p.prestigio + f * 0.2, 5, 150);
  }
  // O "porquê" da reportagem: só números do próprio mundo simulado.
  function contexto(s, e) {
    const p = e.pais && s.paises[e.pais];
    if (!p) return '';
    let t = `\nContexto: em ${nome(e.pais)}, o governo tem ${Math.round(p.aprovacao)} de aprovação e ${Math.round(G.Politica.apoio(s, e.pais))}% do parlamento; a economia cresce ${n1(p.cresc)}% com inflação de ${n1(p.inflacao)}%.`;
    if (e.alvo && s.paises[e.alvo]) t += ` A confiança entre ${nome(e.pais)} e ${nome(e.alvo)} está em ${Math.round(G.Politica.confianca(s, e.pais, e.alvo))} de 100.`;
    return t;
  }
  function passo(s) {
    const k = G.Motor.kit, agencia = W.IMPRENSA[W.IMPRENSA.length - 1];
    const novos = s.eventos.filter((e) => e.t >= s.turno - 1 && !e.pub);
    for (const e of novos) e.pub = 1;
    const ordenados = novos.filter((e) => PESO[e.tipo]).sort((a, b) => PESO[b.tipo] - PESO[a.tipo]);
    // decisão de rotina só vira notícia em mês sem assunto
    const fortes = ordenados.filter((e) => PESO[e.tipo] > 1), doMes = fortes.concat(ordenados.filter((e) => PESO[e.tipo] <= 1).slice(0, Math.max(0, 2 - fortes.length))).slice(0, 5);
    doMes.forEach((e, i) => {
      // o primeiro vai pela agência; os outros, pelo jornal do país envolvido (o estatal só se for bom para ele)
      let v = i === 0 || !e.pais ? agencia : W.IMPRENSA.find((x) => x.pais === e.pais) || agencia;
      if (v.estatal && RUIM.has(e.tipo)) v = agencia;
      publicar(s, v, 'fato', EDITORIA[e.tipo], e.texto.split('. ')[0].replace(/\.$/, ''), e.texto + contexto(s, e), e.pais);
      repercutir(s, v, e.pais, BOM.has(e.tipo) ? 1 : RUIM.has(e.tipo) ? -1 : 0);
      const alvo = W.IMPRENSA.find((x) => x.pais === e.alvo);
      if (e.alvo && alvo && PESO[e.tipo] >= 4) { // declaração oficial do atingido
        publicar(s, alvo, 'declaracao', 'Diplomacia', `Governo de ${nome(e.alvo)} reage`, `Porta-voz de ${nome(e.alvo)} diz que o país "não deixará sem resposta" o ocorrido: ${e.texto}`, e.alvo);
      }
      if (e.tipo === 'politica' && s.paises[e.pais]) publicar(s, W.IMPRENSA.find((x) => x.pais === e.pais), 'declaracao', 'Eleições', `${G.Motor.NOMES[e.pais][s.paises[e.pais].governante]}: "governaremos para todos"`, `Em entrevista, a liderança de ${nome(e.pais)} afirma que as prioridades serão ${D.PERFIS[e.pais].prioridades[0]}.`, e.pais);
    });
    if (s.turno % 3 === 2) { // análise econômica trimestral, só com números registrados
      const id = IDS[Math.floor(s.turno / 3) % IDS.length], p = s.paises[id];
      const causas = Object.entries(p.causas.cresc).filter(([, v]) => Math.abs(v) >= 0.1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(([c, v]) => `${c} (${v > 0 ? '+' : ''}${n1(v)})`);
      const v = W.IMPRENSA[1].pais === id ? W.IMPRENSA[4] : W.IMPRENSA[1];
      publicar(s, v, 'analise', 'Análise econômica', `${nome(id)}: crescimento de ${n1(p.cresc)}% e inflação de ${n1(p.inflacao)}%`, `Desemprego em ${n1(p.desemprego)}%, dívida em ${Math.round(p.divida / p.pib * 100)}% do PIB, moeda em ${Math.round(p.eco.cambio)} (100 = início). ${causas.length ? 'O que mais pesa no crescimento: ' + causas.join(', ') + '.' : 'Sem choques relevantes.'}`, id);
    }
    if (s.turno % 12 === 11) {
      const h = G.Motor.hegemonia(s), [a, b] = [...IDS].sort((x, y) => h[y].total - h[x].total);
      publicar(s, W.IMPRENSA[4], 'editorial', 'Editorial', `O ano em que ${nome(a)} seguiu na frente`, `No índice de poder, ${nome(a)} tem ${n1(h[a].total)} e ${nome(b)}, ${n1(h[b].total)}. ${s.guerras.length ? 'Com guerra em curso, a prioridade deveria ser o cessar-fogo.' : 'A paz entre as potências não está garantida.'}`, a);
    }
    // investigação jornalística: veículos críveis podem revelar uma operação secreta
    for (const seg of s.segredos) if (!seg.publico && k.aleatorio(s) < 0.012) {
      G.Motor.expor(s, seg);
      publicar(s, agencia, 'fato', 'Investigação', `Investigação revela ${seg.tipo} contra ${nome(seg.vitima)}`, `Documentos obtidos pela reportagem apontam ${nome(seg.autor)} como responsável.`, seg.autor);
      repercutir(s, agencia, seg.autor, -1);
      break;
    }
    const alvo = s.segredos.find((x) => !x.publico);
    if (alvo && k.aleatorio(s) < 0.03) publicar(s, W.IMPRENSA[3].pais === alvo.vitima ? W.IMPRENSA[2] : W.IMPRENSA[3], 'nao_verificado', 'Rumores', `Fontes falam em operação secreta contra ${nome(alvo.vitima)}`, 'Informação não confirmada por nenhuma fonte oficial; o autor é desconhecido.', alvo.vitima);
    else if (k.aleatorio(s) < 0.015) { const id = IDS[Math.floor(k.aleatorio(s) * 5)]; publicar(s, agencia, 'nao_verificado', 'Rumores', `Rumores sobre divisões no governo de ${nome(id)}`, `Nada foi confirmado. A base no parlamento é de ${Math.round(G.Politica.apoio(s, id))}%.`, id); }
    if (s.noticias.length > MANCHETES) s.noticias.splice(0, s.noticias.length - MANCHETES);
  }

  // ---------- observador histórico (somente leitura, salvo os anais anuais gravados pelo motor) ----------
  function anual(s) {
    const h = G.Motor.hegemonia(s);
    return { ano: G.Motor.data(s.turno - 1).ano, p: Object.fromEntries(IDS.map((id) => { const p = s.paises[id]; return [id, {
      pib: Math.round(p.pib), ppp: Math.round(p.eco.ppp), pop: Math.round(p.pop * 10) / 10, infl: Math.round(p.inflacao * 10) / 10, desemp: Math.round(p.desemprego * 10) / 10, divida: Math.round(p.divida / p.pib * 100),
      pobreza: Math.round(p.soc.pobreza * 10) / 10, expvida: Math.round(p.soc.expvida * 10) / 10, idosos: Math.round(p.soc.idosos * 10) / 10, tec: Math.round(p.tec), defesa: Math.round(p.defesa),
      poder: Math.round(h[id].total * 10) / 10, regioes: G.Mundo.regioesDe(s, id).length, governante: G.Motor.NOMES[id][p.governante], partido: p.pol.partidos[p.pol.governo].nome }]; })) };
  }
  const anoDe = (t) => G.Motor.data(t).ano;
  const cronologia = (s, ano, tipos) => s.cronica.filter((e) => anoDe(e[0]) === ano && (!tipos || tipos.includes(e[1])));
  const anos = (s) => [...new Set(s.cronica.map((e) => anoDe(e[0])))];
  // Relatório de um período: o que mudou em cada país e os acontecimentos maiores.
  function relatorio(s, de, ate) {
    const a = s.anais.find((x) => x.ano >= de) || s.anais[0], b = [...s.anais].reverse().find((x) => x.ano <= ate) || s.anais[s.anais.length - 1];
    if (!a || !b) return null;
    const rank = (campo) => [...IDS].sort((x, y) => b.p[y][campo] - b.p[x][campo]);
    const mudancas = Object.fromEntries(IDS.map((id) => [id, { pib: (b.p[id].pib / a.p[id].pib - 1) * 100, poder: b.p[id].poder - a.p[id].poder, pop: b.p[id].pop - a.p[id].pop }]));
    const marcos = s.cronica.filter((e) => anoDe(e[0]) >= de && anoDe(e[0]) <= ate && ['guerra', 'vitoria', 'politica', 'crise', 'onu'].includes(e[1]));
    return { de: a.ano, ate: b.ano, ranking: { pib: rank('pib'), ppp: rank('ppp'), poder: rank('poder'), influencia: rank('regioes') }, mudancas, marcos };
  }
  // Consequências: indicadores no ano de uma decisão grave e dois anos depois.
  function consequencias(s) {
    return s.cronica.filter((e) => (e[1] === 'guerra' && /^GUERRA|capitula|Cessar-fogo|invade/.test(e[3])) || /rompe|Venceu o acordo/.test(e[3])).slice(-8).map((e) => {
      const ano = anoDe(e[0]), antes = s.anais.find((x) => x.ano === ano - 1) || s.anais[0], depois = s.anais.find((x) => x.ano === ano + 2);
      return { t: e[0], texto: e[3], pais: e[2], antes: antes?.p[e[2]], depois: depois?.p[e[2]] };
    }).filter((x) => x.pais);
  }
  G.Imprensa = { passo };
  G.Historia = { anual, cronologia, anos, relatorio, consequencias };
})(globalThis);
