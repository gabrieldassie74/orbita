import type { Store } from './store';
import type { MapNode } from './types';

export interface Placed { node: MapNode; x: number; y: number; r: number; depth: number; hidden: number }
export interface Scene {
  items: Map<string, Placed>;
  links: Array<{ from: string; to: string; kind: 'arvore' | 'relacionado' | 'prerequisito' | 'aplicacao' | 'complementa' }>;
}

export const RADIUS = [46, 34, 16];
export const MAX_CHILDREN = 8;
/** netos visíveis em volta de cada filho; acima disso aparece o "+n" */
export const MAX_GRANDCHILDREN = 27;
const PER_ORBIT = 9;
const ORBIT = [84, 124, 164];
/** deslocamento de cada círculo, em passos: nenhum neto cai sobre a linha até o centro */
const SHIFT = [0.5, 0.25, 0.75];
const orbitOf = (i: number) => Math.floor(i / PER_ORBIT);

/** posição do neto i de n em volta do filho; `back` é a direção da linha até o centro */
function orbit(i: number, n: number, back: number) {
  const ring = orbitOf(i);
  const count = Math.min(n - ring * PER_ORBIT, PER_ORBIT);
  const angle = back + ((i - ring * PER_ORBIT + SHIFT[ring]!) / count) * 2 * Math.PI;
  return { x: Math.cos(angle) * ORBIT[ring]!, y: Math.sin(angle) * ORBIT[ring]! };
}

/**
 * Cena contextual: o foco fica em (0,0), filhos em anéis ao redor, netos pequenos
 * junto de cada filho e o pai acima. Nunca monta o mapa inteiro.
 */
export function buildScene(store: Store, focusId: string, page = 0): Scene {
  const items = new Map<string, Placed>();
  const links: Scene['links'] = [];
  const focus = store.nodes.get(focusId)!;
  const place = (node: MapNode, x: number, y: number, depth: number, r: number) => {
    items.set(node.id, { node, x, y, r, depth, hidden: 0 });
  };
  place(focus, 0, 0, 0, RADIUS[0]!);

  const all = store.children(focusId);
  const start = Math.min(page * MAX_CHILDREN, Math.max(0, all.length - 1));
  const kids = all.slice(start, start + MAX_CHILDREN);
  items.get(focusId)!.hidden = all.length - kids.length;

  const parent = focus.parentId ? store.nodes.get(focus.parentId) : undefined;
  // os netos de cada filho; o anel dos filhos abre o quanto for preciso para os círculos não se cruzarem
  const families = kids.map((child) => {
    const grand = store.children(child.id);
    return { child, grand, shown: child.collapsed ? [] : grand.slice(0, MAX_GRANDCHILDREN) };
  });
  const reach = Math.max(0, ...families.map((f) => (f.shown.length ? ORBIT[orbitOf(f.shown.length - 1)]! + RADIUS[2]! : 0)));
  const spread = reach && kids.length > 1 ? (reach + 10) / Math.sin(Math.PI / kids.length) : 0;
  const radius = Math.max(190, spread, reach + RADIUS[0]! + 40);
  // com pai, o topo fica livre para a linha até ele
  const gap = parent ? 0.7 : 0;
  families.forEach(({ child, grand, shown }, i) => {
    const angle = -Math.PI / 2 + gap / 2 + ((i + 0.5) / kids.length) * (2 * Math.PI - gap);
    const x = child.pos?.x ?? Math.cos(angle) * radius;
    const y = child.pos?.y ?? Math.sin(angle) * radius;
    place(child, x, y, 1, RADIUS[1]!);
    links.push({ from: focusId, to: child.id, kind: 'arvore' });
    items.get(child.id)!.hidden = grand.length - shown.length;
    shown.forEach((g, j) => {
      const at = orbit(j, shown.length, Math.atan2(-y, -x));
      // posição manual é relativa ao pai na escala de filho; como neto, metade
      place(g, x + (g.pos ? g.pos.x * 0.5 : at.x), y + (g.pos ? g.pos.y * 0.5 : at.y), 2, RADIUS[2]!);
      links.push({ from: child.id, to: g.id, kind: 'arvore' });
    });
  });

  if (parent) {
    const top = Math.min(-330, ...[...items.values()].map((p) => p.y - 110));
    place(parent, 0, top, -1, RADIUS[2]!);
    links.push({ from: parent.id, to: focusId, kind: 'arvore' });
  }

  // ligações cruzadas: desenha entre visíveis; vizinhos de fora do foco entram abaixo
  const outside = store.edgesOf(focusId).map((e) => (e.from === focusId ? e.to : e.from)).filter((id) => !items.has(id));
  const bottom = Math.max(330, ...[...items.values()].map((p) => p.y + 110));
  [...new Set(outside)].slice(0, 8).forEach((id, i, list) => {
    place(store.nodes.get(id)!, (i - (list.length - 1) / 2) * 110, bottom, -1, RADIUS[2]!);
  });
  const seen = new Set<string>();
  for (const id of items.keys()) {
    for (const e of store.edgesOf(id)) {
      if (seen.has(e.id) || !items.has(e.from) || !items.has(e.to)) continue;
      seen.add(e.id);
      links.push({ from: e.from, to: e.to, kind: e.kind });
    }
  }
  return { items, links };
}
