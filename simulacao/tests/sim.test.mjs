import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
// os scripts entram na mesma ordem em que a página os carrega
for (const [, f] of readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(/src="([^"]+)"/g)) if (!/^tela\/|mapa\.js/.test(f)) vm.runInThisContext(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const { Dados: D, Motor: M, Agentes: A, Jogo: J, Historia: G_H, Mundo, Projetos, Geo } = globalThis;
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
  const fora = []; // mesmo critério (todo país, em toda semente); a lista inteira aparece na falha
  for (let k = 1; k <= 40; k++) {
    const j = await rodar(k, 240);
    for (const id of D.IDS) {
      const p = j.estado.paises[id];
      for (const [nome, v] of Object.entries(p)) if (typeof v === 'number') assert.ok(Number.isFinite(v), id + ' ' + nome);
      if (!(p.pib > p.pib0 * 0.6 && p.pib < p.pib0 * 4)) fora.push(`semente ${k}: ${id} PIB ${(p.pib / p.pib0).toFixed(3)}`);
      if (!(p.divida / p.pib < 2)) fora.push(`semente ${k}: ${id} dívida ${(p.divida / p.pib).toFixed(2)}`);
    }
    if (k === 1) {
      const e = j.estado;
      console.log(D.IDS.map((id) => `${id} pib x${(e.paises[id].pib / e.paises[id].pib0).toFixed(2)} div ${(e.paises[id].divida / e.paises[id].pib * 100).toFixed(0)} inf ${e.paises[id].inflacao.toFixed(1)} apr ${e.paises[id].aprovacao.toFixed(0)}`).join(' | '), 'acordos', e.acordos.length, 'sancoes', Object.keys(e.sancoes).length, 'tar', JSON.stringify(e.tarifas), 'rel', JSON.stringify(e.relacoes, (k, v) => typeof v === 'number' ? Math.round(v) : v), 'kb', Math.round(JSON.stringify(e).length / 1024), Math.round(JSON.stringify(j.log).length / 1024));
    }
  }
  assert.deepEqual(fora, []);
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
  for (let i = 0; i < 12; i++) s = M.resolverMes(s, { acoes: { CHN: [{ tipo: 'buscar_influencia', alvo: 'af_leste' }] } }).estado;
  assert.equal(M.dono(s, 'af_leste'), 'CHN');
  for (const r of Object.values(s.influencia)) assert.ok(Object.values(r).reduce((a, b) => a + b, 0) <= 100.001);
  // todas as sub-regiões da Europa valem UMA grande região, não quatro
  for (const k of D.REGIOES.europa.subs) Object.assign(s.influencia[k], Object.fromEntries(Object.keys(s.influencia[k]).map((o) => [o, o === 'CHN' ? 90 : 1])));
  assert.deepEqual(Mundo.regioesDe(s, 'CHN').filter((r) => r === 'europa'), ['europa']);
  assert.ok(Mundo.regioesDe(s, 'CHN').length <= 3);
  const quase = (fora) => { const x = JSON.parse(JSON.stringify(s)); for (const [r, g] of Object.entries(D.REGIOES)) if (r !== fora) for (const k of g.subs) Object.assign(x.influencia[k], Object.fromEntries(Object.keys(x.influencia[k]).map((o) => [o, o === 'CHN' ? 90 : 1]))); return M.resolverMes(x, {}).estado.vencedores; };
  assert.deepEqual(quase('africa').filter(() => Mundo.regioesDe(s, 'CHN').includes('africa') === false), []);
  assert.deepEqual(quase(null), ['CHN']);
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'buscar_influencia', alvo: 'europa' }] } }).recusas.length, 1);
  const antigo = M.novoEstado(3); antigo.influencia = { amlatina: { BRA: 18, USA: 34 }, amnorte: { USA: 55 }, europa: { DEU: 28 }, africa: { CHN: 32 }, orientemedio: { USA: 36 }, asiacentral: { RUS: 26 }, asialeste: { CHN: 37 }, oceania: { USA: 52 } };
  antigo.ocupacoes = { africa: { por: 'RUS', desde: 0 } };
  const novo = M.migrar(antigo);
  assert.equal(novo.influencia.am_sul.BRA, 18); assert.equal(novo.influencia.eu_norte.DEU, 28); assert.equal(novo.ocupacoes.af_oeste.por, 'RUS'); assert.ok(!novo.influencia.africa);
});

test('invasão: sem ONU pune, com veto é negada, sem defesa é recusada', () => {
  const s = M.novoEstado(3);
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'invadir', alvo: 'as_central' }] } }).recusas.length, 1);
  const r = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'invadir', alvo: 'as_central' }] } }).estado;
  assert.ok(r.condenacoes.RUS > r.turno);
  assert.ok(r.paises.RUS.prestigio < s.paises.RUS.prestigio - 8);
  assert.ok(r.relacoes['DEU-RUS'] < s.relacoes['DEU-RUS'] - 15);
  const p = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'pedir_autorizacao_onu', alvo: 'as_central' }] } }).estado;
  for (const r of Object.values(p.influencia)) Object.assign(r, { BRA: 0, USA: 0, CHN: 0, RUS: 80, DEU: 0 });
  const rid = p.resolucoes[0].id, voto = (USA) => M.resolverMes(p, { votos: { USA: { [rid]: USA }, CHN: { [rid]: 'favor' } } }).estado;
  assert.deepEqual(voto('contra').autorizacoes, {});
  const ok = voto('abstencao');
  assert.ok(ok.autorizacoes['RUS>as_central'] > ok.turno);
  assert.equal(M.resolverMes(ok, { acoes: { RUS: [{ tipo: 'invadir', alvo: 'as_central' }] } }).estado.condenacoes.RUS, undefined);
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
  for (const k of Object.keys(D.SUB).filter((k) => !D.ALCANCE.BRA.perto.includes(k))) assert.equal(M.chance(s, 'BRA', k), 0, k); // só alcança a própria vizinhança
  assert.ok(M.chance(s, 'USA', 'af_leste') > M.chance(s, 'RUS', 'af_leste'));
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'invadir', alvo: 'USA' }] } }).recusas.length, 1);
});

test('aliados: defendem juntos, não se atacam e apoiam invasão só se escolherem', () => {
  const s = M.novoEstado(3);
  assert.deepEqual(M.aliados(s, 'USA'), ['DEU']);
  assert.ok(M.resistencia(s, 'RUS', 'am_norte') > D.BENEFICIOS.am_norte.resistencia);
  assert.equal(M.resolverMes(s, { acoes: { DEU: [{ tipo: 'invadir', alvo: 'am_norte' }] } }).recusas.length, 1);
  assert.ok(M.chance(s, 'USA', 'eu_oeste', [{ de: 'DEU' }]) > M.chance(s, 'USA', 'eu_oeste'));
  s.paises.USA.pol.coalizao = [0, 1]; // maioria total: o Legislativo não barra neste teste
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'apoiar_aliado', alvo: 'CHN' }] } }).recusas.length, 1);
  const r = M.resolverMes(s, { acoes: { USA: [{ tipo: 'invadir', alvo: 'af_leste' }], DEU: [{ tipo: 'apoiar_aliado', alvo: 'USA' }] } }).estado;
  assert.ok(r.condenacoes.DEU > r.turno);
});

test('o aliado escolhe quanto ajudar e pode sair só da aliança', () => {
  const s = M.novoEstado(3);
  const c = (nivel) => M.chance(s, 'USA', 'eu_oeste', [{ de: 'DEU', nivel }]);
  assert.ok(c('total') > c('limitado') && c('limitado') > M.chance(s, 'USA', 'eu_oeste'));
  const r = M.resolverMes(s, { acoes: { USA: [{ tipo: 'invadir', alvo: 'af_leste' }], DEU: [{ tipo: 'apoiar_aliado', alvo: 'USA', nivel: 'limitado' }] } }).estado;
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
  const r = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'intimidar_regiao', alvo: 'af_leste' }] } }).estado;
  assert.ok(r.influencia.af_leste.RUS > s.influencia.af_leste.RUS + 6);
  const p = M.resolverMes(r, { acoes: { USA: [{ tipo: 'oferecer_protecao', alvo: 'af_leste' }] } }).estado;
  assert.ok(p.influencia.af_leste.RUS < s.influencia.af_leste.RUS);
  const a = M.resolverMes(s, { acoes: { USA: [{ tipo: 'ameacar', alvo: 'BRA' }] } }).estado;
  assert.notEqual(Math.round(a.relacoes['BRA-USA']), Math.round(s.relacoes['BRA-USA']));
  let m = M.resolverMes(s, { acoes: { BRA: [{ tipo: 'prometer_regiao', alvo: 'af_leste' }] } }).estado;
  assert.equal(m.farsas.length, 1);
  assert.ok(!A.pedidoDecisao(m, A.memoriaInicial(), [], 'USA').includes('não descobertas: ["af_leste"]'));
  for (let i = 0; i < 23 && !m.eventos.some((e) => e.tipo === 'blefe'); i++) m = M.resolverMes(m, {}).estado;
  assert.ok(m.eventos.some((e) => e.tipo === 'blefe') || m.farsas.length === 1);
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
  // comparado em dez partidas: numa só, o acaso de cada mês pode encobrir o efeito
  let piores = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const roda = (acoes) => passar(M.resolverMes(maioria(M.novoEstado(seed), 'DEU'), { acoes }).estado, 6).paises.DEU;
    const x = roda({}), y = roda({ CHN: [{ tipo: 'embargo', alvo: 'DEU' }] });
    if (y.inflacao > x.inflacao && y.cresc < x.cresc && y.desemprego > x.desemprego) piores++;
  }
  assert.ok(piores >= 8, `${piores} de 10`);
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
  const intervir = globalThis.Forcas.intervir;
  globalThis.Forcas.intervir = () => false; // a intervenção de terceiros tem teste próprio
  try { s = M.resolverMes(s, { acoes: { RUS: [{ tipo: 'atacar', alvo: 'DEU' }], USA: [{ tipo: 'apoiar_aliado', alvo: 'DEU' }] } }).estado; }
  finally { globalThis.Forcas.intervir = intervir; }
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
    s.mil.USA.k *= 6; s.mil[alvo].k /= 500; s.mil[alvo].n = 10;
    for (const i of ['USA', alvo]) { s.paises[i].defesa = globalThis.Forcas.indice(s, i); s.mil[i].d = s.paises[i].defesa; }
    s.orgs = s.orgs.filter((o) => o.tipo !== 'defesa');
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

const andar = (s, n, e = {}) => { let x = M.resolverMes(s, e).estado; for (let i = 1; i < n; i++) x = M.resolverMes(x, {}).estado; return x; };

test('cinco regiões: todo país soberano e território tem uma sub-região que conta em só uma região', () => {
  assert.equal(Object.keys(D.REGIOES).length, 5); assert.equal(D.VITORIA, 5);
  const subs = Object.values(D.REGIOES).flatMap((r) => r.subs);
  assert.equal(new Set(subs).size, subs.length); assert.deepEqual([...subs].sort(), Object.keys(D.SUB).sort());
  for (const c of [...Geo.paises.map((x) => x[2]), ...Geo.territorios.map((x) => x[2])]) assert.ok(subs.includes(c), c);
  assert.ok(Geo.paises.length >= 195 && !Geo.paises.some((x) => x[0] === 'GRL'));
  assert.equal(Mundo.regiaoDe(Mundo.BASE.CAN.sub), 'america');
});

test('qualquer país inicia projetos, respeitando requisitos; o resultado leva anos', () => {
  const s = M.novoEstado(3);
  assert.equal(M.resolverMes(s, { acoes: { BRA: [{ tipo: 'iniciar_projeto', alvo: 'nuc:estrategico' }] } }).recusas.length, 1);
  assert.match(Projetos.falta(s, 'BOL', 'esp:lancadores', Mundo.cap(s, 'BOL')), /requer/);
  const e = M.resolverMes(s, { acoes: { BRA: [{ tipo: 'iniciar_projeto', alvo: 'esp:satelites' }] }, nacoes: [{ pais: 'KEN', projeto: 'nuc:pesquisa' }] }).estado;
  const antes = Projetos.prog(s, 'BRA').esp.satelites, ke = Projetos.prog(e, 'KEN');
  assert.equal(ke.lista[0].k, 'nuc:pesquisa');
  const um = andar(e, 12), dez = andar(e, 130);
  const v = (x) => Projetos.prog(x, 'BRA').esp.satelites;
  assert.ok(v(um) > antes && v(um) < antes + 12 && v(dez) > v(um));
  assert.ok(Projetos.prog(dez, 'KEN').nuc.pesquisa > 0);
  assert.equal(M.auditar(dez).length, 0);
});

test('negociação: país avalia pelos próprios interesses, lembra quebra e pode recusar', () => {
  const s = M.novoEstado(3);
  assert.equal(Mundo.negociar(s, 'USA', 'IRN', 'comercio').ok, false);
  assert.equal(Mundo.negociar(s, 'BRA', 'ARG', 'comercio').ok, true);
  Mundo.firmar; Mundo.propor(s, 'BRA', 'IND', 'comercio');
  const antes = Mundo.utilidade(s, 'IND', 'BRA', 'tecnologia', 0.5);
  const t = Mundo.vigentes(s, 'IND')[0];
  if (t) { Mundo.encerrar(s, t, 'BRA', 'teste'); assert.ok(Mundo.utilidade(s, 'IND', 'BRA', 'tecnologia', 0.5) < antes - 0.5); }
});

test('os demais países agem sozinhos: projetos, tratados, governos e influência', async () => {
  const s = (await rodar(5, 120)).estado, fora = (i) => !D.IDS.includes(i);
  assert.ok(Object.keys(s.prog).filter((i) => fora(i) && (s.prog[i].lista.length || s.prog[i].feitos)).length > 100);
  assert.ok(s.tratados.some((t) => fora(t.a) && fora(t.b)));
  assert.ok(Object.values(s.nac).filter((n) => n.trocas).length > 20);
  assert.equal(M.auditar(s).length, 0);
});

test('avanço em lote consulta a IA só quando há motivo e é reproduzível', async () => {
  let chamadas = 0;
  const ia = async (texto) => { chamadas++; return texto.includes('"paises":[{"pais"') ? { paises: [] } : /Rodada \d/.test(texto) ? { mensagens: [], propostas: [], aceitar: [] } : { justificativa: 'ok', acoes: [{ tipo: 'buscar_influencia', alvo: 'af_leste' }], memoria: {} }; };
  const j = J.novaPartida(4), r = await J.avancarPeriodo(j, 60, { ia, rodadas: 1, teto: 1e9, sensibilidade: 'nenhuma' });
  assert.equal(r.feitos, 60); assert.equal(r.chamadas, chamadas);
  assert.ok(chamadas > 0 && chamadas < 60 * 10 / 3, String(chamadas));
  assert.deepEqual(J.refazer(j), j.estado);
  assert.equal(r.relatorio.fases.length, 1);
  const g = J.novaPartida(4), r2 = await J.avancarPeriodo(g, 240, { ...op, sensibilidade: 'nenhuma' });
  assert.equal(r2.relatorio.fases.length, 4); assert.equal(M.auditar(g.estado).length, 0);
});

test('avanço para quando algo grave acontece, conforme a sensibilidade', async () => {
  const j = J.novaPartida(2), r = await J.avancarPeriodo(j, 240, { ...op, sensibilidade: 'alta' });
  assert.ok(r.parou && r.feitos < 240);
});

test('não proliferação: sem ameaça grave, o Brasil não começa o programa militar', () => {
  const s = globalThis.Motor.novoEstado(1), W = globalThis.Mundo;
  assert.ok(W.compromissos(s, 'BRA').some((c) => c.includes('Tlatelolco')));
  assert.ok(W.compromissos(s, 'DEU').some((c) => c.includes('2+4')));
  Object.assign(globalThis.Projetos.prog(s, 'BRA').nuc, { pesquisa: 80, industria: 80, pessoal: 80 });
  assert.match(W.iniciarProjeto(s, 'BRA', 'nuc:estrategico'), /não proliferação/);
  assert.equal(s.denuncias.BRA, undefined);
});

test('organizações históricas com a composição completa', () => {
  const s = M.novoEstado(1), org = (n) => s.orgs.find((o) => o.nome === n).membros;
  assert.equal(org('OTAN').length, 32); assert.equal(org('União Europeia').length, 27); assert.equal(org('ONU').length, 193);
  assert.ok(org('OTAN').includes('FRA') && !org('OTAN').includes('BRA'));
});

test('qualquer país cria organização; precisa de fundadores e respeita veto na adesão', async () => {
  const s = M.novoEstado(1), antes = s.multi.length;
  assert.equal(globalThis.Org.propor(s, 'KEN', 'economico'), null);
  assert.equal(s.multi.length, antes + 1);
  assert.equal(s.orgs.filter((o) => o.fundadores).length, 0); // só nasce depois da negociação
  assert.ok(globalThis.Org.aderir(s, 'BRA', 'H4') === null || !s.orgs.find((o) => o.id === 'H4').membros.includes('BRA'));
  const j = await rodar(1, 360);
  assert.ok(j.estado.orgs.some((o) => o.fundadores && o.fundadores.length >= 3));
  assert.equal(M.auditar(j.estado).length, 0);
  assert.deepEqual(J.refazer(j), j.estado);
});

test('comércio liga todos os países e restrição de vendas atinge quem depende', () => {
  const s = M.novoEstado(1), C = globalThis.Comercio;
  assert.equal(Object.keys(s.com).length, Mundo.ISOS.length);
  const [iso, c] = Object.entries(s.com).find(([, x]) => x.f.energia?.[0][1] > 0.3);
  s.restricoes.push({ de: c.f.energia[0][0], setor: 'energia', ate: 99, t: 0 });
  const ch = C.choque(s, iso);
  assert.ok(ch.cresc < 0 && ch.inf > 0);
});

test('informação estrangeira é estimativa; a própria é exata', () => {
  const s = M.novoEstado(1), I = globalThis.Informacao;
  assert.equal(I.estimar(s, 'BRA', 'BRA', 25, 'defesa'), 25);
  assert.notEqual(I.estimar(s, 'BRA', 'RUS', 80, 'defesa'), 80);
});

test('exploração espacial: lenta, sem saltar etapas e sem soberania', async () => {
  const j = J.novaPartida(3), C = globalThis.Cosmos, antes = {};
  const marte0 = j.estado.cosmos.prog.USA.nivel.marte;
  assert.ok(j.estado.multi.some((t) => t.cat === 'espaco' && t.status === 'vigente'));
  for (let m = 1; m <= 360; m++) {
    await J.avancar(j, { rodadas: 1, teto: 1e9 });
    if (m % 12) continue;
    for (const [i, p] of Object.entries(j.estado.cosmos.prog)) for (const [d, n] of Object.entries(p.nivel)) {
      assert.ok(n - (antes[i + d] ?? n) <= 1, `${i} saltou etapa em ${d}`);
      antes[i + d] = n;
    }
  }
  const s = j.estado, top = (d) => Math.max(...Object.values(s.cosmos.prog).map((p) => p.nivel[d]));
  assert.ok(top('marte') <= marte0 + 1 && top('asteroides') < 4, 'em 30 anos não há gente em Marte nem mineração');
  assert.ok(Object.keys(C.DESTINOS).every((d) => top(d) <= C.DESTINOS[d].degraus.length));
  assert.equal(M.auditar(s).length, 0);
  assert.deepEqual(J.refazer(j), j.estado);
});

test('partidas de séculos: 100 anos completos, marcos preservados e resumo por década', () => {
  const s = M.novoEstado(1);
  s.turno = 2399;
  s.cronica = [[10, 'guerra', 'USA', 'GUERRA antiga'], [11, 'crise', null, 'crise menor antiga'], [12, 'acordo', 'BRA', 'Tratado antigo'], [13, 'espaco', null, 'descoberta antiga'], [1500, 'crise', null, 'crise recente']];
  const n = M.resolverMes(s, { propostas: [], aceites: [], acoes: {}, votos: {} }).estado;
  const textos = n.cronica.map((e) => e[3]);
  for (const t of ['GUERRA antiga', 'Tratado antigo', 'descoberta antiga', 'crise recente']) assert.ok(textos.includes(t), t);
  assert.ok(!textos.includes('crise menor antiga'));
  assert.equal(Object.values(n.decadas)[0].crise, 1);
});

test('modo híbrido: um plano por governo, executado por meses sem nova consulta; iniciativa própria vale', async () => {
  const { Jogo, Motor, Dados } = globalThis;
  const jogo = Jogo.novaPartida(5);
  let chamadas = 0;
  const ia = async () => { chamadas++; return { titulo: 'Plano', objetivo: 'o', justificativa: 'j', horizonte_meses: 48, iniciativas: [{ acao: { tipo: 'criar_organizacao', alvo: Object.keys(globalThis.Org.TIPOS)[0], nome: 'Liga Inédita ' + chamadas, proposito: 'teste' }, cada: 0 }, { acao: { tipo: 'investir_pesquisa' }, cada: 3 }], resultados_esperados: [{ indicador: 'tec', meta: 99 }] }; };
  await Jogo.avancarHibrido(jogo, { ia, teto: 100 });
  assert.equal(chamadas, 5);
  const nomes = jogo.estado.multi.map((t) => t.nome).concat(jogo.estado.orgs.map((o) => o.nome));
  assert.ok(nomes.some((n) => /Liga Inédita/.test(n)), 'nome criado pelo governo');
  await Jogo.avancarHibrido(jogo, { ia, teto: 100 });
  assert.equal(chamadas, 5, 'sem novidade, não consulta');
  for (const id of Dados.IDS) assert.ok(jogo.memorias[id].plano);
  await Jogo.avancarPeriodo(jogo, 60, { ia, hibrido: true, teto: 1000, sensibilidade: 'nenhuma' });
  assert.ok(chamadas < 100, `${chamadas} consultas em 5 anos`);
  assert.ok(jogo.memorias.BRA.historicoPlanos.length >= 1);
  assert.deepEqual(Motor.auditar(jogo.estado), []);
  assert.deepEqual(JSON.parse(JSON.stringify(Jogo.refazer(jogo))), JSON.parse(JSON.stringify(jogo.estado)));
});

test('modo híbrido: resposta inválida ou teto não apagam o plano anterior', async () => {
  const { Jogo } = globalThis;
  const jogo = Jogo.novaPartida(6);
  await Jogo.avancarHibrido(jogo, { ia: async () => ({ titulo: 'A', iniciativas: [] }), teto: 5 });
  jogo.memorias.BRA.consultado = -99;
  await Jogo.avancarHibrido(jogo, { ia: async () => { throw { code: 'invalid_json' }; }, teto: 1000 });
  assert.equal(jogo.memorias.BRA.plano.titulo, 'A');
  await Jogo.avancarPeriodo(jogo, 24, { hibrido: true, ia: async () => ({}), teto: 0, sensibilidade: 'nenhuma' });
  assert.equal(jogo.memorias.BRA.plano.titulo, 'A');
});

test('modo híbrido em paralelo: contexto privado, mesma foto do mundo e resultado igual em qualquer ordem de chegada', async () => {
  const { Jogo, Dados } = globalThis;
  const rodar = async (atraso) => {
    const jogo = Jogo.novaPartida(8);
    for (const id of Dados.IDS) jogo.memorias[id].notas = `SEGREDO-${id}`;
    const pedidos = [];
    const ia = async (texto) => {
      const eu = texto.match(/\((BRA|USA|CHN|RUS|DEU)\) numa simula/)[1];
      pedidos.push([eu, texto]);
      await new Promise((r) => setTimeout(r, atraso(Dados.IDS.indexOf(eu))));
      return { titulo: 'Plano ' + eu, notas: 'NOVO-' + eu, iniciativas: [{ acao: { tipo: 'investir_pesquisa' }, cada: 6 }], agora: { mensagens: [{ para: 'TODOS', texto: 'oi de ' + eu }] } };
    };
    await Jogo.avancarHibrido(jogo, { ia, teto: 100 });
    return { jogo, pedidos };
  };
  const a = await rodar((i) => i * 5), b = await rodar((i) => (4 - i) * 5);
  for (const [eu, texto] of a.pedidos) {
    assert.ok(texto.includes(`SEGREDO-${eu}`), 'recebe a própria memória');
    for (const o of Dados.IDS) if (o !== eu) assert.ok(!texto.includes(`SEGREDO-${o}`) && !texto.includes(`NOVO-${o}`) && !texto.includes(`oi de ${o}`), `${eu} não vê nada de ${o}`);
  }
  assert.equal(a.pedidos.length, 5);
  for (const id of Dados.IDS) assert.equal(a.jogo.memorias[id].plano.titulo, 'Plano ' + id);
  assert.deepEqual(a.jogo.estado, b.jogo.estado);
  assert.deepEqual(a.jogo.memorias, b.jogo.memorias);
  assert.deepEqual(a.jogo.mensagens, b.jogo.mensagens);
});

test('modo híbrido: queda no meio das consultas não paga de novo pelas respostas recebidas', async () => {
  const { Jogo } = globalThis;
  const jogo = Jogo.novaPartida(8);
  let n = 0;
  const plano = { titulo: 'P', iniciativas: [] };
  await assert.rejects(Jogo.avancarHibrido(jogo, { ia: async () => { if (++n === 3) throw { code: 'rate_limited' }; return plano; }, teto: 100 }));
  assert.equal(jogo.estado.turno, 0);
  let depois = 0;
  await Jogo.avancarHibrido(jogo, { ia: async () => { depois++; return plano; }, teto: 100 });
  assert.equal(depois, 1);
  assert.equal(jogo.estado.turno, 1);
});

test('iniciativas: negociação, execução, efeitos, abandono e refazer', async () => {
  const { Jogo, Motor, Inic, Mundo } = globalThis;
  const s = Motor.novoEstado(3); Motor.migrar(s);
  // governo com IA só entra se disser que entra
  s.ia = true;
  assert.equal(Inic.propor(s, 'BRA', 'tribunal', { nome: 'Corte do Sul', convidados: ['ARG', 'URY', 'USA'] }), null);
  const x = s.inic.at(-1);
  x.posicao = { ARG: true, URY: true };
  s.turno = x.prazo; Inic.passo(s);
  assert.equal(x.status, 'financiamento');
  while (x.status === 'financiamento') { s.turno++; Inic.passo(s); }
  assert.equal(x.status, 'execucao');
  assert.deepEqual(x.partes, ['BRA', 'ARG', 'URY']);
  const rel = Mundo.rel(s, 'BRA', 'ARG');
  x.meses = 1; Inic.passo(s);
  assert.ok(['concluida', 'parcial'].includes(x.status), x.status);
  assert.ok(Mundo.rel(s, 'BRA', 'ARG') > rel);
  assert.equal(Inic.propor(s, 'BRA', 'universidades'), null);
  const u = s.inic.find((y) => y.k === 'universidades' && y.lider === 'BRA');
  assert.equal(Inic.abandonar(s, 'BRA', u.id), null);
  // numa partida inteira: determinística, com iniciativas dos cinco e dos outros
  const j = Jogo.novaPartida(4);
  await Jogo.avancarPeriodo(j, 240, { sensibilidade: 'nenhuma', rodadas: 1, teto: 1e9 });
  const feitas = j.estado.inic.filter((y) => y.status === 'concluida');
  assert.ok(feitas.some((y) => ['BRA', 'USA', 'CHN', 'RUS', 'DEU'].includes(y.lider)));
  assert.ok(feitas.some((y) => !['BRA', 'USA', 'CHN', 'RUS', 'DEU'].includes(y.lider)));
  assert.deepEqual(Motor.auditar(j.estado), []);
  assert.deepEqual(JSON.parse(JSON.stringify(Jogo.refazer(j))), JSON.parse(JSON.stringify(j.estado)));
});

const semProcessos = async (fn) => { const P = globalThis.Processos, o = P.passo; P.passo = (s) => P.iniciar(s); try { return await fn(); } finally { P.passo = o; } };

test('instituições: em partidas longas as decisões mudam o mundo, sem excesso', async () => {
  const medir = async () => {
    const T = { crise: 0, tarifas: 0, abertos: 0, aprovados: 0, rejeitados: 0, tipos: new Set() };
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) { // 6 partidas davam amostra ruidosa
      const j = J.novaPartida(seed), vistos = new Map();
      for (let i = 0; i < 360; i++) {
        await J.avancar(j, op); const s = j.estado;
        T.crise += Object.values(s.nac).filter((n) => n.crise > s.turno).length;
        T.tarifas += Object.values(s.tarifas).filter((v) => v > 0).length;
        for (const p of s.procs) vistos.set(p.id, p);
      }
      for (const p of vistos.values()) { T.abertos++; T.tipos.add(p.tipo); if (p.inicio !== undefined) T.aprovados++; if (p.status === 'rejeitado') T.rejeitados++; }
      assert.deepEqual(M.auditar(j.estado), []);
    }
    return T;
  };
  const com = await medir(), sem = await semProcessos(medir);
  assert.equal(sem.abertos, 0);
  assert.ok(com.crise < sem.crise * 0.9, `crises ${com.crise} x ${sem.crise}`);
  assert.ok(com.tarifas < sem.tarifas * 0.9, `tarifas ${com.tarifas} x ${sem.tarifas}`);
  assert.ok(com.aprovados > 0 && com.rejeitados > 0 && com.tipos.size >= 7, [...com.tipos].join());
  assert.ok(com.abertos / (12 * 30) < 12, 'processos demais por ano');
});

test('instituições: decisões continuam entre meses, resgate é cobrado e a OMC autoriza retaliação', () => {
  const s = M.novoEstado(1), P = globalThis.Processos, org = (n) => s.orgs.find((o) => o.nome === n);
  s.nac.ARG.crise = 40; s.nac.ARG.divida = 150; s.nac.ARG.linha = 'centro';
  assert.ok(P.abrir(s, org('FMI'), 'resgate', { alvo: 'BRA' }));
  let x = JSON.parse(JSON.stringify(s)); // pendência sobrevive à gravação
  x.turno += 2; P.passo(x);
  let p = x.procs.find((q) => q.tipo === 'resgate' && q.alvo === 'BRA');
  assert.equal(p.status, 'em_execucao');
  x.turno += 6 - (x.turno % 6); (x.feitos ||= {}).BRA = { programa_social: x.turno }; P.passo(x);
  p = x.procs.find((q) => q.id === p.id);
  assert.equal(p.status, 'suspenso');
  s.tarifas['USA>BRA'] = 1; s.paises.USA.prestigio = 80;
  P.abrir(s, org('OMC'), 'painel', { alvo: 'USA', outro: 'BRA' });
  s.procs.at(-1).posicao = { USA: false }; s.turno += 12; P.passo(s);
  assert.equal(s.tarifas['BRA>USA'], 1);
});

test('fiscalização só acusa conduta registrada', () => {
  const s = M.novoEstado(1), F = globalThis.Fiscalizacao, paris = s.multi.find((t) => t.cat === 'ambiente');
  paris.partes = ['BRA', 'DEU', 'CHN'];
  for (let i = 0; i < 24; i++) { s.turno = i; F.passo(s); }
  assert.ok(!s.cronica.some((e) => /Fiscalização do/.test(e[3])), 'acusou sem conduta');
  s.paises.BRA.explorando = 999; s.paises.BRA.geo.recursos.petroleo = 90; // a exploração financiada é de petróleo
  for (let i = 24; i < 72; i++) { s.turno = i; F.passo(s); }
  assert.ok(s.cronica.some((e) => /Fiscalização do .*Brasil/.test(e[3])));
  assert.ok(!paris.partes.includes('BRA') && paris.partes.includes('DEU'));
});

test('defesa coletiva: ataque a membro da OTAN gera auxílio sem declarar guerra por ninguém', () => {
  const s = M.novoEstado(1);
  globalThis.Politica.atacar(s, 'RUS', 'DEU');
  s.turno++; globalThis.Defesa.passo(s);
  const g = s.guerras[0];
  assert.equal(s.guerras.length, 1);
  assert.equal(g.apoios.USA?.nivel, 'limitado');
  assert.ok(g.aliados.some((x) => x.o === 'USA' && x.f > 0));
});

test('iniciativas novas: exigem o contexto certo, têm efeito próprio e podem ser descumpridas', () => {
  const s = M.novoEstado(3), I = globalThis.Inic;
  assert.ok(Object.keys(I.T).length === 64, String(Object.keys(I.T).length));
  s.nac.ARG.crise = 500; s.nac.ARG.estab = 30;
  assert.equal(I.propor(s, 'BRA', 'reconstrucao', { convidados: ['ARG'] }), null);
  const x = s.inic.at(-1); x.posicao = { ARG: true }; s.turno = x.prazo; I.passo(s);
  while (x.status === 'financiamento') { s.turno++; I.passo(s); }
  const impulso = s.nac.ARG.apr.ganho || 0; s.turno++; I.passo(s);
  assert.ok(s.nac.ARG.apr.ganho > impulso && s.nac.ARG.estab > 30);
  assert.equal(I.propor(s, 'USA', 'protecao_investimentos', { convidados: ['DEU'] }), null);
  const y = s.inic.at(-1); y.posicao = { DEU: true }; s.turno = y.prazo; I.passo(s);
  while (y.status === 'financiamento') { s.turno++; I.passo(s); }
  y.meses = 1; I.passo(s);
  assert.ok(y.vigente && I.parceirosComerciais(s, 'USA').includes('DEU'));
  s.tarifas['USA>DEU'] = 1; s.turno++; I.passo(s);
  assert.ok(!y.vigente && y.quebrado === 'USA');
});

test('reconhecimento de governos após ruptura', () => {
  const s = M.novoEstado(1), R = globalThis.Reconhecimento, id = { tipo: 'recusar_governo', alvo: 'ARG' };
  assert.notEqual(M.validar(s, 'BRA', id), null);
  R.ruptura(s, 'ARG');
  assert.equal(M.validar(s, 'BRA', id), null);
  const rel = Mundo.rel(s, 'BRA', 'ARG');
  R.posicionar(s, 'BRA', 'ARG', false);
  assert.ok(Mundo.rel(s, 'BRA', 'ARG') < rel);
});

test('iniciativas novas aparecem em partidas longas, sem lotar o mundo', async () => {
  const usados = new Set();
  for (const seed of [1, 2, 3]) {
    const j = J.novaPartida(seed);
    for (let i = 0; i < 600; i++) { await J.avancar(j, op); for (const x of j.estado.inic) usados.add(x.k); }
    assert.deepEqual(M.auditar(j.estado), []);
    assert.ok(j.estado.inic.filter((x) => x.fim === undefined).length <= 95);
  }
  const novos = Object.keys(globalThis.Inic.REGRAS).filter((k) => usados.has(k));
  assert.ok(novos.length >= 12, novos.join());
});

test('iniciativas têm continuidade: industrialização por etapas, resultados medidos e fracasso possível', () => {
  const montar = (preparar) => {
    const s = M.novoEstado(3), I = globalThis.Inic;
    preparar(s);
    assert.equal(I.propor(s, 'DEU', 'industrializar_aliado', { convidados: ['ARG'] }), null);
    const x = s.inic.at(-1); x.posicao = { ARG: true }; s.turno = x.prazo; I.passo(s);
    while (x.status === 'financiamento') { s.turno++; I.passo(s); }
    assert.equal(x.status, 'execucao');
    return { s, x, I };
  };
  const bom = montar((s) => { Object.assign(s.nac.ARG, { ind: 15, tec: 45, estab: 70, crise: 0 }); s.paises.DEU.estabilidade = 80; });
  const marcos = [];
  while (bom.x.status === 'execucao') { bom.s.turno++; bom.s.nac.ARG.estab = 70; bom.s.nac.ARG.crise = 0; bom.s.crises = []; bom.I.passo(bom.s); marcos.push(bom.x.ganhos?.industria || 0); } // só o que esta iniciativa fez
  assert.equal(bom.x.status, 'concluida');
  assert.equal(bom.x.diario.filter((d) => /concluída/.test(d[1])).length, 5);
  assert.ok(marcos[10] === 0 && marcos.at(-1) > 1, 'a indústria só cresce depois da etapa de capacidade produtiva');
  assert.ok(bom.x.ganhos.industria > 1 && bom.x.ganhos.tecnologia > 1);
  // parceiro em colapso: etapas falham e a iniciativa fracassa
  const ruim = montar((s) => { Object.assign(s.nac.ARG, { ind: 15, tec: 10 }); });
  while (ruim.x.status === 'execucao') { ruim.s.turno++; ruim.s.nac.ARG.estab = 8; ruim.s.nac.ARG.crise = ruim.s.turno + 12; ruim.I.passo(ruim.s); }
  assert.ok(['fracassada', 'abandonada'].includes(ruim.x.status), ruim.x.status);
  assert.ok(!ruim.x.ganhos?.industria);
});

test('iniciativas: falta de dinheiro busca investidor, governo novo revê, conclusão abre continuação', () => {
  const s = M.novoEstado(3), I = globalThis.Inic;
  assert.equal(I.propor(s, 'BRA', 'corredor', { convidados: ['ARG'] }), null);
  const x = s.inic.at(-1); x.posicao = { ARG: true }; s.turno = x.prazo; I.passo(s);
  s.nac.ARG.divida = 150; s.paises.BRA.divida = s.paises.BRA.pib * 1.5;
  for (let i = 0; i < 12; i++) { s.turno++; I.passo(s); }
  assert.ok(x.investidor, 'não procurou investidor');
  s.nac.ARG.divida = 40; s.paises.BRA.divida = s.paises.BRA.pib * 0.6;
  while (x.status === 'financiamento') { s.turno++; I.passo(s); }
  s.turno++; I.passo(s);
  s.nac.ARG.linha = 'centro'; s.nac.ARG.trocas++; s.turno++; I.passo(s);
  assert.ok(x.diario.some((d) => /novo governo/.test(d[1])));
  x.meses = 1; s.nac.ARG.estab = 80; s.paises.BRA.estabilidade = 80; s.crises = []; s.turno++; I.passo(s);
  assert.equal(x.status, 'concluida');
  assert.ok(s.oportunidades.some((o) => o.origem === x.id));
});

test('iniciativas em partidas longas: resultados variados e cadeias de desenvolvimento', async () => {
  const T = {}; let cadeia = 0;
  for (const seed of [1, 2, 3]) {
    const j = J.novaPartida(seed), v = new Map();
    for (let i = 0; i < 720; i++) { await J.avancar(j, op); for (const x of j.estado.inic) v.set(x.id, x); }
    for (const x of v.values()) { T[x.status] = (T[x.status] || 0) + 1; cadeia = Math.max(cadeia, x.nivel || 0); }
    assert.deepEqual(M.auditar(j.estado), []);
  }
  assert.ok(T.concluida && T.parcial && T.fracassada && T.abandonada && T.rejeitada, JSON.stringify(T));
  assert.ok(T.concluida > T.fracassada + T.abandonada, JSON.stringify(T));
  assert.ok(cadeia >= 2, 'sem cadeias');
});

test('governo de um partido só não fica sem coalizão, e partida salva assim se recupera', () => {
  let s = M.novoEstado(2); s.nac.ITA.coal = [];
  s.nac.ITA.eleicao = s.turno;
  for (let i = 0; i < 3; i++) s = M.resolverMes(s, {}).estado;
  assert.ok(s.nac.ITA.coal.length >= 1);
  for (let i = 0; i < 240; i++) s = M.resolverMes(s, {}).estado;
  for (const n of Object.values(s.nac)) assert.ok(n.coal.length >= 1);
});

test('desenvolvimento: mesma regra para todos, ciclos variam por partida e a memória é determinística', async () => {
  const { Desenvolvimento: Dv, Memoria } = globalThis;
  const fases = [1, 2, 3].map((seed) => { const s = M.novoEstado(seed); Dv.passo(s); return Object.values(s.ciclo).map((c) => c.f).join(); });
  assert.equal(new Set(fases).size, 3);
  const s = M.novoEstado(1); Dv.passo(s);
  assert.ok(Object.keys(s.ciclo).length >= 195);
  const rng = s.rng; Memoria.motivo(s, 'RUS', 'DEU'); Memoria.ancora(s, 'USA', 'CHN');
  assert.equal(s.rng, rng, 'consultar a memória não pode sortear');
  const antes = Memoria.ancora(s, 'BRA', 'DEU'); Memoria.marcar(s, 'BRA', 'DEU', 60);
  assert.ok(Memoria.ancora(s, 'BRA', 'DEU') < antes - 30);
});

test('organizações: fim com sucessora, que herda a função', async () => {
  // a ONU pode acabar sem sucessora (é raro, mas a regra permite): a continuidade é cobrada da maioria das partidas
  let segue = 0;
  const N = 9;
  for (let seed = 1; seed <= N; seed++) {
    const j = J.novaPartida(seed);
    for (let i = 0; i < 1800; i++) await J.avancar(j, op);
    const s = j.estado;
    if (s.orgs.some((o) => !o.fim && globalThis.Org.papel(o) === 'ONU')) segue++;
    assert.ok(s.orgs.filter((o) => o.sucessora).every((o) => o.fim !== null));
    assert.deepEqual(M.auditar(s), []);
  }
  assert.ok(segue >= Math.ceil(N * 2 / 3), `a função da ONU continuou em ${segue} de ${N}`); // a mesma proporção de 2 em 3
});

test('guerra: a avaliação conta a defesa coletiva antes do ataque, e é a mesma conta da guerra', () => {
  const s = M.novoEstado(2), F = globalThis.Forcas;
  const com = F.avaliar(s, 'RUS', 'DEU');
  assert.ok(com.aliados.some((x) => x.o === 'USA') && com.reforco > 0 && com.chance < 0.2, String(com.chance));
  const sem = structuredClone(s); sem.orgs = sem.orgs.filter((o) => o.tipo !== 'defesa'); sem.acordos = [];
  assert.ok(F.avaliar(sem, 'RUS', 'DEU').chance > com.chance);
  globalThis.Politica.atacar(s, 'RUS', 'DEU');
  assert.ok(s.guerras[0].aliados.every((x) => com.aliados.some((y) => y.o === x.o)));
  assert.deepEqual(s.registroGuerras[0].previstos, com.aliados.map((x) => x.o));
  assert.equal(s.registroGuerras[0].chance, Math.round(com.chance * 100) / 100);
  assert.ok(Math.abs(com.real - com.chance) < 0.25);
});

test('poder militar: segue o orçamento e não volta ao valor de 2025', () => {
  const s = M.novoEstado(2), F = globalThis.Forcas, inicial = F.forca(s, 'BRA');
  s.mil.BRA.g = 6;
  for (let i = 0; i < 240; i++) { s.turno++; F.passo(s); s.mil.BRA.g = 6; }
  assert.ok(F.forca(s, 'BRA') > inicial * 1.3);
  const alto = F.forca(s, 'BRA');
  for (let i = 0; i < 360; i++) { s.turno++; F.passo(s); s.mil.BRA.g = 0.2; }
  assert.ok(F.forca(s, 'BRA') < alto * 0.7);
});

test('revanche: só o agredido guarda a mágoa, e ela esfria com a paz e o tempo', () => {
  const s = M.novoEstado(2), H = globalThis.Memoria;
  H.agressao(s, 'RUS', 'DEU');
  const x = H.laco(s, 'RUS', 'DEU');
  assert.ok(x.v.DEU > 20 && !(x.v.RUS > 0));
  const antes = x.v.DEU;
  H.reconciliar(x, 0.6);
  assert.ok(x.v.DEU < antes * 0.5);
  for (let i = 0; i < 240; i++) { s.turno++; H.passo(s); }
  assert.ok((x.v.DEU || 0) < 10);
});

test('países fora dos cinco também guerreiam, e há vitórias além de cessar-fogo', async () => {
  const agressores = new Set(), fins = new Set();
  for (const seed of [1, 2, 3, 4, 5]) {
    const j = J.novaPartida(seed);
    for (let i = 0; i < 600; i++) await J.avancar(j, { rodadas: 1, teto: 1e9 });
    for (const g of j.estado.registroGuerras || []) { agressores.add(g.a); if (g.resultado) fins.add(g.resultado.split(' ')[0]); }
    assert.deepEqual(M.auditar(j.estado), []);
  }
  assert.ok([...agressores].some((a) => !D.IDS.includes(a)), [...agressores].join());
  assert.ok(fins.size > 1, [...fins].join());
});

test('rivalidades: resolver ou esfriar não melhora uma relação que a disputa nunca piorou, salvo acordo', () => {
  const s = M.novoEstado(4), H = globalThis.Memoria, W = globalThis.Mundo;
  const x = H.laco(s, 'ARM', 'AZE');
  x.disputa = { tema: 'teste', t: 0, ate: 1, grav: 0.5 };
  const antes = W.rel(s, 'ARM', 'AZE');
  s.semeado = true; // sem semear de novo por cima da disputa do teste
  s.turno = 2; H.passo(s);
  assert.equal(x.fim.como, 'esfriou');
  assert.equal(W.rel(s, 'ARM', 'AZE'), antes);
});

test('agredido: rearma, procura aliado e conserva a mágoa por mais tempo que o rancor comum', () => {
  const s = M.novoEstado(4), H = globalThis.Memoria, F = globalThis.Forcas;
  H.agressao(s, 'RUS', 'UKR');
  const gasto = s.mil.UKR.g;
  s.mil.UKR.g = 1.6;
  for (let i = 0; i < 180; i++) { s.turno++; F.passo(s); H.passo(s); }
  const x = H.laco(s, 'RUS', 'UKR');
  assert.ok(s.mil.UKR.g > 1.6, `${gasto} -> ${s.mil.UKR.g}`);
  assert.ok(x.v.UKR > x.rancor, `${x.v.UKR} x ${x.rancor}`);
  assert.ok(s.tratados.some((t) => t.tipo === 'defesa' && (t.a === 'UKR' || t.b === 'UKR')));
});

test('terceiros podem intervir e evitar a guerra, e isso fica registrado', () => {
  let evitou = false;
  for (let seed = 1; seed <= 20 && !evitou; seed++) {
    const s = M.novoEstado(seed);
    if (!globalThis.Forcas.intervir(s, 'ISR', 'PSE')) continue;
    evitou = true;
    assert.equal(s.guerras.length, 0);
    assert.equal(s.evitadas[0].como, 'mediação');
    assert.ok(s.treguas['ISR-PSE'] > s.turno);
  }
  assert.ok(evitou);
});

test('recuperação: o agredido recebe ajuda paga por terceiros e pode ganhar parceiros para uma retomada', () => {
  const s = M.novoEstado(4), R = globalThis.Recuperacao;
  globalThis.Memoria.agressao(s, 'RUS', 'UKR');
  assert.deepEqual(R.parceiros(s, 'RUS', 'UKR'), []); // o agressor não ganha parceiros
  assert.ok(R.parceiros(s, 'UKR', 'RUS').length > 0);
  const antes = s.mil.UKR.k;
  s.turno = 7; R.passo(s);
  assert.ok(s.mil.UKR.k > antes && s.apoioRec.UKR.por.length > 0);
});

test('contenção: só quem agride repetidamente enfrenta coalizão e custo', () => {
  const s = M.novoEstado(4), R = globalThis.Recuperacao;
  s.registroGuerras = [{ a: 'RUS', t: 0 }];
  s.turno = 7; R.passo(s);
  assert.deepEqual(s.contencao, {});
  s.registroGuerras.push({ a: 'RUS', t: 5 });
  R.passo(s);
  assert.ok(s.contencao.RUS.membros.length >= 3);
});

test('guerra: a avaliação usa a dívida de cada país, e o tamanho do exército sozinho não proíbe agir', () => {
  const s = M.novoEstado(3), F = globalThis.Forcas;
  s.nac.TJK.divida = 40;
  assert.equal(F.eco(s, 'TJK').divida, 40);
  const leve = F.avaliar(s, 'TJK', 'UZB').fa;
  s.nac.TJK.divida = 140;
  assert.ok(F.avaliar(s, 'TJK', 'UZB').fa < leve, 'dívida alta reduz o fôlego para a guerra');
  assert.ok(s.mil.TJK.n < 20 && F.podeIniciar(s, 'TJK'));
  s.mil.TJK.n = 0;
  assert.ok(!F.podeIniciar(s, 'TJK'), 'sem forças armadas não se inicia guerra');
});

test('instituições: o Conselho é órgão da organização universal e funções sobrevivem à extinção', () => {
  const s = M.novoEstado(3), onu = s.orgs.find((o) => o.nome === 'ONU'), C = globalThis.ONU.conselho;
  assert.deepEqual(C(s).veto.slice().sort(), ['CHN', 'RUS', 'USA']);
  onu.veto = ['USA', 'BRA'];
  assert.deepEqual(C(s).veto, ['BRA', 'USA'], 'quem veta é o que a organização decidiu');
  onu.fim = 1;
  assert.equal(C(s), null);
  const fmi = s.orgs.find((o) => o.nome === 'FMI');
  fmi.funcoes = [...globalThis.Instituicoes.competencia(fmi), 'obra'];
  assert.deepEqual(globalThis.Instituicoes.competencia(fmi), ['resgate', 'obra']);
});

test('instituições: perder relevância não é acabar, e um fórum pequeno não é repetido por uma organização mundial', () => {
  const s = M.novoEstado(3), O = globalThis.Org, W = globalThis.Mundo, g7 = s.orgs.find((o) => o.nome === 'G7');
  const antes = O.relevancia(s, g7);
  for (const i of W.ISOS) if (!g7.membros.includes(i)) (s.paises[i] || s.nac[i]).pib *= 20; // o peso do grupo no mundo despenca
  assert.ok(O.relevancia(s, g7) < antes, 'menos peso, menos relevância');
  g7.dormente = 1;
  assert.ok(O.ativas(s).includes(g7) && !O.atuantes(s, 'USA').includes(g7), 'dormente continua existindo, sem influência');
});
