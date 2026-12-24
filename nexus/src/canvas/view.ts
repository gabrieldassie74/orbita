import { buildScene, clampPage, MAX_GRANDCHILDREN, MAX_CHILDREN, type Scene } from '../core/layout';
import type { Store } from '../core/store';
import { ROOT_ID } from '../core/types';
import { toScreen, toWorld, type Camera, type Size } from './camera';
import { theme } from './theme';
import { colorIndexer } from '../core/colors';
import { draw, type Labels, type Shown } from './draw';

export interface ViewCallbacks {
  /** toque num nó que não é o foco */
  onSelect(id: string): void;
  /** o gesto trocou o centro: subiu um nível ou entrou numa neta */
  onClimbed(id: string): void;
  /** toque no foco, ou toque longo sem mover */
  onOpen(id: string): void;
  /** fim de um arraste manual; pos relativa ao pai do nó */
  onMoved(id: string, pos: { x: number; y: number }): void;
  onConnectTarget(id: string | null): void;
}

// ---------- partes puras ----------

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 3;
export const SLOP = 8;
export const MIN_HIT = 24;
/** quanto aproximar, em relação ao enquadramento, para abrir as ramificações */
export const OPEN_RATIO = 1.4;
/** e nunca antes deste zoom, para não abrir com as bolinhas minúsculas */
export const OPEN_MIN = 0.17;
/** alcance, em px, em volta dos dedos */
export const OPEN_REACH = 160;
/** fração do zoom de abertura abaixo da qual afastar recolhe */
export const CLOSE_RATIO = 0.75;
/** fração do enquadramento em que afastar sobe um nível */
export const CLIMB_RATIO = 0.7;
/** pausa que encerra um giro da roda do mouse */
const ROLL_END = 250;
/** quanto aproximar, numa bisneta já aberta, para a neta virar o centro */
export const DESCEND_RATIO = 2.5;

const LONG_PRESS = 450;
const DURATION = 380;
const INTRO = 1000;
/** o ambiente para de se mexer depois deste tempo sem toque, para poupar bateria */
const AWAKE = 20000;
/** espera a tela de abertura do Android sair */
const INTRO_DELAY = 250;
/** faixas cobertas pela interface */
export const INSETS = { top: 70, bottom: 90, side: 8 };
type Point = { x: number; y: number };

export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** Ramificação (filha ou neta) mais próxima dos dedos que tem o que abrir. */
export function zoomTarget(nodes: Iterable<[string, { x: number; y: number; r: number; item: { depth: number; node?: { parentId: string | null } } }]>, camera: Camera, size: Size, px: number, py: number, canOpen: (id: string) => boolean, keep: string | null = null): string | null {
  // toda neta disputa o alvo, mesmo sem nada dentro: mirar nela não pode abrir a vizinha
  let best: string | null = null;
  let score = Infinity;
  for (const [key, n] of nodes) {
    // o que já foi aberto conta como a própria ramificação
    const id = n.item.depth === 3 ? n.item.node!.parentId! : key;
    if (n.item.depth < 1) continue;
    const p = toScreen(camera, size, n.x, n.y);
    const s = Math.hypot(p.x - px, p.y - py) - n.r * camera.zoom;
    // a que já está aberta tem folga, para não ficar piscando entre duas
    const mine = id === keep;
    if (s >= (mine ? OPEN_REACH * 1.5 : OPEN_REACH)) continue;
    const rank = s - (mine ? 60 : 0);
    if (rank < score && (n.item.depth === 2 || canOpen(id))) { best = id; score = rank; }
  }
  return best && canOpen(best) ? best : null;
}

/** Id do nó sob o ponto da tela; a área de toque nunca é menor que MIN_HIT. */
export function hitTest(nodes: Iterable<[string, { x: number; y: number; r: number; item?: { depth: number } }]>, camera: Camera, size: Size, px: number, py: number): string | null {
  let best: string | null = null;
  let score = 1;
  for (const [id, n] of nodes) {
    const p = toScreen(camera, size, n.x, n.y);
    // bolinha quase invisível não pode roubar o toque das vizinhas
    const s = Math.hypot(p.x - px, p.y - py) / Math.max((n.item?.depth ?? 0) >= 2 && n.r * camera.zoom < 6 ? MIN_HIT / 2 : MIN_HIT, n.r * camera.zoom);
    if (s <= score) { score = s; best = id; }
  }
  return best;
}

/** Zoom mantendo o ponto do mundo que está sob (px,py). */
export function zoomAt(c: Camera, s: Size, px: number, py: number, factor: number): Camera {
  return pinch(c, s, { x: px, y: py }, { x: px, y: py }, factor);
}

/** O ponto do mundo sob o meio anterior dos dedos vai para o meio atual. */
export function pinch(c: Camera, s: Size, prevMid: Point, mid: Point, factor: number): Camera {
  const anchor = toWorld(c, s, prevMid.x, prevMid.y);
  const zoom = clampZoom(c.zoom * factor);
  return { zoom, x: anchor.x - (mid.x - s.width / 2) / zoom, y: anchor.y - (mid.y - s.height / 2) / zoom };
}

/** centra o ponto do mundo na área livre (fora das faixas da interface) */
function centerOn(p: Point, zoom: number): Camera {
  return { zoom, x: p.x, y: p.y - (INSETS.top - INSETS.bottom) / 2 / zoom };
}

/**
 * Enquadra os nós na área livre. Com `around`, esse ponto fica no centro;
 * sem ele, centra a caixa que envolve tudo.
 */
export function fitCamera(nodes: Iterable<{ x: number; y: number; r: number }>, size: Size, opts: { around?: Point; minZoom?: number; maxZoom?: number } = {}): Camera {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) {
    // folga para rótulos e anéis
    x0 = Math.min(x0, n.x - n.r - 16);
    x1 = Math.max(x1, n.x + n.r + 16);
    y0 = Math.min(y0, n.y - n.r - 10);
    y1 = Math.max(y1, n.y + n.r + 34);
  }
  const { around, minZoom = MIN_ZOOM, maxZoom = 1.2 } = opts;
  if (x0 > x1) return centerOn(around ?? { x: 0, y: 0 }, 1);
  const w = around ? 2 * Math.max(x1 - around.x, around.x - x0) : x1 - x0;
  const h = around ? 2 * Math.max(y1 - around.y, around.y - y0) : y1 - y0;
  const availW = Math.max(1, size.width - INSETS.side * 2);
  const availH = Math.max(1, size.height - INSETS.top - INSETS.bottom);
  const zoom = Math.min(maxZoom, Math.max(minZoom, Math.min(availW / w, availH / h)));
  return centerOn(around ?? { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, zoom);
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- visão ----------

interface Press {
  pointer: number;
  id: string | null;
  start: Point;
  mode: 'tap' | 'held' | 'pan' | 'drag' | 'pinch';
  timer?: ReturnType<typeof setTimeout>;
  /** um nível por gesto */
  climbed?: boolean;
  descended?: boolean;
  /** abertura dos dedos, se estão afastando, e se o afastar já recolheu algo */
  span?: number;
  mid?: Point;
  pending?: number;
  out?: boolean;
  closed?: boolean;
  /** nó e netos arrastados, com as posições originais */
  group?: Array<{ id: string; x: number; y: number }>;
}

export class CanvasView {
  connectMode = false;
  private ctx: CanvasRenderingContext2D;
  private size: Size = { width: 0, height: 0 };
  private camera: Camera = { x: 0, y: 0, zoom: 1 };
  private scene: Scene = { items: new Map(), links: [] };
  private nodes = new Map<string, Shown>();
  private focusId: string = ROOT_ID;
  private _page = 0;
  private expanded: string | null = null;
  private openedAt = 1;
  private expandedAt = 1;
  private fit: Camera | null = null;
  private labels: Labels = [];
  private touched = performance.now();
  private ambient: ReturnType<typeof setTimeout> | undefined;
  private tap: { x: number; y: number; start: number } | null = null;
  private anim: { start: number; ms: number; from: Map<string, Shown> } | null = null;
  private camAnim: { start: number; from: Camera; to: Camera } | null = null;
  private frame = 0;
  private needsFit = true;
  private pointers = new Map<number, Point>();
  private press: Press | null = null;
  private abort = new AbortController();
  private observer: ResizeObserver;
  private dprQuery: MediaQueryList | null = null;

  constructor(private canvas: HTMLCanvasElement, private store: Store, private cb: ViewCallbacks) {
    this.ctx = canvas.getContext('2d')!;
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    const opts = { signal: this.abort.signal };
    canvas.addEventListener('pointerdown', (e) => this.down(e), opts);
    canvas.addEventListener('pointermove', (e) => this.move(e), opts);
    canvas.addEventListener('pointerup', (e) => this.up(e, false), opts);
    canvas.addEventListener('pointercancel', (e) => this.up(e, true), opts);
    canvas.addEventListener('lostpointercapture', (e) => this.up(e, true), opts);
    canvas.addEventListener('wheel', (e) => this.wheel(e), { ...opts, passive: false });
    canvas.addEventListener('keydown', (e) => this.key(e), opts);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.watchDpr();
    document.fonts?.ready.then(() => this.invalidate());
    this.resize();
    // voltando ao app, redesenha: o dia pode ter virado e a lembrança caído
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.invalidate(); });
  }

  get page() { return this._page; }

  show(focusId: string, opts: { animate?: boolean; keepCamera?: boolean; page?: number } = {}) {
    this.cancelPress();
    const id = this.store.nodes.has(focusId) ? focusId : ROOT_ID;
    const page = opts.page ?? (id === this.focusId ? this._page : 0);
    if (id !== this.focusId || page !== this._page) this.expanded = null;
    const first = this.nodes.size === 0;
    const animate = (opts.animate ?? true) && !this.reducedMotion() && !first;

    // desloca o quadro antigo para o novo foco ficar na origem, sem mudar nada na tela
    const anchor = id !== this.focusId ? this.nodes.get(id) : undefined;
    const dx = anchor?.x ?? 0;
    const dy = anchor?.y ?? 0;
    const from = new Map<string, Shown>();
    for (const [k, n] of this.nodes) from.set(k, { ...n, x: n.x - dx, y: n.y - dy });
    this.camera = { ...this.camera, x: this.camera.x - dx, y: this.camera.y - dy };
    this.camAnim = null;

    this.load(id, page, animate ? from : null);
    if (first && !this.reducedMotion()) this.intro();
    if (!opts.keepCamera) {
      if (this.size.width) this.moveCamera(this.focusFit(), animate);
      else this.needsFit = true;
    }
    this.invalidate();
  }

  refresh() {
    this.cancelPress();
    const exists = this.store.nodes.has(this.focusId);
    const from = this.reducedMotion() ? null : new Map([...this.nodes].map(([k, n]) => [k, { ...n }]));
    const before = this.size.width && this.scene.items.size ? this.focusFit().zoom : 0;
    this.load(exists ? this.focusId : ROOT_ID, exists ? this._page : 0, from);
    if (!exists) this.moveCamera(this.focusFit(), false);
    // encolheu muito, ou cresceu muito com a pessoa na visão geral
    else if (this.size.width && before && (this.focusFit().zoom < before * 0.85 || (this.focusFit().zoom > before * 1.15 && this.camera.zoom <= before * 1.05))) this.moveCamera(this.focusFit(), !this.reducedMotion());
    this.invalidate();
  }

  recenter() {
    if (!this.size.width) return;
    if (this.expanded) this.expand(null);
    this.moveCamera(fitCamera(this.scene.items.values(), this.size), !this.reducedMotion());
  }

  zoomBy(f: number) {
    this.camAnim = null;
    const cy = (INSETS.top + this.size.height - INSETS.bottom) / 2;
    this.camera = zoomAt(this.camera, this.size, this.size.width / 2, cy, f);
    this.invalidate();
  }

  destroy() {
    this.cancelPress();
    this.abort.abort();
    this.observer.disconnect();
    if (this.dprQuery) this.dprQuery.onchange = null;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.ambient);
    clearTimeout(this.rollTimer);
    this.frame = -1;
  }

  // ----- cena e desenho -----

  private reducedMotion() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

  private focusFit() {
    return this.fit ??= fitCamera([...this.scene.items.values()].filter((p) => p.depth < 3), this.size, { around: { x: 0, y: 0 }, minZoom: MIN_ZOOM, maxZoom: 1.1 });
  }

  private load(focusId: string, page: number, from: Map<string, Shown> | null) {
    this.focusId = focusId;
    this._page = clampPage(page, this.store.children(focusId).length);
    this.fit = null;
    this.scene = buildScene(this.store, focusId, this._page, this.expanded);
    this.nodes = new Map();
    for (const [id, p] of this.scene.items) {
      const old = from?.get(id);
      this.nodes.set(id, old ? { ...old, item: p } : { x: p.x, y: p.y, r: p.r, alpha: from ? 0 : 1, item: p });
    }
    this.anim = from ? { start: performance.now(), ms: DURATION, from: new Map([...this.nodes].map(([k, n]) => [k, { ...n }])) } : null;
  }

  /** abertura do app: o mapa brota do centro, uma vez */
  private intro() {
    for (const n of this.nodes.values()) Object.assign(n, { x: 0, y: 0, r: 0, alpha: 0 });
    // o relógio só começa no primeiro quadro desenhado
    this.anim = { start: -1, ms: INTRO, from: new Map([...this.nodes].map(([k, n]) => [k, { ...n }])) };
  }

  private moveCamera(to: Camera, animate: boolean) {
    if (animate) this.camAnim = { start: performance.now(), from: { ...this.camera }, to };
    else { this.camAnim = null; this.camera = to; }
    this.invalidate();
  }

  private invalidate() {
    if (this.frame === 0) this.frame = requestAnimationFrame((t) => this.render(t));
  }

  private render(now: number) {
    this.frame = 0;
    let linkAlpha = 1;
    if (this.camAnim) {
      const { start, from, to } = this.camAnim;
      const t = Math.min(1, Math.max(0, (now - start) / DURATION));
      const k = ease(t);
      this.camera = { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), zoom: lerp(from.zoom, to.zoom, k) };
      if (t === 1) this.camAnim = null;
    }
    if (this.anim) {
      if (this.anim.start < 0) this.anim.start = now + INTRO_DELAY;
      const t = Math.min(1, Math.max(0, (now - this.anim.start) / this.anim.ms));
      const k = ease(t);
      linkAlpha = 0.3 + 0.7 * k;
      for (const [id, n] of this.nodes) {
        const a = this.anim.from.get(id)!;
        n.x = lerp(a.x, n.item.x, k);
        n.y = lerp(a.y, n.item.y, k);
        n.r = lerp(a.r, n.item.r, k);
        n.alpha = lerp(a.alpha, 1, k);
      }
      if (t === 1) this.anim = null;
    }
    if (this.size.width) {
      const dpr = window.devicePixelRatio || 1;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const moving = !this.reducedMotion() && now - this.touched < AWAKE && !document.hidden;
      const t = this.tap ? (now - this.tap.start) / 450 : 1;
      if (t >= 1) this.tap = null;
      const colorIndex = colorIndexer(this.store);
      this.labels = draw(this.ctx, {
        colorOf: (id) => {
          const i = colorIndex(id);
          return i === undefined ? undefined : theme.branches[i];
        },
        time: moving ? now : 0, ripple: this.tap ? { x: this.tap.x, y: this.tap.y, t: Math.max(0, t) } : null,
        size: this.size, camera: this.camera, nodes: this.dimmed(this.fading()), links: this.scene.links,
        linkAlpha, focusId: this.focusId, openId: this.expanded,
        heldId: this.press && (this.press.mode === 'held' || this.press.mode === 'drag') ? this.press.id : null,
      });
    }
    clearTimeout(this.ambient);
    if (this.anim || this.camAnim || this.tap) this.invalidate();
    else if (!this.reducedMotion() && now - this.touched < AWAKE) this.ambient = setTimeout(() => this.invalidate(), 66);
  }

  private resize() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    const dpr = window.devicePixelRatio || 1;
    this.size = { width, height };
    this.fit = null;
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.needsFit && this.scene.items.size) {
      this.needsFit = false;
      this.camera = this.focusFit();
    }
    // redimensionar limpa o canvas: desenha já, para não piscar
    cancelAnimationFrame(this.frame);
    this.render(performance.now());
  }

  private watchDpr() {
    this.dprQuery = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    this.dprQuery.onchange = () => { this.watchDpr(); this.resize(); };
  }

  // ----- entrada -----

  private point(e: { clientX: number; clientY: number }): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  /** primeiro a bolinha grande sob o dedo, depois o nome, e só então o que estiver perto */
  private hit(p: Point) {
    const near = hitTest(this.nodes, this.camera, this.size, p.x, p.y);
    const n = near ? this.nodes.get(near)! : undefined;
    if (n) {
      const at = toScreen(this.camera, this.size, n.x, n.y);
      const r = n.r * this.camera.zoom;
      if (r >= 8 && Math.hypot(at.x - p.x, at.y - p.y) <= r) return near;
    }
    const label = this.labels.find((b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1 && this.nodes.has(b.id));
    return label ? label.id : near;
  }

  private down(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = this.point(e);
    this.camAnim = null;
    this.touched = performance.now();
    this.canvas.focus({ preventScroll: true });
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 1) {
      const press: Press = { pointer: e.pointerId, id: this.hit(p), start: p, mode: 'tap' };
      this.press = press;
      if (press.id && !this.connectMode) {
        press.timer = setTimeout(() => {
          if (this.press !== press || press.mode !== 'tap') return;
          press.mode = 'held';
          navigator.vibrate?.(15);
          this.invalidate();
        }, LONG_PRESS);
      }
    } else if (this.press) {
      clearTimeout(this.press.timer);
      this.revertDrag();
      this.press.mode = 'pinch';
      this.forgetSpan(this.press);
      this.invalidate();
    }
  }

  private move(e: PointerEvent) {
    const last = this.pointers.get(e.pointerId);
    const press = this.press;
    if (!last || !press) return;
    const p = this.point(e);

    if (press.mode === 'pinch' && this.pointers.size >= 2) {
      const before = this.pair();
      this.pointers.set(e.pointerId, p);
      const after = this.pair();
      this.camera = pinch(this.camera, this.size, before.mid, after.mid, before.dist > 0 ? after.dist / before.dist : 1);
      // cada dedo chega num evento: o sentido é avaliado uma vez por quadro
      press.mid = after.mid;
      press.span ??= before.dist;
      press.pending ||= requestAnimationFrame(() => this.sense(press));
      this.invalidate();
      return;
    }

    if (press.mode === 'tap' || press.mode === 'held') {
      if (Math.hypot(p.x - press.start.x, p.y - press.start.y) < SLOP) return;
      clearTimeout(press.timer);
      if (press.mode === 'held' && this.movable(press.id!)) this.startDrag(press);
      else press.mode = 'pan';
    }

    this.pointers.set(e.pointerId, p);
    if (press.mode === 'drag') {
      const dx = (p.x - press.start.x) / this.camera.zoom;
      const dy = (p.y - press.start.y) / this.camera.zoom;
      for (const g of press.group!) {
        const n = this.nodes.get(g.id)!;
        n.x = n.item.x = g.x + dx;
        n.y = n.item.y = g.y + dy;
      }
    } else {
      // pan incremental (também serve ao dedo que sobra depois da pinça)
      this.camera = { ...this.camera, x: this.camera.x - (p.x - last.x) / this.camera.zoom, y: this.camera.y - (p.y - last.y) / this.camera.zoom };
      // arrastando: vale o que está no meio da área livre
      this.follow({ x: this.size.width / 2, y: (INSETS.top + this.size.height - INSETS.bottom) / 2 });
    }
    this.invalidate();
  }

  /** os dedos estão abrindo ou fechando? Só muda com folga, para um arrasto não contar */
  private sense(press: Press) {
    cancelAnimationFrame(press.pending ?? 0);
    press.pending = 0;
    if (this.press !== press || this.pointers.size < 2 || press.span === undefined) return;
    const { dist } = this.pair();
    if (press.out ? dist > press.span + 12 : dist < press.span - 12) { press.out = !press.out; press.span = dist; if (!press.out) press.closed = false; }
    else press.span = press.out ? Math.min(press.span, dist) : Math.max(press.span, dist);
    this.follow(press.mid!, !!press.out);
    // insistiu nas bisnetas: a neta delas passa a ser o centro
    if (!press.out && !press.climbed) this.descend(press.mid!);
  }

  /** entrou ou saiu um dedo: a distância do par anterior não vale mais */
  private forgetSpan(press: Press) {
    press.span = undefined;
    press.out = false;
  }

  private up(e: PointerEvent, cancelled: boolean) {
    if (this.press?.pending) this.sense(this.press);
    if (!this.pointers.delete(e.pointerId)) return;
    const press = this.press;
    if (!press) return;
    if (this.pointers.size) return this.forgetSpan(press); // o dedo restante continua em 'pinch'/pan
    clearTimeout(press.timer);
    if (cancelled) this.revertDrag();
    const faded = this.fading();
    if (faded !== this.nodes) this.anim = { start: performance.now(), ms: DURATION, from: new Map([...faded].map(([k, n]) => [k, { ...n }])) };
    // depois de subir, o mapa não pode ficar minúsculo num canto
    // e afastar demais, mesmo na raiz, volta ao enquadramento
    if (press.descended || (press.mode === 'pinch' && this.camera.zoom < this.focusFit().zoom * CLIMB_RATIO)) this.moveCamera(this.focusFit(), !this.reducedMotion());
    this.press = null;
    this.invalidate();
    if (cancelled) return;

    if (press.mode === 'tap' && press.id && !this.reducedMotion()) this.tap = { ...press.start, start: performance.now() };
    if (press.mode === 'tap') {
      if (this.connectMode) this.cb.onConnectTarget(press.id);
      else if (press.id === this.focusId) this.cb.onOpen(press.id);
      else if (press.id) this.cb.onSelect(press.id);
    } else if (press.mode === 'held') {
      this.cb.onOpen(press.id!);
    } else if (press.mode === 'drag') {
      const n = this.nodes.get(press.id!)!;
      // só filhos diretos são arrastáveis, e o foco está em (0,0)
      this.cb.onMoved(press.id!, { x: n.x, y: n.y });
    }
  }

  /**
   * Com a tela aproximada, abre o que está perto de `p` e fecha o que ficou longe.
   * `leaving`: os dedos estão afastando, então nada novo se abre.
   */
  private follow(p: Point, leaving = false) {
    if (this.connectMode) return;
    const fit = this.focusFit().zoom;
    const gesture = this.press ?? this.roll;
    if (leaving && gesture && !gesture.climbed && this.camera.zoom < fit * CLIMB_RATIO) this.climb();
    const enough = Math.max(fit * OPEN_RATIO, OPEN_MIN);
    if (this.expanded && (this.camera.zoom < enough * 0.9 || this.camera.zoom < this.openedAt * CLOSE_RATIO)) {
      if (gesture) gesture.closed = true;
      return this.expand(null);
    }
    if (leaving || gesture?.closed || this.camera.zoom < enough) return;
    const id = zoomTarget(this.nodes, this.camera, this.size, p.x, p.y,
      (n) => n === this.expanded
        // filha recolhida com uma neta aberta continua sendo um alvo
        || (!!this.expanded && this.store.nodes.get(this.expanded)?.parentId === n && !!this.store.nodes.get(n)?.collapsed)
        || this.store.children(n).slice(0, MAX_GRANDCHILDREN).some((c) => !this.nodes.has(c.id)), this.expanded);
    if (id !== this.expanded) this.expand(id);
    else if (id) this.openedAt = Math.max(this.openedAt, this.camera.zoom);
  }

  /** passa o centro para o nível de cima sem nada saltar na tela nem soltar os dedos */
  private climb() {
    const child = this.focusId;
    const parent = this.store.nodes.get(child)?.parentId;
    if (!parent) return;
    const siblings = this.store.children(parent);
    this.recentre(parent, child, clampPage(Math.floor(siblings.findIndex((n) => n.id === child) / MAX_CHILDREN), siblings.length));
  }

  private descend(p: Point) {
    const target = this.expanded;
    if (!target || this.connectMode || this.nodes.get(target)?.item.depth !== 2) return;
    // nas bisnetas basta insistir; na própria neta, só quando ela já está enorme
    const over = (depth: number, zoom: number) => this.camera.zoom >= Math.min(MAX_ZOOM, zoom) && [...this.nodes].some(([id, n]) => {
      if (n.item.depth !== depth || (depth === 2 && id !== target)) return false;
      const at = toScreen(this.camera, this.size, n.x, n.y);
      return Math.hypot(at.x - p.x, at.y - p.y) - n.r * this.camera.zoom < 70;
    });
    const onIt = over(3, Math.max(this.focusFit().zoom * DESCEND_RATIO, this.expandedAt * 1.5))
      || over(2, Math.max(1.6, this.expandedAt * 3));
    if (onIt && this.recentre(target, target, 0)) (this.press ?? this.roll)!.descended = true;
  }

  /** troca o centro sem nada saltar na tela nem soltar os dedos; `anchor` fica parado */
  private recentre(focus: string, anchor: string, page: number): boolean {
    const next = buildScene(this.store, focus, page).items.get(anchor);
    const now = this.nodes.get(anchor);
    // durante a abertura as bolinhas ainda têm tamanho zero
    if (!next || !now || this.anim?.ms === INTRO || !(now.r > 0)) return false;
    const gesture = (this.press ?? this.roll)!;
    gesture.climbed = true;
    gesture.closed = true;
    const k = now.r / next.r;
    const from = new Map<string, Shown>();
    for (const [id, n] of this.nodes) from.set(id, { ...n, x: next.x + (n.x - now.x) / k, y: next.y + (n.y - now.y) / k, r: n.r / k });
    this.camera = { zoom: this.camera.zoom * k, x: next.x + (this.camera.x - now.x) / k, y: next.y + (this.camera.y - now.y) / k };
    this.camAnim = null;
    this.expanded = null;
    this.load(focus, page, this.reducedMotion() ? null : from);
    this.invalidate();
    this.cb.onClimbed(focus);
    return true;
  }

  /** enquanto os dedos afastam, as ramificações menores vão sumindo junto */
  private fading(): Map<string, Shown> {
    if (this.press?.mode !== 'pinch' || !this.press.out || this.press.climbed || this.connectMode || !this.store.nodes.get(this.focusId)?.parentId) return this.nodes;
    const k = Math.min(1, Math.max(0.1, (this.camera.zoom / this.focusFit().zoom - CLIMB_RATIO) / (1 - CLIMB_RATIO)));
    return k === 1 ? this.nodes : new Map([...this.nodes].map(([id, n]) => [id, n.item.depth >= 2 ? { ...n, alpha: n.alpha * k } : n]));
  }

  /** com um ramo aberto, o resto fica apagado para ele ser lido */
  private dimmed(nodes: Map<string, Shown>): Map<string, Shown> {
    const open = this.expanded ? nodes.get(this.expanded) : undefined;
    if (!open || open.item.depth !== 2) return nodes;
    const branch = (id: string, n: Shown) => id === this.expanded || id === open.item.node.parentId || n.item.node.parentId === this.expanded;
    return new Map([...nodes].map(([id, n]) => [id, branch(id, n) ? n : { ...n, alpha: n.alpha * 0.35 }]));
  }

  /** abre (ou recolhe) uma ramificação no lugar, sem mover a câmera nem soltar o dedo */
  private expand(id: string | null) {
    this.expanded = id;
    this.openedAt = this.camera.zoom;
    this.expandedAt = this.camera.zoom;
    const from = this.reducedMotion() ? null : new Map([...this.nodes].map(([k, n]) => [k, { ...n }]));
    this.load(this.focusId, this._page, from);
    this.invalidate();
  }

  /** Só os filhos diretos do foco: é a única posição manual que o layout usa nesta cena. */
  private movable(id: string) { const d = this.nodes.get(id)?.item.depth; return d === 1; }

  private startDrag(press: Press) {
    if (this.expanded) this.expand(null);
    // encerra a transição para os nós não voltarem durante o arraste
    this.anim = null;
    for (const n of this.nodes.values()) { n.x = n.item.x; n.y = n.item.y; n.r = n.item.r; n.alpha = 1; }
    press.mode = 'drag';
    press.group = [...this.nodes]
      .filter(([id, n]) => id === press.id || (n.item.depth === 2 && n.item.node.parentId === press.id))
      .map(([id, n]) => ({ id, x: n.x, y: n.y }));
  }

  private revertDrag() {
    if (this.press?.mode !== 'drag') return;
    for (const g of this.press.group!) {
      const n = this.nodes.get(g.id)!;
      n.x = n.item.x = g.x;
      n.y = n.item.y = g.y;
    }
  }

  private cancelPress() {
    if (!this.press) return;
    clearTimeout(this.press.timer);
    this.revertDrag();
    this.press = null;
    this.pointers.clear();
  }

  private pair() {
    const [a, b] = [...this.pointers.values()] as [Point, Point];
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  private roll: { out: boolean; climbed?: boolean; closed?: boolean; descended?: boolean } | null = null;
  private rollTimer: ReturnType<typeof setTimeout> | undefined;

  private wheel(e: WheelEvent) {
    e.preventDefault();
    this.camAnim = null;
    const p = this.point(e);
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.size.height : 1);
    this.camera = zoomAt(this.camera, this.size, p.x, p.y, Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0015)));
    // um giro da roda (ou rolada no touchpad) vale um gesto: no máximo um nível por vez
    const out = delta > 0;
    if (!this.roll || this.roll.out !== out) this.roll = { out };
    clearTimeout(this.rollTimer);
    this.rollTimer = setTimeout(() => this.settle(), ROLL_END);
    this.follow(p, out);
    if (!out && !this.roll.climbed) this.descend(p);
    this.invalidate();
  }

  /** a roda parou: depois de mudar de nível, ou de afastar demais, volta ao enquadramento */
  private settle() {
    const roll = this.roll;
    this.roll = null;
    if (!roll || this.press) return;
    if (roll.descended || (roll.out && (roll.climbed || this.camera.zoom < this.focusFit().zoom * CLIMB_RATIO))) this.moveCamera(this.focusFit(), !this.reducedMotion());
  }

  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const pan: Record<string, [number, number]> = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] };
    const d = pan[e.key];
    if (d) {
      this.camAnim = null;
      this.camera = { ...this.camera, x: this.camera.x + d[0] / this.camera.zoom, y: this.camera.y + d[1] / this.camera.zoom };
      this.invalidate();
    } else if (e.key === '+' || e.key === '=') this.zoomBy(1.2);
    else if (e.key === '-') this.zoomBy(1 / 1.2);
    else return;
    e.preventDefault();
  }
}
