import { store } from '../store.js';
import { h, icon, empty } from '../ui.js';
import { today, parse, WEEKDAYS, MONTHS } from '../dates.js';
import { taskRow, compareTasks, openTaskSheet, iconButton, button } from './tasks.js';
import { eventRow, openEventSheet, compareEvents } from './calendar.js';
import { progressOf, progressBar } from './projects.js';
import { noteCard, compareNotes } from './notes.js';
import { computeStats } from './stats.js';

const WEEKDAY_LONG = { dom: 'domingo', seg: 'segunda-feira', ter: 'terça-feira', qua: 'quarta-feira', qui: 'quinta-feira', sex: 'sexta-feira', 'sáb': 'sábado' };

export const greeting = (hour) => (hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite');

const go = (hash) => () => { location.hash = hash; };

function section(title, link, ...content) {
  return h('section', { class: 'stack' },
    h('div', { class: 'section-head' },
      h('h2', { class: 'section-title' }, title),
      link ? h('a', { class: 'section-link', attrs: { href: link[1] } }, link[0]) : null),
    ...content);
}

function shortcut(ic, label, onclick) {
  return h('button', { class: 'card shortcut', attrs: { type: 'button' }, onclick }, icon(ic), h('span', {}, label));
}

function content() {
  const now = new Date();
  const day = today();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const tasks = store.all('tasks');
  const stats = computeStats(tasks, day);
  const overdue = tasks.filter((t) => !t.done && t.due && t.due < day).sort(compareTasks);
  const dueToday = tasks.filter((t) => !t.done && t.due === day).sort(compareTasks);
  const total = stats.doneToday + dueToday.length + overdue.length;
  const pct = total ? Math.round((stats.doneToday / total) * 100) : 0;
  const events = store.all('events')
    .filter((e) => e.date > day || (e.date === day && (!e.start || (e.end || e.start) >= time)))
    .sort(compareEvents).slice(0, 3);
  const projects = store.all('projects').filter((p) => p.status === 'ativo')
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 3);
  const pinned = store.all('notes').filter((n) => n.pinned).sort(compareNotes).slice(0, 3);
  const date = parse(day);

  return [
    h('header', { class: 'home-head' },
      h('div', {},
        h('h1', { class: 'home-greeting' }, greeting(now.getHours())),
        h('p', { class: 'muted' }, `${WEEKDAY_LONG[WEEKDAYS[date.getDay()]]}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`)),
      h('div', { class: 'home-actions' },
        iconButton('chart', 'Produtividade', go('#/produtividade')),
        iconButton('settings', 'Ajustes', go('#/ajustes')))),
    h('a', { class: 'card stack day-progress', attrs: { href: '#/produtividade' } },
      h('div', { class: 'day-progress-head' },
        h('strong', { class: 'stat-value' }, `${pct}%`),
        h('span', { class: 'muted' }, total ? `${stats.doneToday} de ${total} tarefas do dia` : 'Nenhuma tarefa para hoje')),
      progressBar(pct),
      h('span', { class: 'muted' }, stats.streak ? `Sequência: ${stats.streak} ${stats.streak === 1 ? 'dia' : 'dias'}` : 'Conclua uma tarefa para iniciar uma sequência')),
    h('div', { class: 'shortcuts' },
      shortcut('check', 'Tarefa', () => openTaskSheet(null, { due: today() })),
      shortcut('calendar', 'Evento', () => openEventSheet(null, { date: today() })),
      shortcut('note', 'Nota', go('#/notas/nova')),
      shortcut('chart', 'Indicadores', go('#/produtividade'))),
    overdue.length ? section(`Atrasadas (${overdue.length})`, ['Ver tarefas', '#/tarefas'], h('div', { class: 'card list' }, ...overdue.slice(0, 5).map(taskRow))) : null,
    section('Para hoje', ['Ver tarefas', '#/tarefas'], dueToday.length
      ? h('div', { class: 'card list' }, ...dueToday.map(taskRow))
      : empty('check', 'Nada pendente para hoje.')),
    section('Próximos eventos', ['Ver agenda', '#/agenda'], events.length
      ? h('div', { class: 'card list' }, ...events.map((e) => eventRow(e, { showDate: true })))
      : empty('calendar', 'Nenhum evento à vista.')),
    projects.length ? section('Projetos ativos', ['Ver todos', '#/projetos'], ...projects.map((p) => {
      const progress = progressOf(p.id, tasks);
      return h('a', { class: 'card stack project-card', attrs: { href: `#/projetos/${encodeURIComponent(p.id)}` } },
        h('span', { class: 'row-title' }, p.name),
        progressBar(progress.pct, p.color),
        h('span', { class: 'muted' }, progress.total ? `${progress.done} de ${progress.total} tarefas` : 'Sem tarefas'));
    })) : null,
    pinned.length ? section('Notas fixadas', ['Ver notas', '#/notas'], ...pinned.map(noteCard)) : null,
    !tasks.length ? button('Criar primeira tarefa', () => openTaskSheet(null, { due: today() }), 'primary') : null,
  ].filter(Boolean);
}

export function render(container) {
  const page = h('div', { class: 'page home' });
  const paint = () => page.replaceChildren(...content());
  container.append(page);
  paint();
  // mantém saudação, data e próximos eventos em dia com o app aberto
  const timer = setInterval(paint, 60000);
  const onVisible = () => { if (document.visibilityState === 'visible') paint(); };
  document.addEventListener('visibilitychange', onVisible);
  return {
    onStoreChange: paint,
    destroy() {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}
