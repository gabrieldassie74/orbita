import { upgrade } from './learning';
import type { Database } from './db';
import { emptyContent, ROOT_ID, type Change, type Edge, type EdgeKind, type HistoryEntry, type MapNode } from './types';

const HISTORY_LIMIT = 200;
/** título gigante travaria o desenho a cada abertura */
export const MAX_TITLE = 200;
const cut = (s: string) => s.trim().slice(0, MAX_TITLE).trim();
export const uid = () => crypto.randomUUID();
export const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export type NewNode = Partial<Omit<MapNode, 'id' | 'parentId' | 'title'>> & { title: string; id?: string };

/** Operações de uma transação. Só existem dentro de Store.run. */
export class Tx {
  readonly nodes = new Map<string, Change<MapNode>>();
  readonly edges = new Map<string, Change<Edge>>();
  constructor(private store: Store) {}

  private setNode(id: string, after: MapNode | null) {
    const before = this.nodes.get(id)?.before ?? this.store.nodes.get(id) ?? null;
    this.nodes.set(id, { before, after });
    this.store.applyNode(id, after);
  }
  private setEdge(id: string, after: Edge | null) {
    const before = this.edges.get(id)?.before ?? this.store.edges.get(id) ?? null;
    this.edges.set(id, { before, after });
    this.store.applyEdge(id, after);
  }

  add(parentId: string, data: NewNode): string {
    if (!this.store.nodes.has(parentId)) throw new Error('Nó pai não existe mais');
    const title = cut(data.title);
    if (!title) throw new Error('O nome não pode ficar vazio');
    const now = Date.now();
    const id = data.id ?? uid();
    this.setNode(id, {
      ...emptyContent(), collapsed: false, mastery: 0, status: 'novo',
      createdAt: now, understanding: 0, ...data, id, parentId, title, updatedAt: now,
    });
    return id;
  }

  update(id: string, patch: Partial<Omit<MapNode, 'id' | 'parentId' | 'createdAt'>>) {
    const node = this.store.nodes.get(id);
    if (!node) return;
    if (patch.title !== undefined && !patch.title.trim()) throw new Error('O nome não pode ficar vazio');
    if (patch.title !== undefined) patch = { ...patch, title: cut(patch.title) };
    this.setNode(id, { ...node, ...patch, updatedAt: Date.now() });
  }

  /** Muda o pai. Recusa ciclos. */
  move(id: string, parentId: string) {
    const node = this.store.nodes.get(id);
    if (!node || id === ROOT_ID) throw new Error('Este nó não pode ser movido');
    if (!this.store.nodes.has(parentId)) throw new Error('Destino não existe');
    if (this.store.path(parentId).some((n) => n.id === id)) throw new Error('Um nó não pode ficar dentro dele mesmo');
    const { pos: _pos, ...rest } = node;
    this.setNode(id, { ...rest, parentId, updatedAt: Date.now() });
  }

  /** Exclui o nó, todos os descendentes e as ligações deles. A raiz nunca é excluída. */
  remove(id: string) {
    if (id === ROOT_ID || !this.store.nodes.has(id)) return;
    for (const n of this.store.subtree(id).reverse()) {
      for (const e of this.store.edgesOf(n.id)) this.setEdge(e.id, null);
      this.setNode(n.id, null);
    }
  }

  connect(from: string, to: string, kind: EdgeKind = 'relacionado', label = ''): string | null {
    if (from === to || !this.store.nodes.has(from) || !this.store.nodes.has(to)) return null;
    const dup = this.store.edgesOf(from).find((e) => e.kind === kind &&
      ((e.from === from && e.to === to) || (kind === 'relacionado' && e.from === to && e.to === from)));
    if (dup) return dup.id;
    const id = uid();
    this.setEdge(id, { id, from, to, kind, label });
    return id;
  }

  disconnect(edgeId: string) {
    if (this.store.edges.has(edgeId)) this.setEdge(edgeId, null);
  }
}

export class Store {
  readonly nodes = new Map<string, MapNode>();
  readonly edges = new Map<string, Edge>();
  private kids = new Map<string, Set<string>>();
  private links = new Map<string, Set<string>>();
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private seq = 0;

  /** quando o mapa mudou pela última vez, inclusive excluir, ligar e desfazer */
  lastChangeAt = 0;
  private listeners = new Set<() => void>();
  private queue: Promise<void> = Promise.resolve();
  /** chamado quando a gravação no aparelho falha */
  onSaveError: (e: unknown) => void = () => {};

  private constructor(private db: Database) {}

  static async load(db: Database): Promise<Store> {
    const s = new Store(db);
    for (const n of await db.all<MapNode>('nodes')) s.applyNode(n.id, n);
    // converte o que veio de versões anteriores; mastery e status antigos ficam guardados
    const old = [...s.nodes.values()].filter((n) => n.understanding === undefined).map((n) => upgrade(n, Date.now()));
    for (const n of old) s.applyNode(n.id, n);
    if (old.length) await db.write({ nodes: old.map((n) => [n.id, n]) });
    for (const e of await db.all<Edge>('edges')) s.applyEdge(e.id, e);
    const history = (await db.all<HistoryEntry>('history')).sort((a, b) => a.seq - b.seq);
    const cursor = (await db.get<number>('meta', 'cursor')) ?? 0;
    // passos antigos também: desfazer não pode devolver um nó no formato velho
    const stale = history.filter((h) => h.nodes.some((c) => [c.before, c.after].some((n) => n && n.understanding === undefined)));
    const at = Date.now();
    for (const h of stale) h.nodes = h.nodes.map((c) => ({ before: c.before && upgrade(c.before, at), after: c.after && upgrade(c.after, at) }));
    if (stale.length) await db.write({ history: stale.map((h) => [h.seq, h]) });
    s.undoStack = history.filter((h) => h.seq <= cursor);
    s.redoStack = history.filter((h) => h.seq > cursor).reverse();
    s.seq = history.at(-1)?.seq ?? 0;
    s.lastChangeAt = (await db.get<number>('meta', 'changedAt')) ?? 0;
    if (!s.nodes.has(ROOT_ID)) {
      const now = Date.now();
      const root: MapNode = { ...emptyContent(), id: ROOT_ID, parentId: null, title: 'EU', collapsed: false, mastery: 0, status: 'novo', createdAt: now, updatedAt: now };
      s.applyNode(ROOT_ID, root);
      await db.write({ nodes: [[ROOT_ID, root]] });
    }
    return s;
  }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit() { for (const fn of this.listeners) fn(); }

  /** @internal */
  applyNode(id: string, node: MapNode | null) {
    const old = this.nodes.get(id);
    if (old?.parentId) this.kids.get(old.parentId)?.delete(id);
    if (!node) { this.nodes.delete(id); return; }
    this.nodes.set(id, node);
    if (node.parentId) {
      let set = this.kids.get(node.parentId);
      if (!set) this.kids.set(node.parentId, (set = new Set()));
      set.add(id);
    }
  }
  /** @internal */
  applyEdge(id: string, edge: Edge | null) {
    const old = this.edges.get(id);
    if (old) for (const end of [old.from, old.to]) this.links.get(end)?.delete(id);
    if (!edge) { this.edges.delete(id); return; }
    this.edges.set(id, edge);
    for (const end of [edge.from, edge.to]) {
      let set = this.links.get(end);
      if (!set) this.links.set(end, (set = new Set()));
      set.add(id);
    }
  }

  children(id: string): MapNode[] {
    const out = [...(this.kids.get(id) ?? [])].map((k) => this.nodes.get(k)!);
    return out.sort((a, b) => a.createdAt - b.createdAt || a.title.localeCompare(b.title));
  }
  edgesOf(id: string): Edge[] { return [...(this.links.get(id) ?? [])].map((e) => this.edges.get(e)!); }

  /** da raiz até o nó, inclusive */
  path(id: string): MapNode[] {
    const out: MapNode[] = [];
    const seen = new Set<string>();
    for (let n = this.nodes.get(id); n && !seen.has(n.id); n = n.parentId ? this.nodes.get(n.parentId) : undefined) {
      seen.add(n.id);
      out.unshift(n);
    }
    return out;
  }

  /** o nó e todos os descendentes, pais antes dos filhos */
  subtree(id: string): MapNode[] {
    const root = this.nodes.get(id);
    if (!root) return [];
    const out = [root];
    for (let i = 0; i < out.length; i++) for (const child of this.children(out[i]!.id)) out.push(child);
    return out;
  }

  search(query: string, limit = 50): MapNode[] {
    const q = normalize(query);
    if (!q) return [];
    const scored: Array<[number, MapNode]> = [];
    for (const n of this.nodes.values()) {
      const t = normalize(n.title);
      let score = t === q ? 0 : t.startsWith(q) ? 1 : t.includes(q) ? 2 : -1;
      if (score < 0) {
        const body = normalize([n.description, n.definition, n.explanation, n.notes, ...n.examples, ...n.applications].join(' '));
        if (body.includes(q)) score = 3;
      }
      if (score >= 0) scored.push([score, n]);
    }
    return scored.sort((a, b) => a[0] - b[0] || a[1].title.localeCompare(b[1].title)).slice(0, limit).map((s) => s[1]);
  }

  /** Executa uma transação atômica que vira um passo de "desfazer". */
  run<T>(label: string, fn: (tx: Tx) => T): T {
    const tx = new Tx(this);
    let result: T;
    try {
      result = fn(tx);
    } catch (e) {
      for (const [id, c] of tx.edges) this.applyEdge(id, c.before);
      for (const [id, c] of tx.nodes) this.applyNode(id, c.before);
      throw e;
    }
    if (!tx.nodes.size && !tx.edges.size) return result;
    const entry: HistoryEntry = { seq: ++this.seq, label, at: Date.now(), nodes: [...tx.nodes.values()], edges: [...tx.edges.values()] };
    const dropped = [...this.redoStack.map((h) => h.seq)];
    this.redoStack = [];
    this.undoStack.push(entry);
    while (this.undoStack.length > HISTORY_LIMIT) dropped.push(this.undoStack.shift()!.seq);
    this.persist({
      nodes: [...tx.nodes].map(([id, c]) => [id, c.after]),
      edges: [...tx.edges].map(([id, c]) => [id, c.after]),
      history: [...dropped.map((s) => [s, null] as [number, null]), [entry.seq, entry]],
      meta: [['cursor', entry.seq]],
    });
    this.emit();
    return result;
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  undo(): string | null { return this.step(this.undoStack, this.redoStack, 'before'); }
  redo(): string | null { return this.step(this.redoStack, this.undoStack, 'after'); }

  private step(from: HistoryEntry[], to: HistoryEntry[], side: 'before' | 'after'): string | null {
    const entry = from.pop();
    if (!entry) return null;
    to.push(entry);
    const nodes = entry.nodes.map((c) => [(c.before ?? c.after)!.id, c[side]] as [string, MapNode | null]);
    const edges = entry.edges.map((c) => [(c.before ?? c.after)!.id, c[side]] as [string, Edge | null]);
    for (const [id, n] of nodes) this.applyNode(id, n);
    for (const [id, e] of edges) this.applyEdge(id, e);
    this.persist({ nodes, edges, meta: [['cursor', this.undoStack.at(-1)?.seq ?? 0]] });
    this.emit();
    return entry.label;
  }

  private persist(w: Parameters<Database['write']>[0]) {
    if (w.nodes?.length || w.edges?.length) {
      this.lastChangeAt = Date.now();
      w = { ...w, meta: [...(w.meta ?? []), ['changedAt', this.lastChangeAt]] };
    }
    this.queue = this.queue.then(() => this.db.write(w)).catch((e) => { this.failed = true; this.onSaveError(e); });
  }
  private failed = false;
  /** resolve quando tudo está no disco; rejeita se alguma gravação falhou */
  async flush() {
    await this.queue;
    if (this.failed) { this.failed = false; throw new Error('Não foi possível salvar no aparelho.'); }
  }

  /** Apaga o histórico de desfazer (que guarda textos já excluídos). O mapa não muda. */
  clearHistory() {
    const seqs = [...this.undoStack, ...this.redoStack].map((h) => [h.seq, null] as [number, null]);
    this.undoStack = [];
    this.redoStack = [];
    this.persist({ history: seqs, meta: [['cursor', this.seq]] });
    this.emit();
    return this.flush();
  }
}
