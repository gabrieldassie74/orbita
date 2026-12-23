import { doneToday, recallNow, stageOf, streak } from '../core/learning';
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
  /** ramificação aberta pela aproximação */
  openId?: string | null;
  /** nó segurado / sendo arrastado */
  heldId: string | null;
  /** relógio das animações de ambiente; 0 quando paradas */
  time?: number;
  /** cor do ramo principal de cada nó (indefinida no centro EU) */
  colorOf: (id: string) => string | undefined;
  /** onda do último toque, de 0 a 1 */
  ripple?: { x: number; y: number; t: number } | null;
}

export type Measure = (s: string) => number;

/** Quebra o título em até maxLines linhas; o excesso vira reticências. */
export function wrapLabel(text: string, maxWidth: number, maxLines: number, measure: Measure): string[] {
  const words = text.slice(0, 200).trim().split(/\s+/).filter(Boolean);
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

const glows = new Map<string, HTMLCanvasElement>();
/** brilho desenhado uma vez por cor e reaproveitado: gradiente por nó a cada quadro pesaria */
function glow(color: string): HTMLCanvasElement {
  let c = glows.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fill.addColorStop(0, `${color}88`);
    fill.addColorStop(0.45, `${color}2e`);
    fill.addColorStop(1, `${color}00`);
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
    glows.set(color, c);
  }
  return c;
}
const halo = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number) =>
  ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);

/** ponto de controle de uma curva leve entre dois nós */
const bend = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  ({ x: (a.x + b.x) / 2 - (b.y - a.y) * 0.07, y: (a.y + b.y) / 2 + (b.x - a.x) * 0.07 });

export function draw(ctx: CanvasRenderingContext2D, f: Frame): Labels {
  const { size, camera } = f;
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, size.width, size.height);
  drawStars(ctx, f);

  const pts = new Map<string, { x: number; y: number; r: number; alpha: number }>();
  for (const [id, n] of f.nodes) {
    const p = toScreen(camera, size, n.x, n.y);
    pts.set(id, { x: p.x, y: p.y, r: Math.max(n.item.depth >= 2 ? 3 : 4, n.r * camera.zoom), alpha: n.alpha });
  }

  for (const link of f.links) {
    const a = pts.get(link.from);
    const b = pts.get(link.to);
    if (!a || !b) continue;
    if ((a.x < 0 && b.x < 0) || (a.x > size.width && b.x > size.width) ||
        (a.y < 0 && b.y < 0) || (a.y > size.height && b.y > size.height)) continue;
    ctx.globalAlpha = Math.min(a.alpha, b.alpha, f.linkAlpha);
    if (link.kind === 'arvore') {
      const trunk = link.from === f.focusId;
      // a linha entre EU e um ramo principal leva a cor do ramo
      const color = f.colorOf(link.to) ?? f.colorOf(link.from) ?? theme.edge;
      const c = bend(a, b);
      ctx.strokeStyle = color;
      ctx.lineWidth = trunk ? 2.6 : 1.5;
      if (!trunk) ctx.globalAlpha *= 0.7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      // só o tronco é curvo; as outras são retas, como o teste de espaçamento mede
      if (trunk) ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
      else ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      drawCross(ctx, a, b, link.kind);
    }
  }

  // foco por último, para ficar por cima
  const order = [...f.nodes].sort((a, b) => Math.min(2, Math.abs(b[1].item.depth || 0.5)) - Math.min(2, Math.abs(a[1].item.depth || 0.5)));
  order.sort((a, b) => Number(a[0] === f.focusId) - Number(b[0] === f.focusId));
  for (const [id, n] of order) {
    const p = pts.get(id)!;
    const margin = p.r + 90;
    if (p.x < -margin || p.x > size.width + margin || p.y < -margin || p.y > size.height + margin) continue;
    drawNode(ctx, f, id, n, p.x, p.y, p.r, f.colorOf(id));
  }
  if (f.ripple) {
    ctx.globalAlpha = 1 - f.ripple.t;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    circle(ctx, f.ripple.x, f.ripple.y, 8 + f.ripple.t * 46);
    ctx.stroke();
  }
  const labels = drawLabels(ctx, f, pts);
  ctx.globalAlpha = 1;
  return labels;
}

export interface Box { x0: number; y0: number; x1: number; y1: number }
export type Labels = Array<Box & { id: string }>;
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/**
 * Rótulos depois de todos os círculos, por prioridade: tenta abaixo e acima do nó,
 * prefere o lado que não cobre outros círculos e omite o que colidiria com outro
 * rótulo (aparece ao aproximar).
 */
function drawLabels(ctx: CanvasRenderingContext2D, f: Frame, pts: Map<string, { x: number; y: number; r: number }>): Labels {
  const { size, camera: { zoom } } = f;
  const drawn: Labels = [];
  const rank = ([id, n]: [string, Shown]) => id === f.focusId || id === f.heldId ? 0 : n.item.depth === 1 ? 1 : n.item.depth < 0 ? 2 : 3;
  const placed: Box[] = [];
  const openFamily = f.openId ? f.nodes.get(f.openId)?.item.node.parentId : undefined;
  // mapa cheio visto de longe: os nomes das netas só entram ao aproximar
  const crowded = [...f.nodes.values()].filter((n) => n.item.depth === 2).length > 24;
  for (const entry of [...f.nodes].sort((a, b) => rank(a) - rank(b))) {
    const [id, n] = entry;
    const { node, depth } = n.item;
    const { x, y, r } = pts.get(id)!;
    const isFocus = id === f.focusId;
    const must = isFocus || id === f.heldId;
    // nível de detalhe: rótulos pequenos somem com o mapa afastado
    if (!must && zoom < (depth === 1 || depth < 0 ? 0.03 : depth === 2 && crowded && id !== f.openId && node.parentId !== openFamily ? 0.4 : 0.18)) continue;
    if (x < -r || x > size.width + r || y < -r - 60 || y > size.height + r + 60) continue;
    const px = Math.round(isFocus ? clamp(16 * zoom, 13, 19) : depth === 1 ? clamp(14 * zoom, 11, 16) : clamp(12 * zoom, 10, 14));
    ctx.globalAlpha = n.alpha;
    ctx.font = font(px, isFocus ? 700 : 500);
    // o nome do EU fica sempre por fora: a bolinha dele é branca
    const inside = isFocus && r >= 30 && node.parentId !== null;
    const width = Math.round(inside ? r * 1.75 : clamp(120 * zoom, 104, 140));
    if (inside) {
      // encolhe a fonte antes de partir uma palavra no meio
      const widest = Math.max(...node.title.split(/\s+/).map((w) => ctx.measureText(w).width));
      if (widest > width) ctx.font = font(Math.max(9, Math.floor(px * width / widest)), 700);
    }
    const lines = labelLines(ctx, node.title, width, isFocus ? 3 : 2);
    const lh = px * 1.2;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const h = lines.length * lh;
    // nó na tela: o rótulo não é cortado pela borda
    const cx = !inside && x >= 0 && x <= size.width ? clamp(x, w / 2 + 4, size.width - w / 2 - 4) : x;
    const box = (y0: number): Box => ({ x0: cx - w / 2 - 2, y0, x1: cx + w / 2 + 2, y1: y0 + h });
    let best: Box | null = inside ? box(y - h / 2) : null;
    if (!inside) {
      let cost = Infinity;
      const gap = isFocus && node.parentId === null ? 18 : 8; // o EU tem o anel dos satélites
      for (const b of [box(y + r + gap), box(y - r - gap - h)]) {
        if (placed.some((o) => overlaps(o, b))) continue;
        let covered = 0;
        for (const [other, c] of pts) {
          if (other !== id && Math.hypot(c.x - clamp(c.x, b.x0, b.x1), c.y - clamp(c.y, b.y0, b.y1)) < c.r) covered++;
        }
        if (covered < cost) { cost = covered; best = b; }
      }
      // nome de neta ou bisneta só aparece se não encostar em nenhuma bolinha
      if (depth >= 2 && cost > 0) best = null;
      if (!best && must) best = box(y + r + gap);
    }
    if (!best) continue;
    placed.push(best);
    drawn.push({ ...best, id });
    ctx.fillStyle = node.parentId === null ? theme.rootFill : depth >= 2 || depth < 0 ? theme.textDim : theme.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // contorno na cor do fundo: o rótulo continua legível sobre linhas e netos
    ctx.strokeStyle = theme.bg;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    const top = best.y0 + lh / 2;
    lines.forEach((line, i) => {
      if (!inside) ctx.strokeText(line, cx, top + i * lh);
      ctx.fillText(line, cx, top + i * lh);
    });
  }
  return drawn;
}

/** céu fixo com paralaxe: cada camada acompanha o mapa numa fração do movimento */
function drawStars(ctx: CanvasRenderingContext2D, { size, camera, time = 0 }: Frame) {
  for (const [depth, count, dot] of [[0.06, 46, 1], [0.14, 28, 1.6]] as const) {
    ctx.fillStyle = theme.grid;
    for (let i = 0; i < count; i++) {
      const wrap = (v: number, m: number) => ((v % m) + m) % m;
      const x = wrap(i * 137.508 + depth * 900 - camera.x * camera.zoom * depth, size.width);
      const y = wrap(i * 263.31 + i * i * 7.7 - camera.y * camera.zoom * depth, size.height);
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time / 900 + i * 2.4);
      ctx.fillRect(x, y, dot, dot);
    }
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

function drawNode(ctx: CanvasRenderingContext2D, f: Frame, id: string, n: Shown, x: number, y: number, r: number, color = theme.accent) {
  const { node, hidden } = n.item;
  const zoom = f.camera.zoom;
  const isFocus = id === f.focusId;
  ctx.globalAlpha = n.alpha;

  const main = isFocus || node.parentId === null;
  const tint = node.parentId === null ? theme.rootFill : main && !f.colorOf(id) ? theme.accent : color;
  // brilho em volta do centro e das filhas; netas ficam limpas
  if (main) halo(ctx, tint, x, y, r * 2);
  else if (n.item.depth === 1 || id === f.openId) halo(ctx, tint, x, y, r * 2);
  // o EU tem o mesmo volume da antiga bolinha azul: miolo um tom abaixo da borda e do reflexo
  ctx.fillStyle = node.parentId === null ? theme.rootCore : theme.nodeFill;
  circle(ctx, x, y, r);
  ctx.fill();
  if (node.parentId !== null) {
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * (isFocus ? 0.45 : 0.22);
    ctx.fillStyle = tint;
    ctx.fill();
    ctx.globalAlpha = a;
  }
  ctx.lineWidth = isFocus || id === f.heldId ? 3 : 2;
  ctx.strokeStyle = id === f.heldId ? '#ffffff' : tint;
  ctx.stroke();
  // reflexo no alto: dá volume sem gradiente
  if (r >= 9) {
    ctx.strokeStyle = node.parentId === null ? theme.rootFill : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = node.parentId === null ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.68, Math.PI * 1.1, Math.PI * 1.55);
    ctx.stroke();
  }
  if (isFocus && node.parentId === null) {
    // dois satélites girando em torno do EU, só dele
    const turn = (f.time ?? 0) / 3200;
    ctx.strokeStyle = 'rgba(107,157,255,0.35)';
    ctx.lineWidth = 1;
    circle(ctx, x, y, r + 11);
    ctx.stroke();
    ctx.fillStyle = theme.text;
    for (const a of [turn, turn + Math.PI]) {
      circle(ctx, x + Math.cos(a) * (r + 11), y + Math.sin(a) * (r + 11), 2.2);
      ctx.fill();
    }
  } else if (n.item.depth === 1 && r >= 14) {
    ctx.fillStyle = theme.text;
    ctx.font = font(Math.round(Math.min(22, r * 0.85)), 700);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText([...node.title.trim()][0]?.toUpperCase() ?? '', x, y + 1);
  }

  // anel: cor = status, arco = lembrança (o EU não se aprende, então não tem anel)
  const ring = r + 4;
  // hábito: o anel enche com 7 dias seguidos e o ponto acende quando o de hoje foi feito
  const stage = node.parentId === null ? 'novo' : node.habit ? (doneToday(node) ? 'consolidado' : 'novo') : stageOf(node);
  const status = theme.status[node.habit ? 'consolidado' : stage];
  const recall = node.parentId === null ? 0 : node.habit ? Math.min(100, (streak(node) / 7) * 100) : recallNow(node);
  ctx.lineWidth = Math.max(1.5, Math.min(3, 3 * zoom));
  ctx.strokeStyle = status;
  if (recall) {
    ctx.beginPath();
    ctx.arc(x, y, ring, -Math.PI / 2, -Math.PI / 2 + (recall / 100) * Math.PI * 2);
    ctx.stroke();
  }
  if (stage !== 'novo') {
    ctx.fillStyle = status;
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
