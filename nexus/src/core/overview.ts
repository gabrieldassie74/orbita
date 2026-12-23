import type { Store } from './store';
import { ROOT_ID } from './types';

export interface Dot { id: string; x: number; y: number; depth: number; parent: string | null }
const RING = 140;
/** espaço mínimo entre duas pontas vizinhas do mesmo anel */
const GAP = 26;

/** o mapa inteiro em anéis: cada ramo ganha uma fatia do tamanho de tudo que há dentro dele */
export function layoutAll(store: Store): Dot[] {
  const leaves = new Map<string, number>();
  const count = (id: string): number => {
    const n = store.children(id).reduce((sum, c) => sum + count(c.id), 0) || 1;
    leaves.set(id, n);
    return n;
  };
  const total = count(ROOT_ID);
  const deepest = (id: string): number => Math.max(0, ...store.children(id).map((c) => 1 + deepest(c.id)));
  // com muitas pontas os anéis se afastam, para as bolinhas não grudarem
  // com teto pela profundidade, para cadeias longas não esparramarem o desenho
  const ring = Math.max(RING, Math.min((total * GAP) / (4 * Math.PI), 4000 / Math.max(1, deepest(ROOT_ID))));
  const out: Dot[] = [];
  const place = (id: string, parent: string | null, depth: number, from: number, to: number) => {
    const a = (from + to) / 2;
    out.push({ id, parent, depth, x: Math.cos(a) * depth * ring, y: Math.sin(a) * depth * ring });
    let start = from;
    for (const c of store.children(id)) {
      const end = start + ((to - from) * leaves.get(c.id)!) / leaves.get(id)!;
      place(c.id, id, depth + 1, start, end);
      start = end;
    }
  };
  place(ROOT_ID, null, 0, -Math.PI / 2, 1.5 * Math.PI);
  return out;
}
