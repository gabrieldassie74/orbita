import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { colorIndexer } from '../src/core/colors';
import { Database } from '../src/core/db';
import { Store } from '../src/core/store';

describe('cores dos ramos', () => {
  it('pela posição, escolhida ou variada', async () => {
    const store = await Store.load(await Database.open('cores'));
    let a = '', b = '', filho = '', neto = '';
    store.run('montar', (tx) => {
      a = tx.add('root', { title: 'a', createdAt: 1 });
      b = tx.add('root', { title: 'b', createdAt: 2 });
      filho = tx.add(b, { title: 'filho' });
      neto = tx.add(filho, { title: 'neto' });
    });
    const at = (id: string) => colorIndexer(store)(id);
    expect([at('root'), at(a), at(b), at(neto)]).toEqual([undefined, 0, 1, 1]);
    store.run('cor', (tx) => tx.update(b, { color: 3 }));
    expect([at(b), at(neto)]).toEqual([3, 3]);
    store.run('variar', (tx) => tx.update(b, { pattern: true }));
    expect([at(b), at(filho), at(neto)]).toEqual([3, 4, 5]);
    // cor própria em nível de baixo vale dali para baixo, sem mexer no de cima
    store.run('neta', (tx) => tx.update(filho, { color: 7 }));
    expect([at(b), at(filho), at(neto)]).toEqual([3, 7, 0]);
    store.run('uma cor', (tx) => tx.update(filho, { pattern: false }));
    expect([at(b), at(filho), at(neto)]).toEqual([3, 7, 7]);
    store.run('automática', (tx) => tx.update(filho, { color: undefined, pattern: undefined }));
    expect(at(neto)).toBe(5);
    // excluir um ramo anterior não muda a cor escolhida
    store.run('excluir', (tx) => tx.remove(a));
    expect(at(b)).toBe(3);
  });
});
