import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Database } from '../src/core/db';
import { buildScene, type Placed } from '../src/core/layout';
import { Store } from '../src/core/store';

/** Trava de versão: nenhuma ramificação pode encostar em outra, em nenhum nível de zoom. */
const ZOOMS = [0.08, 0.15, 0.17, 0.3, 0.5, 1, 3];
type P = { x: number; y: number };
const side = (a: P, b: P, c: P) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const cross = (a: P, b: P, c: P, d: P) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const near = (p: P, a: P, b: P) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

function problems(items: Map<string, Placed>, links: Array<{ from: string; to: string }>): string[] {
  const out: string[] = [];
  const nodes = [...items.values()];
  const name = (p: Placed) => p.node.title;
  // com neta aberta, o zoom nunca fica abaixo de 0,15 (ela fecha antes)
  const opened = nodes.some((p) => p.depth === 3);
  for (const z of ZOOMS.filter((z) => !opened || z >= 0.15)) {
    const r = (p: Placed) => Math.max(p.depth >= 2 ? 3 : 4, p.r * z);
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]!, b = nodes[j]!;
        if (Math.hypot(a.x - b.x, a.y - b.y) * z < r(a) + r(b) + (z < 0.1 ? 3 : 6)) out.push(`z${z} ${name(a)} encosta em ${name(b)}`);
      }
    }
  }
  // irmãs (mesma origem) precisam ficar bem separadas, não só sem encostar
  for (const a of nodes) {
    for (const b of nodes) {
      if (a !== b && a.depth >= 2 && a.node.parentId === b.node.parentId && Math.hypot(a.x - b.x, a.y - b.y) < 120) {
        out.push(`${name(a)} grudada em ${name(b)}`);
      }
    }
  }
  const lines = links.map((l) => [items.get(l.from)!, items.get(l.to)!] as const);
  lines.forEach(([a, b], i) => {
    for (const n of nodes) if (n !== a && n !== b && near(n, a, b) < n.r + 8) out.push(`linha ${name(a)}-${name(b)} encosta em ${name(n)}`);
    for (const [c, d] of lines.slice(i + 1)) {
      if (c !== a && c !== b && d !== a && d !== b && cross(a, b, c, d)) out.push(`linha ${name(a)}-${name(b)} cruza ${name(c)}-${name(d)}`);
    }
  });
  return out;
}

describe('ramificações nunca se encostam', () => {
  const cases: Array<[number, number, number]> = [[1, 1, 9], [1, 9, 9], [2, 9, 9], [3, 5, 4], [4, 9, 9], [5, 2, 9], [6, 7, 1], [8, 9, 9], [8, 3, 6]];
  it.each(cases)('%i filhas, %i netas, %i bisnetas, abrindo cada neta', async (kids, grands, greats) => {
    const store = await Store.load(await Database.open(`espaco-${kids}-${grands}-${greats}`));
    let base = '';
    const open: string[] = [];
    store.run('montar', (tx) => {
      base = tx.add('root', { title: 'base' });
      for (let i = 0; i < kids; i++) {
        const child = tx.add(base, { title: `f${i}` });
        for (let j = 0; j < grands; j++) {
          const grand = tx.add(child, { title: `f${i}n${j}` });
          open.push(grand);
          for (let k = 0; k < greats; k++) tx.add(grand, { title: `f${i}n${j}b${k}` });
        }
      }
    });
    for (const id of [null, ...open]) {
      const scene = buildScene(store, base, 0, id);
      expect(problems(scene.items, scene.links).slice(0, 5)).toEqual([]);
      // em mapa regular, abrir mostra todas: nenhuma vai para o "+n" sem necessidade
      if (id) expect([...scene.items.values()].filter((p) => p.depth === 3).length).toBe(greats);
    }
  }, 30000);

  it('quinto nível: descendo um degrau, ele também não encosta em nada', async () => {
    const store = await Store.load(await Database.open('espaco-quinto'));
    let base = '';
    store.run('montar', (tx) => {
      base = tx.add('root', { title: 'base' });
      const grow = (parent: string, name: string, sizes: number[]) => {
        const [n, ...rest] = sizes;
        for (let i = 0; i < (n ?? 0); i++) grow(tx.add(parent, { title: `${name}.${i}` }), `${name}.${i}`, rest);
      };
      // filhas, netas, bisnetas e o quinto nível
      grow(base, 'n', [3, 9, 9, 2]);
    });
    for (const child of store.children(base)) {
      for (const grand of store.children(child.id)) {
        for (const open of store.children(grand.id).map((g) => g.id)) {
          // centro na filha: as bisnetas viram netas e o quinto nível é o que abre
          const scene = buildScene(store, child.id, 0, open);
          expect(problems(scene.items, scene.links).slice(0, 5)).toEqual([]);
        }
      }
    }
  }, 60000);

  it('mapas irregulares sorteados: abrir qualquer neta nunca sobrepõe', async () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const bad: string[] = [];
    for (let m = 0; m < 60; m++) {
      const store = await Store.load(await Database.open(`sorteio-${m}`));
      let base = '';
      const open: string[] = [];
      store.run('montar', (tx) => {
        base = tx.add('root', { title: 'base' });
        for (let i = 0, kids = 1 + rnd(8); i < kids; i++) {
          const child = tx.add(base, { title: `f${i}` });
          for (let j = 0, grands = rnd(3) ? rnd(10) : 0; j < grands; j++) {
            const grand = tx.add(child, { title: `f${i}n${j}` });
            const greats = rnd(2) ? rnd(12) : 0;
            if (greats) open.push(grand);
            for (let k = 0; k < greats; k++) tx.add(grand, { title: `f${i}n${j}b${k}` });
          }
        }
      });
      for (const id of open) {
        const scene = buildScene(store, base, 0, id);
        bad.push(...problems(scene.items, scene.links).slice(0, 1).map((p) => `mapa ${m}: ${p}`));
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
  }, 120000);
});
