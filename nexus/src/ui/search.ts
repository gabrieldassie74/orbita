import type { App } from './app';
import { h, sheet } from './dom';

export function openSearch(app: App): void {
  let target: string | undefined;
  const { body, close } = sheet('Buscar', { tall: true, onClose: () => { if (target) app.focus(target); } });
  const results = h('div', { class: 'list' });
  const go = (id: string) => {
    if (target) return;
    target = id;
    close();
  };
  const draw = () => {
    const q = input.value.trim();
    const found = app.store.search(q);
    results.replaceChildren(...found.map((n) =>
      h('button', { class: 'list-item', type: 'button', onclick: () => go(n.id) },
        h('span', { class: 'title' }, n.title),
        h('span', { class: 'sub' }, app.store.path(n.id).map((p) => p.title).join(' › ')))));
    if (q && !found.length) results.append(h('p', { class: 'muted' }, 'Nada encontrado.'));
  };
  const input = h('input', {
    type: 'search', placeholder: 'Nome ou conteúdo…', autocomplete: 'off', enterKeyHint: 'search',
    oninput: draw,
    onkeydown: (e: KeyboardEvent) => {
      const first = app.store.search(input.value, 1)[0];
      if (e.key === 'Enter' && first) go(first.id);
    },
  });
  body.append(h('div', { class: 'stack' }, h('label', { class: 'field' }, h('span', {}, 'Buscar no mapa'), input), results));
  input.focus();
}
