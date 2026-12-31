// Núcleo · resumo do passado distante e auditoria de integridade.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const { registrar, mudaRelacao, aleatorio } = G.Motor.kit;
  const { data } = G.Motor;

  // Para partidas de séculos caberem no celular sem perder a memória do mundo: os últimos 100 anos ficam completos;
  // antes disso, os marcos continuam registrados palavra por palavra e o resto vira um resumo por década.
  const DETALHE = 1200;
  const marco = (e) => ['guerra', 'nuclear', 'vitoria', 'espaco', 'onu'].includes(e[1])
    || /Nasce a organização|entra em vigor|dissolvida|deixa a organização|assinado por|Acordo de (defesa|cooperação)|defesa|aliança|rompe|Venceu o acordo|Muda o governo|confirmam|tecnicamente possível|mapa passa/i.test(e[3])
    || (e[1] === 'acordo' && e[2]) || (e[1] === 'projeto' && e[2] && /concluído/.test(e[3]));
  function resumirPassado(s) {
    const corte = s.turno - DETALHE;
    if (corte <= 0) return;
    let mudou = false;
    const guardar = s.cronica.filter((e) => {
      if (e[0] >= corte || marco(e)) return true;
      s.decadas ||= {};
      const d = Math.floor(data(e[0]).ano / 10) * 10, r = (s.decadas[d] = { ...s.decadas[d] });
      r[e[1]] = (r[e[1]] || 0) + 1;
      return !(mudou = true);
    });
    if (mudou) s.cronica = guardar;
    const ano = data(corte).ano; // os dados de todos os países, antes disso, ficam de cinco em cinco anos
    s.anais = s.anais.map((a) => (a.ano < ano && a.ano % 5 && a.mundo?.todos ? { ...a, mundo: { ...a.mundo, todos: undefined, paises: [] } } : a));
  }

  // Auditoria de integridade: devolve a lista de contradições encontradas.
  function auditar(s) {
    const erros = [], ok = (c, m) => { if (!c) erros.push(m); };
    const numeros = (o, c) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'number') ok(Number.isFinite(v), `${c}.${k} não é número`); else if (v && typeof v === 'object') numeros(v, c + '.' + k); } };
    numeros(s.paises, 'paises'); numeros(s.relacoes, 'relacoes'); numeros(s.influencia, 'influencia');
    for (const id of IDS) {
      const p = s.paises[id], e = p.eco, so = p.soc;
      ok(p.pib > 0 && p.pop > 0 && p.divida >= 0, `${id}: PIB, população ou dívida inválidos`);
      ok(Math.abs(e.consumo + e.inv + e.gov + e.exp - e.imp - p.pib) < 1e-6 * p.pib, `${id}: PIB não fecha com consumo, investimento, governo e saldo externo`);
      ok(e.consumo > 0, `${id}: consumo negativo`);
      ok(Math.abs(Object.values(e.setores).reduce((a, b) => a + b, 0) - 100) < 1e-6, `${id}: setores não somam 100%`);
      ok(so.jovens > 0 && so.idosos > 0 && so.jovens + so.idosos < 100, `${id}: estrutura etária impossível`);
      ok(so.pobreza >= 0 && so.pobreza <= 100 && p.aprovacao >= 0 && p.aprovacao <= 100, `${id}: percentual fora da faixa`);
      ok(Math.abs(p.pol.partidos.reduce((a, x) => a + x.cadeiras, 0) - 100) < 2, `${id}: cadeiras não somam 100%`);
      ok(G.Politica.inimigos(s, id).every((o) => !s.acordos.some((a) => par(a.de, a.para) === par(id, o))), `${id}: acordo em vigor com inimigo em guerra`);
    }
    for (const [k, r] of Object.entries(s.influencia)) ok(D.SUB[k] && Object.values(r).reduce((a, b) => a + b, 0) <= 100.001 && Object.values(r).every((v) => v >= 0), `${k}: influência inválida`);
    ok(Object.keys(D.REGIOES).length === 5 && D.VITORIA === 5, 'a vitória deve exigir as cinco grandes regiões');
    numeros(s.nac, 'nac'); numeros(s.prog, 'prog');
    for (const [iso, n] of Object.entries(s.nac)) ok(n.pib > 0 && n.pop > 0 && n.estab >= 0 && n.estab <= 100, `${iso}: indicadores inválidos`);
    for (const [iso, g] of Object.entries(s.prog)) ok([...Object.values(g.nuc), ...Object.values(g.esp)].every((v) => v >= 0 && v <= 100) && g.lista.every((x) => x.f >= 0 && x.f <= 1), `${iso}: projeto fora da faixa`);
    for (const v of Object.values(s.relacoes)) ok(v >= -100 && v <= 100, 'relação fora da faixa');
    ok(s.orgs.every((o) => new Set(o.membros).size === o.membros.length && o.membros.every((m) => G.Mundo.BASE[m])), 'organização com membro inválido');
    ok(s.cronica.every((e, i) => !i || e[0] >= s.cronica[i - 1][0]), 'crônica fora de ordem');
    ok(new Set(s.cronica.map((e) => e[0] + e[3])).size === s.cronica.length, 'acontecimento duplicado');
    ok(s.anais.every((a, i) => !i || a.ano === s.anais[i - 1].ano + 1), 'anais com anos faltando');
    return erros;
  }

  G.Registro = { resumirPassado, auditar };
})(globalThis);
