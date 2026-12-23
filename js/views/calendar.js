import { store } from '../store.js';
import { h, empty, field, header } from '../ui.js';
import { today, parse, toStr, addMonths, relative, WEEKDAYS, MONTHS } from '../dates.js';
import { input, textarea, projectSelect, formSheet, removeWithUndo, consumeNew, iconButton, button, fab, taskRow, openTaskSheet, compareTasks } from './tasks.js';

let selected = '';

export const compareEvents = (a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')) || a.title.localeCompare(b.title, 'pt-BR');

export function eventRow(ev, { showDate = false } = {}) {
  const project = ev.projectId ? store.get('projects', ev.projectId) : null;
  const when = ev.start ? ev.start + (ev.end ? `–${ev.end}` : '') : 'Dia todo';
  return h('div', { class: 'row event-row' },
    h('button', { class: 'row-main', attrs: { type: 'button' }, onclick: () => openEventSheet(ev.id) },
      h('span', { class: 'row-title' }, ev.title || 'Sem título'),
      h('span', { class: 'row-meta muted' }, [showDate ? relative(ev.date) : '', when, ev.location, project?.name].filter(Boolean).join(' · '))));
}

export function openEventSheet(id, defaults = {}) {
  const ev = id ? store.get('events', id) : null;
  if (id && !ev) return;
  const e = { title: '', date: selected || today(), start: '', end: '', location: '', notes: '', projectId: '', ...defaults, ...ev };
  const title = input('text', e.title, { maxlength: '500', placeholder: 'Nome do evento' });
  const date = input('date', e.date);
  const start = input('time', e.start);
  const end = input('time', e.end);
  const location = input('text', e.location, { maxlength: '500' });
  const project = projectSelect(e.projectId);
  const notes = textarea(e.notes);
  formSheet(ev ? 'Editar evento' : 'Novo evento', [
    field('Título', title), field('Data', date),
    h('div', { class: 'form-grid' }, field('Início', start), field('Fim', end)),
    field('Local', location), field('Projeto', project), field('Notas', notes),
  ], async () => {
    if (!title.value.trim()) { title.focus(); return 'Dê um título ao evento.'; }
    if (!date.value) return 'Informe a data.';
    if (end.value && !start.value) return 'Informe o horário de início.';
    if (end.value && end.value <= start.value) return 'O fim precisa ser depois do início.';
    await store.save('events', {
      ...(ev ? { id: ev.id } : {}), title: title.value.trim(), date: date.value, start: start.value, end: end.value,
      location: location.value.trim(), notes: notes.value, projectId: project.value,
    });
    if (document.querySelector('.calendar')) {
      selected = date.value;
      window.dispatchEvent(new CustomEvent('orbita:calendar'));
    }
  }, { onDelete: ev ? () => removeWithUndo('events', ev.id, 'Evento excluído') : null });
  if (!ev) title.focus();
}

export function render(container, params, query) {
  selected ||= today();
  const body = h('div', { class: 'stack calendar' });

  const move = (n) => {
    const first = `${selected.slice(0, 7)}-01`;
    const month = addMonths(first, n);
    selected = month.slice(0, 7) === today().slice(0, 7) ? today() : month;
    paint(n);
  };
  const pick = (day) => { selected = day; paint(); };

  function paint(direction = 0) {
    const events = store.all('events');
    const tasks = store.all('tasks').filter((t) => t.due);
    const month = selected.slice(0, 7);
    const first = parse(`${month}-01`);
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const hasEvent = new Set(events.map((e) => e.date));
    const hasTask = new Set(tasks.filter((t) => !t.done).map((t) => t.due));

    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(h('span', { class: 'cal-blank' }));
    for (let d = 1; d <= count; d++) {
      const day = toStr(new Date(first.getFullYear(), first.getMonth(), d, 12));
      const cls = ['cal-day', day === today() && 'today', day === selected && 'selected'].filter(Boolean).join(' ');
      const label = [`${d} de ${MONTHS[first.getMonth()]}`, hasEvent.has(day) && 'com eventos', hasTask.has(day) && 'com tarefas'].filter(Boolean).join(', ');
      cells.push(h('button', { class: cls, attrs: { type: 'button', 'aria-label': label, 'aria-pressed': String(day === selected) }, onclick: () => pick(day) },
        h('span', {}, String(d)),
        h('span', { class: 'dots' }, hasEvent.has(day) ? h('i', { class: 'dot dot-event' }) : null, hasTask.has(day) ? h('i', { class: 'dot dot-task' }) : null)));
    }
    const grid = h('div', { class: `cal-grid${direction > 0 ? ' slide-next' : direction < 0 ? ' slide-prev' : ''}` }, ...cells);

    let x = null;
    let y = null;
    grid.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    grid.addEventListener('touchend', (e) => {
      if (x === null) return;
      const dx = e.changedTouches[0].clientX - x;
      const dy = e.changedTouches[0].clientY - y;
      x = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
    }, { passive: true });

    const dayEvents = events.filter((e) => e.date === selected).sort(compareEvents);
    const dayTasks = tasks.filter((t) => t.due === selected).sort((a, b) => a.done - b.done || compareTasks(a, b));
    const name = `${MONTHS[first.getMonth()]} de ${first.getFullYear()}`;

    body.replaceChildren(
      h('div', { class: 'card' },
        h('div', { class: 'cal-nav' },
          iconButton('chevron-left', 'Mês anterior', () => move(-1)),
          h('h2', { class: 'cal-title', attrs: { 'aria-live': 'polite' } }, name[0].toUpperCase() + name.slice(1)),
          iconButton('chevron-right', 'Próximo mês', () => move(1))),
        h('div', { class: 'cal-grid cal-week' }, ...WEEKDAYS.map((w) => h('span', { class: 'muted' }, w))),
        grid),
      h('div', { class: 'section-head' },
        h('h2', { class: 'section-title' }, relative(selected)),
        button('Hoje', () => pick(today()), 'ghost')),
      dayEvents.length || dayTasks.length
        ? h('div', { class: 'card list' }, ...dayEvents.map((e) => eventRow(e)), ...dayTasks.map(taskRow))
        : empty('calendar', 'Nada marcado neste dia.'),
      h('div', { class: 'form-actions' },
        button('Novo evento', () => openEventSheet(null, { date: selected }), 'primary'),
        button('Nova tarefa', () => openTaskSheet(null, { due: selected }))));
  }

  const refresh = () => paint();
  window.addEventListener('orbita:calendar', refresh);
  container.append(h('div', { class: 'page' }, header('Agenda', {}), body, fab('Novo evento', () => openEventSheet(null, { date: selected }))));
  paint();
  if (consumeNew(query, '#/agenda')) openEventSheet(null, { date: selected });
  return { onStoreChange: refresh, destroy: () => window.removeEventListener('orbita:calendar', refresh) };
}

