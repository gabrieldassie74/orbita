import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { exportBackup, importBackup } from '../src/core/backup';
import { Database } from '../src/core/db';
import { buildScene, MAX_CHILDREN, MAX_GRANDCHILDREN } from '../src/core/layout';
import { Store } from '../src/core/store';
import { ROOT_ID } from '../src/core/types';

let n = 0;
const fresh = async () => {
  const name = `t${n++}`;
  return { name, store: await Store.load(await Database.open(name)) };
};
const reopen = async (name: string) => Store.load(await Database.open(name));

describe('mapa', () => {
  it('persiste, reabre e mantém desfazer/refazer', async () => {
    const { name, store } = await fresh();
    const a = store.run('a', (t) => t.add(ROOT_ID, { title: 'Inteligência' }));
    store.run('b', (t) => t.add(a, { title: 'Matemática' }));
    store.undo();
    await store.flush();
    const again = await reopen(name);
    expect(again.nodes.size).toBe(2);
    again.redo();
    expect(again.nodes.size).toBe(3);
    again.undo(); again.undo();
    expect(again.nodes.size).toBe(1);
    expect(again.canUndo).toBe(false);
  });

  it('recusa ciclos, exclui ramo com ligações e desfaz tudo', async () => {
    const { store } = await fresh();
    const [a, b, c] = store.run('x', (t) => {
      const a = t.add(ROOT_ID, { title: 'A' });
      const b = t.add(a, { title: 'B' });
      const c = t.add(ROOT_ID, { title: 'C' });
      t.connect(b, c, 'prerequisito');
      return [a, b, c] as const;
    });
    expect(() => store.run('ciclo', (t) => t.move(a, b))).toThrow();
    store.run('del', (t) => t.remove(a));
    expect(store.nodes.size).toBe(2);
    expect(store.edges.size).toBe(0);
    store.undo();
    expect(store.nodes.size).toBe(4);
    expect(store.edgesOf(c)).toHaveLength(1);
    expect(store.path(b).map((x) => x.title)).toEqual(['EU', 'A', 'B']);
  });

  it('transação que falha não deixa resto', async () => {
    const { store } = await fresh();
    expect(() => store.run('x', (t) => { t.add(ROOT_ID, { title: 'ok' }); t.add('nada', { title: 'z' }); })).toThrow();
    expect(store.nodes.size).toBe(1);
  });

  it('busca ignora acentos', async () => {
    const { store } = await fresh();
    store.run('x', (t) => t.add(ROOT_ID, { title: 'Álgebra', explanation: 'equações' }));
    expect(store.search('algebra')[0]?.title).toBe('Álgebra');
    expect(store.search('equacoes')).toHaveLength(1);
  });

  it('importação nunca apaga nem sobrescreve', async () => {
    const { store } = await fresh();
    store.run('x', (t) => t.add(ROOT_ID, { title: 'Corpo', notes: 'minhas' }));
    const file = JSON.parse(JSON.stringify(exportBackup(store)));
    file.nodes[1].notes = 'outras';
    file.nodes[1].definition = 'def';
    file.nodes.push({ id: 'z', parentId: file.nodes[1].id, title: 'Sono' });
    const r = importBackup(store, file);
    expect(r.added).toBe(1);
    const corpo = store.children(ROOT_ID)[0]!;
    expect(corpo.notes).toBe('minhas');
    expect(corpo.definition).toBe('def');
    expect(() => importBackup(store, { a: 1 })).toThrow();
  });

  it('cena é limitada mesmo com 20 mil nós', async () => {
    const { store } = await fresh();
    store.run('x', (t) => {
      for (let i = 0; i < 200; i++) {
        const p = t.add(ROOT_ID, { title: `área ${i}` });
        for (let j = 0; j < 100; j++) t.add(p, { title: `n ${i}.${j}` });
      }
    });
    const t0 = performance.now();
    const scene = buildScene(store, ROOT_ID);
    expect(performance.now() - t0).toBeLessThan(500);
    expect(scene.items.size).toBeLessThanOrEqual(1 + MAX_CHILDREN * (1 + MAX_GRANDCHILDREN));
  });

  it('backup restaura raiz e irmãos homônimos, traz órfãos e corta título gigante', async () => {
    const a = (await fresh()).store;
    a.run('x', (t) => { t.update(ROOT_ID, { notes: 'raiz' }); t.add(ROOT_ID, { title: 'Ideias', notes: '1' }); t.add(ROOT_ID, { title: 'ideias', notes: '2' }); });
    const file = JSON.parse(JSON.stringify(exportBackup(a)));
    file.nodes.push({ id: 'o', parentId: 'sumiu', title: 'x'.repeat(9000) });
    const b = (await fresh()).store;
    expect(importBackup(b, file)).toEqual({ added: 3, merged: 0, orphans: 1 });
    expect(b.nodes.get(ROOT_ID)!.notes).toBe('raiz');
    expect(b.children(ROOT_ID).map((n) => n.notes).sort()).toEqual(['', '1', '2']);
    expect(Math.max(...b.children(ROOT_ID).map((n) => n.title.length))).toBe(200);
  });

  it('netos circulam cada filho, com qualquer centro e muitos filhos', async () => {
    const { store } = await fresh();
    const { top, kids } = store.run('x', (t) => {
      const top = t.add(ROOT_ID, { title: 'topo' });
      const kids = Array.from({ length: 8 }, (_, i) => t.add(top, { title: `f${i}` }));
      for (const k of kids) for (let j = 0; j < 14; j++) t.add(k, { title: `n${j}` });
      return { top, kids };
    });
    const { items } = buildScene(store, top);
    for (const k of kids) {
      const c = items.get(k)!;
      const around = store.children(k).map((g) => items.get(g.id)!);
      expect(c.hidden).toBe(5);
      around.length = MAX_GRANDCHILDREN;
      expect(around.every(Boolean)).toBe(true);
      const step = Math.hypot(around[1]!.x - around[0]!.x, around[1]!.y - around[0]!.y);
      around.forEach((p, i) => {
        const next = around[(i + 1) % around.length]!;
        expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeCloseTo(230);
        expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeCloseTo(step);
      });
      // há netos nos quatro lados do filho
      for (const side of [(p: typeof c) => p.x > c.x, (p: typeof c) => p.x < c.x, (p: typeof c) => p.y > c.y, (p: typeof c) => p.y < c.y]) expect(around.some(side)).toBe(true);
    }
    // nenhum par de bolinhas sobreposto
    const all = [...items.values()].filter((p) => p.depth >= 0);
    for (const a of all) for (const b of all) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
  });

  it('nenhum neto cobre a linha entre o filho e o centro', async () => {
    const { store } = await fresh();
    for (const [kidsCount, n] of [[1, 1], [4, 9], [7, 10], [8, 30]] as const) {
      const top = store.run('x', (t) => {
        const top = t.add(ROOT_ID, { title: `t${kidsCount}-${n}` });
        for (let i = 0; i < kidsCount; i++) { const k = t.add(top, { title: `f${i}` }); for (let j = 0; j < n; j++) t.add(k, { title: `n${j}` }); }
        return top;
      });
      const { items } = buildScene(store, top);
      for (const kid of store.children(top)) {
        const c = items.get(kid.id)!;
        for (const g of store.children(kid.id).slice(0, MAX_GRANDCHILDREN)) {
          const p = items.get(g.id)!;
          const along = Math.max(0, Math.min(1, (p.x * c.x + p.y * c.y) / (c.x * c.x + c.y * c.y)));
          expect(Math.hypot(p.x - along * c.x, p.y - along * c.y)).toBeGreaterThan(p.r);
        }
      }
    }
  });
});

describe('abrir ramificação no lugar', () => {
  it('mostra as próximas só do neto aberto, sem mover o resto', async () => {
    const { store } = await fresh();
    const { neto, outro } = store.run('x', (t) => {
      const filho = t.add(ROOT_ID, { title: 'a' });
      const neto = t.add(filho, { title: 'b' });
      const outro = t.add(filho, { title: 'c' });
      for (let i = 0; i < 12; i++) t.add(neto, { title: `n${i}` });
      t.add(outro, { title: 'z' });
      return { neto, outro };
    });
    const antes = buildScene(store, ROOT_ID);
    const depois = buildScene(store, ROOT_ID, 0, neto);
    expect(depois.items.size).toBe(antes.items.size + MAX_GRANDCHILDREN);
    expect(depois.items.get(neto)!.hidden).toBe(3);
    for (const [id, p] of antes.items) expect([depois.items.get(id)!.x, depois.items.get(id)!.y]).toEqual([p.x, p.y]);
    expect(store.children(outro).some((n) => depois.items.has(n.id))).toBe(false);
    const g = depois.items.get(neto)!;
    for (const n of store.children(neto).slice(0, MAX_GRANDCHILDREN)) {
      const p = depois.items.get(n.id)!;
      const first = depois.items.get(store.children(neto)[0]!.id)!;
      expect(Math.hypot(p.x - g.x, p.y - g.y)).toBeCloseTo(Math.hypot(first.x - g.x, first.y - g.y));
      expect(Math.hypot(p.x - g.x, p.y - g.y)).toBeGreaterThanOrEqual(329);
    }
  });
});

describe('correções da revisão', () => {
  it('excluir o último de uma página mostra a página anterior inteira', async () => {
    const { store } = await fresh();
    store.run('x', (t) => { for (let i = 0; i < 8; i++) t.add(ROOT_ID, { title: `f${i}` }); });
    const scene = buildScene(store, ROOT_ID, 1);
    expect(scene.items.size).toBe(9);
    expect(scene.items.get(ROOT_ID)!.hidden).toBe(0);
  });

  it('filha recolhida segue aberta com a neta, sem empurrar pai nem cobrir ninguém', async () => {
    const { store } = await fresh();
    const { top, filha, neta } = store.run('x', (t) => {
      const top = t.add(ROOT_ID, { title: 'topo' });
      const kids = Array.from({ length: 8 }, (_, i) => t.add(top, { title: `f${i}` }));
      let neta = '';
      for (const k of kids) for (let j = 0; j < 9; j++) { const g = t.add(k, { title: `n${j}` }); neta ||= g; }
      for (let i = 0; i < 9; i++) t.add(neta, { title: `b${i}` });
      t.update(kids[0]!, { collapsed: true });
      return { top, filha: kids[0]!, neta };
    });
    const antes = buildScene(store, top, 0, filha);
    const depois = buildScene(store, top, 0, neta);
    expect(depois.items.has(neta)).toBe(true);
    for (const [id, p] of antes.items) expect([depois.items.get(id)!.x, depois.items.get(id)!.y]).toEqual([p.x, p.y]);
    const novas = store.children(neta).map((n) => depois.items.get(n.id)!);
    for (const n of novas) for (const p of antes.items.values()) expect(Math.hypot(n.x - p.x, n.y - p.y)).toBeGreaterThanOrEqual(n.r + p.r);
  });
});
