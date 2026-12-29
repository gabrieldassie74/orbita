// Referência de salvamento e carregamento: roda a tela (tela/app.js, sem alterá-la) com página,
// armazenamento e banco de mentira. Os casos marcados "todo" são defeitos conhecidos e ainda não corrigidos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { RAIZ, scripts } from './carga.mjs';

const CHAVE = 'cinco-potencias';
const codigo = scripts().map((f) => [f, new vm.Script(readFileSync(new URL(f, RAIZ), 'utf8'), { filename: f })]);
const espera = () => new Promise((r) => setTimeout(r, 30));

// relogio: valores devolvidos por Date.now; falharNaEscrita: a partir de qual escrita o banco cai
async function abrir({ local = new Map(), nuvem = new Map(), relogio = { agora: 1000 }, falharNaEscrita = Infinity } = {}) {
  const ouvintes = {}, elementos = {}, escritas = [], gravacoesLocais = [];
  const elemento = () => ({ innerHTML: '', textContent: '', value: '', dataset: {}, scrollLeft: 0, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null });
  const banco = { collection: () => ({ doc: (nome) => ({
    async set(v) { if (escritas.length + 1 >= falharNaEscrita) throw new Error('interrompido'); escritas.push(nome); nuvem.set(nome, JSON.parse(JSON.stringify(v))); },
    async get() { return { exists: nuvem.has(nome), data: () => nuvem.get(nome) }; }
  }) }) };
  const contexto = vm.createContext({
    console, setTimeout, clearTimeout, AbortController, scrollTo() {},
    document: { getElementById: (id) => (elementos[id] ||= elemento()), addEventListener: (t, f) => (ouvintes[t] = f), body: elemento(), querySelectorAll: () => [], querySelector: () => null },
    localStorage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => { gravacoesLocais.push(v.length); local.set(k, v); } }
  });
  contexto.window = contexto;
  contexto.claude = { use: async (n) => (n === 'db' ? banco : n === 'user' ? { id: async () => 'u' } : null) };
  contexto.__relogio = relogio;
  vm.runInContext('Date.now = () => __relogio.agora;', contexto);
  for (const [, s] of codigo) s.runInContext(contexto);
  await espera();
  const clicar = async (botao) => { await ouvintes.click({ target: { closest: (sel) => (sel === 'button' ? botao : null) } }); await espera(); };
  return {
    local, nuvem, escritas, gravacoesLocais, relogio,
    avancar: () => clicar({ id: 'avancar', dataset: {} }),
    escolher: (id, value) => ouvintes.change({ target: { id, value: String(value) } }),
    salvo: () => JSON.parse(local.get(CHAVE))
  };
}
const daNuvem = (nuvem) => { const { versao, partes } = nuvem.get('indice'); let t = ''; for (let i = 0; i < partes; i++) t += nuvem.get(`p${versao}-${i}`).t; return t; };

test('um mês avançado é salvo no aparelho e na conta com o mesmo conteúdo', async () => {
  const a = await abrir(); await a.avancar();
  assert.deepEqual(Object.keys(a.salvo()), ['jogo', 'cfg', 'quando']);
  assert.equal(a.salvo().jogo.estado.turno, 1);
  assert.deepEqual(JSON.parse(daNuvem(a.nuvem)), a.salvo());
  assert.equal(a.nuvem.get('indice').partes, Math.ceil(daNuvem(a.nuvem).length / 60000));
});

test('ao abrir, a partida do aparelho volta igual', async () => {
  const a = await abrir(); await a.avancar(); a.relogio.agora = 2000; await a.avancar();
  const b = await abrir({ local: a.local }); b.relogio.agora = 3000; await b.avancar();
  assert.equal(b.salvo().jogo.estado.turno, 3);
});

test('ao abrir, a cópia da conta vence se for mais nova', async () => {
  const antiga = await abrir(); await antiga.avancar();
  const nova = await abrir({ relogio: { agora: 5000 } }); await nova.avancar(); await nova.avancar();
  const b = await abrir({ local: antiga.local, nuvem: nova.nuvem, relogio: { agora: 9000 } }); await b.avancar();
  assert.equal(b.salvo().jogo.estado.turno, 3);
});

test('salvamento local ilegível: começa partida nova e o substitui', async () => {
  const a = await abrir({ local: new Map([[CHAVE, '{"jogo":']]) }); await a.avancar();
  assert.equal(a.salvo().jogo.estado.turno, 1);
});

test('sem IA, um avanço de 12 meses só é salvo no fim', async () => {
  const a = await abrir(); await a.avancar();
  a.escolher('periodo', 12); a.escolher('sens', 'nenhuma'); // sem parada antecipada por fato grave
  const antes = a.gravacoesLocais.length; a.relogio.agora = 2001; await a.avancar();
  assert.equal(a.gravacoesLocais.length - antes, 1); // uma única gravação, no fim; nada no meio
  assert.equal(a.salvo().jogo.estado.turno, 13);
});

// Defeitos conhecidos: descrevem o comportamento correto e hoje falham sem derrubar a suíte.
test('gravações seguidas usam conjuntos alternados na conta', { todo: 'o conjunto depende da paridade do relógio' }, async () => {
  const a = await abrir(); await a.avancar(); const primeiro = a.nuvem.get('indice').versao;
  a.relogio.agora = 1002; await a.avancar();
  assert.notEqual(a.nuvem.get('indice').versao, primeiro);
});

test('gravação interrompida na conta preserva a última cópia completa', { todo: 'sobrescreve o conjunto que o índice aponta' }, async () => {
  const a = await abrir(); await a.avancar();
  const completa = daNuvem(a.nuvem), partes = a.nuvem.get('indice').partes;
  const b = await abrir({ local: new Map(a.local), nuvem: a.nuvem, relogio: { agora: 1002 }, falharNaEscrita: 2 }); await b.avancar();
  assert.ok(partes >= 2, 'o caso precisa de pelo menos duas partes');
  assert.equal(daNuvem(a.nuvem), completa);
});
