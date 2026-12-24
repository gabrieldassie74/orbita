import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { layoutAll } from '../src/core/overview';
import { Database } from '../src/core/db';
import { Store } from '../src/core/store';
import { ROOT_ID } from '../src/core/types';

describe('mapa inteiro', () => {
  it('põe os ramos dos dois lados e nenhuma caixa cobre outra', async () => {
    const store = await Store.load(await Database.open('mapa-inteiro'));
    const add = (title: string, parent: string) => {
      let id = '';
      store.run('Criar', (tx) => { id = tx.add(parent, { title }); });
      return id;
    };
    for (const main of ['A', 'B', 'C', 'D']) {
      const m = add(main, ROOT_ID);
      for (let i = 0; i < 5; i++) {
        const s = add(`${main}${i}`, m);
        for (let j = 0; j < i; j++) add(`${main}${i}-${j}`, s);
      }
    }
    const boxes = layoutAll(store, () => 200);
    expect(boxes.length).toBe(store.nodes.size);
    expect(new Set(boxes.map((b) => b.side))).toEqual(new Set([-1, 0, 1]));
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2, `${a.id} x ${b.id}`).toBe(true);
      }
    }
  });

  it('vale para qualquer quantidade de ramos principais, inclusive um novo e vazio', async () => {
    const store = await Store.load(await Database.open('mapa-n'));
    for (let n = 1; n <= 12; n++) {
      store.run('Criar', (tx) => { tx.add(ROOT_ID, { title: `R${n}` }); });
      const boxes = layoutAll(store, () => 200);
      expect(boxes.length).toBe(n + 1);
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true);
        }
      }
      // os dois lados nunca diferem em mais de um ramo
      expect(Math.abs(boxes.filter((b) => b.side === 1).length - boxes.filter((b) => b.side === -1).length)).toBeLessThanOrEqual(1);
    }
  });
});
