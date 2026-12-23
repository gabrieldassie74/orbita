import { theme } from '../canvas/theme';
import { colorIndexer } from '../core/colors';
import { layoutAll } from '../core/overview';
import type { App } from './app';
import { h, sheet } from './dom';

/** mapa inteiro, para tela de computador: arrastar, roda do mouse e clique */
export function openOverview(app: App): void {
  let target: string | undefined;
  const { body, close, el } = sheet('Mapa inteiro', { tall: true, onClose: () => { removeEventListener('resize', fit); if (target) app.focus(target); } });
  el.classList.add('overview');
  const canvas = h('canvas', { 'aria-label': 'Mapa inteiro: arraste, aproxime com a roda e clique em um item' });
  body.append(canvas);
  const ctx = canvas.getContext('2d')!;
  const dots = layoutAll(app.store);
  const byId = new Map(dots.map((d) => [d.id, d]));
  const colorIndex = colorIndexer(app.store);
  let zoom = 1, floor = 0.05, x = 0, y = 0, w = 0, ht = 0;

  const screen = (d: { x: number; y: number }) => ({ x: w / 2 + (d.x - x) * zoom, y: ht / 2 + (d.y - y) * zoom });
  // de longe as bolinhas encolhem junto, para não virarem uma mancha
  const radius = (depth: number) => (depth === 0 ? 12 : depth === 1 ? 9 : 5) * Math.min(1, Math.max(0.3, zoom * 2));
  const color = (id: string) => { const i = colorIndex(id); return i === undefined ? theme.rootFill : theme.branches[i]!; };

  function draw() {
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, ht);
    for (const d of dots) {
      if (!d.parent) continue;
      const a = screen(byId.get(d.parent)!), b = screen(d);
      ctx.strokeStyle = color(d.id);
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // nomes dos ramos de cima primeiro; um nome nunca cobre outro
    const taken: Array<[number, number, number, number]> = [];
    for (const d of [...dots].sort((a, b) => a.depth - b.depth)) {
      const p = screen(d);
      // fora da tela não desenha; muito de longe, só os nomes dos ramos de cima
      if (p.x < -100 || p.x > w + 100 || p.y < -30 || p.y > ht + 30) continue;
      ctx.fillStyle = color(d.id);
      ctx.beginPath(); ctx.arc(p.x, p.y, radius(d.depth), 0, 2 * Math.PI); ctx.fill();
      if (d.depth >= 2 && zoom < 0.35) continue;
      const title = app.store.nodes.get(d.id)!.title;
      const label = title.length > 28 ? `${title.slice(0, 27)}…` : title;
      ctx.font = `${d.depth < 2 ? 600 : 400} 13px ${theme.font}`;
      const half = ctx.measureText(label).width / 2 + 3;
      const top = p.y + radius(d.depth) + 3;
      const box: [number, number, number, number] = [p.x - half, top, p.x + half, top + 16];
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box);
      ctx.fillStyle = theme.text;
      ctx.fillText(label, p.x, top);
    }
  }

  function fit() {
    w = canvas.clientWidth; ht = canvas.clientHeight;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(ht * dpr);
    const reach = Math.max(1, ...dots.map((d) => Math.hypot(d.x, d.y)));
    zoom = Math.min(1.4, (Math.max(120, Math.min(w, ht)) / 2 - 40) / reach);
    floor = Math.min(0.05, zoom / 2);
    x = y = 0;
    draw();
  }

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
    let best = 18;
    for (const d of dots) {
      const p = screen(d);
      const far = Math.hypot(p.x - (e.clientX - r.left), p.y - (e.clientY - r.top));
      if (far < best) { best = far; target = d.id; }
    }
    if (target) close();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left - w / 2, py = e.clientY - r.top - ht / 2;
    const next = Math.min(4, Math.max(floor, zoom * Math.exp(-e.deltaY * 0.0015)));
    x += px / zoom - px / next; y += py / zoom - py / next;
    zoom = next;
    draw();
  }, { passive: false });
  addEventListener('resize', fit);
  fit();
}
