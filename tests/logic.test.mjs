import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, nextDue, parse } from '../js/dates.js';
import { mergeData, sanitize, store } from '../js/store.js';
import { encrypt, decrypt } from '../js/sync.js';

test('datas atravessam mês e ano', () => {
  assert.equal(addDays('2030-12-31', 1), '2031-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(addMonths('2030-01-31', 1), '2030-02-28');
  assert.equal(parse('2030-05-10').getDate(), 10);
});

test('repetição mensal mantém o dia âncora e pula o passado', () => {
  assert.equal(nextDue('2030-02-28', 'monthly', '2030-02-28', 31), '2030-03-31');
  assert.equal(nextDue('2030-01-01', 'daily', '2030-03-10'), '2030-03-10');
  assert.equal(nextDue('2030-01-01', 'weekly', '2030-01-01'), '2030-01-08');
  assert.equal(nextDue('2030-01-01', '', '2030-01-01'), '');
});

const rec = (id, updatedAt, extra = {}) => ({ id, updatedAt, ...extra });

test('mesclagem: vence o mais recente e a exclusão no empate', () => {
  const a = { tasks: [rec('1', '2030-01-02T00:00:00Z', { title: 'novo' }), rec('2', '2030-01-01T00:00:00Z')] };
  const b = { tasks: [rec('1', '2030-01-01T00:00:00Z', { title: 'velho' }), rec('2', '2030-01-01T00:00:00Z', { deleted: true })] };
  const ab = mergeData(a, b);
  assert.equal(ab.tasks[0].title, 'novo');
  assert.equal(ab.tasks[1].deleted, true);
  assert.deepEqual(ab, mergeData(b, a));
});

test('saneamento rejeita valores inválidos', () => {
  assert.equal(sanitize('tasks', { title: 'sem id' }), null);
  const p = sanitize('projects', { id: 'p', color: 'url(x)', status: 'x' });
  assert.equal(p.color, '#3b82f6');
  assert.equal(p.status, 'ativo');
});

test('importação é idempotente e respeita edição local mais nova', async () => {
  const saved = await (async () => {
    globalThis.localStorage = { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; }, removeItem(k) { delete this.data[k]; } };
    return store.save('notes', { title: 'local' });
  })();
  const backup = store.exportData();
  assert.equal(await store.importData(backup), 0);
  const old = { app: 'orbita', version: 1, data: { notes: [{ ...saved, title: 'antigo', updatedAt: '2000-01-01T00:00:00Z' }] } };
  assert.equal(await store.importData(old), 0);
  await store.remove('notes', saved.id);
  assert.equal(await store.importData(backup), 0);
  assert.equal(store.get('notes', saved.id), null);
  await assert.rejects(store.importData({ app: 'outro' }));
});

test('criptografia do backup', async () => {
  const content = await encrypt('{"a":1}', 'senha de teste');
  assert.deepEqual(await decrypt(content, 'senha de teste'), { a: 1 });
  await assert.rejects(decrypt(content, 'errada'), /incorreta/);
});

test('saneamento descarta datas que não existem', () => {
  assert.equal(sanitize('tasks', { id: 'a', due: '2030-02-31' }).due, '');
  assert.equal(sanitize('tasks', { id: 'a', due: '2028-02-29' }).due, '2028-02-29');
});
