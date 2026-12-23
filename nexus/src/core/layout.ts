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
const OPEN_ORBIT = 330;
/** até onde uma irmã aberta pode ir quando o lado da linha do centro está apertado */
const OPEN_MAX = 420;
/** distância mínima entre os centros de duas irmãs abertas: bem separadas, nunca grudadas */
const APART = 120;
/** respiro mínimo entre os círculos de duas famílias vizinhas */
const FAMILY_GAP = 80;
const OPEN_R = 10;
/** folga mínima entre as bordas de duas bolinhas abertas */
const CLEAR = 30;

/** até onde as bisnetas de cada filho podem chegar (reach negativo: para baixo) */
const childTops = (items: Map<string, Placed>, reach: number) =>
  reach ? [...items.values()].filter((p) => p.depth === 1).map((p) => p.y - reach - Math.sign(reach) * 110) : [];

export const clampPage = (page: number, total: number) => Math.max(0, Math.min(page, Math.ceil(total / MAX_CHILDREN) - 1));

type Point = { x: number; y: number };
const turn = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
const crosses = (a: Point, b: Point, c: Point, d: Point) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

/** distância de um ponto a um trecho de linha */
function toSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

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
  // só a família que tem bisnetas reserva o espaço onde elas vão abrir
  const sized = families.map((f) => {
    const opens = f.grand.some((g) => store.children(g.id).length);
    return { ...f, opens, reach: f.grand.length ? ORBIT + (opens ? OPEN_MAX + OPEN_R : RADIUS[2]!) : 0 };
  });
  const reach = Math.max(0, ...sized.map((f) => f.reach));
  const deeper = sized.some((f) => f.opens);
  // com pai, o topo fica livre para a linha até ele
  const gap = parent ? 0.7 : 0;
  // o raio é o que o par de vizinhas mais largo pede para não se invadir
  const widest = Math.max(0, ...sized.map((f, i) => (f.reach + sized[(i + 1) % sized.length]!.reach) / 2));
  const spread = reach && kids.length > 1 ? (widest + FAMILY_GAP) / Math.sin((2 * Math.PI - gap) / kids.length / 2) : 0;
  const radius = Math.max(360, spread, reach + RADIUS[0]! + 120);
  sized.forEach(({ child, grand, shown, opens, reach: own }, i) => {
    const angle = -Math.PI / 2 + gap / 2 + ((i + 0.5) / kids.length) * (2 * Math.PI - gap);
    // posição movida à mão vale, mas nunca mais perto do que o espaçamento pede
    // (só quem tem netas é afastado, e só o bastante para o círculo não cobrir o centro)
    const push = child.pos && grand.length ? Math.max(1, (own + RADIUS[0]! + 20) / (Math.hypot(child.pos.x, child.pos.y) || 1)) : 1;
    const x = child.pos ? child.pos.x * push : Math.cos(angle) * radius;
    const y = child.pos ? child.pos.y * push : Math.sin(angle) * radius;
    place(child, x, y, 1, RADIUS[1]!);
    links.push({ from: focusId, to: child.id, kind: 'arvore' });
    items.get(child.id)!.hidden = grand.length - shown.length;
    // mesma distância e mesmo espaçamento; a abertura fica voltada para a linha até o centro
    const back = Math.atan2(-y, -x);
    // quem vai abrir bisnetas precisa de folga dos dois lados dessa linha
    const wedge = opens && shown.length > 4 ? 1.2 : 0;
    shown.forEach((g, j) => {
      const a = back + wedge / 2 + ((j + 0.5) / shown.length) * (2 * Math.PI - wedge);
      place(g, x + Math.cos(a) * ORBIT, y + Math.sin(a) * ORBIT, 2, RADIUS[2]!);
      links.push({ from: child.id, to: g.id, kind: 'arvore' });
    });
  });

  if (parent) {
    const top = Math.min(-330, ...[...items.values()].map((p) => p.y - 110), ...childTops(items, deeper ? reach : 0));
    place(parent, 0, top, -1, RADIUS[2]!);
    links.push({ from: parent.id, to: focusId, kind: 'arvore' });
  }

  // ligações cruzadas: desenha entre visíveis; vizinhos de fora do foco entram abaixo
  const outside = store.edgesOf(focusId).map((e) => (e.from === focusId ? e.to : e.from)).filter((id) => !items.has(id));
  const bottom = Math.max(330, ...[...items.values()].map((p) => p.y + 110), ...childTops(items, deeper ? -reach : 0));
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
    // só o que está ao alcance entra na conta: a busca fica rápida no mapa cheio
    const others = [...items.values()].filter((o) => Math.hypot(o.x - open.x, o.y - open.y) < OPEN_MAX + 100);
    const lines = links.map((l) => [items.get(l.from)!, items.get(l.to)!] as const).filter(([a, b]) => toSegment(open, a, b) < OPEN_MAX + 60);
    // mesma distância para todas, sem sair do espaço da família: nada encosta nem cruza
    // se nem assim couberem todas, abre menos: o resto fica no "+n"
    let best: Point[] = [];
    for (let count = list.length; count && !best.length; count--) search: for (const dist of [OPEN_ORBIT, 360, 390, OPEN_MAX]) {
      // meio círculo para fora; sem espaço, fecha, abre ou gira um pouco
      for (const span of [1.3, 1.15, 1.45, 1, 0.85]) {
        for (const spin of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5]) {
          const at = Array.from({ length: count }, (_, j) => {
            const a = out + spin + ((j + 0.5) / count - 0.5) * Math.PI * span;
            return { x: open.x + Math.cos(a) * dist, y: open.y + Math.sin(a) * dist };
          });
          let hits = 0;
          at.forEach((p, j) => {
            if (j && Math.hypot(p.x - at[j - 1]!.x, p.y - at[j - 1]!.y) < APART) hits++;
            if (others.some((o) => o !== open && (Math.hypot(o.x - p.x, o.y - p.y) < o.r + OPEN_R + 2 * CLEAR || toSegment(o, open, p) < o.r + CLEAR / 2))) hits++;
            // nem a linha até ela pode cruzar outra linha, nem ela encostar numa linha
            if (lines.some(([a, b]) => toSegment(p, a, b) < OPEN_R + CLEAR / 2 || (a !== open && b !== open && crosses(open, p, a, b)))) hits++;
          });
          if (!hits) { best = at; break search; }
        }
      }
    }
    open.hidden = more.length - best.length;
    list.slice(0, best.length).forEach((n, j) => {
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
