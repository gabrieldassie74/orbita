// Testes de referência: registram o comportamento atual. Uma falha aqui significa que o resultado mudou.
//   node --test simulacao/tests/referencia/*.test.mjs
//   REFERENCIA=completa node --test simulacao/tests/referencia/referencia.test.mjs   (até 500 anos)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregar, diferenca, resumo, OPCOES } from './carga.mjs';
import { SEMENTES, automatico, comIA } from './cenarios.mjs';

const ref = JSON.parse(readFileSync(new URL('esperado.json', import.meta.url), 'utf8'));
const { Jogo: J, Motor: M } = carregar();
const ATE = process.env.REFERENCIA === 'completa' ? 500 : 50;
const rodar = async (semente, meses, j = J.novaPartida(semente)) => { for (let i = 0; i < meses; i++) await J.avancar(j, OPCOES); return j; };

for (const s of SEMENTES) {
  test(`modo automático, semente ${s}, até ${ATE} anos`, async () => {
    const r = await automatico(s, ATE);
    for (const [anos, v] of Object.entries(r)) assert.deepEqual(v, ref.automatico[s][anos], `semente ${s} mudou no ano ${anos}`);
  });
  test(`modo híbrido com IA simulada, semente ${s}, 20 anos`, async () => assert.deepEqual(await comIA(s, true, 240), ref.hibrido[s]));
  test(`modo de IA mensal simulada, semente ${s}, 10 anos`, async () => assert.deepEqual(await comIA(s, false, 120), ref.ia_mensal[s]));
}

test('ordem dos motores dentro do mês', async () => {
  const G = globalThis, chamadas = [], originais = [];
  const alvos = 'Desenvolvimento.passo Memoria.passo Mundo.passoNacoes Mundo.passoProjetos Mundo.passoNuclear Mundo.passoInfluencia Forcas.passo Recuperacao.passo Forcas.decidir Sociedade.passo Org.passo Inic.passo Reconhecimento.passo Comercio.passo Cosmos.passo'.split(' ');
  for (const nome of alvos) { const [m, f] = nome.split('.'), o = G[m], antes = o[f]; originais.push([o, f, antes]); o[f] = function (...a) { chamadas.push(nome); return antes.apply(this, a); }; }
  try { await rodar(1, 1); } finally { for (const [o, f, antes] of originais) o[f] = antes; }
  assert.deepEqual(chamadas, alvos);
});

test('salvar, carregar e continuar é igual a seguir direto', async () => {
  const a = await rodar(5, 120), b = JSON.parse(JSON.stringify(a));
  M.migrar(b.estado);
  for (let i = 0; i < 120; i++) {
    await J.avancar(a, OPCOES); await J.avancar(b, OPCOES);
    if (i % 12 === 11) assert.equal(diferenca(JSON.parse(JSON.stringify(a.estado)), JSON.parse(JSON.stringify(b.estado))), null, `divergiu no mês ${a.estado.turno}`);
  }
});

test('resolver o mês não altera o estado anterior', async () => {
  const j = await rodar(5, 120);
  for (let i = 0; i < 36; i++) { const s = j.estado, antes = resumo(s); await J.avancar(j, OPCOES); assert.equal(resumo(s), antes, `alterou o mês ${s.turno}`); }
});

test('migrar um estado atual não muda nada', async () => {
  const s = (await rodar(5, 240)).estado, antes = resumo(s);
  M.migrar(s); M.migrar(s);
  assert.equal(resumo(s), antes);
});

test('refazer do zero só vale nos primeiros 50 anos', async () => {
  const j = await rodar(4, 600);
  assert.equal(diferenca(JSON.parse(JSON.stringify(J.refazer(j))), JSON.parse(JSON.stringify(j.estado))), null);
  await rodar(4, 1, j);
  assert.deepEqual([j.semRefazer, j.log.length], [true, 0]);
});

test('integridade das relações entre entidades ao longo de 100 anos', async () => {
  const j = J.novaPartida(2);
  for (let a = 10; a <= 100; a += 10) {
    await rodar(2, 120, j);
    const s = j.estado, ativas = s.orgs.filter((o) => !o.fim), ids = new Set(s.orgs.map((o) => o.id));
    assert.deepEqual(M.auditar(s), [], `auditar, ano ${a}`);
    assert.equal(ids.size, s.orgs.length, `organização repetida, ano ${a}`);
    for (const o of ativas) assert.ok([...o.suspensos, ...o.veto, ...(o.lider ? [o.lider] : [])].every((i) => o.membros.includes(i)), `${o.nome}: referência fora dos membros, ano ${a}`);
    assert.ok(s.procs.filter((p) => ['negociacao', 'em_execucao'].includes(p.status)).every((p) => ativas.some((o) => o.id === p.org)), `processo sem organização, ano ${a}`);
    assert.equal(new Set(s.guerras.map((g) => [g.a, g.b].sort().join())).size, s.guerras.length, `guerra repetida, ano ${a}`);
  }
});
