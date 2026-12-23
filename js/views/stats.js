import { store } from '../store.js';
import { h, header, empty } from '../ui.js';
import { today, addDays, toStr, parse, WEEKDAYS } from '../dates.js';

const SVG = 'http://www.w3.org/2000/svg';
let range = 7;

const dayOf = (iso) => (iso ? toStr(new Date(iso)) : '');

/** Cálculo puro dos indicadores (também usado pelo Início). */
export function computeStats(tasks, now = today()) {
  const done = tasks.filter((t) => t.done);
  const perDay = new Map();
  for (const t of done) {
    const d = dayOf(t.completedAt);
    if (d) perDay.set(d, (perDay.get(d) || 0) + 1);
  }
  const series = (n) => Array.from({ length: n }, (_, i) => {
    const date = addDays(now, i - n + 1);
    return { date, count: perDay.get(date) || 0 };
  });
  // a sequência não zera enquanto o dia de hoje ainda não terminou
  let day = perDay.has(now) ? now : addDays(now, -1);
  let streak = 0;
  while (perDay.has(day)) { streak++; day = addDays(day, -1); }
  const weekStart = addDays(now, -parse(now).getDay());
  const open = tasks.filter((t) => !t.done);
  return {
    total: tasks.length,
    done: done.length,
    open: open.length,
    rate: tasks.length ? Math.round((done.length / tasks.length) * 100) : 0,
    doneToday: perDay.get(now) || 0,
    doneWeek: [...perDay].reduce((sum, [d, c]) => (d >= weekStart && d <= now ? sum + c : sum), 0),
    overdue: open.filter((t) => t.due && t.due < now).length,
    streak,
    last7: series(7),
    last30: series(30),
    byPriority: [3, 2, 1].map((p) => {
      const mine = tasks.filter((t) => t.priority === p);
      return { priority: p, total: mine.length, done: mine.filter((t) => t.done).length };
    }),
  };
}

function svg(tag, attrs, text) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
}

export function barChart(series) {
  const W = 320;
  const H = 140;
  const slot = W / series.length;
  const max = Math.max(1, ...series.map((s) => s.count));
  const total = series.reduce((a, s) => a + s.count, 0);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${total} tarefas concluídas nos últimos ${series.length} dias` });
  series.forEach((s, i) => {
    const height = s.count ? Math.max(4, (s.count / max) * 100) : 2;
    const x = i * slot + slot * 0.18;
    const bar = svg('rect', { x, y: 118 - height, width: slot * 0.64, height, rx: Math.min(4, slot * 0.2), class: s.count ? 'bar' : 'bar bar-empty' });
    bar.append(svg('title', {}, `${parse(s.date).getDate()}: ${s.count}`));
    root.append(bar);
    const mid = i * slot + slot / 2;
    if (series.length <= 7) {
      root.append(svg('text', { x: mid, y: 134, class: 'chart-label', 'text-anchor': 'middle' }, WEEKDAYS[parse(s.date).getDay()]));
      if (s.count) root.append(svg('text', { x: mid, y: 112 - height, class: 'chart-value', 'text-anchor': 'middle' }, String(s.count)));
    } else if ((series.length - 1 - i) % 7 === 0) {
      root.append(svg('text', { x: Math.min(mid, W - 12), y: 134, class: 'chart-label', 'text-anchor': 'middle' }, `${parse(s.date).getDate()}/${parse(s.date).getMonth() + 1}`));
    }
  });
  if (series.length > 7) root.append(svg('text', { x: 0, y: 10, class: 'chart-label' }, `máx. ${max}/dia`));
  return root;
}

function meter(label, done, total, color) {
  const fill = h('span');
  fill.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
  if (color) fill.style.background = color;
  return h('div', { class: 'meter' },
    h('div', { class: 'meter-head' }, h('span', {}, label), h('span', { class: 'muted' }, `${done}/${total}`)),
    h('div', { class: 'progress' }, fill));
}

const tile = (value, label, cls = '') => h('div', { class: `card stat ${cls}`.trim() }, h('strong', { class: 'stat-value' }, String(value)), h('span', { class: 'muted' }, label));

export function render(container) {
  const body = h('div', { class: 'stack' });
  const paint = () => {
    const tasks = store.all('tasks');
    const s = computeStats(tasks);
    if (!tasks.length) { body.replaceChildren(empty('chart', 'Crie e conclua tarefas para ver seus indicadores.')); return; }
    const projects = store.all('projects').map((p) => {
      const mine = tasks.filter((t) => t.projectId === p.id);
      return { p, total: mine.length, done: mine.filter((t) => t.done).length };
    }).filter((x) => x.total);
    const names = { 3: 'Alta', 2: 'Média', 1: 'Baixa' };
    body.replaceChildren(
      h('div', { class: 'stat-grid' },
        tile(s.doneToday, 'Concluídas hoje'), tile(s.doneWeek, 'Nesta semana'),
        tile(`${s.rate}%`, 'Taxa de conclusão'), tile(s.streak, s.streak === 1 ? 'dia de sequência' : 'dias de sequência'),
        tile(s.open, 'Em aberto'), tile(s.overdue, 'Atrasadas', s.overdue ? 'warn' : '')),
      h('section', { class: 'card stack' },
        h('h2', { class: 'section-title' }, 'Concluídas por dia'),
        h('div', { class: 'chips' }, ...[7, 30].map((n) => h('button', {
          class: range === n ? 'chip active' : 'chip', attrs: { type: 'button', 'aria-pressed': String(range === n) }, onclick: () => { range = n; paint(); },
        }, `${n} dias`))),
        barChart(range === 7 ? s.last7 : s.last30)),
      projects.length ? h('section', { class: 'card stack' }, h('h2', { class: 'section-title' }, 'Por projeto'), ...projects.map((x) => meter(x.p.name, x.done, x.total, x.p.color))) : null,
      h('section', { class: 'card stack' }, h('h2', { class: 'section-title' }, 'Por prioridade'), ...s.byPriority.map((x) => meter(names[x.priority], x.done, x.total))));
  };
  container.append(h('div', { class: 'page' }, header('Produtividade', { back: '#/inicio' }), body));
  paint();
  return { onStoreChange: paint };
}
