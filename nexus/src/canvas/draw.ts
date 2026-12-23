import type { Placed, Scene } from '../core/layout';
import type { EdgeKind } from '../core/types';
import { toScreen, type Camera, type Size } from './camera';
import { theme } from './theme';

/** Posição exibida de um nó (pode estar no meio de uma transição). */
export interface Shown { x: number; y: number; r: number; alpha: number; item: Placed }

export interface Frame {
  size: Size;
  camera: Camera;
  nodes: Map<string, Shown>;
  links: Scene['links'];
  linkAlpha: number;
  focusId: string;
  /** nó segurado / sendo arrastado */
  heldId: string | null;
}

export type Measure = (s: string) => number;

/** Quebra o título em até maxLines linhas; o excesso vira reticências. */
export function wrapLabel(text: string, maxWidth: number, maxLines: number, measure: Measure): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  let cut = false;
  for (let i = 0; i < words.length; i++) {
    let word = words[i]!;
    const joined = line ? `${line} ${word}` : word;
    if (measure(joined) <= maxWidth) { line = joined; continue; }
    if (line) { lines.push(line); line = ''; }
    // palavra maior que a linha: parte em pedaços
    while (measure(word) > maxWidth && [...word].length > 1) {
      const chars = [...word];
      let n = chars.length - 1;
      while (n > 1 && measure(chars.slice(0, n).join('')) > maxWidth) n--;
      lines.push(chars.slice(0, n).join(''));
      word = chars.slice(n).join('');
    }
    line = word;
    if (lines.length >= maxLines) { cut = true; break; }
  }
  if (line && lines.length < maxLines) lines.push(line);
  else if (line) cut = true;
  if (lines.length > maxLines) { lines.length = maxLines; cut = true; }
  if (cut && lines.length) {
    let last = [...lines[lines.length - 1]!];
    while (last.length > 1 && measure(`${last.join('')}…`) > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.join('').trimEnd()}…`;
  }
  return lines;
}

const CROSS: Record<EdgeKind, () => string> = {
  relacionado: () => theme.crossRelated,
  prerequisito: () => theme.crossPrereq,
  aplicacao: () => theme.crossApply,
  complementa: () => theme.crossComplement,
};

const font = (px: number, weight = 500) => `${weight} ${px}px ${theme.font}`;

const labelCache = new Map<string, string[]>();
function labelLines(ctx: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const key = `${ctx.font}|${width}|${max}|${text}`;
  let lines = labelCache.get(key);
  if (!lines) {
    if (labelCache.size > 2000) labelCache.clear();
    labelCache.set(key, (lines = wrapLabel(text, width, max, (s) => ctx.measureText(s).width)));
  }
  return lines;
}

export function draw(ctx: CanvasRenderingContext2D, f: Frame) {
  const { size, camera } = f;
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, size.width, size.height);
  drawGrid(ctx, f);

  const pts = new Map<string, { x: number; y: number; r: number; alpha: number }>();
  for (const [id, n] of f.nodes) {
    const p = toScreen(camera, size, n.x, n.y);
    pts.set(id, { x: p.x, y: p.y, r: Math.max(4, n.r * camera.zoom), alpha: n.alpha });
  }

  for (const link of f.links) {
    const a = pts.get(link.from);
    const b = pts.get(link.to);
    if (!a || !b) continue;
    if ((a.x < 0 && b.x < 0) || (a.x > size.width && b.x > size.width) ||
        (a.y < 0 && b.y < 0) || (a.y > size.height && b.y > size.height)) continue;
    ctx.globalAlpha = Math.min(a.alpha, b.alpha, f.linkAlpha);
    if (link.kind === 'arvore') {
      ctx.strokeStyle = link.from === f.focusId || link.to === f.focusId ? theme.edgeStrong : theme.edge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      drawCross(ctx, a, b, link.kind);
    }
  }

  // foco por último, para ficar por cima
  const order = [...f.nodes].sort((a, b) => Math.abs(b[1].item.depth || 0.5) - Math.abs(a[1].item.depth || 0.5));
  order.sort((a, b) => Number(a[0] === f.focusId) - Number(b[0] === f.focusId));
  for (const [id, n] of order) {
    const p = pts.get(id)!;
    const margin = p.r + 90;
    if (p.x < -margin || p.x > size.width + margin || p.y < -margin || p.y > size.height + margin) continue;
    drawNode(ctx, f, id, n, p.x, p.y, p.r);
  }
  ctx.globalAlpha = 1;
}

function drawGrid(ctx: CanvasRenderingContext2D, { size, camera }: Frame) {
  let step = 80 * camera.zoom;
  while (step < 36) step *= 2;
  const o = toScreen(camera, size, 0, 0);
  ctx.fillStyle = theme.grid;
  for (let x = ((o.x % step) + step) % step; x < size.width; x += step) {
    for (let y = ((o.y % step) + step) % step; y < size.height; y += step) ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}

function drawCross(ctx: CanvasRenderingContext2D, a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }, kind: EdgeKind) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const bend = Math.min(40, len * 0.18);
  const cx = (a.x + b.x) / 2 - (dy / len) * bend;
  const cy = (a.y + b.y) / 2 + (dx / len) * bend;
  const angle = Math.atan2(b.y - cy, b.x - cx);
  const ex = b.x - Math.cos(angle) * (b.r + 3);
  const ey = b.y - Math.sin(angle) * (b.r + 3);
  const color = CROSS[kind]();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash(kind === 'relacionado' ? [3, 5] : [8, 5]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(cx, cy, ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  if (kind === 'relacionado') return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  for (const side of [-0.45, 0.45]) ctx.lineTo(ex - Math.cos(angle + side) * 9, ey - Math.sin(angle + side) * 9);
  ctx.fill();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function drawNode(ctx: CanvasRenderingContext2D, f: Frame, id: string, n: Shown, x: number, y: number, r: number) {
  const { node, depth, hidden } = n.item;
  const zoom = f.camera.zoom;
  const isFocus = id === f.focusId;
  ctx.globalAlpha = n.alpha;

  ctx.fillStyle = isFocus ? theme.focusFill : node.parentId === null ? theme.rootFill : theme.nodeFill;
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.lineWidth = isFocus || id === f.heldId ? 3 : 1.5;
  ctx.strokeStyle = id === f.heldId ? theme.accent : isFocus ? theme.focusStroke : theme.nodeStroke;
  ctx.stroke();

  // anel: cor = status, arco = domínio (0 a 5)
  const ring = r + 4;
  const color = theme.status[node.status];
  ctx.lineWidth = Math.max(1.5, Math.min(3, 3 * zoom));
  ctx.strokeStyle = color;
  if (node.mastery > 0) {
    ctx.beginPath();
    ctx.arc(x, y, ring, -Math.PI / 2, -Math.PI / 2 + (Math.min(5, node.mastery) / 5) * Math.PI * 2);
    ctx.stroke();
  }
  if (node.status !== 'novo') {
    ctx.fillStyle = color;
    circle(ctx, x - ring * 0.71, y - ring * 0.71, Math.max(2.5, 4 * Math.min(1, zoom)));
    ctx.fill();
  }

  if (node.collapsed && hidden > 0) {
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = theme.textDim;
    circle(ctx, x, y, r + 9);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // nível de detalhe: rótulos pequenos somem com o mapa afastado
  const visible = isFocus || id === f.heldId || (depth === 1 ? zoom >= 0.3 : zoom >= 0.65);
  if (visible) {
    const px = Math.round(isFocus ? clamp(16 * zoom, 13, 19) : depth === 1 ? clamp(14 * zoom, 11, 16) : clamp(12 * zoom, 10, 14));
    ctx.font = font(px, isFocus ? 700 : 500);
    ctx.fillStyle = depth === 2 || depth < 0 ? theme.textDim : theme.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const inside = isFocus && r >= 30;
    const width = Math.round(inside ? r * 1.75 : clamp(120 * zoom, 104, 140));
    if (inside) {
      // encolhe a fonte antes de partir uma palavra no meio
      const widest = Math.max(...node.title.split(/\s+/).map((w) => ctx.measureText(w).width));
      if (widest > width) ctx.font = font(Math.max(9, Math.floor(px * width / widest)), 700);
    }
    const lines = labelLines(ctx, node.title, width, isFocus ? 3 : 2);
    const lh = px * 1.2;
    const top = inside ? y - ((lines.length - 1) * lh) / 2 : y + r + 8 + lh / 2;
    // contorno na cor do fundo: o rótulo continua legível sobre linhas e netos
    ctx.strokeStyle = theme.bg;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    lines.forEach((line, i) => {
      if (!inside) ctx.strokeText(line, x, top + i * lh);
      ctx.fillText(line, x, top + i * lh);
    });
  }

  if (hidden > 0 && (zoom >= 0.3 || isFocus)) {
    const label = hidden > 999 ? '999+' : `+${hidden}`;
    ctx.font = font(11, 700);
    const w = Math.max(18, ctx.measureText(label).width + 10);
    const bx = x + r * 0.71;
    const by = y - r * 0.71;
    ctx.fillStyle = theme.badgeBg;
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, by - 9, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx, by + 0.5);
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
