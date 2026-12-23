import { store, uid } from '../store.js';
import { h, icon, toast, empty, field, header } from '../ui.js';
import { relative, toStr } from '../dates.js';
import { input, textarea, projectSelect, iconButton, button, fab, normalize, removeWithUndo } from './tasks.js';

let search = '';
let layout = 'lista';

export const compareNotes = (a, b) => b.pinned - a.pinned || b.updatedAt.localeCompare(a.updatedAt);
const openNote = (id) => { location.hash = `#/notas/${encodeURIComponent(id)}`; };

export function noteCard(n) {
  const project = n.projectId ? store.get('projects', n.projectId) : null;
  return h('button', { class: `card note-card${n.pinned ? ' pinned' : ''}`, attrs: { type: 'button' }, onclick: () => openNote(n.id) },
    h('span', { class: 'row-title' }, n.pinned ? icon('pin') : null, n.title || 'Sem título'),
    n.body ? h('span', { class: 'note-excerpt muted' }, n.body.slice(0, 200)) : null,
    h('span', { class: 'row-meta muted' }, h('span', {}, relative(toStr(new Date(n.updatedAt)))), project ? h('span', {}, project.name) : null));
}

function renderList(container, query) {
  if (query?.has('new')) {
    history.replaceState(history.state, '', '#/notas/nova');
    return renderEditor(container, 'nova', new URLSearchParams());
  }
  const body = h('div');
  const box = input('search', search, { placeholder: 'Buscar notas', 'aria-label': 'Buscar notas', enterkeyhint: 'search' });
  const paint = () => {
    const q = normalize(search.trim());
    const notes = store.all('notes').filter((n) => !q || normalize(`${n.title} ${n.body}`).includes(q)).sort(compareNotes);
    body.className = layout === 'grade' ? 'notes-grid' : 'stack';
    body.replaceChildren(...(notes.length ? notes.map(noteCard) : [empty('note', q ? 'Nada encontrado.' : 'Nenhuma nota ainda.')]));
  };
  box.oninput = () => { search = box.value; paint(); };
  const toggle = button('', () => { layout = layout === 'lista' ? 'grade' : 'lista'; label(); paint(); }, 'ghost');
  const label = () => { toggle.textContent = layout === 'lista' ? 'Ver em grade' : 'Ver em lista'; };
  label();
  container.append(h('div', { class: 'page' }, header('Notas', { actions: [toggle] }), box, body, fab('Nova nota', () => openNote('nova'))));
  paint();
  return { onStoreChange: paint };
}

function renderEditor(container, routeId, query) {
  const isNew = routeId === 'nova';
  const id = isNew ? uid() : routeId;
  const stored = isNew ? null : store.get('notes', id);
  if (!isNew && !stored) {
    container.append(h('div', { class: 'page' }, header('Nota', { back: '#/notas' }), empty('note', 'Nota não encontrada.')));
    return {};
  }
  let exists = !!stored;
  let pinned = stored?.pinned || false;
  let dirty = false;
  let timer = null;
  let deleted = false;

  const title = input('text', stored?.title || '', { placeholder: 'Título', 'aria-label': 'Título', maxlength: '500' });
  title.classList.add('note-title');
  const text = textarea(stored?.body || '', { placeholder: 'Escreva aqui…', 'aria-label': 'Texto da nota', rows: '12' });
  text.classList.add('note-body');
  const project = projectSelect(stored?.projectId || query?.get('projectId') || '');
  const status = h('p', { class: 'muted save-status', attrs: { 'aria-live': 'polite' } });
  const blank = () => !title.value.trim() && !text.value.trim();

  function flush() {
    clearTimeout(timer);
    if (!dirty || deleted || (!exists && blank())) return;
    dirty = false;
    const first = !exists;
    exists = true;
    store.save('notes', { id, title: title.value, body: text.value, pinned, projectId: project.value })
      .then(() => { status.textContent = 'Salvo'; })
      .catch(() => { dirty = true; status.textContent = 'Erro ao salvar'; });
    // só troca o endereço se ainda estivermos nesta tela
    if (first && location.hash.startsWith('#/notas/nova')) history.replaceState(history.state, '', `#/notas/${encodeURIComponent(id)}`);
  }
  function changed() {
    dirty = true;
    status.textContent = 'Editando…';
    clearTimeout(timer);
    timer = setTimeout(flush, 600);
  }
  title.oninput = text.oninput = changed;
  project.onchange = () => { changed(); flush(); };

  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', flush);

  const pinButton = iconButton('pin', 'Fixar nota', () => {
    pinned = !pinned;
    paintPin();
    changed();
    flush();
  });
  const paintPin = () => { pinButton.classList.toggle('active', pinned); pinButton.setAttribute('aria-pressed', String(pinned)); };
  paintPin();

  async function share() {
    const data = { title: title.value || 'Nota', text: [title.value, text.value].filter(Boolean).join('\n\n') };
    if (blank()) return toast('A nota está vazia.');
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.text); toast('Texto copiado'); }
    } catch (e) {
      if (e.name !== 'AbortError') toast('Não foi possível compartilhar.');
    }
  }

  async function remove() {
    flush();
    deleted = true;
    if (exists) await removeWithUndo('notes', id, 'Nota excluída');
    location.hash = '#/notas';
  }

  container.append(h('div', { class: 'page note-editor' },
    header(isNew ? 'Nova nota' : 'Nota', {
      back: '#/notas',
      actions: [pinButton, button('Compartilhar', share, 'ghost'), iconButton('trash', 'Excluir nota', remove)],
    }),
    title, text, field('Projeto', project), status));
  if (isNew) title.focus();

  return {
    onStoreChange() {
      const n = store.get('notes', id);
      if (!n || dirty || deleted) return;
      // atualização vinda de outro aparelho/aba: não mexe no campo em foco
      if (title !== document.activeElement && title.value !== n.title) title.value = n.title;
      if (text !== document.activeElement && text.value !== n.body) text.value = n.body;
      pinned = n.pinned;
      paintPin();
    },
    destroy() {
      flush();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      if (exists && !deleted && blank() && store.get('notes', id)) store.remove('notes', id);
    },
  };
}

export function render(container, params, query) {
  return params[0] ? renderEditor(container, params[0], query) : renderList(container, query);
}
