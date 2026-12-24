import './ui/styles.css';
import { CanvasView } from './canvas/view';
import { Database } from './core/db';
import { MAX_CHILDREN } from './core/layout';
import { Store } from './core/store';
import { ROOT_ID, type EdgeKind } from './core/types';
import { openAiPanel } from './ui/ai-panel';
import type { App } from './ui/app';
import { h, popSheet, toast } from './ui/dom';
import { openAddChild, openNodeSheet } from './ui/node-sheet';
import { backupOverdue } from './core/reminders';
import { isDesktop, openIntro } from './ui/intro';
import { openOverview } from './ui/overview';
import { syncReminders } from './ui/reminders';
import { openSearch } from './ui/search';
import { clearExports, openSettings } from './ui/settings';

async function start() {
  const db = await Database.open();
  const store = await Store.load(db);
  const canvas = document.getElementById('map') as HTMLCanvasElement;
  const chrome = document.getElementById('chrome')!;

  const saved = await db.get<string>('meta', 'focus');
  let focusId = saved && store.nodes.has(saved) ? saved : ROOT_ID;
  const trail: string[] = [];
  let connecting: { from: string; kind: EdgeKind; label: string } | null = null;

  const remember = () => { db.write({ meta: [['focus', focusId]] }).catch(() => {}); };

  let skipPop = false;
  /** subir não conta como avanço: o voltar nunca desce. Apaga do histórico o que ficou abaixo do destino */
  const goingUp = (to: string) => {
    if (!store.path(focusId).some((n) => n.id === to)) return false;
    const below = (id: string) => store.nodes.has(id) && store.path(id).some((n) => n.id === to);
    let dropped = 0;
    while (trail.length && below(trail[trail.length - 1]!)) { trail.pop(); dropped++; }
    if (dropped) { skipPop = true; history.go(-dropped); }
    return true;
  };

  const focus = (id: string, record = true) => {
    if (!store.nodes.has(id) || id === focusId) return view.recenter();
    if (record && !goingUp(id)) { trail.push(focusId); history.pushState({ view: trail.length }, ''); }
    focusId = id;
    shown = store.children(id).length;
    view.show(id, { animate: true });
    remember();
    render();
  };

  const view = new CanvasView(canvas, store, {
    onSelect: (id) => focus(id),
    onClimbed: (id) => {
      if (!goingUp(id)) { trail.push(focusId); history.pushState({ view: trail.length }, ''); }
      focusId = id;
      shown = store.children(id).length;
      remember();
      render();
    },
    onOpen: (id) => app.openNode(id),
    onMoved: (id, pos) => store.run('Mover', (tx) => tx.update(id, { pos })),
    onConnectTarget: (to) => {
      const c = connecting;
      connecting = null;
      view.connectMode = false;
      if (c && to) {
        const made = store.run('Conectar', (tx) => tx.connect(c.from, to, c.kind, c.label));
        toast(made ? 'Conexão criada' : 'Não é possível conectar um assunto a ele mesmo');
      }
      render();
    },
  });

  const app: App = {
    store, db, view,
    focus: (id) => focus(id),
    get focusId() { return focusId; },
    openNode: (id) => openNodeSheet(app, id, (from, kind, label) => {
      connecting = { from, kind, label };
      view.connectMode = true;
      render();
    }),
    openSearch: () => openSearch(app),
    openAi: (id) => openAiPanel(app, id),
    openSettings: () => openSettings(app),
  };

  // no computador cada botão da barra mostra a tecla que faz o mesmo
  const icon = (glyph: string, label: string, key: string, onclick: () => void, extra: Record<string, unknown> = {}) =>
    h('button', { class: 'dock-btn', onclick, 'aria-keyshortcuts': isDesktop() ? key : undefined, ...extra }, h('span', { 'aria-hidden': 'true' }, glyph), h('small', {}, label), isDesktop() && h('kbd', { 'aria-hidden': 'true' }, key));

  // a barra de baixo pode ser recolhida; a escolha vale também na próxima vez
  let dockMin = localStorage.getItem('dockMin') === '1';
  const toggleDock = () => { dockMin = !dockMin; localStorage.setItem('dockMin', dockMin ? '1' : '0'); render(); };

  /** caminho do que está na tela: diz para onde ir se o ramo aberto deixar de existir */
  let lastPath: string[] = [];

  function render() {
    const path = store.path(focusId);
    lastPath = path.map((n) => n.id);
    const crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Caminho' },
      ...path.map((n) => h('button', { onclick: () => focus(n.id), 'aria-current': n.id === focusId ? 'page' : undefined }, n.title)));
    const pages = Math.ceil(store.children(focusId).length / MAX_CHILDREN);
    const top = h('div', { class: 'topbar' }, crumbs,
      h('button', { class: 'icon-btn', 'aria-label': 'Mapa inteiro', title: 'Mapa inteiro (M)', onclick: () => openOverview(app) }, '⛶'),
      h('button', { class: 'icon-btn', 'aria-label': 'Buscar', onclick: () => app.openSearch() }, '⌕'),
      h('button', { class: 'icon-btn', 'aria-label': 'Ajustes', onclick: () => app.openSettings() }, '⚙'));
    const banner = connecting
      ? h('div', { class: 'banner' }, h('span', {}, 'Toque no assunto que deseja conectar'),
          h('button', { class: 'btn small', onclick: () => { connecting = null; view.connectMode = false; render(); } }, 'Cancelar'))
      : pages > 1 && h('div', { class: 'banner' },
          h('span', {}, `Grupo ${view.page + 1} de ${pages}`),
          h('button', { class: 'btn small', onclick: () => { view.show(focusId, { page: (view.page + 1) % pages, animate: true }); render(); } }, 'Próximos'));
    const dock = h('div', { class: dockMin ? 'dock min' : 'dock' },
      icon('◎', 'Início', 'F1', () => focus(ROOT_ID)),
      icon('↶', 'Desfazer', 'F2', () => { const l = store.undo(); if (l) toast(`Desfeito: ${l}`); }, { disabled: !store.canUndo }),
      icon('＋', 'Criar', 'F3', () => openAddChild(app, focusId)),
      icon('✦', 'IA', 'F4', () => app.openAi(focusId)),
      icon('↷', 'Refazer', 'F5', () => { const l = store.redo(); if (l) toast(`Refeito: ${l}`); }, { disabled: !store.canRedo }),
      icon('≡', 'Ficha', 'F6', () => app.openNode(focusId)),
      h('button', { class: 'dock-toggle', 'aria-label': dockMin ? 'Mostrar a barra' : 'Minimizar a barra', 'aria-expanded': String(!dockMin), onclick: toggleDock }, dockMin ? '▴ Barra' : '▾'));
    chrome.replaceChildren(top, ...(banner ? [banner] : []), dock);
    crumbs.scrollLeft = crumbs.scrollWidth;
  }

  let shown = store.children(focusId).length;
  store.subscribe(() => {
    // excluído ou desfeito: fica no ramo de cima que sobrou
    if (!store.nodes.has(focusId)) { focusId = [...lastPath].reverse().find((i) => store.nodes.has(i)) ?? ROOT_ID; view.show(focusId); remember(); }
    else view.refresh();
    const now = store.children(focusId).length;
    if (now > shown) view.recenter();
    shown = now;
    render();
  });
  store.onSaveError = () => toast('Não foi possível salvar no aparelho. Verifique o espaço livre e exporte um backup.');

  // voltar do Android: fecha painel; senão volta à visão anterior
  addEventListener('popstate', (e) => {
    if (skipPop) { skipPop = false; return; }
    if (popSheet()) return;
    if (e.state?.nexus) return; // entrada órfã de painel
    const prev = trail.pop();
    if (!prev) return;
    // entrada que sumiu, que é a tela atual ou que desceria: passa para a anterior
    if (!store.nodes.has(prev) || store.path(prev).some((n) => n.id === focusId)) history.back();
    else focus(prev, false);
  });
  addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y') && !(e.target as HTMLElement).matches('input,textarea') && !document.querySelector('.sheet-wrap')) {
      e.preventDefault();
      if (key === 'y' || e.shiftKey) store.redo(); else store.undo();
    }
    if (e.key === 'Escape') document.querySelector<HTMLButtonElement>('.sheet-wrap:last-of-type .sheet-head button')?.click();
    // F5 nunca recarrega a tela: é o Refazer
    if (/^F[1-6]$/.test(e.key)) e.preventDefault();
    // atalhos de uma tecla: só no mapa, sem painel aberto e sem estar digitando
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || connecting || document.querySelector('.sheet-wrap') || (e.target as HTMLElement).matches('input,textarea,select')) return;
    const keys: Record<string, () => void> = {
      '/': () => app.openSearch(), n: () => openAddChild(app, focusId), f: () => app.openNode(focusId),
      i: () => app.openAi(focusId), h: () => focus(ROOT_ID), m: () => openOverview(app),
    };
    // F1 a F6: os botões da barra de baixo, na mesma ordem
    const bar = /^f[1-6]$/.test(key) ? document.querySelectorAll<HTMLButtonElement>('.dock-btn')[Number(key[1]) - 1] : undefined;
    if (bar) return bar.click();
    const run = keys[key];
    if (run) { e.preventDefault(); run(); }
  });

  clearExports();
  view.show(focusId);
  render();
  navigator.storage?.persist?.().catch(() => {});

  // avisos de revisão: refeitos ao abrir, depois de mudar o mapa e ao sair do app
  let pending: ReturnType<typeof setTimeout> | undefined;
  const sync = () => { clearTimeout(pending); syncReminders(app).catch(() => {}); };
  store.subscribe(() => { clearTimeout(pending); pending = setTimeout(sync, 2000); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
  sync();

  if (store.nodes.size === 1) {
    if (!(await db.get<boolean>('meta', 'intro'))) openIntro(app);
  } else {
    const [last, nudged] = [await db.get<number>('meta', 'lastBackup'), await db.get<number>('meta', 'backupNudge')];
    if (backupOverdue(store.nodes.values(), last, nudged, Date.now(), store.lastChangeAt)) {
      toast(last ? 'Faz mais de uma semana do último backup' : 'Seu mapa ainda não tem backup', { label: 'Fazer backup', run: () => app.openSettings() });
      db.write({ meta: [['backupNudge', Date.now()]] }).catch(() => {});
    }
  }
}

start().catch(() => {
  document.body.replaceChildren(Object.assign(document.createElement('p'), {
    className: 'fatal', textContent: 'Não foi possível abrir a Teia. Feche outras abas do app e tente de novo. Seus dados não foram apagados.',
  }));
});
