import type { Store } from './store';
import type { MapNode } from './types';

export interface Placed { node: MapNode; x: number; y: number; r: number; depth: number; hidden: number }
export interface Scene {
  items: Map<string, Placed>;
  links: Array<{ from: string; to: string; kind: 'arvore' | 'relacionado' | 'prerequisito' | 'aplicacao' | 'complementa' }>;
}

export const RADIUS = [46, 34, 16];
export const MAX_CHILDREN = 8;
/** acima disso os netos não são desenhados: os nomes dos filhos ficariam ilegíveis */
export const MAX_WITH_GRANDCHILDREN = 5;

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
  let index = 0;
  for (let ring = 0; index < kids.length; ring++) {
    const radius = 190 + ring * 140;
    // com pai, o topo fica livre em todos os anéis para a linha não cruzar filhos
    const gap = parent ? 2 * Math.asin(55 / radius) : 0;
    const arc = 2 * Math.PI - gap;
    const count = Math.min(kids.length - index, Math.floor((arc * radius) / 130));
    for (let i = 0; i < count; i++, index++) {
      const child = kids[index]!;
      const shift = (ring % 2) * (parent ? 0.3 : 0.5);
      const angle = -Math.PI / 2 + gap / 2 + ((i + 0.5 + shift) / (count + (parent ? shift : 0))) * arc;
      const x = child.pos?.x ?? Math.cos(angle) * radius;
      const y = child.pos?.y ?? Math.sin(angle) * radius;
      place(child, x, y, 1, RADIUS[1]!);
      links.push({ from: focusId, to: child.id, kind: 'arvore' });

      const grand = store.children(child.id);
      const shown = child.collapsed || kids.length > MAX_WITH_GRANDCHILDREN ? [] : grand.slice(0, 5);
      items.get(child.id)!.hidden = grand.length - shown.length;
      const out = Math.atan2(y, x);
      shown.forEach((g, j) => {
        const a = out + (j - (shown.length - 1) / 2) * 0.42;
        // posição manual é relativa ao pai na escala de filho; como neto, metade
        const gx = g.pos ? g.pos.x * 0.5 : Math.cos(a) * 96;
        const gy = g.pos ? g.pos.y * 0.5 : Math.sin(a) * 96;
        place(g, x + gx, y + gy, 2, RADIUS[2]!);
        links.push({ from: child.id, to: g.id, kind: 'arvore' });
      });
    }
  }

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
