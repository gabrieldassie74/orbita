type Attrs = Record<string, unknown>;
type Child = Node | string | null | undefined | false;

/** Cria elemento. Texto sempre entra como textNode (sem innerHTML, sem XSS). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k in el && k !== 'list') (el as unknown as Attrs)[k] = v;
    else el.setAttribute(k, String(v));
  }
  el.append(...children.filter((c): c is Node | string => !!c || c === ''));
  return el;
}

interface Open { el: HTMLElement; onClose?: () => void; closing?: boolean }
const stack: Open[] = [];

/**
 * Painel inferior. O botão voltar do Android fecha o do topo (via history).
 * Devolve o corpo (para redesenhar) e close().
 */
export function sheet(title: string, opts: { onClose?: () => void; tall?: boolean } = {}) {
  const body = h('div', { class: 'sheet-body' });
  // history.back() é assíncrono: um segundo toque não pode voltar duas entradas
  const close = () => {
    const open = stack.find((s) => s.el === el);
    if (!open || open.closing) return;
    open.closing = true;
    history.back();
  };
  const el = h('div', { class: 'sheet-wrap', onclick: (e: Event) => { if (e.target === el) close(); } },
    h('section', { class: opts.tall ? 'sheet tall' : 'sheet', role: 'dialog', 'aria-label': title },
      h('header', { class: 'sheet-head' },
        h('h2', {}, title),
        h('button', { class: 'icon-btn', 'aria-label': 'Fechar', onclick: close }, '✕')),
      body));
  document.body.append(el);
  stack.push({ el, onClose: opts.onClose });
  history.pushState({ nexus: stack.length }, '');
  return { body, close, el };
}

/** Fecha o painel do topo. Devolve false se não havia nenhum. Só main.ts chama (popstate). */
export function popSheet(): boolean {
  const top = stack.pop();
  if (!top) return false;
  top.el.remove();
  top.onClose?.();
  return true;
}

export function toast(message: string, action?: { label: string; run: () => void }) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: 'toast', role: 'status' }, h('span', {}, message),
    action && h('button', { class: 'btn small', onclick: () => { el.remove(); action.run(); } }, action.label));
  document.body.append(el);
  setTimeout(() => el.remove(), action ? 7000 : 3500);
}
