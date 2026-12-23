import * as db from './db.js';

export const COLLECTIONS = ['tasks', 'events', 'projects', 'notes'];
const cache = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map()]));
const listeners = new Set();
let channel = null;
let initPromise = null;
let pending = false;

export function uid() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));

// ---------- saneamento de dados importados/sincronizados ----------
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (v, max = 100000) => (typeof v === 'string' ? v.slice(0, max) : '');
const date = (v) => {
  if (typeof v !== 'string' || !DATE.test(v)) return '';
  const [y, m, d] = v.split('-').map(Number);
  const real = new Date(Date.UTC(y, m - 1, d));
  return real.getUTCMonth() === m - 1 && real.getUTCDate() === d ? v : ''; // recusa 2030-02-31
};
const time = (v) => (typeof v === 'string' && TIME.test(v) ? v : '');
const stamp = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : '');

const SHAPES = {
  tasks: (i) => ({
    title: str(i.title, 500), notes: str(i.notes), due: date(i.due), time: time(i.time),
    priority: [1, 2, 3].includes(i.priority) ? i.priority : 2, projectId: str(i.projectId, 80),
    done: !!i.done, completedAt: stamp(i.completedAt),
    subtasks: Array.isArray(i.subtasks) ? i.subtasks.filter(Boolean).map((s) => ({ id: str(s.id, 80) || uid(), title: str(s.title, 500), done: !!s.done })) : [],
    repeat: ['daily', 'weekly', 'monthly'].includes(i.repeat) ? i.repeat : '',
    spawnedNext: !!i.spawnedNext, repeatDay: Number.isInteger(i.repeatDay) ? i.repeatDay : 0,
  }),
  events: (i) => ({
    title: str(i.title, 500), date: date(i.date), start: time(i.start), end: time(i.end),
    location: str(i.location, 500), notes: str(i.notes), projectId: str(i.projectId, 80),
  }),
  projects: (i) => ({
    name: str(i.name, 200), description: str(i.description), color: /^#[0-9a-f]{6}$/i.test(i.color) ? i.color : '#3b82f6',
    due: date(i.due), status: ['ativo', 'pausado', 'concluido'].includes(i.status) ? i.status : 'ativo',
  }),
  notes: (i) => ({ title: str(i.title, 500), body: str(i.body, 500000), pinned: !!i.pinned, projectId: str(i.projectId, 80) }),
};

export function sanitize(col, i) {
  if (!i || typeof i !== 'object' || typeof i.id !== 'string' || !i.id || i.id.length > 120) return null;
  const updatedAt = stamp(i.updatedAt) || new Date(0).toISOString();
  return { id: i.id, ...SHAPES[col](i), createdAt: stamp(i.createdAt) || updatedAt, updatedAt, ...(i.deleted ? { deleted: true } : {}) };
}

/** Vence o mais recente; em empate, a exclusão; ainda empatado, o conteúdo maior (determinístico). */
export function newer(a, b) {
  if (!a) return b;
  if (!b) return a;
  const ta = Date.parse(a.updatedAt) || 0;
  const tb = Date.parse(b.updatedAt) || 0;
  if (ta !== tb) return ta > tb ? a : b;
  if (!!a.deleted !== !!b.deleted) return a.deleted ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

/** Mescla dois conjuntos {tasks:[],...}. Função pura. */
export function mergeData(local = {}, remote = {}) {
  const out = {};
  for (const col of COLLECTIONS) {
    const map = new Map();
    for (const it of [...(local[col] || []), ...(remote[col] || [])]) map.set(it.id, newer(map.get(it.id), it));
    out[col] = [...map.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  return out;
}

// ---------- estado ----------
function emit(origin) {
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    for (const fn of [...listeners]) {
      try { fn(origin); } catch (e) { console.error(e); }
    }
  });
}

async function persist(records) {
  try {
    await db.writeMany(records);
    channel?.postMessage('changed');
  } catch (e) {
    console.error(e);
    globalThis.dispatchEvent?.(new CustomEvent('orbita:storage-error'));
    throw e;
  }
}

async function reload() {
  for (const r of await db.readAll()) {
    const map = cache[r.col];
    if (map) map.set(r.id, newer(map.get(r.id), r.item));
  }
}

function stampAfter(prev) {
  // garante que a edição local vença mesmo com relógio atrasado em relação a outro aparelho
  const t = Math.max(Date.now(), prev ? (Date.parse(prev.updatedAt) || 0) + 1 : 0);
  return new Date(t).toISOString();
}

function put(col, item) {
  cache[col].set(item.id, item);
  emit('local');
  return persist([{ col, id: item.id, item }]).then(() => clone(item));
}

export const store = {
  init() {
    initPromise ||= (async () => {
      await reload();
      if (typeof BroadcastChannel !== 'undefined' && typeof window !== 'undefined') {
        channel = new BroadcastChannel('orbita');
        channel.onmessage = (e) => {
          if (e.data === 'wiped') for (const c of COLLECTIONS) cache[c].clear();
          reload().then(() => emit('external'));
        };
      }
      globalThis.navigator?.storage?.persist?.().catch(() => {});
    })();
    return initPromise;
  },
  all(col) {
    return [...cache[col].values()].filter((i) => !i.deleted).map(clone);
  },
  get(col, id) {
    const i = cache[col].get(id);
    return i && !i.deleted ? clone(i) : null;
  },
  save(col, obj) {
    const prev = obj.id ? cache[col].get(obj.id) : null;
    const updatedAt = stampAfter(prev);
    const item = { ...clone(prev || {}), ...clone(obj), id: obj.id || uid(), updatedAt };
    item.createdAt ||= updatedAt;
    delete item.deleted;
    return put(col, item);
  },
  remove(col, id) {
    const prev = cache[col].get(id);
    if (!prev) return Promise.resolve(null);
    return put(col, { ...prev, deleted: true, updatedAt: stampAfter(prev) });
  },
  restore(col, id) {
    const prev = cache[col].get(id);
    if (!prev) return Promise.resolve(null);
    const item = { ...prev, updatedAt: stampAfter(prev) };
    delete item.deleted;
    return put(col, item);
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Todos os registros, inclusive exclusões (para backup/sincronização). */
  snapshot() {
    return Object.fromEntries(COLLECTIONS.map((c) => [c, [...cache[c].values()].map(clone)]));
  },
  exportData() {
    return { app: 'orbita', version: 1, exportedAt: new Date().toISOString(), data: this.snapshot() };
  },
  /** Mescla um backup (objeto ou texto JSON). Retorna quantos registros mudaram. */
  async importData(input, origin = 'import') {
    const doc = typeof input === 'string' ? JSON.parse(input) : input;
    if (!doc || doc.app !== 'orbita' || doc.version !== 1 || typeof doc.data !== 'object' || !doc.data) {
      throw new Error('Arquivo de backup inválido.');
    }
    const records = [];
    for (const col of COLLECTIONS) {
      for (const raw of Array.isArray(doc.data[col]) ? doc.data[col] : []) {
        const item = sanitize(col, raw);
        if (!item) continue;
        const cur = cache[col].get(item.id);
        if (cur) {
          const mine = sanitize(col, cur);
          if (JSON.stringify(mine) === JSON.stringify(item) || newer(mine, item) === mine) continue;
        }
        cache[col].set(item.id, item);
        records.push({ col, id: item.id, item });
      }
    }
    if (records.length) {
      emit(origin);
      await persist(records);
    }
    return records.length;
  },
  async wipe() {
    await db.clearAll();
    for (const c of COLLECTIONS) cache[c].clear();
    channel?.postMessage('wiped');
    emit('local');
  },
};
