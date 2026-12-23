import { normalize, uid, type Store } from './store';
import { emptyContent, ROOT_ID, type Edge, type EdgeKind, type MapNode, type Status } from './types';

export interface Backup { app: 'nexus'; version: 1; exportedAt: string; nodes: MapNode[]; edges: Edge[] }

export function exportBackup(store: Store): Backup {
  return { app: 'nexus', version: 1, exportedAt: new Date().toISOString(), nodes: store.subtree(ROOT_ID), edges: [...store.edges.values()] };
}

const STATUSES: Status[] = ['novo', 'estudando', 'revisar', 'dominado'];
const KINDS: EdgeKind[] = ['relacionado', 'prerequisito', 'aplicacao', 'complementa'];
const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 100_000) : '');
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').map(str).slice(0, 500) : []);

/**
 * Importa SEM apagar nada: cada nó do arquivo é casado por id ou por nome sob o mesmo pai.
 * O que já existe é mantido (só campos vazios são preenchidos); o resto é acrescentado.
 */
export function importBackup(store: Store, raw: unknown): { added: number; merged: number } {
  const data = raw as Partial<Backup>;
  if (data?.app !== 'nexus' || data.version !== 1 || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
    throw new Error('Este arquivo não é um backup do NEXUS');
  }
  const incoming = data.nodes.filter((n) => n && typeof n.id === 'string' && str(n.title).trim());
  const byParent = new Map<string, MapNode[]>();
  for (const n of incoming) {
    const key = n.id === ROOT_ID ? '' : typeof n.parentId === 'string' ? n.parentId : ROOT_ID;
    const siblings = byParent.get(key);
    if (siblings) siblings.push(n); else byParent.set(key, [n]);
  }
  const map = new Map<string, string>([[ROOT_ID, ROOT_ID]]);
  let added = 0, merged = 0;
  const now = Date.now();
  // títulos já presentes sob cada pai (evita reordenar os irmãos a cada item)
  const titles = new Map<string, Map<string, string>>();
  const titlesOf = (parent: string) => {
    let t = titles.get(parent);
    if (!t) titles.set(parent, (t = new Map(store.children(parent).map((c) => [normalize(c.title), c.id]))));
    return t;
  };
  store.run('Importar backup', (tx) => {
    const queue = [ROOT_ID];
    for (let i = 0; i < queue.length; i++) {
      const oldParent = queue[i]!;
      const parent = map.get(oldParent)!;
      for (const n of byParent.get(oldParent) ?? []) {
        if (map.has(n.id)) continue;
        const content = emptyContent();
        for (const k of ['description', 'definition', 'explanation', 'notes'] as const) content[k] = str(n[k]);
        for (const k of ['examples', 'applications', 'prerequisites', 'references'] as const) content[k] = list(n[k]);
        const title = normalize(n.title);
        const existing = store.nodes.get(n.id) ?? store.nodes.get(titlesOf(parent).get(title) ?? '');
        if (existing) {
          const patch: Partial<MapNode> = {};
          for (const k of Object.keys(content) as Array<keyof typeof content>) {
            if (!existing[k].length && content[k].length) Object.assign(patch, { [k]: content[k] });
          }
          if (Object.keys(patch).length) tx.update(existing.id, patch);
          map.set(n.id, existing.id);
          merged++;
        } else {
          const pos = n.pos && Number.isFinite(n.pos.x) && Number.isFinite(n.pos.y) ? { pos: { x: n.pos.x, y: n.pos.y } } : {};
          const id = uid();
          titlesOf(parent).set(title, id);
          map.set(n.id, tx.add(parent, {
            ...content, ...pos, id, title: str(n.title),
            // mantém a ordem original entre irmãos
            createdAt: Number.isFinite(n.createdAt) ? n.createdAt : now + i,
            collapsed: !!n.collapsed, mastery: Math.min(5, Math.max(0, Math.round(Number(n.mastery) || 0))),
            status: STATUSES.includes(n.status) ? n.status : 'novo',
          }));
          added++;
        }
        queue.push(n.id);
      }
    }
    for (const e of data.edges!) {
      const from = map.get(e?.from), to = map.get(e?.to);
      if (from && to && KINDS.includes(e.kind)) tx.connect(from, to, e.kind, str(e.label));
    }
  });
  return { added, merged };
}
