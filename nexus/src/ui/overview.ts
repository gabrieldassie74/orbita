import { theme } from '../canvas/theme';
import { colorIndexer } from '../core/colors';
import { layoutAll } from '../core/overview';
import type { App } from './app';
import { h, sheet } from './dom';

/** menor aumento em que os nomes ainda se leem bem */
const READABLE = 0.75;

/** mapa inteiro: arrastar, aproximar (roda ou dois dedos) e tocar em um item */
export function openOverview(app: App): void {
  let target: string | undefined;
  const { body, close, el } = sheet('Mapa inteiro', { tall: true, onClose: () => { removeEventListener('resize', fit); if (target) app.focus(target); } });
  el.classList.add('overview');
  const canvas = h('canvas', { 'aria-label': 'Mapa inteiro: arraste, aproxime e toque em um item' });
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

  /** zoom mantendo parado o que está em (cx, cy) da tela */
  function zoomAround(cx: number, cy: number, factor: number) {
    const r = canvas.getBoundingClientRect();
    const px = cx - r.left - w / 2, py = cy - r.top - ht / 2;
    const next = Math.min(4, Math.max(Math.min(all, 0.2), zoom * factor));
    x += px / zoom - px / next; y += py / zoom - py / next;
    zoom = next;
  }

  // um dedo (ou o mouse) arrasta, dois dedos aproximam; soltar sem ter mexido é um toque
  const fingers = new Map<number, { x: number; y: number }>();
  let origin = { x: 0, y: 0 }, moved = false;
  const middle = () => {
    const [a, b = a] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }?];
    return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, far: Math.hypot(a!.x - b!.x, a!.y - b!.y) };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!fingers.size) { origin = { x: e.clientX, y: e.clientY }; moved = false; } else moved = true;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    if (!moved && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 8) return;
    moved = true;
    const before = middle();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = middle();
    x -= (after.x - before.x) / zoom; y -= (after.y - before.y) / zoom;
    if (before.far > 0) zoomAround(after.x, after.y, after.far / before.far);
    draw();
  });
  const release = (e: PointerEvent) => { fingers.delete(e.pointerId); };
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerup', (e) => {
    const tap = fingers.has(e.pointerId) && !moved;
    release(e);
    if (!tap || target) return;
    const r = canvas.getBoundingClientRect();
    const px = x + (e.clientX - r.left - w / 2) / zoom, py = y + (e.clientY - r.top - ht / 2) / zoom;
    // a caixa fica pequena no dedo: sobra uma folga em volta dela
    const slack = e.pointerType === 'mouse' ? 0 : 8 / zoom;
    let best = Infinity;
    for (const b of boxes) {
      const off = Math.hypot(Math.max(0, Math.abs(px - b.x) - b.w / 2), Math.max(0, Math.abs(py - b.y) - b.h / 2));
      if (off <= slack && off < best) { best = off; target = b.id; }
    }
    if (target) close();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAround(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    draw();
  }, { passive: false });
  addEventListener('resize', fit);
  fit();
}
