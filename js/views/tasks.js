import { store, uid } from '../store.js';
import { h, icon, openSheet, toast, empty, field, header } from '../ui.js';
import { today, addDays, relative, nextDue, parse } from '../dates.js';

// ---------- auxiliares de formulário (usados pelas outras views) ----------
export function input(type, value = '', attrs = {}) {
  const el = h('input', { class: 'input', attrs: { type, ...attrs } });
  el.value = value;
  return el;
}
export function textarea(value = '', attrs = {}) {
  const el = h('textarea', { class: 'textarea', attrs: { rows: '3', ...attrs } });
  el.value = value;
  return el;
}
export function select(options, value = '') {
  const el = h('select', { class: 'select' }, ...options.map(([v, label]) => h('option', { attrs: { value: v } }, label)));
  el.value = String(value);
  return el;
}
export function projectSelect(value = '') {
  const projects = store.all('projects').sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const sel = select([['', 'Sem projeto'], ...projects.map((p) => [p.id, p.name])], value);
  if (sel.selectedIndex < 0) sel.value = '';
  return sel;
}
export function button(label, onclick, cls = '', type = 'button') {
  return h('button', { class: `btn ${cls}`.trim(), attrs: { type }, onclick }, label);
}
export function iconButton(name, label, onclick, cls = '') {
  return h('button', { class: `icon-btn ${cls}`.trim(), attrs: { type: 'button', 'aria-label': label, title: label }, onclick }, icon(name));
}
export function fab(label, onclick) {
  return h('button', { class: 'fab', attrs: { type: 'button', 'aria-label': label }, onclick }, icon('plus'));
}
export function chips(options, current, onPick) {
  const row = h('div', { class: 'chips' }, ...options.map(([v, label]) => h('button', {
    class: v === current ? 'chip active' : 'chip', attrs: { type: 'button', 'aria-pressed': String(v === current) }, onclick: () => onPick(v),
  }, label)));
  // a fileira é recriada a cada escolha: mantém o chip ativo à vista
  requestAnimationFrame(() => {
    const active = row.querySelector('.active');
    if (!active) return;
    const box = row.getBoundingClientRect();
    const chip = active.getBoundingClientRect();
    if (chip.left < box.left || chip.right > box.right) row.scrollLeft += chip.left - box.left - (box.width - chip.width) / 2;
  });
  return row;
}
/** Sheet com formulário: onSubmit retorna uma mensagem de erro (string) para mantê-lo aberto. */
export function formSheet(title, fields, onSubmit, { onDelete, submitLabel = 'Salvar' } = {}) {
  const error = h('p', { class: 'form-error', attrs: { role: 'alert' } });
  let sheet = null;
  let busy = false;
  const form = h('form', {
    class: 'stack', attrs: { novalidate: '' },
    onsubmit: async (e) => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      try {
        const msg = await onSubmit();
        if (msg) error.textContent = msg;
        else sheet.close();
      } catch {
        error.textContent = 'Não foi possível salvar. Verifique o espaço do aparelho.';
      } finally { busy = false; }
    },
  }, ...fields, error,
  h('div', { class: 'form-actions' },
    onDelete ? button('Excluir', () => { sheet.close(); onDelete(); }, 'danger') : null,
    button(submitLabel, undefined, 'primary', 'submit')));
  sheet = openSheet({ title, content: form });
  return sheet;
}
export async function removeWithUndo(col, id, message) {
  await store.remove(col, id);
  toast(message, { actionLabel: 'Desfazer', onAction: () => store.restore(col, id) });
}
/** Trata ?new=1 vindo das ações rápidas. */
export function consumeNew(query, hash) {
  if (!query?.has('new')) return false;
  history.replaceState(history.state, '', hash);
  return true;
}
export const normalize = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

// ---------- regras ----------
export const PRIORITIES = { 3: 'Alta', 2: 'Média', 1: 'Baixa' };
const REPEATS = { '': 'Não repete', daily: 'Todo dia', weekly: 'Toda semana', monthly: 'Todo mês' };

export function compareTasks(a, b) {
  return (a.due || '9999').localeCompare(b.due || '9999') || (a.time || '99').localeCompare(b.time || '99')
    || b.priority - a.priority || a.title.localeCompare(b.title, 'pt-BR');
}

/** Marca/desmarca; ao concluir uma repetida cria a próxima ocorrência uma única vez. */
export async function toggleTask(id) {
  const task = store.get('tasks', id);
  if (!task) return;
  const done = !task.done;
  const spawn = done && task.repeat && !task.spawnedNext;
  await store.save('tasks', { id, done, completedAt: done ? new Date().toISOString() : '', ...(spawn ? { spawnedNext: true } : {}) });
  if (!spawn) return;
  const anchor = task.repeatDay || parse(task.due || today()).getDate();
  const due = nextDue(task.due, task.repeat, today(), anchor);
  // id determinístico: dois aparelhos que concluam a mesma tarefa não duplicam a próxima
  const nextId = `${task.id.split('~')[0]}~${due}`;
  await store.save('tasks', {
    ...task, id: nextId, due, repeatDay: anchor, done: false, completedAt: '', spawnedNext: false, createdAt: '',
    subtasks: (task.subtasks || []).map((s) => ({ ...s, done: false })),
  });
}

export function taskRow(task) {
  const overdue = !task.done && task.due && task.due < today();
  const project = task.projectId ? store.get('projects', task.projectId) : null;
  const subs = task.subtasks || [];
  const meta = [
    task.due ? h('span', { class: overdue ? 'overdue' : '' }, relative(task.due) + (task.time ? ` · ${task.time}` : '')) : null,
    project ? h('span', {}, project.name) : null,
    subs.length ? h('span', {}, `${subs.filter((s) => s.done).length}/${subs.length}`) : null,
    task.repeat ? icon('repeat') : null,
  ].filter(Boolean);
  const check = h('button', {
    class: `check p${task.priority}${task.done ? ' done' : ''}`,
    attrs: { type: 'button', role: 'checkbox', 'aria-checked': String(!!task.done), 'aria-label': `${task.done ? 'Reabrir' : 'Concluir'}: ${task.title}` },
    onclick: () => {
      if (check.disabled) return;
      check.disabled = true;
      check.classList.toggle('done');
      row.classList.toggle('completing', !task.done);
      setTimeout(() => toggleTask(task.id), 220);
    },
  }, icon('check'));
  const row = h('div', { class: `row task-row${task.done ? ' is-done' : ''}` }, check,
    h('button', { class: 'row-main', attrs: { type: 'button' }, onclick: () => openTaskSheet(task.id) },
      h('span', { class: 'row-title' }, task.title || 'Sem título'),
      meta.length ? h('span', { class: 'row-meta muted' }, ...meta) : null),
    task.priority === 3 && !task.done ? h('span', { class: 'flag-high', attrs: { 'aria-label': 'Prioridade alta' } }, icon('flag')) : null);
  return row;
}

export function openTaskSheet(id, defaults = {}) {
  const task = id ? store.get('tasks', id) : null;
  if (id && !task) return;
  const t = { title: '', notes: '', due: '', time: '', priority: 2, projectId: '', repeat: '', subtasks: [], ...defaults, ...task };
  const title = input('text', t.title, { maxlength: '500', placeholder: 'O que precisa ser feito?', enterkeyhint: 'done' });
  const due = input('date', t.due);
  const time = input('time', t.time);
  const priority = select([['3', 'Alta'], ['2', 'Média'], ['1', 'Baixa']], t.priority);
  const repeat = select(Object.entries(REPEATS), t.repeat);
  const project = projectSelect(t.projectId);
  const notes = textarea(t.notes, { placeholder: 'Detalhes' });

  let subs = (t.subtasks || []).map((s) => ({ ...s }));
  const list = h('div', { class: 'subtasks' });
  const newSub = input('text', '', { placeholder: 'Nova subtarefa', maxlength: '500', enterkeyhint: 'enter', 'aria-label': 'Nova subtarefa' });
  const paintSubs = () => list.replaceChildren(...subs.map((s) => {
    const box = input('checkbox', '', { 'aria-label': 'Subtarefa concluída' });
    box.className = 'subtask-check';
    box.checked = s.done;
    box.onchange = () => { s.done = box.checked; };
    const text = input('text', s.title, { 'aria-label': 'Título da subtarefa', maxlength: '500' });
    text.oninput = () => { s.title = text.value; };
    return h('div', { class: 'subtask' }, box, text, iconButton('x', 'Remover subtarefa', () => { subs = subs.filter((x) => x !== s); paintSubs(); }));
  }));
  const addSub = () => {
    const text = newSub.value.trim();
    if (!text) return;
    subs.push({ id: uid(), title: text, done: false });
    newSub.value = '';
    paintSubs();
    newSub.focus();
  };
  newSub.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } });
  paintSubs();

  formSheet(task ? 'Editar tarefa' : 'Nova tarefa', [
    field('Título', title),
    h('div', { class: 'form-grid' }, field('Data', due), field('Hora', time)),
    h('div', { class: 'form-grid' }, field('Prioridade', priority), field('Repetição', repeat)),
    field('Projeto', project),
    h('div', { class: 'stack' }, h('span', { class: 'section-title' }, 'Subtarefas'), list,
      h('div', { class: 'subtask' }, newSub, iconButton('plus', 'Adicionar subtarefa', addSub))),
    field('Notas', notes),
  ], async () => {
    addSub();
    if (!title.value.trim()) { title.focus(); return 'Dê um título à tarefa.'; }
    // hora ou repetição sem data passam a valer a partir de hoje
    const date = due.value || (time.value || repeat.value ? today() : '');
    await store.save('tasks', {
      ...(task ? { id: task.id } : { done: false, completedAt: '' }),
      title: title.value.trim(), notes: notes.value, due: date, time: time.value, priority: Number(priority.value),
      projectId: project.value, repeat: repeat.value, repeatDay: date ? (date === task?.due && task.repeatDay ? task.repeatDay : parse(date).getDate()) : 0,
      subtasks: subs.filter((s) => s.title.trim()),
    });
  }, { onDelete: task ? () => removeWithUndo('tasks', task.id, 'Tarefa excluída') : null });
  if (!task) title.focus();
}

// ---------- tela ----------
const FILTERS = [['hoje', 'Hoje'], ['proximas', 'Próximas'], ['atrasadas', 'Atrasadas'], ['todas', 'Todas'], ['concluidas', 'Concluídas']];
let filter = 'hoje';
let search = '';

export function filterTasks(tasks, which, now = today()) {
  const match = {
    hoje: (t) => !t.done && t.due === now,
    proximas: (t) => !t.done && t.due > now,
    atrasadas: (t) => !t.done && !!t.due && t.due < now,
    todas: (t) => !t.done,
    concluidas: (t) => t.done,
  }[which];
  return tasks.filter(match);
}

function groupOf(t, now) {
  if (t.done) {
    const d = t.completedAt ? new Date(t.completedAt) : null;
    return d ? `Concluídas · ${relative(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)}` : 'Concluídas';
  }
  if (!t.due) return 'Sem data';
  if (t.due < now) return 'Atrasadas';
  if (t.due <= addDays(now, 1)) return relative(t.due);
  return t.due <= addDays(now, 7) ? 'Próximos 7 dias' : 'Mais tarde';
}

export function render(container, params, query) {
  const body = h('div', { class: 'stack' });
  const bar = h('div');
  const box = input('search', search, { placeholder: 'Buscar tarefas', 'aria-label': 'Buscar tarefas', enterkeyhint: 'search' });
  box.oninput = () => { search = box.value; paint(); };

  function paint() {
    const now = today();
    const all = store.all('tasks');
    bar.replaceChildren(chips(FILTERS, filter, (v) => { filter = v; paint(); }));
    const q = normalize(search.trim());
    // a busca vale para todas as tarefas, não só para o filtro ativo
    const found = q
      ? all.filter((t) => normalize([t.title, t.notes, ...(t.subtasks || []).map((s) => s.title)].join(' ')).includes(q))
      : filterTasks(all, filter, now);
    found.sort(filter === 'concluidas' && !q ? (a, b) => (b.completedAt || '').localeCompare(a.completedAt || '') : compareTasks);
    if (!found.length) {
      body.replaceChildren(empty('check', q ? 'Nada encontrado.' : 'Nenhuma tarefa aqui.'));
      return;
    }
    const groups = new Map();
    for (const t of found) {
      const g = groupOf(t, now);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(t);
    }
    body.replaceChildren(...[...groups].map(([name, items]) => h('section', { class: 'stack' },
      h('h2', { class: 'section-title' }, `${name} (${items.length})`),
      h('div', { class: 'card list' }, ...items.map(taskRow)))));
  }

  const create = () => openTaskSheet(null, { due: filter === 'hoje' ? today() : filter === 'proximas' ? addDays(today(), 1) : '' });
  container.append(h('div', { class: 'page' }, header('Tarefas', {}), box, bar, body, fab('Nova tarefa', create)));
  paint();
  if (consumeNew(query, '#/tarefas')) openTaskSheet(null, { due: today() });
  return { onStoreChange: paint };
}
