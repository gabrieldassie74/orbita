/** Cor de cada ramificação, decidida pelo ramo principal (filho direto do EU). */
import type { Store } from './store';
import { ROOT_ID, type MapNode } from './types';

export const COLOR_NAMES = ['Azul', 'Vermelho', 'Amarelo', 'Verde', 'Roxo', 'Laranja', 'Ciano', 'Rosa'];

/** devolve, para um nó, o índice da sua cor na paleta; guarda o que já calculou (um por quadro) */
export function colorIndexer(store: Store): (id: string) => number | undefined {
  const order = new Map<string, Map<string, number>>();
  const position = (node: MapNode) => {
    let kids = order.get(node.parentId!);
    if (!kids) order.set(node.parentId!, (kids = new Map(store.children(node.parentId!).map((c, i) => [c.id, i]))));
    return kids.get(node.id) ?? 0;
  };
  return (id) => {
    const path = store.path(id);
    const main = path[1];
    if (!main || path[0]!.id !== ROOT_ID) return undefined;
    let i = main.color ?? position(main);
    // padrão variado: cada irmão e cada nível avançam na paleta
    if (main.pattern) for (const node of path.slice(2)) i += 1 + position(node);
    return i % COLOR_NAMES.length;
  };
}

export function colorOf(n: Partial<MapNode>): Pick<MapNode, 'color' | 'pattern'> {
  return {
    ...(Number.isInteger(n.color) && n.color! >= 0 && n.color! < COLOR_NAMES.length ? { color: n.color } : {}),
    ...(n.pattern === true ? { pattern: true } : {}),
  };
}
