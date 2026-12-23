import { store } from '../store.js';
import { h, toast, confirmDialog, empty, field, header } from '../ui.js';
import { today, relative } from '../dates.js';
import { input, textarea, select, formSheet, consumeNew, iconButton, button, fab, chips, taskRow, openTaskSheet, compareTasks } from './tasks.js';
import { eventRow, openEventSheet, compareEvents } from './calendar.js';
import { noteCard } from './notes.js';

const STATUS = { ativo: 'Ativo', pausado: 'Pausado', concluido: 'Concluído' };
const COLORS = [['#3b82f6', 'Azul'], ['#06b6d4', 'Ciano'], ['#8b5cf6', 'Violeta'], ['#10b981', 'Verde'], ['#f59e0b', 'Âmbar'], ['#ef4444', 'Vermelho'], ['#ec4899', 'Rosa'], ['#64748b', 'Cinza']];
let filter = 'ativo';
let tab = 'tarefas';

export function progressOf(projectId, tasks = store.all('tasks')) {
  const mine = tasks.filter((t) => t.projectId === projectId);
  const done = mine.filter((t) => t.done).length;
  return { done, total: mine.length, pct: mine.length ? Math.round((done / mine.length) * 100) : 0 };
}

export function progressBar(pct, color) {
  const fill = h('span');
  fill.style.width = `${pct}%`;
  if (color) fill.style.background = color;
  return h('div', { class: 'progress', attrs: { role: 'progressbar', 'aria-valuenow': String(pct), 'aria-valuemin': '0', 'aria-valuemax': '100' } }, fill);
}

function colorDot(color) {
  const el = h('i', { class: 'color-dot' });
  el.style.background = color;
  return el;
}

function projectCard(p, tasks) {
  const { done, total, pct } = progressOf(p.id, tasks);
  const late = p.due && p.due < today() && p.status !== 'concluido';
  return h('button', { class: 'card project-card', attrs: { type: 'button' }, onclick: () => { location.hash = `#/projetos/${encodeURIComponent(p.id)}`; } },
    h('span', { class: 'row-title' }, colorDot(p.color), p.name || 'Sem nome'),
    h('span', { class: 'row-meta muted' }, h('span', {}, STATUS[p.status] || p.status), p.due ? h('span', { class: late ? 'overdue' : '' }, `Prazo: ${relative(p.due)}`) : null),
    progressBar(pct, p.color),
    h('span', { class: 'row-meta muted' }, total ? `${done} de ${total} tarefas · ${pct}%` : 'Sem tarefas'));
}

export function openProjectSheet(id) {
  const project = id ? store.get('projects', id) : null;
  const p = { name: '', description: '', color: COLORS[0][0], due: '', status: 'ativo', ...project };
  const name = input('text', p.name, { maxlength: '200', placeholder: 'Nome do projeto' });
  const description = textarea(p.description);
  const due = input('date', p.due);
  const status = select(Object.entries(STATUS), p.status);
  let color = p.color;
  const swatches = h('div', { class: 'swatches', attrs: { role: 'radiogroup', 'aria-label': 'Cor' } });
  const paintSwatches = () => swatches.replaceChildren(...COLORS.map(([hex, label]) => {
    const b = h('button', {
      class: hex === color ? 'swatch active' : 'swatch', attrs: { type: 'button', role: 'radio', 'aria-checked': String(hex === color), 'aria-label': label },
      onclick: () => { color = hex; paintSwatches(); },
    });
    b.style.background = hex;
    return b;
  }));
  paintSwatches();
  formSheet(project ? 'Editar projeto' : 'Novo projeto', [
    field('Nome', name), field('Descrição', description), swatches,
    h('div', { class: 'form-grid' }, field('Prazo', due), field('Status', status)),
  ], async () => {
    if (!name.value.trim()) { name.focus(); return 'Dê um nome ao projeto.'; }
    await store.save('projects', { ...(project ? { id: project.id } : {}), name: name.value.trim(), description: description.value, color, due: due.value, status: status.value });
  });
  if (!project) name.focus();
}

async function deleteProject(project) {
  if (!(await confirmDialog(`Excluir o projeto “${project.name}”? Tarefas, eventos e notas serão mantidos, sem projeto.`))) return;
  const linked = ['tasks', 'events', 'notes'].flatMap((col) => store.all(col).filter((i) => i.projectId === project.id).map((i) => [col, i.id]));
  await Promise.all(linked.map(([col, id]) => store.save(col, { id, projectId: '' })));
  await store.remove('projects', project.id);
  location.hash = '#/projetos';
  toast('Projeto excluído', {
    actionLabel: 'Desfazer',
    onAction: async () => {
      await store.restore('projects', project.id);
      await Promise.all(linked.filter(([col, id]) => store.get(col, id)).map(([col, id]) => store.save(col, { id, projectId: project.id })));
    },
  });
}

function renderList(container, query) {
  const body = h('div', { class: 'stack' });
  const paint = () => {
    const tasks = store.all('tasks');
    const list = store.all('projects').filter((p) => filter === 'todos' || p.status === filter)
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.name.localeCompare(b.name, 'pt-BR'));
    body.replaceChildren(
      chips([['ativo', 'Ativos'], ['pausado', 'Pausados'], ['concluido', 'Concluídos'], ['todos', 'Todos']], filter, (v) => { filter = v; paint(); }),
      ...(list.length ? list.map((p) => projectCard(p, tasks)) : [empty('folder', 'Nenhum projeto aqui.')]));
  };
  container.append(h('div', { class: 'page' }, header('Projetos', {}), body, fab('Novo projeto', () => openProjectSheet())));
  paint();
  if (consumeNew(query, '#/projetos')) openProjectSheet();
  return { onStoreChange: paint };
}

function renderDetail(container, id) {
  const page = h('div', { class: 'page project-detail' });
  const paint = () => {
    const p = store.get('projects', id);
    if (!p) {
      page.replaceChildren(header('Projeto', { back: '#/projetos' }), empty('folder', 'Projeto não encontrado.'));
      return;
    }
    const tasks = store.all('tasks').filter((t) => t.projectId === id).sort((a, b) => a.done - b.done || compareTasks(a, b));
    const events = store.all('events').filter((e) => e.projectId === id).sort(compareEvents);
    const notes = store.all('notes').filter((n) => n.projectId === id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const { done, total, pct } = progressOf(id, tasks);
    const views = {
      tarefas: [tasks, taskRow, 'check', 'Nova tarefa', () => openTaskSheet(null, { projectId: id })],
      eventos: [events, (e) => eventRow(e, { showDate: true }), 'calendar', 'Novo evento', () => openEventSheet(null, { projectId: id, date: today() })],
      notas: [notes, noteCard, 'note', 'Nova nota', () => { location.hash = `#/notas/nova?projectId=${encodeURIComponent(id)}`; }],
    };
    const [items, row, ic, newLabel, onNew] = views[tab];
    page.replaceChildren(
      header(p.name || 'Sem nome', { back: '#/projetos', actions: [iconButton('edit', 'Editar projeto', () => openProjectSheet(id)), iconButton('trash', 'Excluir projeto', () => deleteProject(p))] }),
      h('div', { class: 'card stack' },
        h('span', { class: 'row-meta muted' }, colorDot(p.color), h('span', {}, STATUS[p.status] || p.status), p.due ? h('span', {}, `Prazo: ${relative(p.due)}`) : null),
        p.description ? h('p', { class: 'description' }, p.description) : null,
        progressBar(pct, p.color),
        h('span', { class: 'muted' }, total ? `${done} de ${total} tarefas · ${pct}%` : 'Sem tarefas')),
      chips([['tarefas', `Tarefas (${tasks.length})`], ['eventos', `Eventos (${events.length})`], ['notas', `Notas (${notes.length})`]], tab, (v) => { tab = v; paint(); }),
      items.length ? h('div', { class: tab === 'notas' ? 'stack' : 'card list' }, ...items.map(row)) : empty(ic, 'Nada vinculado ainda.'),
      button(newLabel, onNew, 'primary'));
  };
  container.append(page);
  paint();
  return { onStoreChange: paint };
}

export function render(container, params, query) {
  return params[0] ? renderDetail(container, params[0]) : renderList(container, query);
}
