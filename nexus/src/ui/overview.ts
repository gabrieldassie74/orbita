import { theme } from '../canvas/theme';
import { colorIndexer } from '../core/colors';
import { layoutAll } from '../core/overview';
import type { App } from './app';
import { h, sheet } from './dom';

/** menor aumento em que os nomes ainda se leem bem */
const READABLE = 0.75;

/** mapa inteiro, para tela de computador: arrastar, roda do mouse e clique */
export function openOverview(app: App): void {
  let target: string | undefined;
  const { body, close, el } = sheet('Mapa inteiro', { tall: true, onClose: () => { removeEventListener('resize', fit); if (target) app.focus(target); } });
  el.classList.add('overview');
  const canvas = h('canvas', { 'aria-label': 'Mapa inteiro: arraste, aproxime com a roda e clique em um item' });
  const whole = h('button', { class: 'btn overview-whole' });
  body.append(canvas, whole);
  const ctx = canvas.getContext('2d')!;
  const font = (depth: number) => `${depth < 2 ? 600 : 400} ${depth === 0 ? 16 : 13}px ${theme.font}`;
  const labels = new Map<string, string>();
  const boxes = layoutAll(app.store, (id, depth) => {
    const title = app.store.nodes.get(id)!.title;
    const label = title.length > 32 ? `${title.slice(0, 31)}…` : title;
    labels.set(id, label);
    ctx.font = font(depth);
    return ctx.measureText(label).width + (depth === 0 ? 30 : 18);
  });
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const colorIndex = colorIndexer(app.store);
  const left = Math.min(...boxes.map((b) => b.x - b.w / 2)), right = Math.max(...boxes.map((b) => b.x + b.w / 2));
  const top = Math.min(...boxes.map((b) => b.y - b.h / 2)), bottom = Math.max(...boxes.map((b) => b.y + b.h / 2));
  let zoom = 1, all = 1, x = 0, y = 0, w = 0, ht = 0;

  const color = (id: string) => { const i = colorIndex(id); return i === undefined ? theme.rootFill : theme.branches[i]!; };

  function draw() {
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, ht);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - x * zoom), dpr * (ht / 2 - y * zoom));
    ctx.lineWidth = 1.5;
    for (const b of boxes) {
      if (!b.parent) continue;
      const p = byId.get(b.parent)!;
      const from = p.x + (b.side * p.w) / 2, to = b.x - (b.side * b.w) / 2, mid = (from + to) / 2;
      ctx.strokeStyle = color(b.id);
      ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.moveTo(from, p.y); ctx.bezierCurveTo(mid, p.y, mid, b.y, to, b.y); ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of boxes) {
      ctx.beginPath(); ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, b.h / 2);
      // EU e os ramos principais cheios; o resto só com o contorno da cor do ramo
      ctx.globalAlpha = b.depth < 2 ? 1 : 0.14;
      ctx.fillStyle = color(b.id);
      ctx.fill();
      if (b.depth >= 2) { ctx.globalAlpha = 0.7; ctx.strokeStyle = color(b.id); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.font = font(b.depth);
      ctx.fillStyle = b.depth < 2 ? '#0b0d14' : theme.text;
      ctx.fillText(labels.get(b.id)!, b.x, b.y + 1);
    }
  }

  /** começa legível, com o EU no meio; o botão alterna com a visão de tudo */
  function show(everything: boolean) {
    zoom = everything ? all : Math.max(all, READABLE);
    const fits = zoom <= all;
    x = fits ? (left + right) / 2 : 0;
    y = fits ? (top + bottom) / 2 : 0;
    whole.textContent = fits ? 'Aproximar' : 'Ver tudo';
    whole.hidden = all >= READABLE;
    draw();
  }

  function fit() {
    w = canvas.clientWidth; ht = canvas.clientHeight;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(ht * dpr);
    all = Math.min(1.3, (w - 40) / (right - left), (ht - 40) / (bottom - top));
    show(false);
  }
  whole.addEventListener('click', () => show(whole.textContent === 'Ver tudo'));

  let start: { x: number; y: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!start) return;
    if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
    x -= (e.clientX - start.x) / zoom; y -= (e.clientY - start.y) / zoom;
    start = { x: e.clientX, y: e.clientY, moved: true };
    draw();
  });
  canvas.addEventListener('pointerup', (e) => {
    const tap = start && !start.moved;
    start = null;
    if (!tap || target) return;
    const r = canvas.getBoundingClientRect();
    const px = x + (e.clientX - r.left - w / 2) / zoom, py = y + (e.clientY - r.top - ht / 2) / zoom;
    target = boxes.find((b) => Math.abs(px - b.x) <= b.w / 2 && Math.abs(py - b.y) <= b.h / 2)?.id;
    if (target) close();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left - w / 2, py = e.clientY - r.top - ht / 2;
    const next = Math.min(4, Math.max(Math.min(all, 0.2), zoom * Math.exp(-e.deltaY * 0.0015)));
    x += px / zoom - px / next; y += py / zoom - py / next;
    zoom = next;
    draw();
  }, { passive: false });
  addEventListener('resize', fit);
  fit();
}
