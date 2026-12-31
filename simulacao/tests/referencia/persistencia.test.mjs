// Referência de salvamento e carregamento: roda a tela (tela/app.js, sem alterá-la) com página,
// armazenamento e banco de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { RAIZ, scripts } from './carga.mjs';

const CHAVE = 'cinco-potencias';
const codigo = scripts().map((f) => [f, new vm.Script(readFileSync(new URL(f, RAIZ), 'utf8'), { filename: f })]);
const espera = () => new Promise((r) => setTimeout(r, 30));

// relogio: valores devolvidos por Date.now; falharNaEscrita: a partir de qual escrita o banco cai
async function abrir({ local = new Map(), nuvem = new Map(), relogio = { agora: 1000 }, falharNaEscrita = Infinity, falharNaLeitura = null, adulterar = null, segurar = null, semBanco = false } = {}) {
  const ouvintes = {}, elementos = {}, escritas = [], gravacoesLocais = [];
  const elemento = () => ({ innerHTML: '', textContent: '', value: '', dataset: {}, scrollLeft: 0, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null });
  const banco = { collection: () => ({ doc: (nome) => ({
    async set(v) { await segurar?.('set', nome); if (escritas.length + 1 >= falharNaEscrita) throw new Error('interrompido'); escritas.push(nome); nuvem.set(nome, JSON.parse(JSON.stringify(adulterar ? adulterar(nome, v) : v))); },
    async get() { await segurar?.('get', nome); if (falharNaLeitura?.(nome)) throw new Error('rede'); return { exists: nuvem.has(nome), data: () => nuvem.get(nome) }; }
  }) }) };
  const contexto = vm.createContext({
    console, clearTimeout, setTimeout: (f, ms) => setTimeout(f, ms >= 15000 ? 60 : ms >= 1000 ? 5 : ms), // o aviso de demora não espera 15 s no teste
    AbortController, scrollTo() {},
    document: { getElementById: (id) => (elementos[id] ||= elemento()), addEventListener: (t, f) => (ouvintes[t] = f), body: elemento(), querySelectorAll: () => [], querySelector: () => null },
    localStorage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => { gravacoesLocais.push(v.length); local.set(k, v); } }
  });
  contexto.window = contexto;
  contexto.claude = { use: async (n) => (n === 'db' ? (semBanco ? null : banco) : n === 'user' ? { id: async () => 'u' } : null) };
  contexto.__relogio = relogio;
  vm.runInContext('Date.now = () => __relogio.agora;', contexto);
  for (const [, s] of codigo) s.runInContext(contexto);
  await espera();
  const clicar = async (botao) => { await ouvintes.click({ target: { closest: (sel) => (sel === 'button' ? botao : null) } }); await espera(); };
  return {
    local, nuvem, escritas, gravacoesLocais, relogio,
    status: () => elementos.status?.textContent || '',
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

// ---------- integridade da cópia na conta ----------
const clonar = (m) => new Map([...m].map(([k, v]) => [k, structuredClone(v)]));
// Abre sem cópia no aparelho, para que só a conta decida o que é carregado; avança um mês e devolve o turno.
async function turnoRecuperado(nuvem) { const a = await abrir({ nuvem: clonar(nuvem), relogio: { agora: 90000 } }); await a.avancar(); return a.salvo().jogo.estado.turno - 1; }
// Cada avanço de um mês grava duas vezes na conta. Para ter cópias de turnos diferentes (anterior: 1,
// atual: 2), a segunda gravação do segundo mês é interrompida.
async function duasCopias() {
  const a = await abrir(); await a.avancar();
  const b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 1002 }, falharNaEscrita: a.nuvem.get('indice').partes + 2 }); await b.avancar();
  assert.deepEqual([turnoDe(a.nuvem, a.nuvem.get('indice')), turnoDe(a.nuvem, a.nuvem.get('indice').anterior)], [2, 1]);
  return a;
}
const textoDe = (nuvem, { versao, partes }) => Array.from({ length: partes }, (_, i) => nuvem.get(`p${versao}-${i}`).t).join('');
const turnoDe = (nuvem, meta) => JSON.parse(textoDe(nuvem, meta)).jogo.estado.turno;
const parte = (nuvem, i = 0) => `p${nuvem.get('indice').versao}-${i}`;

test('gravações seguidas alternam os conjuntos, mesmo com o relógio parado ou de mesma paridade', async () => {
  const indices = [], a = await abrir({ adulterar: (nome, v) => { if (nome === 'indice') indices.push(structuredClone(v)); return v; } });
  for (const agora of [1000, 1000, 1002, 1005]) { a.relogio.agora = agora; await a.avancar(); }
  assert.ok(indices.length >= 4);
  indices.forEach((ind, i) => {
    assert.equal(ind.versao, i % 2, `gravação ${i + 1}`);
    if (i) assert.equal(ind.anterior.soma, indices[i - 1].soma, `a anterior da gravação ${i + 1}`);
  });
  assert.equal(a.nuvem.get('indice').tamanho, daNuvem(a.nuvem).length);
});

test('interrupção em qualquer ponto da gravação preserva a última cópia completa', async () => {
  const base = await duasCopias();
  const partes = base.nuvem.get('indice').partes;
  assert.ok(partes >= 2, 'o caso precisa de pelo menos duas partes');
  const completa = daNuvem(base.nuvem);
  for (let k = 1; k <= 2 * partes + 3; k++) { // cada parte e o índice, nas duas gravações do mês
    const nuvem = clonar(base.nuvem);
    const b = await abrir({ local: new Map(base.local), nuvem, relogio: { agora: 1004 }, falharNaEscrita: k }); await b.avancar();
    const concluiu = nuvem.get('indice').quando === 1004;
    if (!concluiu) {
      assert.equal(daNuvem(nuvem), completa, `falha na escrita ${k}`);
      assert.match(b.status(), /só neste aparelho/);
    }
    assert.equal(await turnoRecuperado(nuvem), concluiu ? 3 : 2, `recuperação, escrita ${k}`);
  }
});

test('duas interrupções seguidas continuam preservando a cópia boa', async () => {
  const a = await duasCopias(), completa = daNuvem(a.nuvem);
  const b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 1004 }, falharNaEscrita: 2 });
  await b.avancar(); b.relogio.agora = 1006; await b.avancar();
  assert.equal(daNuvem(a.nuvem), completa);
  assert.equal(await turnoRecuperado(a.nuvem), 2);
});

const estragos = {
  'um caractere trocado, mesmo tamanho': (n) => { const k = parte(n), t = n.get(k).t, i = t.indexOf('"semente":2027') + 10; n.set(k, { t: t.slice(0, i) + '3' + t.slice(i + 1) }); },
  'parte cortada': (n) => n.set(parte(n, 1), { t: n.get(parte(n, 1)).t.slice(0, -5) }),
  'parte ausente': (n) => n.delete(parte(n, 1)),
  'parte sem texto': (n) => n.set(parte(n), {}),
  'texto ilegível': (n) => n.set(parte(n), { t: 'x'.repeat(n.get(parte(n)).t.length) })
};
for (const [caso, estragar] of Object.entries(estragos)) test(`cópia atual estragada (${caso}): volta a anterior e não a sobrescreve`, async () => {
  const a = await duasCopias(), nuvem = a.nuvem, anterior = nuvem.get('indice').anterior;
  estragar(nuvem);
  assert.equal(await turnoRecuperado(nuvem), 1);
  // a próxima gravação vai para o conjunto estragado; mesmo interrompida, a anterior continua intacta
  const texto = textoDe(nuvem, anterior);
  const b = await abrir({ nuvem, relogio: { agora: 2000 }, falharNaEscrita: 2 }); await b.avancar();
  assert.equal(textoDe(nuvem, anterior), texto);
  // Em geral volta o turno 1. Se a parte regravada for justamente a estragada, a cópia atual volta a
  // conferir com a soma (mesmo turno 2) e é aceita.
  assert.ok([1, 2].includes(await turnoRecuperado(nuvem)));
  const c = await abrir({ nuvem, relogio: { agora: 3000 }, falharNaEscrita: nuvem.get('indice').partes + 3 }); await c.avancar(); // a primeira gravação completa (pode ter uma parte a mais); a segunda não
  const novo = nuvem.get('indice');
  assert.equal(novo.quando, 3000);
  assert.equal(novo.anterior.versao, 1 - novo.versao);
});

test('índice gravado mas sem confirmação: a gravação seguinte interrompida ainda é recuperável', async () => {
  const a = await duasCopias();
  let n = 0;
  const b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 1004 }, adulterar: (nome, v) => { if (nome === 'indice' && !n++) { a.nuvem.set(nome, structuredClone(v)); throw new Error('sem confirmação'); } return v; } });
  await b.avancar();
  const c = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 1006 } });
  await c.avancar();
  assert.equal(await turnoRecuperado(a.nuvem), 4);
});

test('cópia que não confere na releitura não é publicada no índice', async () => {
  const a = await duasCopias(), indice = structuredClone(a.nuvem.get('indice'));
  const b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 1004 }, adulterar: (nome, v) => (nome.endsWith('-1') ? { t: v.t.slice(1) } : v) });
  await b.avancar();
  assert.deepEqual(a.nuvem.get('indice'), indice);
  assert.match(b.status(), /só neste aparelho/);
});

test('falha de rede ao abrir: nada é gravado na conta', async () => {
  const a = await duasCopias();
  for (const onde of [(n) => n === 'indice', (n) => n.startsWith('p')]) {
    const b = await abrir({ nuvem: a.nuvem, relogio: { agora: 5000 }, falharNaLeitura: onde }); await b.avancar();
    assert.deepEqual(b.escritas, []);
  }
});

test('as duas cópias estragadas: segue a partida do aparelho', async () => {
  const a = await duasCopias();
  a.nuvem.delete('p0-0'); a.nuvem.delete('p1-0');
  const b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 5000 } }); await b.avancar();
  assert.equal(b.salvo().jogo.estado.turno, 3);
  assert.equal(await turnoRecuperado(a.nuvem), 3);
});

// ---------- partidas gravadas no formato anterior (índice sem tamanho nem soma) ----------
async function formatoAntigo() {
  const a = await abrir(); await a.avancar();
  const { versao, partes, quando } = a.nuvem.get('indice');
  a.nuvem.set('indice', { versao, partes, quando });
  return a;
}

test('partida no formato anterior abre pela conta', async () => {
  const a = await formatoAntigo();
  assert.equal(await turnoRecuperado(a.nuvem), 1);
});

test('primeira gravação sobre o formato anterior não toca a cópia antiga, mesmo interrompida', async () => {
  const a = await formatoAntigo(), antiga = daNuvem(a.nuvem);
  const b = await abrir({ nuvem: a.nuvem, relogio: { agora: 2000 }, falharNaEscrita: 2 }); await b.avancar();
  assert.equal(daNuvem(a.nuvem), antiga);
  const c = await abrir({ nuvem: a.nuvem, relogio: { agora: 3000 }, falharNaEscrita: a.nuvem.get('indice').partes + 2 }); await c.avancar(); // só a primeira gravação
  assert.equal(a.nuvem.get('indice').anterior.tamanho, antiga.length);
  a.nuvem.delete(parte(a.nuvem));
  assert.equal(await turnoRecuperado(a.nuvem), 1);
});

// ---------- conferência em segundo plano ----------
// Segura as operações da conta até liberar() ser chamado.
function trava(filtro = () => true) {
  let liberar; const porta = new Promise((r) => (liberar = r));
  return { segurar: (tipo, nome) => (filtro(tipo, nome) ? porta : null), liberar };
}
const assentar = async () => { for (let i = 0; i < 20; i++) await espera(); };
const textoReserva = (nuvem, nome) => Array.from({ length: nuvem.get(nome).partes }, (_, i) => nuvem.get(`${nome}-${i}`).t).join('');
const reservas = (nuvem) => [...nuvem.keys()].filter((k) => /^reserva-(sessao-)?\d+$/.test(k));

test('avanço durante a conferência: nada se perde e a gravação espera a conferência', async () => {
  const a = await duasCopias();
  const t = trava((tipo, nome) => tipo === 'get' && nome === 'indice');
  const b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 5000 }, segurar: t.segurar });
  await b.avancar(); b.relogio.agora = 5002; await b.avancar();
  assert.equal(b.salvo().jogo.estado.turno, 4); // no aparelho na hora
  assert.ok(b.salvo().aguardando > 0);
  assert.deepEqual(b.escritas, []); // nada na conta antes de conferir
  t.liberar(); await assentar();
  const ind = a.nuvem.get('indice');
  assert.equal(turnoDe(a.nuvem, ind), 4);
  assert.equal(JSON.parse(daNuvem(a.nuvem)).aguardando, undefined);
  assert.equal(b.salvo().aguardando, undefined);
  assert.equal(b.escritas.filter((n) => n === 'indice').length, 1); // os dois avanços viraram uma gravação
  assert.deepEqual(reservas(a.nuvem), []);
});

test('avanço antes de a conta conectar é gravado depois', async () => {
  let liberar; const porta = new Promise((r) => (liberar = r));
  const nuvem = new Map(), a = await abrir({ nuvem, segurar: () => porta });
  await a.avancar();
  assert.equal(nuvem.size, 0);
  liberar(); await assentar();
  assert.equal(turnoDe(nuvem, nuvem.get('indice')), 1);
});

test('conta mais nova e avanço durante a conferência: o jogo fica e a versão da conta é reservada', async () => {
  const antiga = await abrir(); await antiga.avancar();
  const outro = await abrir({ relogio: { agora: 5000 } }); await outro.avancar(); await outro.avancar();
  const daConta = daNuvem(outro.nuvem), t = trava((tipo, nome) => nome === 'indice' && tipo === 'get');
  const b = await abrir({ local: antiga.local, nuvem: outro.nuvem, relogio: { agora: 9000 }, segurar: t.segurar });
  await b.avancar(); t.liberar(); await assentar();
  assert.equal(b.salvo().jogo.estado.turno, 2);
  assert.deepEqual(reservas(outro.nuvem), ['reserva-5000']);
  assert.equal(textoReserva(outro.nuvem, 'reserva-5000'), daConta);
  for (const agora of [9100, 9200, 9300]) { b.relogio.agora = agora; await b.avancar(); } // gravações seguintes não a tocam
  assert.equal(textoReserva(outro.nuvem, 'reserva-5000'), daConta);
});

test('aparelho sem partida e avanço durante a conferência: vale a da conta, o avanço fica na reserva', async () => {
  const outro = await abrir({ relogio: { agora: 5000 } }); await outro.avancar(); await outro.avancar(); await outro.avancar();
  const daConta = daNuvem(outro.nuvem), t = trava((tipo, nome) => nome === 'indice' && tipo === 'get');
  const b = await abrir({ nuvem: outro.nuvem, relogio: { agora: 9000 }, segurar: t.segurar });
  await b.avancar(); t.liberar(); await assentar();
  assert.equal(b.salvo().jogo.estado.turno, 3);
  assert.equal(JSON.parse(textoReserva(outro.nuvem, 'reserva-sessao-5000')).jogo.estado.turno, 1);
  assert.equal(daNuvem(outro.nuvem), daConta);
});

test('fechar antes de a conferência terminar não faz a partida vazia vencer a da conta', async () => {
  const outro = await abrir({ relogio: { agora: 5000 } }); await outro.avancar(); await outro.avancar();
  const t = trava(), b = await abrir({ nuvem: outro.nuvem, relogio: { agora: 9000 }, segurar: t.segurar });
  await b.avancar(); // "fecha" aqui: a conta nunca responde
  const c = await abrir({ local: b.local, nuvem: outro.nuvem, relogio: { agora: 9500 } });
  await assentar();
  assert.equal(c.salvo().jogo.estado.turno, 2);
  assert.equal(JSON.parse(textoReserva(outro.nuvem, 'reserva-sessao-5000')).jogo.estado.turno, 1);
});

test('fechar antes da conferência, com partida no aparelho: os avanços voltam e vão para a conta', async () => {
  const a = await duasCopias();
  const t = trava(), b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 5000 }, segurar: t.segurar });
  await b.avancar();
  const c = await abrir({ local: b.local, nuvem: a.nuvem, relogio: { agora: 6000 } }); await assentar(); await c.avancar(); await assentar();
  assert.equal(c.salvo().jogo.estado.turno, 4);
  assert.equal(turnoDe(a.nuvem, a.nuvem.get('indice')), 4);
});

test('falha durante a conferência: nada é gravado e a gravação seguinte confere de novo', async () => {
  const a = await duasCopias(), antes = daNuvem(a.nuvem);
  let caida = true;
  const b = await abrir({ local: a.local, nuvem: a.nuvem, relogio: { agora: 5000 }, falharNaLeitura: (n) => caida && n.startsWith('p') });
  await b.avancar();
  assert.deepEqual(b.escritas, []);
  assert.equal(daNuvem(a.nuvem), antes);
  assert.match(b.status(), /só neste aparelho/);
  caida = false; b.relogio.agora = 5002; await b.avancar(); await assentar();
  assert.equal(turnoDe(a.nuvem, a.nuvem.get('indice')), 4);
});

test('falha ao reservar: a cópia da conta não é substituída', async () => {
  const antiga = await abrir(); await antiga.avancar();
  const outro = await abrir({ relogio: { agora: 5000 } }); await outro.avancar();
  const daConta = daNuvem(outro.nuvem), t = trava((tipo, nome) => nome === 'indice' && tipo === 'get');
  const b = await abrir({ local: antiga.local, nuvem: outro.nuvem, relogio: { agora: 9000 }, segurar: t.segurar, falharNaEscrita: 1 });
  await b.avancar(); t.liberar(); await assentar();
  assert.equal(daNuvem(outro.nuvem), daConta);
  assert.equal(b.salvo().jogo.estado.turno, 2);
  assert.match(b.status(), /só neste aparelho/);
});

test('banco indisponível: o aparelho guarda tudo e a tela avisa', async () => {
  const a = await abrir({ semBanco: true }); assert.match(a.status(), /só neste aparelho/);
  await a.avancar(); a.relogio.agora = 2000; await a.avancar();
  assert.equal(a.salvo().jogo.estado.turno, 2);
  assert.match(a.status(), /só neste aparelho/); // continua avisando depois dos avanços
  assert.deepEqual(a.escritas, []);
});

test('conta que não responde: avisa, guarda no aparelho e não grava por cima', async () => {
  const t = trava(), a = await abrir({ segurar: t.segurar });
  await a.avancar(); await new Promise((r) => setTimeout(r, 150));
  assert.match(a.status(), /só neste aparelho/);
  assert.equal(a.salvo().jogo.estado.turno, 1);
  a.relogio.agora = 2000; await a.avancar();
  assert.match(a.status(), /só neste aparelho/);
  assert.deepEqual(a.escritas, []);
  t.liberar(); await assentar();
  assert.equal(a.status(), '');
  assert.equal(turnoDe(a.nuvem, a.nuvem.get('indice')), 2);
});

test('muitas gravações com a conta lenta: uma de cada vez, em ordem, e a última é a que fica', async () => {
  let abertas = 0, maximo = 0;
  const indices = [], a = await abrir({
    segurar: async (tipo) => { if (tipo === 'set') { maximo = Math.max(maximo, ++abertas); await new Promise((r) => setTimeout(r, 5)); abertas--; } },
    adulterar: (nome, v) => { if (nome === 'indice') indices.push(v.quando); return v; }
  });
  for (let i = 1; i <= 6; i++) { a.relogio.agora = 1000 + i; await a.avancar(); }
  await assentar(); await assentar();
  assert.equal(maximo, 1);
  assert.deepEqual(indices, [...indices].sort((x, y) => x - y));
  assert.equal(turnoDe(a.nuvem, a.nuvem.get('indice')), 6);
});

// ---------- uma repetição para indisponibilidade passageira ----------
const erro = (code) => Object.assign(new Error(code), { code });
// Faz falhar as primeiras `vezes` operações que casarem; conta quantas vezes cada uma foi tentada.
const preparar = async (a) => { a.escolher('periodo', 12); a.escolher('sens', 'nenhuma'); await assentar(); };
const umaGravacao = async (a) => { a.relogio.agora += 100; await a.avancar(); await assentar(); };
function instavel(casa, vezes, code = 'unavailable') {
  const tentativas = {};
  let armado = false;
  return { tentativas, armar: () => { armado = true; for (const k in tentativas) delete tentativas[k]; }, segurar: (tipo, nome) => { nome = nome.replace(/^p\d-/, 'p-'); const k = tipo + ' ' + nome; tentativas[k] = (tentativas[k] || 0) + 1; if (armado && vezes && casa(tipo, nome)) { vezes--; throw erro(code); } } };
}
for (const [caso, casa, op] of [
  ['na gravação de uma parte', (t, n) => t === 'set' && n === 'p-1', 'set p-1'],
  ['na releitura de conferência', (t, n) => t === 'get' && n === 'p-1', 'get p-1'],
  ['na gravação do índice', (t, n) => t === 'set' && n === 'indice', 'set indice'],
  ['na conferência da abertura', (t, n) => t === 'get' && n === 'indice', 'get indice']
]) test('indisponibilidade passageira ' + caso + ': a segunda tentativa funciona', async () => {
  const f = instavel(casa, 1);
  if (op === 'get indice') f.armar();
  const a = await abrir({ segurar: f.segurar });
  if (op !== 'get indice') { await preparar(a); f.armar(); await umaGravacao(a); assert.equal(turnoDe(a.nuvem, a.nuvem.get('indice')), 12); } else await assentar();
  assert.equal(f.tentativas[op], 2);
  assert.equal(a.status(), '');
});

for (const code of ['invalid_argument', 'quota_exceeded', 'resource_exhausted', 'revoked', undefined])
  test(`erro ${code || 'sem código'}: não há repetição`, async () => {
    const f = instavel((t, n) => t === 'set' && n === 'p-0', 9, code || ''), a = await abrir({ segurar: f.segurar });
    await preparar(a); const antes = JSON.stringify([...a.nuvem.get('indice') ? [a.nuvem.get('indice')] : []]);
    f.armar(); await umaGravacao(a);
    assert.equal(f.tentativas['set p-0'], 1);
    assert.equal(JSON.stringify([...a.nuvem.get('indice') ? [a.nuvem.get('indice')] : []]), antes);
    assert.match(a.status(), /a cópia na conta falhou/);
  });

test('cópia que não confere (erro de integridade): não há repetição', async () => {
  let estragar = false;
  const f = instavel(() => false, 0), a = await abrir({ segurar: f.segurar, adulterar: (n, v) => (estragar && /^p\d-0$/.test(n) ? { t: v.t.slice(1) } : v) });
  await preparar(a); estragar = true; f.armar(); await umaGravacao(a);
  assert.deepEqual(Object.entries(f.tentativas).filter(([k]) => k === 'set p-0' || k === 'get p-0').map(([, v]) => v), [1, 1]);
  assert.equal(f.tentativas['set indice'], undefined);
  assert.match(a.status(), /a cópia na conta falhou/);
});

for (const [caso, falhaEm] of [
  ['a mesma operação falha duas vezes', (parte, vez) => parte === 1],
  ['duas operações diferentes da mesma gravação falham', (parte, vez) => (parte === 1 && vez === 1) || parte === 2]
]) test(caso + ': uma repetição só, a cópia anterior fica e a tela avisa', async () => {
  let armado = false, falhas = 0, tentadas = 0;
  const vez = {};
  const a = await abrir({ segurar: (t, n) => {
    const m = armado && t === 'set' && n.match(/^p\d-(\d)$/);
    if (!m) return;
    tentadas++; vez[n] = (vez[n] || 0) + 1;
    if (falhaEm(Number(m[1]), vez[n])) { falhas++; throw erro('unavailable'); }
  } });
  await preparar(a);
  const antes = daNuvem(a.nuvem), indice = JSON.stringify(a.nuvem.get('indice'));
  armado = true; await umaGravacao(a);
  assert.equal(falhas, 2);
  assert.ok(tentadas <= 4); // não há terceira tentativa nem parte depois da falha definitiva
  assert.equal(JSON.stringify(a.nuvem.get('indice')), indice);
  assert.equal(daNuvem(a.nuvem), antes);
  assert.match(a.status(), /a cópia na conta falhou/);
  assert.equal(a.salvo().jogo.estado.turno, 12);
});

test('cada gravação tem a sua repetição', async () => {
  let falhas = 0, armada = true;
  const a = await abrir({ segurar: (t, nome) => { if (t === 'set' && nome === 'indice' && armada) { armada = false; falhas++; throw erro('unavailable'); } } });
  await a.avancar(); await assentar();
  armada = true; a.relogio.agora = 2000; await a.avancar(); await assentar();
  assert.equal(falhas, 2);
  assert.equal(turnoDe(a.nuvem, a.nuvem.get('indice')), 2);
  assert.equal(a.status(), '');
});

test('repetição com outras gravações na fila: uma de cada vez, em ordem, sem voltar atrás', async () => {
  let abertas = 0, maximo = 0, falhou = false;
  const indices = [], a = await abrir({
    segurar: async (t, nome) => {
      if (t !== 'set') return;
      maximo = Math.max(maximo, ++abertas); await new Promise((r) => setTimeout(r, 5)); abertas--;
      if (nome === 'p0-0' && !falhou) { falhou = true; throw erro('unavailable'); }
    },
    adulterar: (nome, v) => { if (nome === 'indice') indices.push(v.quando); return v; }
  });
  for (let i = 1; i <= 4; i++) { a.relogio.agora = 1000 + i; await a.avancar(); }
  await assentar(); await assentar();
  assert.equal(maximo, 1);
  assert.deepEqual(indices, [...indices].sort((x, y) => x - y));
  assert.equal(turnoDe(a.nuvem, a.nuvem.get('indice')), 4);
});

test('conta e aparelho falham: o aviso não diz que a partida foi salva', async () => {
  const local = new Map(); local.set = () => { throw new Error('cheio'); };
  const a = await abrir({ local, segurar: (t) => { if (t === 'set') throw erro('unavailable'); } });
  await a.avancar(); await assentar();
  assert.match(a.status(), /não salva/);
});
