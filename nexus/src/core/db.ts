import type { Edge, HistoryEntry, MapNode } from './types';

export interface Write {
  nodes?: Array<[string, MapNode | null]>;
  edges?: Array<[string, Edge | null]>;
  history?: Array<[number, HistoryEntry | null]>;
  meta?: Array<[string, unknown]>;
}

const STORES = ['nodes', 'edges', 'history', 'meta'] as const;

const done = <T>(req: IDBRequest<T>) => new Promise<T>((ok, fail) => {
  req.onsuccess = () => ok(req.result);
  req.onerror = () => fail(req.error);
});

export class Database {
  private constructor(private idb: IDBDatabase) {}

  static async open(name = 'nexus'): Promise<Database> {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    const idb = await done(req);
    idb.onversionchange = () => idb.close();
    return new Database(idb);
  }

  /** Grava tudo numa única transação: ou entra inteiro, ou não entra. */
  write(w: Write): Promise<void> {
    return new Promise((ok, fail) => {
      const tx = this.idb.transaction([...STORES], 'readwrite', { durability: 'strict' });
      tx.oncomplete = () => ok();
      tx.onabort = tx.onerror = () => fail(tx.error ?? new Error('Falha ao gravar'));
      for (const name of STORES) {
        for (const [key, value] of (w[name] ?? []) as Array<[IDBValidKey, unknown]>) {
          const store = tx.objectStore(name);
          if (value === null || value === undefined) store.delete(key);
          else store.put(value, key);
        }
      }
    });
  }

  all<T>(store: (typeof STORES)[number]): Promise<T[]> {
    return done(this.idb.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
  }

  get<T>(store: (typeof STORES)[number], key: IDBValidKey): Promise<T | undefined> {
    return done(this.idb.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
  }

  close() { this.idb.close(); }
}
