import type { Store } from './store';
import { ROOT_ID } from './types';

export interface Box { id: string; parent: string | null; depth: number; side: -1 | 0 | 1; x: number; y: number; w: number; h: number }
export const ROW = 28;
const GAP = 44;

/**
 * o mapa inteiro como mapa mental: EU no meio, os ramos para os dois lados e
 * cada ponta numa linha só sua, então um nome nunca passa por cima de outro.
 * x e y são o centro da caixa; `width` diz a largura de cada uma.
 */
export function layoutAll(store: Store, width: (id: string, depth: number) => number): Box[] {
  const leaves = new Map<string, number>();
  const count = (id: string): number => {
    const n = store.children(id).reduce((sum, c) => sum + count(c.id), 0) || 1;
    leaves.set(id, n);
    return n;
  };
  count(ROOT_ID);
  const main = store.children(ROOT_ID);
  // corta a lista (sem trocar a ordem) onde os dois lados ficam mais parecidos
  const size = (list: typeof main) => list.reduce((sum, c) => sum + leaves.get(c.id)!, 0);
  let cut = main.length;
  for (let i = 1; i < main.length; i++) {
    if (Math.max(size(main.slice(0, i)), size(main.slice(i))) < Math.max(size(main.slice(0, cut)), size(main.slice(cut)))) cut = i;
  }
  const root: Box = { id: ROOT_ID, parent: null, depth: 0, side: 0, x: 0, y: 0, w: width(ROOT_ID, 0), h: 36 };
  const out: Box[] = [root];
  for (const [side, list] of [[1, main.slice(0, cut)], [-1, main.slice(cut)]] as const) {
    let row = 0;
    const own: Box[] = [];
    const place = (id: string, parent: Box, depth: number): Box => {
      const w = width(id, depth);
      const box: Box = { id, parent: parent.id, depth, side, x: parent.x + side * (parent.w / 2 + GAP + w / 2), y: 0, w, h: 22 };
      own.push(box);
      const kids = store.children(id).map((c) => place(c.id, box, depth + 1));
      box.y = kids.length ? (kids[0]!.y + kids[kids.length - 1]!.y) / 2 : row++ * ROW;
      return box;
    };
    list.forEach((c, i) => {
      if (i) row += 0.8; // respiro entre um ramo principal e o outro
      place(c.id, root, 1);
    });
    if (!own.length) continue;
    const middle = (Math.min(...own.map((b) => b.y)) + Math.max(...own.map((b) => b.y))) / 2;
    for (const b of own) b.y -= middle;
    out.push(...own);
  }
  return out;
}
