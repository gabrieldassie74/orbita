// Datas sempre como 'YYYY-MM-DD' no fuso local (nunca toISOString).
export const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = (n) => String(n).padStart(2, '0');

export function toStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function today() { return toStr(new Date()); }
export function parse(str) {
  const [y, m, d] = String(str).split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function addDays(str, n) {
  const d = parse(str);
  d.setDate(d.getDate() + n);
  return toStr(d);
}
export function addMonths(str, n, anchorDay) {
  const d = parse(str);
  const day = anchorDay || d.getDate();
  const first = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12).getDate();
  first.setDate(Math.min(day, last));
  return toStr(first);
}
export function fmt(str) {
  if (!str) return '';
  const d = parse(str);
  const base = `${WEEKDAYS[d.getDay()]}., ${d.getDate()} de ${MONTHS[d.getMonth()].slice(0, 3)}.`;
  return d.getFullYear() === new Date().getFullYear() ? base : `${base} de ${d.getFullYear()}`;
}
export function relative(str) {
  if (!str) return '';
  const t = today();
  if (str === t) return 'Hoje';
  if (str === addDays(t, 1)) return 'Amanhã';
  if (str === addDays(t, -1)) return 'Ontem';
  return fmt(str);
}
/** Próxima ocorrência de uma tarefa repetida, nunca anterior a `from`. */
export function nextDue(due, repeat, from = today(), anchorDay) {
  const start = due || from;
  const anchor = anchorDay || parse(start).getDate();
  for (let i = 1; i <= 100000; i++) {
    let next;
    if (repeat === 'daily') next = addDays(start, i);
    else if (repeat === 'weekly') next = addDays(start, 7 * i);
    else if (repeat === 'monthly') next = addMonths(start, i, anchor);
    else return '';
    if (next >= from) return next;
  }
  return '';
}
