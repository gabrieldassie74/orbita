import type { Store } from './store';
import type { MapNode } from './types';

export interface Placed { node: MapNode; x: number; y: number; r: number; depth: number; hidden: number }
export interface Scene {
  items: Map<string, Placed>;
  links: Array<{ from: string; to: string; kind: 'arvore' | 'relacionado' | 'prerequisito' | 'aplicacao' | 'complementa' }>;
}

export const RADIUS = [46, 34, 16];
export const MAX_CHILDREN = 8;
/** um único círculo de netos em volta de cada filho; acima disso aparece o "+n" */
export const MAX_GRANDCHILDREN = 9;
const ORBIT = 230;
/** ramificações abertas pela aproximação: meio círculo para fora da família */
const OPEN_ORBIT = 220;
/** respiro mínimo entre os círculos de duas famílias vizinhas */
const FAMILY_GAP = 80;
const OPEN_R = 10;

export const clampPage = (page: number, total: number) => Math.max(0, Math.min(page, Math.ceil(total / MAX_CHILDREN) - 1));

type Point = { x: number; y: number };
const turn = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const crosses = (a: Point, b: Point, c: Point, d: Point) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

/**
 * Cena contextual: o foco fica em (0,0), filhos em anéis ao redor, netos pequenos
 * junto de cada filho e o pai acima. Nunca monta o mapa inteiro.
 */
export function buildScene(store: Store, focusId: string, page = 0, expanded: string | null = null): Scene {
  const items = new Map<string, Placed>();
  const links: Scene['links'] = [];
  const focus = store.nodes.get(focusId)!;
  const place = (node: MapNode, x: number, y: number, depth: number, r: number) => {
    items.set(node.id, { node, x, y, r, depth, hidden: 0 });
  };
  place(focus, 0, 0, 0, RADIUS[0]!);

  const all = store.children(focusId);
  // excluir o último de uma página não pode deixar a tela numa página que não existe
  const start = clampPage(page, all.length) * MAX_CHILDREN;
  const kids = all.slice(start, start + MAX_CHILDREN);
  items.get(focusId)!.hidden = all.length - kids.length;

  const parent = focus.parentId ? store.nodes.get(focus.parentId) : undefined;
  // os netos de cada filho; o anel dos filhos abre o quanto for preciso para os círculos não se cruzarem
  const families = kids.map((child) => {
    const grand = store.children(child.id);
    return { child, grand, shown: child.collapsed && child.id !== expanded && !grand.some((g) => g.id === expanded) ? [] : grand.slice(0, MAX_GRANDCHILDREN) };
  });
  const reach = families.some((f) => f.grand.length) ? ORBIT + RADIUS[2]! : 0;
  // com pai, o topo fica livre para a linha até ele
  const gap = parent ? 0.7 : 0;
  const spread = reach && kids.length > 1 ? (reach + FAMILY_GAP) / Math.sin((2 * Math.PI - gap) / kids.length / 2) : 0;
  const radius = Math.max(360, spread, reach + RADIUS[0]! + 120);
  families.forEach(({ child, grand, shown }, i) => {
    const angle = -Math.PI / 2 + gap / 2 + ((i + 0.5) / kids.length) * (2 * Math.PI - gap);
    // posição movida à mão vale, mas nunca mais perto do que o espaçamento pede
    // (só quem tem netas é afastado, e só o bastante para o círculo não cobrir o centro)
    const push = child.pos && grand.length ? Math.max(1, (reach + RADIUS[0]! + 20) / (Math.hypot(child.pos.x, child.pos.y) || 1)) : 1;
    const x = child.pos ? child.pos.x * push : Math.cos(angle) * radius;
    const y = child.pos ? child.pos.y * push : Math.sin(angle) * radius;
    place(child, x, y, 1, RADIUS[1]!);
    links.push({ from: focusId, to: child.id, kind: 'arvore' });
    items.get(child.id)!.hidden = grand.length - shown.length;
    // mesma distância e mesmo espaçamento; a abertura fica voltada para a linha até o centro
    const back = Math.atan2(-y, -x);
    shown.forEach((g, j) => {
      const a = back + ((j + 0.5) / shown.length) * 2 * Math.PI;
      place(g, x + Math.cos(a) * ORBIT, y + Math.sin(a) * ORBIT, 2, RADIUS[2]!);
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
    place(store.nodes.get(id)!, (i - (list.length - 1) / 2) * (reach ? 320 : 110), bottom, -1, RADIUS[2]!);
  });
  // o neto aproximado mostra as próximas dele, sem mexer no resto do mapa
  const open = expanded ? items.get(expanded) : undefined;
  if (open?.depth === 2) {
    const family = items.get(open.node.parentId!)!;
    const out = Math.atan2(open.y - family.y, open.x - family.x);
    const more = store.children(open.node.id).filter((n) => !items.has(n.id));
    const list = more.slice(0, MAX_GRANDCHILDREN);
    open.hidden = more.length - list.length;
    const others = [...items.values()];
    const lines = links.map((l) => [items.get(l.from)!, items.get(l.to)!] as const);
    // mesma distância para todas: a menor que não cobre ninguém (ou a que cobre menos)
    let best: Array<{ x: number; y: number }> = [];
    let worst = Infinity;
    search: for (let dist = OPEN_ORBIT; dist <= OPEN_ORBIT * 3.5; dist += 30) {
      // meio círculo para fora; sem espaço, abre mais, fecha mais ou gira um pouco
      for (const [span, turn] of [[1, 0], [1.4, 0], [0.7, 0], [1, 0.6], [1, -0.6], [0.7, 0.9], [0.7, -0.9]] as const) {
        const at = list.map((_, j) => {
          const a = out + turn + ((j + 0.5) / list.length - 0.5) * Math.PI * span;
          return { x: open.x + Math.cos(a) * dist, y: open.y + Math.sin(a) * dist };
        });
        const hits = at.filter((p) => others.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < o.r + OPEN_R + 4)
          // nem a linha até ela pode cruzar outra linha
          || lines.some(([a, b]) => a !== open && b !== open && crosses(open, p, a, b))).length;
        if (hits < worst) { best = at; worst = hits; }
        if (!hits) break search;
      }
    }
    list.forEach((n, j) => {
      place(n, best[j]!.x, best[j]!.y, 3, OPEN_R);
      links.push({ from: open.node.id, to: n.id, kind: 'arvore' });
    });
  }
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
