// Inicialização, roteador por hash, navegação inferior e service worker.
import { store } from './store.js';
import { initAutoSync } from './sync.js';
import { h, icon, toast } from './ui.js';
import * as home from './views/home.js';
import * as settings from './views/settings.js';
import * as tasks from './views/tasks.js';
import * as calendar from './views/calendar.js';
import * as projects from './views/projects.js';
import * as notes from './views/notes.js';
import * as stats from './views/stats.js';

const ROUTES = { inicio: home, tarefas: tasks, agenda: calendar, projetos: projects, notas: notes, produtividade: stats, ajustes: settings };
const NAV = [['inicio', 'Início', 'home'], ['tarefas', 'Tarefas', 'check'], ['agenda', 'Agenda', 'calendar'], ['projetos', 'Projetos', 'folder'], ['notas', 'Notas', 'note']];

let view = null;
let params = [];
let section = '';
let handle = null;
let lastHash = '';

function ensure(tag, id, cls) {
  let el = document.getElementById(id);
  if (!el) {
    el = h(tag, { class: cls, attrs: { id } });
    document.body.append(el);
  }
  return el;
}

function parseHash() {
  const [path, qs = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  const name = Object.hasOwn(ROUTES, parts[0]) ? parts[0] : 'inicio';
  return { name, params: parts.slice(1), query: new URLSearchParams(qs) };
}

function paintNav(nav) {
  if (!nav.querySelector('a')) {
    nav.append(...NAV.map(([name, label, ic]) => h('a', { class: 'nav-item', attrs: { href: `#/${name}` }, dataset: { section: name } }, icon(ic), h('span', {}, label))));
  }
  const active = section === 'produtividade' || section === 'ajustes' ? 'inicio' : section;
  for (const a of nav.querySelectorAll('a')) {
    const on = a.getAttribute('href') === `#/${active}`;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

function draw(query) {
  const main = ensure('main', 'view', '');
  handle?.destroy?.();
  handle = null;
  main.replaceChildren();
  handle = view.render(main, params, query) || null;
}

function route() {
  // cada entrada nova do histórico lembra de onde veio (usado pela seta voltar)
  if (!history.state) history.replaceState({ from: lastHash }, '');
  lastHash = location.hash || '#/inicio';
  const r = parseHash();
  view = ROUTES[r.name];
  params = r.params;
  section = r.name;
  draw(r.query);
  paintNav(ensure('nav', 'nav', 'bottom-nav'));
  window.scrollTo(0, 0);
}

function refresh() {
  if (handle?.onStoreChange) return handle.onStoreChange();
  const y = window.scrollY;
  draw(new URLSearchParams());
  window.scrollTo(0, y);
}

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  let asked = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked && hadController) location.reload(); });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    if (!reg) return;
    const offer = (worker) => toast('Nova versão disponível', {
      actionLabel: 'Atualizar',
      onAction: () => { asked = true; worker.postMessage('skipWaiting'); },
    });
    if (reg.waiting && hadController) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => { if (worker.state === 'installed' && hadController) offer(worker); });
    });
  }).catch((e) => console.warn('Service worker indisponível', e));
}

async function start() {
  try {
    await store.init();
  } catch (e) {
    console.error(e);
    toast('Não foi possível abrir o armazenamento do aparelho.');
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('orbita:storage-error', () => toast('Erro ao salvar. Verifique o espaço do aparelho.'));
  store.subscribe(refresh);
  // virada do dia com o app aberto ou em segundo plano
  let day = new Date().toDateString();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && day !== new Date().toDateString()) {
      day = new Date().toDateString();
      refresh();
    }
  });
  route();
  initAutoSync();
  registerSW();
}

start();
