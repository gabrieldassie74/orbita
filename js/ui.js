// Componentes básicos. Texto do usuário entra sempre como nó de texto (nunca innerHTML).
const SVG = 'http://www.w3.org/2000/svg';

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  let value;
  for (const [key, v] of Object.entries(props || {})) {
    if (v == null) continue;
    if (key === 'class') el.className = v;
    else if (key.startsWith('on') && typeof v === 'function') el.addEventListener(key.slice(2).toLowerCase(), v);
    else if (key === 'dataset') Object.assign(el.dataset, v);
    else if (key === 'attrs') {
      for (const [a, av] of Object.entries(v)) if (av != null && av !== false) el.setAttribute(a, av === true ? '' : av);
    } else if (key === 'style') { if (typeof v === 'object') Object.assign(el.style, v); }
    else if (key === 'value') value = v;
    else if (key in el) el[key] = v;
    else if (v !== false) el.setAttribute(key, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && typeof c !== 'boolean')
    .map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  if (value !== undefined) el.value = value; // depois dos filhos: <select> precisa das opções
  return el;
}

const ICONS = {
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  'chevron-left': 'M15 5l-7 7 7 7',
  'chevron-right': 'M9 5l7 7-7 7',
  calendar: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 2.5h9a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  chart: 'M4 20h16M7 16v-5M12 16V5M17 16v-8',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  pin: 'M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2',
  x: 'M6 6l12 12M18 6L6 18',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  repeat: 'M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  upload: 'M12 16V5M7 9l5-5 5 5M5 20h14',
};

export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `icon icon-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name] || '');
  svg.append(path);
  return svg;
}

/* ---------- Bottom sheets integrados ao botão voltar ---------- */
const stack = [];
let owned = 0; // entradas de histórico criadas para sheets
let traversing = false;
const waiters = [];

/** Resolve quando o histórico termina de voltar; navegar antes disso seria desfeito pelo voltar pendente. */
const settled = () => new Promise((resolve) => setTimeout(() => (traversing ? waiters.push(resolve) : resolve()), 0));

function syncHistory() {
  if (traversing) return;
  while (owned < stack.length) { history.pushState({ sheet: true }, ''); owned++; }
  if (owned > stack.length) {
    const n = owned - stack.length;
    owned = stack.length;
    // Se o app já navegou para outra tela, não há o que desfazer.
    if (history.state?.sheet) { traversing = true; history.go(-n); }
  }
}

function refreshLayers() {
  document.body.classList.toggle('locked', stack.length > 0);
  for (const id of ['view', 'nav']) document.getElementById(id)?.toggleAttribute('inert', stack.length > 0);
  stack.forEach((l, i) => l.overlay.toggleAttribute('inert', i < stack.length - 1));
}

addEventListener('popstate', () => {
  if (traversing) {
    traversing = false;
    syncHistory();
    if (!traversing) for (const resolve of waiters.splice(0)) resolve();
    return;
  }
  if (stack.length) {
    owned = Math.max(0, owned - 1);
    stack.pop().dismiss();
    refreshLayers();
  }
});

export function openSheet({ title, content, onClose } = {}) {
  const opener = document.activeElement;
  const closeBtn = h('button', { class: 'icon-btn', type: 'button', attrs: { 'aria-label': 'Fechar' } }, icon('x'));
  const panel = h('div', { class: 'sheet', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Painel', tabindex: '-1' } },
    h('div', { class: 'sheet-head' }, h('h2', {}, title || ''), closeBtn),
    h('div', { class: 'sheet-body' }, content));
  const overlay = h('div', { class: 'overlay' }, panel);
  let open = true;
  const layer = {
    overlay,
    dismiss() {
      if (!open) return;
      open = false;
      overlay.classList.add('closing');
      overlay.setAttribute('inert', '');
      setTimeout(() => overlay.remove(), 180);
      queueMicrotask(() => { if (opener?.isConnected) opener.focus({ preventScroll: true }); });
      onClose?.();
    },
  };
  const close = () => {
    const i = stack.indexOf(layer);
    if (i < 0) return;
    stack.splice(i, 1);
    refreshLayers();
    setTimeout(syncHistory, 0); // adiado: permite abrir outra sheet ou navegar em seguida
    layer.dismiss();
  };
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.body.append(overlay);
  stack.push(layer);
  refreshLayers();
  syncHistory();
  panel.focus({ preventScroll: true });
  return { close };
}

export function toast(msg, { actionLabel, onAction } = {}) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: 'toast', attrs: { role: 'status' } }, h('span', {}, msg),
    actionLabel && h('button', { type: 'button', class: 'btn ghost', onclick: () => { el.remove(); onAction?.(); } }, actionLabel));
  document.body.append(el);
  setTimeout(() => el.remove(), actionLabel ? 6000 : 3000);
}

export function confirmDialog(msg) {
  return new Promise((resolve) => {
    let answer = false;
    let sheet;
    const content = h('div', { class: 'stack' },
      h('p', { class: 'confirm-msg' }, msg),
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn', onclick: () => sheet.close() }, 'Cancelar'),
        h('button', { type: 'button', class: 'btn danger', onclick: () => { answer = true; sheet.close(); } }, 'Confirmar')));
    sheet = openSheet({ title: 'Confirmar', content, onClose: () => settled().then(() => resolve(answer)) });
  });
}

export function empty(iconName, text) {
  return h('div', { class: 'empty' }, icon(iconName), h('p', {}, text));
}

export function field(label, inputEl) {
  // <label> só com um controle único; grupos usam <div> para não redirecionar toques.
  const single = inputEl.matches?.('input, select, textarea');
  return h(single ? 'label' : 'div', { class: 'field' }, h('span', { class: 'field-label' }, label), inputEl);
}

export function header(title, { back, actions = [] } = {}) {
  return h('header', { class: 'page-header' },
    back && h('a', {
      class: 'icon-btn', href: back, attrs: { 'aria-label': 'Voltar' },
      // não empilha histórico: senão o voltar do Android reabriria a tela que acabou de ser fechada
      onclick: (e) => {
        e.preventDefault();
        if (history.state?.from?.split('?')[0] === back) history.back();
        else location.replace(back);
      },
    }, icon('chevron-left')),
    h('h1', {}, title),
    actions.length > 0 && h('div', { class: 'actions' }, actions));
}
