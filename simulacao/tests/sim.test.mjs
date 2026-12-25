import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
for (const f of ['dados', 'mundo_dados', 'economia', 'politica', 'eventos', 'imprensa', 'motor', 'agentes', 'jogo']) vm.runInThisContext(readFileSync(new URL(`../${f}.js`, import.meta.url), 'utf8'));
const { Dados: D, Motor: M, Agentes: A, Jogo: J, Historia: G_H } = globalThis;
const op = { rodadas: 1, teto: 1e9 };
const rodar = async (semente, meses) => { const j = J.novaPartida(semente); for (let i = 0; i < meses; i++) await J.avancar(j, op); return j; };

test('nenhum país lê memória ou mensagem privada de outro', () => assert.deepEqual(A.testeVazamento(M.novoEstado(1)), []));

test('mesma semente e mesmas ações dão o mesmo resultado', async () => {
  const j = await rodar(7, 60);
  assert.deepEqual(J.refazer(j), j.estado);
  assert.deepEqual((await rodar(7, 60)).estado, j.estado);
});

test('orçamento fecha e comércio é o mesmo dos dois lados', () => {
  const a = M.novoEstado(3), b = M.resolverMes(a, { acoes: { BRA: [{ tipo: 'programa_social' }] } }).estado;
  for (const id of D.IDS) assert.ok(Math.abs(b.paises[id].divida - a.paises[id].divida - b.paises[id].ultimoDeficit) < 1e-6);
});

test('ações impossíveis são recusadas com motivo', () => {
  const r = M.resolverMes(M.novoEstado(3), { acoes: { BRA: [{ tipo: 'invadir' }, { tipo: 'tarifa', alvo: 'BRA' }, { tipo: 'suspender_sancao', alvo: 'USA' }], USA: [1, 2, 3, 4].map((i) => ({ tipo: ['tarifa', 'sancao', 'ajuda_externa', 'campanha_opiniao'][i - 1], alvo: 'CHN' })) } });
  assert.equal(r.recusas.length, 4);
});

test('acordo só vale se o destinatário aceitar aquela proposta', () => {
  let s = M.resolverMes(M.novoEstado(3), { propostas: [{ de: 'BRA', para: 'DEU', tipo: 'comercio', texto: 'x' }] }).estado;
  const id = s.propostas[0].id;
  assert.equal(M.resolverMes(s, { aceites: [{ pais: 'USA', id }] }).estado.acordos.length, 2);
  assert.equal(M.resolverMes(s, { aceites: [{ pais: 'DEU', id }] }).estado.acordos.length, 3);
});

test('educação leva anos para aparecer', () => {
  const com = M.resolverMes(M.novoEstado(3), { acoes: { BRA: [{ tipo: 'investir_educacao' }] } }).estado;
  const sem = M.resolverMes(M.novoEstado(3), {}).estado;
  assert.equal(com.paises.BRA.tec, sem.paises.BRA.tec);
});

test('resposta malformada e queda de rede não quebram o turno', async () => {
  const j = J.novaPartida(5);
  await J.avancar(j, { ...op, ia: async () => { throw { code: 'invalid_json' }; } });
  assert.equal(j.estado.turno, 1);
  let n = 0;
  const ia = async () => { if (++n === 7) throw { code: 'upstream_error' }; return { acoes: [] }; };
  await assert.rejects(J.avancar(j, { ...op, ia }));
  await J.avancar(j, { ...op, ia });
  assert.equal(j.estado.turno, 2);
  assert.equal(n, 11); // 10 respostas e 1 falha: nada é pedido duas vezes
  await assert.rejects(J.avancar(j, { ...op, teto: j.chamadas, ia }), (e) => e.code === 'teto');
});

test('20 anos, várias sementes: nada explode nem zera', async () => {
  for (let k = 1; k <= 8; k++) {
    const j = await rodar(k, 240);
    for (const id of D.IDS) {
      const p = j.estado.paises[id];
      for (const [nome, v] of Object.entries(p)) if (typeof v === 'number') assert.ok(Number.isFinite(v), id + ' ' + nome);
      assert.ok(p.pib > p.pib0 * 0.6 && p.pib < p.pib0 * 4, `${id} PIB ${p.pib / p.pib0}`);
      assert.ok(p.divida / p.pib < 2, `${id} dívida ${p.divida / p.pib}`);
    }
    if (k === 1) {
      const e = j.estado;
      console.log(D.IDS.map((id) => `${id} pib x${(e.paises[id].pib / e.paises[id].pib0).toFixed(2)} div ${(e.paises[id].divida / e.paises[id].pib * 100).toFixed(0)} inf ${e.paises[id].inflacao.toFixed(1)} apr ${e.paises[id].aprovacao.toFixed(0)}`).join(' | '), 'acordos', e.acordos.length, 'sancoes', Object.keys(e.sancoes).length, 'tar', JSON.stringify(e.tarifas), 'rel', JSON.stringify(e.relacoes, (k, v) => typeof v === 'number' ? Math.round(v) : v), 'kb', Math.round(JSON.stringify(e).length / 1024), Math.round(JSON.stringify(j.log).length / 1024));
    }
  }
});

test('romper acordo desfaz o acordo e custa prestígio e confiança', () => {
  let s = M.resolverMes(M.novoEstado(3), { propostas: [{ de: 'BRA', para: 'DEU', tipo: 'comercio', texto: 'x' }] }).estado;
  s = M.resolverMes(s, { aceites: [{ pais: 'DEU', id: s.propostas[0].id }] }).estado;
  const r = M.resolverMes(s, { acoes: { BRA: [{ tipo: 'romper_acordo', alvo: 'DEU' }] } }).estado;
  assert.equal(r.acordos.length, 2);
  assert.equal(r.paises.BRA.rupturas, 1);
  assert.ok(r.relacoes['BRA-DEU'] < s.relacoes['BRA-DEU'] - 15);
});

test('influência: ganho de um sai dos outros, domínio dá vitória e partida antiga é migrada', () => {
  let s = M.novoEstado(3);
  for (let i = 0; i < 12; i++) s = M.resolverMes(s, { acoes: { CHN: [{ tipo: 'buscar_influencia', alvo: 'africa' }] } }).estado;
  assert.equal(M.dono(s, 'africa'), 'CHN');
  for (const r of Object.values(s.influencia)) assert.ok(D.IDS.reduce((t, id) => t + r[id], 0) <= 100.001);
  for (const k of ['amlatina', 'europa', 'asialeste', 'oceania', 'amnorte']) Object.assign(s.influencia[k], { BRA: 0, USA: 10, CHN: 70, RUS: 0, DEU: 0 });
  assert.deepEqual(M.resolverMes(s, {}).estado.vencedores, ['CHN']);
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'buscar_influencia', alvo: 'lua' }] } }).recusas.length, 1);
  const antigo = M.novoEstado(3); delete antigo.influencia; delete antigo.vencedores;
  assert.ok(M.migrar(antigo).influencia.europa);
});

test('invasão: sem ONU pune, com veto é negada, sem defesa é recusada', () => {
  const s = M.novoEstado(3);
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'invadir', alvo: 'africa' }] } }).recusas.length, 1);
  const r = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'invadir', alvo: 'africa' }] } }).estado;
  assert.ok(r.condenacoes.RUS > r.turno);
  assert.ok(r.paises.RUS.prestigio < s.paises.RUS.prestigio - 8);
  assert.ok(r.relacoes['DEU-RUS'] < s.relacoes['DEU-RUS'] - 15);
  const p = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'pedir_autorizacao_onu', alvo: 'africa' }] } }).estado;
  for (const r of Object.values(p.influencia)) Object.assign(r, { BRA: 0, USA: 0, CHN: 0, RUS: 80, DEU: 0 });
  const rid = p.resolucoes[0].id, voto = (USA) => M.resolverMes(p, { votos: { USA: { [rid]: USA }, CHN: { [rid]: 'favor' } } }).estado;
  assert.deepEqual(voto('contra').autorizacoes, {});
  const ok = voto('abstencao');
  assert.ok(ok.autorizacoes['RUS>africa'] > ok.turno);
  assert.equal(M.resolverMes(ok, { acoes: { RUS: [{ tipo: 'invadir', alvo: 'africa' }] } }).estado.condenacoes.RUS, undefined);
});

test('quem sofre uma ação fica sabendo no mês seguinte e pode revidar', () => {
  const s = M.resolverMes(M.novoEstado(3), { acoes: { USA: [{ tipo: 'tarifa', alvo: 'CHN' }] } }).estado;
  assert.equal(A.feitoContra(s, 'CHN').length, 1);
  assert.equal(A.feitoContra(s, 'BRA').length, 0);
  assert.ok(A.pedidoDecisao(s, A.memoriaInicial(), [], 'CHN').includes('há 1 mês(es): Estados Unidos: elevar tarifa (China).'));
  let revidou = 0;
  for (let k = 0; k < 40; k++) { const e = { ...s, semente: k }; if (A.automaticoDecisao(e, 'CHN').acoes.some((a) => a.alvo === 'USA')) revidou++; }
  assert.ok(revidou > 8, String(revidou));
});

test('diferença de poder: Brasil não invade a Europa e ninguém invade os cinco países', () => {
  const s = M.novoEstado(3);
  for (const k of Object.keys(D.REGIOES)) assert.equal(M.chance(s, 'BRA', k), 0, k);
  assert.ok(M.chance(s, 'USA', 'africa') > M.chance(s, 'RUS', 'africa'));
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'invadir', alvo: 'USA' }] } }).recusas.length, 1);
});

test('aliados: defendem juntos, não se atacam e apoiam invasão só se escolherem', () => {
  const s = M.novoEstado(3);
  assert.deepEqual(M.aliados(s, 'USA'), ['DEU']);
  assert.ok(M.resistencia(s, 'RUS', 'amnorte') > D.BENEFICIOS.amnorte.resistencia);
  assert.equal(M.resolverMes(s, { acoes: { DEU: [{ tipo: 'invadir', alvo: 'amnorte' }] } }).recusas.length, 1);
  assert.ok(M.chance(s, 'USA', 'europa', [{ de: 'DEU' }]) > M.chance(s, 'USA', 'europa'));
  s.paises.USA.pol.coalizao = [0, 1]; // maioria total: o Legislativo não barra neste teste
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'apoiar_aliado', alvo: 'CHN' }] } }).recusas.length, 1);
  const r = M.resolverMes(s, { acoes: { USA: [{ tipo: 'invadir', alvo: 'africa' }], DEU: [{ tipo: 'apoiar_aliado', alvo: 'USA' }] } }).estado;
  assert.ok(r.condenacoes.DEU > r.turno);
});

test('o aliado escolhe quanto ajudar e pode sair só da aliança', () => {
  const s = M.novoEstado(3);
  const c = (nivel) => M.chance(s, 'USA', 'europa', [{ de: 'DEU', nivel }]);
  assert.ok(c('total') > c('limitado') && c('limitado') > M.chance(s, 'USA', 'europa'));
  const r = M.resolverMes(s, { acoes: { USA: [{ tipo: 'invadir', alvo: 'africa' }], DEU: [{ tipo: 'apoiar_aliado', alvo: 'USA', nivel: 'limitado' }] } }).estado;
  assert.equal(r.condenacoes.DEU, undefined);
  const m = M.resolverMes(s, { acoes: { DEU: [{ tipo: 'definir_compromisso', alvo: 'USA', nivel: 'nenhum' }] } }).estado;
  assert.equal(M.compromisso(m, 'DEU', 'USA'), 'nenhum');
  const com = M.resolverMes(s, { propostas: [{ de: 'USA', para: 'DEU', tipo: 'comercio', texto: 'x' }] }).estado;
  const dois = M.resolverMes(com, { aceites: [{ pais: 'DEU', id: com.propostas[0].id }] }).estado;
  const fim = M.resolverMes(dois, { acoes: { DEU: [{ tipo: 'romper_alianca', alvo: 'USA' }] } }).estado;
  assert.deepEqual(M.aliados(fim, 'DEU'), []);
  assert.ok(fim.acordos.some((a) => a.tipo === 'comercio'));
});

test('mais influência rende mais votos na ONU', () => {
  const s = M.novoEstado(3), antes = M.votosEsperados(s, 'BRA');
  for (const r of Object.values(s.influencia)) r.BRA = 45;
  assert.ok(M.votosEsperados(s, 'BRA') > antes + 3);
});

test('ameaça, intimidação, proteção e mentira descoberta', () => {
  const s = M.novoEstado(3);
  const r = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'intimidar_regiao', alvo: 'africa' }] } }).estado;
  assert.ok(r.influencia.africa.RUS > s.influencia.africa.RUS + 6);
  const p = M.resolverMes(r, { acoes: { USA: [{ tipo: 'oferecer_protecao', alvo: 'africa' }] } }).estado;
  assert.ok(p.influencia.africa.RUS < s.influencia.africa.RUS);
  const a = M.resolverMes(s, { acoes: { USA: [{ tipo: 'ameacar', alvo: 'BRA' }] } }).estado;
  assert.notEqual(Math.round(a.relacoes['BRA-USA']), Math.round(s.relacoes['BRA-USA']));
  let m = M.resolverMes(s, { acoes: { BRA: [{ tipo: 'prometer_regiao', alvo: 'africa' }] } }).estado;
  assert.equal(m.farsas.length, 1);
  assert.ok(!A.pedidoDecisao(m, A.memoriaInicial(), [], 'USA').includes('não descobertas: ["africa"]'));
  for (let i = 0; i < 23 && !m.eventos.some((e) => e.tipo === 'blefe'); i++) m = M.resolverMes(m, {}).estado;
  assert.ok(m.eventos.some((e) => e.tipo === 'blefe') || m.farsas.length === 1);
  assert.equal(M.resolverMes(s, { acoes: { USA: [{ tipo: 'programa_nuclear' }] } }).recusas.length, 1);
});

test('programa espacial sobe de nível com o tempo e rende influência', () => {
  const s = M.novoEstado(3);
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'servicos_espaciais', alvo: 'africa' }] } }).recusas.length, 1);
  let e = M.resolverMes(s, { acoes: { BRA: [{ tipo: 'programa_espacial' }] } }).estado;
  for (let i = 0; i < 25; i++) e = M.resolverMes(e, {}).estado;
  assert.equal(e.paises.BRA.espaco, 1);
  assert.ok(M.resolverMes(s, { acoes: { CHN: [{ tipo: 'servicos_espaciais', alvo: 'africa' }] } }).estado.influencia.africa.CHN > s.influencia.africa.CHN + 3);
});

test('espionagem é secreta; só o espião lê as anotações; parceiro que flagra pode informar', () => {
  const mem = A.memoriaInicial(); mem.DEU.notas = 'PLANO-DEU';
  let achou = false;
  for (let k = 1; k <= 60 && !achou; k++) {
    const r = M.resolverMes(M.novoEstado(k), { acoes: { RUS: [{ tipo: 'sabotar', alvo: 'DEU' }] } }).estado;
    const x = r.segredos[0];
    if (x.publico || !x.sabem.includes('USA')) continue;
    achou = true;
    assert.ok(!r.eventos.some((e) => /sabotagem|Sabotar/i.test(e.texto)));
    assert.ok(!A.pedidoDecisao(r, mem, [], 'CHN').includes('fez sabotagem'));
    assert.ok(A.pedidoDecisao(r, mem, [], 'USA').includes('RUS fez sabotagem contra DEU'));
    const i = M.resolverMes(r, { acoes: { USA: [{ tipo: 'informar_aliado', alvo: 'DEU' }] } }).estado;
    assert.ok(i.eventos.some((e) => e.texto.includes('informa: Rússia fez sabotagem')));
  }
  assert.ok(achou);
  let viu = false;
  for (let k = 1; k <= 20 && !viu; k++) {
    const r = M.resolverMes(M.novoEstado(k), { acoes: { USA: [{ tipo: 'espionar', alvo: 'DEU' }] } }).estado;
    if (!r.segredos[0].deuCerto) continue;
    viu = true;
    assert.ok(A.pedidoDecisao(r, mem, [], 'USA').includes('PLANO-DEU'));
    assert.ok(!A.pedidoDecisao(r, mem, [], 'CHN').includes('PLANO-DEU'));
  }
  assert.ok(viu);
});

const passar = (s, n) => { for (let i = 0; i < n; i++) s = M.resolverMes(s, {}).estado; return s; };
const maioria = (s, id) => { s.paises[id].pol.coalizao = s.paises[id].pol.partidos.map((_, i) => i); return s; };

test('economia: PIB fecha, setores somam 100 e inflação/câmbio/reservas existem', () => {
  const s = passar(M.novoEstado(2), 24);
  for (const id of D.IDS) { const e = s.paises[id].eco; assert.ok(Math.abs(e.consumo + e.inv + e.gov + e.exp - e.imp - s.paises[id].pib) < 1e-6); assert.ok(e.ppp > 0 && e.nominal > 0 && e.cambio > 0 && e.reservas >= 0); }
  assert.deepEqual(M.auditar(s), []);
});

test('cadeia de consequências: embargo de alimentos e minerais encarece, reduz a produção e se atenua com o tempo', () => {
  const com = (acoes) => { let s = maioria(M.novoEstado(4), 'DEU'); s = M.resolverMes(s, { acoes }).estado; return s; };
  let a = com({}), b = com({ CHN: [{ tipo: 'embargo', alvo: 'DEU' }] });
  a = passar(a, 6); b = passar(b, 6);
  const ca = b.paises.DEU.causas;
  assert.ok(ca.cresc['falta de minerais críticos'] < 0 && ca.inf['falta de minerais críticos'] > 0);
  assert.ok(b.paises.DEU.inflacao > a.paises.DEU.inflacao && b.paises.DEU.cresc < a.paises.DEU.cresc && b.paises.DEU.desemprego > a.paises.DEU.desemprego);
  assert.ok(passar(b, 60).paises.DEU.causas.inf['falta de minerais críticos'] < ca.inf['falta de minerais críticos']);
});

test('sociedade: reforma educacional leva 10 anos e a população muda devagar', () => {
  const base = maioria(M.novoEstado(5), 'BRA');
  const com = M.resolverMes(base, { acoes: { BRA: [{ tipo: 'reforma_educacional' }] } }).estado, sem = M.resolverMes(base, {}).estado;
  const dif = (n) => passar(com, n).paises.BRA.soc.escolar - passar(sem, n).paises.BRA.soc.escolar;
  assert.ok(Math.abs(dif(60)) < 0.05, 'não aparece em 5 anos');
  assert.ok(dif(130) > 0.4, 'aparece depois de 10');
  const fim = passar(com, 120).paises.BRA.soc;
  assert.ok(fim.idosos > 12 && fim.idosos < 25 && Math.abs(fim.urban - 88) < 8);
});

test('política: o Legislativo barra, e as eleições respeitam o calendário e o limite de mandatos', () => {
  const s = M.novoEstado(6);
  s.paises.USA.pol.coalizao = [0]; s.paises.USA.pol.partidos[0].cadeiras = 5; s.paises.USA.pol.partidos[1].cadeiras = 95;
  const r = M.resolverMes(s, { acoes: { USA: [{ tipo: 'aumentar_impostos' }] } });
  assert.ok(r.recusas.some((x) => /Legislativo/.test(x.motivo)));
  const anos = passar(M.novoEstado(6), 12 * 25);
  const eleicoes = anos.cronica.filter((e) => /Eleição presidencial em Brasil/.test(e[3])).map((e) => M.data(e[0]).ano);
  assert.deepEqual(eleicoes, [2030, 2034, 2038, 2042, 2046, 2050]);
});

test('guerra: atacar rompe acordos, custa caro, aliados entram, cessar-fogo gera trégua', () => {
  let s = maioria(M.novoEstado(7), 'RUS');
  s = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'atacar', alvo: 'DEU' }], USA: [{ tipo: 'apoiar_aliado', alvo: 'DEU' }] } }).estado;
  assert.equal(s.guerras.length, 1);
  assert.equal(s.guerras[0].apoios.USA.lado, 'DEU');
  assert.ok(s.condenacoes.RUS > s.turno);
  assert.ok(s.paises.DEU.causas.cresc.guerra < 0 && s.paises.RUS.causas.inf.guerra > 0);
  assert.equal(M.fluxo(s, 'RUS', 'DEU') < 1, true);
  s = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'propor_paz', alvo: 'DEU' }], DEU: [{ tipo: 'propor_paz', alvo: 'RUS' }] } }).estado;
  assert.equal(s.guerras.length, 0);
  assert.ok(s.treguas['DEU-RUS'] > s.turno);
  assert.equal(M.resolverMes(s, { acoes: { RUS: [{ tipo: 'atacar', alvo: 'DEU' }] } }).recusas.length, 1);
  assert.deepEqual(M.auditar(s), []);
});

test('guerra: país sem arsenal pode capitular; potência nuclear não', () => {
  for (const [alvo, cai] of [['BRA', true], ['CHN', false]]) {
    let s = maioria(M.novoEstado(8), 'USA');
    s.paises.USA.defesa = 150; s.paises[alvo].defesa = 5;
    s = M.resolverMes(s, { acoes: { USA: [{ tipo: 'atacar', alvo }] } }).estado;
    s = passar(s, 24);
    assert.equal(s.cronica.some((e) => /capitula/.test(e[3])), cai, alvo);
  }
});

test('imprensa publica só o que aconteceu; rumor vem marcado', () => {
  const s = passar(M.novoEstado(9), 60);
  assert.ok(s.noticias.length > 10);
  for (const n of s.noticias.filter((x) => x.tipo === 'fato' && x.editoria !== 'Investigação')) assert.ok(s.cronica.some((e) => e[3] === n.texto.split('\n')[0]), n.texto);
  for (const n of s.noticias) assert.ok(['fato', 'declaracao', 'analise', 'editorial', 'nao_verificado'].includes(n.tipo));
});

test('décadas: anais de todos os anos, crônica completa, auditoria limpa e o passado não muda', async () => {
  const j = await rodar(11, 360);
  const antes = JSON.stringify(j.estado.cronica.slice(0, 50)), anais = JSON.stringify(j.estado.anais.slice(0, 5));
  for (let i = 0; i < 120; i++) await J.avancar(j, op);
  assert.equal(JSON.stringify(j.estado.cronica.slice(0, 50)), antes);
  assert.equal(JSON.stringify(j.estado.anais.slice(0, 5)), anais);
  assert.equal(j.estado.anais.length, 41);
  assert.deepEqual(M.auditar(j.estado), []);
  assert.ok(G_H.relatorio(j.estado, 2030, 2060).marcos.length > 10);
  assert.deepEqual(J.refazer(j), j.estado);
});

test('governos automáticos buscam espaço e arsenal nuclear com o tempo', async () => {
  const p = (await rodar(1, 180)).estado.paises;
  assert.ok(p.BRA.nuclear && p.DEU.nuclear);
  assert.ok(p.BRA.espaco >= 2);
});
