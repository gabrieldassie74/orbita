// Sincronização opcional via Gist secreto do GitHub, com criptografia opcional (AES-GCM).
// O token e a senha ficam só neste aparelho e nunca entram no backup.
import { store, mergeData, sanitize, COLLECTIONS } from './store.js';

const KEY = 'orbita:sync';
const FILE = 'orbita-backup.json';
const API = 'https://api.github.com';
const listeners = new Set();
let running = null;
let timer = null;
let state = 'idle';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
function persist(cfg) { localStorage.setItem(KEY, JSON.stringify(cfg)); notify(); }
function notify() { for (const fn of listeners) fn(getStatus()); }

export function getConfig() {
  const c = load();
  return { token: c.token || '', gistId: c.gistId || '', passphrase: c.passphrase || '', auto: c.auto !== false, lastSync: c.lastSync || '', lastError: c.lastError || '' };
}
export function setConfig(partial) { persist({ ...load(), ...partial }); }
export function isConfigured() { return !!load().token; }
export function disconnect() { localStorage.removeItem(KEY); notify(); }
export function getStatus() {
  const c = getConfig();
  return { state, configured: !!c.token, lastSync: c.lastSync, lastError: c.lastError };
}
export function onStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// ---------- criptografia ----------
const b64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encrypt(text, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pass, salt), new TextEncoder().encode(text));
  return JSON.stringify({ app: 'orbita', enc: 1, salt: b64(salt), iv: b64(iv), data: b64(data) });
}
export async function decrypt(content, pass) {
  let doc;
  try { doc = JSON.parse(content); } catch { throw new Error('O backup no Gist está corrompido.'); }
  if (!doc?.enc) return doc;
  if (!pass) throw new Error('O backup está criptografado: informe a senha de sincronização.');
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(doc.iv) }, await deriveKey(pass, unb64(doc.salt)), unb64(doc.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch { throw new Error('Senha de sincronização incorreta.'); }
}

// ---------- GitHub ----------
async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      ...options, cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${load().token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    });
  } catch { throw new Error('Sem conexão com o GitHub.'); }
  if (res.status === 401) throw new Error('Token inválido ou expirado.');
  if (res.status === 403 || res.status === 429) throw new Error('O GitHub recusou o acesso (permissão "gist" ou limite de uso).');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Erro do GitHub (${res.status}).`);
  return res.json();
}

async function findGist() {
  for (let page = 1; page <= 5; page++) {
    const list = await api(`/gists?per_page=100&page=${page}`);
    const found = list?.find((g) => g.files?.[FILE]);
    if (found) return found.id;
    if (!list || list.length < 100) break;
  }
  return '';
}

async function readRemote(id) {
  const gist = await api(`/gists/${encodeURIComponent(id)}`);
  const file = gist?.files?.[FILE];
  if (!file) return null;
  if (!file.truncated) return file.content;
  // acima de 10 MB a API só entrega o arquivo completo via git
  if (file.size > 10 * 1024 * 1024) throw new Error('O backup no Gist passou de 10 MB. Use exportar/importar em Ajustes.');
  const res = await fetch(file.raw_url, { cache: 'no-store' });
  if (!res.ok) throw new Error('Não foi possível baixar o backup.');
  return res.text();
}

// compara já saneado: registro sem um campo opcional é igual ao que tem o valor padrão
// (sem isso dois aparelhos regravariam o Gist um para o outro a cada sincronização)
const clean = (data) => Object.fromEntries(COLLECTIONS.map((c) => [c, (data[c] || []).map((i) => sanitize(c, i)).filter(Boolean)]));
const canonical = (data) => JSON.stringify(mergeData(clean(data), {}), (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((key) => [key, v[key]])) : v));

async function run() {
  const cfg = getConfig();
  if (!cfg.token) throw new Error('Configure o token do GitHub primeiro.');
  await store.init();
  let id = cfg.gistId || (await findGist());
  let content = id ? await readRemote(id) : null;
  if (id && content === null) { // gist apagado
    id = await findGist();
    content = id ? await readRemote(id) : null;
  }
  let remote = null;
  let changed = 0;
  if (content) {
    remote = await decrypt(content, cfg.passphrase);
    if (!load().token) return { changed }; // desconectado ou apagado durante a sincronização
    changed = await store.importData(remote, 'sync');
  }
  const local = store.snapshot();
  const encryptionMatches = content && !!cfg.passphrase === /"enc":1/.test(content.slice(0, 40));
  const same = remote && encryptionMatches && COLLECTIONS.every((c) => Array.isArray(remote.data?.[c])) && canonical(remote.data) === canonical(local);
  if (!same) {
    const json = JSON.stringify(store.exportData());
    const body = { files: { [FILE]: { content: cfg.passphrase ? await encrypt(json, cfg.passphrase) : json } } };
    let saved = id ? await api(`/gists/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) }) : null;
    saved ||= await api('/gists', { method: 'POST', body: JSON.stringify({ ...body, description: 'Órbita — backup', public: false }) });
    if (!saved) throw new Error('O token não tem permissão para gravar Gists.');
    id = saved.id;
  }
  if (!load().token) return { changed }; // desconectado durante a sincronização
  setConfig({ gistId: id, lastSync: new Date().toISOString(), lastError: '' });
  return { changed };
}

/** Uma sincronização por vez. Rejeita com mensagem em português. */
export function syncNow() {
  if (running) return running;
  state = 'syncing'; notify();
  running = run()
    .catch((e) => { if (load().token) setConfig({ lastError: e.message }); throw e; })
    .finally(() => { running = null; state = 'idle'; notify(); });
  return running;
}

export function initAutoSync() {
  const can = () => isConfigured() && getConfig().auto && navigator.onLine;
  const go = () => {
    clearTimeout(timer);
    timer = null;
    if (!can()) return;
    // uma sincronização em andamento pode já ter lido os dados: repete depois para não deixar a mudança para trás
    if (running) { schedule(); return; }
    syncNow().catch(() => {});
  };
  const schedule = () => { clearTimeout(timer); timer = setTimeout(go, 5000); };
  store.subscribe((origin) => { if (origin === 'local' || origin === 'import') schedule(); });
  window.addEventListener('online', go);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' || timer) go();
  });
  go();
}
