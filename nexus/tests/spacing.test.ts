import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Database } from '../src/core/db';
import { buildScene, type Placed } from '../src/core/layout';
import { Store } from '../src/core/store';

/** Trava de versão: nenhuma ramificação pode encostar em outra, em nenhum nível de zoom. */
const ZOOMS = [0.22, 0.3, 0.5, 1, 3];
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
  for (const z of ZOOMS) {
    const r = (p: Placed) => Math.max(4, p.r * z);
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]!, b = nodes[j]!;
        if (Math.hypot(a.x - b.x, a.y - b.y) * z < r(a) + r(b) + 6) out.push(`z${z} ${name(a)} encosta em ${name(b)}`);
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
    }
  }, 30000);
});
