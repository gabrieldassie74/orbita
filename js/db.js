// Persistência em IndexedDB, com localStorage como reserva.
const NAME = 'orbita';
const LS_KEY = 'orbita:data';
let dbPromise = null;
let db = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('items', { keyPath: ['col', 'id'] });
      req.onsuccess = () => {
        db = req.result;
        db.onversionchange = () => { db.close(); db = null; dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

function readLS() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch { return []; }
}

export async function readAll() {
  const d = await open();
  if (!d) return readLS();
  return new Promise((resolve, reject) => {
    const req = d.transaction('items').objectStore('items').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function writeIDB(d, records) {
  return new Promise((resolve, reject) => {
    const tx = d.transaction('items', 'readwrite');
    for (const r of records) tx.objectStore('items').put(r);
    tx.commit?.(); // grava mesmo se a página estiver sendo fechada
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/** records: [{col, id, item}]. Com o banco já aberto a transação começa de forma síncrona. */
export async function writeMany(records) {
  if (db) return writeIDB(db, records);
  const d = await open();
  if (d) return writeIDB(d, records);
  const map = new Map(readLS().map((r) => [r.col + '/' + r.id, r]));
  for (const r of records) map.set(r.col + '/' + r.id, r);
  localStorage.setItem(LS_KEY, JSON.stringify([...map.values()]));
}

export async function clearAll() {
  const d = await open();
  localStorage.removeItem(LS_KEY); // a reserva também pode ter dados
  if (!d) return;
  return new Promise((resolve, reject) => {
    const tx = d.transaction('items', 'readwrite');
    tx.objectStore('items').clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
