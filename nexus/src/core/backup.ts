import { colorOf } from './colors';
import { habitOf, learningOf, upgrade } from './learning';
import { MAX_TITLE, normalize, uid, type Store } from './store';
import { emptyContent, ROOT_ID, type Edge, type EdgeKind, type MapNode, type Status } from './types';

export interface Backup { app: 'nexus'; version: 1; exportedAt: string; nodes: MapNode[]; edges: Edge[] }

export function exportBackup(store: Store): Backup {
  return { app: 'nexus', version: 1, exportedAt: new Date().toISOString(), nodes: store.subtree(ROOT_ID), edges: [...store.edges.values()] };
}

const STATUSES: Status[] = ['novo', 'estudando', 'revisar', 'dominado'];

/** progresso do arquivo que só acrescenta: nada do que já existe é trocado */
function progressToAdd(mine: MapNode, theirs: MapNode): Partial<MapNode> {
  const out: Partial<MapNode> = {};
  const habit = habitOf(theirs);
  // dias cumpridos só se somam
  const done = [...new Set([...(mine.done ?? []), ...(habit.done ?? [])])].sort();
  if (done.length !== (mine.done?.length ?? 0)) out.done = done;
  if (habit.habit && mine.habit === undefined && !mine.reviewedAt && !mine.understanding) out.habit = true;
  const color = colorOf(theirs);
  if (mine.color === undefined && color.color !== undefined) out.color = color.color;
  if (mine.pattern === undefined && color.pattern !== undefined) out.pattern = color.pattern;
  const got = imported(theirs);
  if (!mine.reviewedAt && 'reviewedAt' in got) Object.assign(out, { reviewedAt: got.reviewedAt, stability: got.stability, recall: got.recall });
  if (!mine.understanding && got.understanding) out.understanding = got.understanding;
  return out;
}

/** aprendizado do arquivo, ou convertido do domínio antigo quando o backup é de versão anterior */
function imported(n: MapNode) {
  const own = learningOf(n);
  if (own.understanding !== undefined) return own;
  const { recall, stability, reviewedAt, understanding } = upgrade({
    ...n, understanding: undefined, mastery: Number(n.mastery) || 0, status: STATUSES.includes(n.status) ? n.status : 'novo',
  }, Date.now());
  return reviewedAt ? { recall, stability, reviewedAt, understanding } : { understanding };
}
const KINDS: EdgeKind[] = ['relacionado', 'prerequisito', 'aplicacao', 'complementa'];
const MAX_NODES = 20_000;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function contentOf(n: MapNode) {
  const content = emptyContent();
  for (const k of ['description', 'definition', 'explanation', 'notes'] as const) content[k] = str(n[k]);
  for (const k of ['examples', 'applications', 'prerequisites', 'references'] as const) content[k] = list(n[k]);
  return content;
}

/** só preenche o que está vazio */
function blanks(existing: MapNode, content: ReturnType<typeof emptyContent>): Partial<MapNode> {
  const patch: Partial<MapNode> = {};
  for (const k of Object.keys(content) as Array<keyof typeof content>) {
    if (!existing[k].length && content[k].length) Object.assign(patch, { [k]: content[k] });
  }
  return patch;
}

/**
 * Importa SEM apagar nada: cada nó do arquivo é casado por id ou por nome sob o mesmo pai
 * (só com nós que já existiam). O que existe é mantido; o resto é acrescentado.
 * Nós sem caminho até a raiz (órfãos ou em ciclo) entram soltos sob EU e são contados.
 */
export function importBackup(store: Store, raw: unknown): { added: number; merged: number; orphans: number } {
  const data = raw as Partial<Backup>;
  if (data?.app !== 'nexus' || data.version !== 1 || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
    throw new Error('Este arquivo não é um backup do NEXUS');
  }
  if (data.nodes.length > MAX_NODES || data.edges.length > MAX_NODES * 3) throw new Error(`Backup grande demais (máximo de ${MAX_NODES} assuntos)`);
  const incoming = data.nodes.filter((n) => n && typeof n.id === 'string' && str(n.title).trim());
  const byParent = new Map<string, MapNode[]>();
  for (const n of incoming) {
    if (n.id === ROOT_ID) continue;
    const key = typeof n.parentId === 'string' ? n.parentId : ROOT_ID;
    let group = byParent.get(key);
    if (!group) byParent.set(key, (group = []));
    group.push(n);
  }
  const map = new Map<string, string>([[ROOT_ID, ROOT_ID]]);
  const before = new Set(store.nodes.keys());
  const used = new Set<string>();
  let added = 0, merged = 0, orphans = 0;
  store.run('Importar backup', (tx) => {
    const rootData = incoming.find((n) => n.id === ROOT_ID);
    if (rootData) {
      const patch = blanks(store.nodes.get(ROOT_ID)!, contentOf(rootData));
      if (Object.keys(patch).length) tx.update(ROOT_ID, patch);
    }
    const queue = [ROOT_ID];
    let next = 0, scan = 0;
    const bring = (n: MapNode, parent: string, siblings: Map<string, MapNode>) => {
      const content = contentOf(n);
      const title = str(n.title).trim().slice(0, MAX_TITLE).trim();
      let existing = before.has(n.id) ? store.nodes.get(n.id) : siblings.get(normalize(title));
      if (existing && used.has(existing.id)) existing = undefined;
      if (existing) {
        used.add(existing.id);
        const patch = { ...blanks(existing, content), ...progressToAdd(existing, n) };
        if (Object.keys(patch).length) tx.update(existing.id, patch);
        map.set(n.id, existing.id);
        merged++;
      } else {
        const pos = n.pos && Number.isFinite(n.pos.x) && Number.isFinite(n.pos.y) ? { pos: { x: n.pos.x, y: n.pos.y } } : {};
        map.set(n.id, tx.add(parent, {
          ...content, ...pos, id: uid(), title,
          collapsed: !!n.collapsed, mastery: Math.min(5, Math.max(0, Math.round(Number(n.mastery) || 0))),
          status: STATUSES.includes(n.status) ? n.status : 'novo',
          ...imported(n),
          ...habitOf(n),
          ...colorOf(n),
          createdAt: Number(n.createdAt) > 0 ? Number(n.createdAt) : Date.now(),
        }));
        added++;
      }
      queue.push(n.id);
    };
    const siblingsOf = (parent: string) => new Map(store.children(parent).filter((c) => before.has(c.id)).map((c) => [normalize(c.title), c]));
    for (;;) {
      for (; next < queue.length; next++) {
        const group = byParent.get(queue[next]!);
        if (!group) continue;
        const parent = map.get(queue[next]!)!;
        const siblings = siblingsOf(parent);
        for (const n of group) if (!map.has(n.id)) bring(n, parent, siblings);
      }
      while (scan < incoming.length && map.has(incoming[scan]!.id)) scan++;
      if (scan >= incoming.length) break;
      orphans++;
      bring(incoming[scan]!, ROOT_ID, siblingsOf(ROOT_ID));
    }
    for (const e of data.edges!) {
      const from = map.get(e?.from), to = map.get(e?.to);
      if (from && to && KINDS.includes(e.kind)) tx.connect(from, to, e.kind, str(e.label).slice(0, MAX_TITLE));
    }
  });
  return { added, merged, orphans };
}
