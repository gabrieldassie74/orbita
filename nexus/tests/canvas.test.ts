import { describe, expect, it } from 'vitest';
import { toScreen, toWorld } from '../src/canvas/camera';
import { wrapLabel } from '../src/canvas/draw';
import { fitCamera, hitTest, INSETS, MAX_ZOOM, MIN_HIT, pinch, zoomAt, zoomTarget } from '../src/canvas/view';

const size = { width: 360, height: 740 };
const cam = { x: 10, y: -20, zoom: 0.5 };

describe('toque', () => {
  const nodes: Array<[string, { x: number; y: number; r: number }]> = [['a', { x: 0, y: 0, r: 16 }], ['b', { x: 100, y: 0, r: 16 }]];
  it('tem área mínima e escolhe o mais próximo', () => {
    const p = toScreen(cam, size, 0, 0);
    expect(hitTest(nodes, cam, size, p.x - MIN_HIT + 1, p.y)).toBe('a');
    expect(hitTest(nodes, cam, size, p.x - MIN_HIT - 1, p.y)).toBeNull();
    // entre os dois (50px de distância na tela), mais perto de b
    expect(hitTest(nodes, cam, size, p.x + 30, p.y)).toBe('b');
  });
});

describe('pinça', () => {
  it('mantém o ponto sob o meio dos dedos', () => {
    const before = { x: 100, y: 200 };
    const after = { x: 130, y: 180 };
    const world = toWorld(cam, size, before.x, before.y);
    const next = pinch(cam, size, before, after, 1.7);
    const s = toScreen(next, size, world.x, world.y);
    expect(s.x).toBeCloseTo(after.x);
    expect(s.y).toBeCloseTo(after.y);
    expect(next.zoom).toBeCloseTo(0.85);
  });
  it('respeita o limite sem deslizar', () => {
    const world = toWorld(cam, size, 50, 60);
    const next = zoomAt(cam, size, 50, 60, 1000);
    expect(next.zoom).toBe(MAX_ZOOM);
    expect(toScreen(next, size, world.x, world.y).x).toBeCloseTo(50);
  });
});

describe('enquadramento', () => {
  const nodes = [{ x: 0, y: 0, r: 46 }, { x: 290, y: 0, r: 34 }, { x: -150, y: 400, r: 34 }, { x: 0, y: -330, r: 16 }];
  const inside = (c: ReturnType<typeof fitCamera>) => {
    for (const n of nodes) {
      const p = toScreen(c, size, n.x, n.y);
      const r = n.r * c.zoom;
      expect(p.x - r).toBeGreaterThanOrEqual(0);
      expect(p.x + r).toBeLessThanOrEqual(size.width);
      expect(p.y - r).toBeGreaterThanOrEqual(INSETS.top);
      expect(p.y + r).toBeLessThanOrEqual(size.height - INSETS.bottom);
    }
  };
  it('cabe tudo na área livre de um 360x740', () => inside(fitCamera(nodes, size)));
  it('centra o foco na área livre', () => {
    const c = fitCamera(nodes, size, { around: { x: 0, y: 0 } });
    inside(c);
    const p = toScreen(c, size, 0, 0);
    expect(p.x).toBeCloseTo(180);
    expect(p.y).toBeCloseTo((INSETS.top + size.height - INSETS.bottom) / 2);
  });
});

describe('rótulos', () => {
  const m = (s: string) => s.length * 10;
  it('quebra em linhas', () => expect(wrapLabel('Equações do segundo grau', 100, 3, m)).toEqual(['Equações', 'do segundo', 'grau']));
  it('corta com reticências', () => {
    const out = wrapLabel('um dois tres quatro cinco seis sete', 80, 2, m);
    expect(out).toHaveLength(2);
    expect(out[1]!.endsWith('…')).toBe(true);
    expect(out.every((l) => m(l) <= 80)).toBe(true);
  });
  it('parte palavra enorme', () => {
    const out = wrapLabel('a'.repeat(50), 80, 3, m);
    expect(out).toHaveLength(3);
    expect(out.every((l) => m(l) <= 80)).toBe(true);
  });
});

describe('aproximar abre a ramificação mirada', () => {
  const size = { width: 360, height: 740 };
  const nodes: Array<[string, { x: number; y: number; r: number; item: { depth: number; node?: { parentId: string } } }]> = [
    ['foco', { x: 0, y: 0, r: 46, item: { depth: 0 } }],
    ['filho', { x: 100, y: 0, r: 34, item: { depth: 1 } }],
    ['neto', { x: 184, y: 0, r: 16, item: { depth: 2 } }],
    ['aberta', { x: 264, y: 0, r: 10, item: { depth: 3, node: { parentId: 'neto' } } }],
  ];
  const at = (x: number, can: (id: string) => boolean = () => true) => zoomTarget(nodes, { x, y: 0, zoom: 2 }, size, 180, 370, can);
  it('pega a mais próxima com alcance largo, nunca o centro', () => {
    expect(at(184)).toBe('neto');
    expect(at(150, (id) => id === 'neto')).toBe('neto'); // 68 px de distância no mundo x2
    expect(at(264)).toBe('neto');
    expect(at(0, (id) => id === 'foco')).toBeNull();
    expect(at(600)).toBeNull();
    // neta sem nada dentro: não abre a vizinha no lugar dela
    expect(at(184, (id) => id !== 'neto')).toBeNull();
    // entre duas, fica com a aberta até a outra ficar claramente mais perto
    const two = (keep: string) => zoomTarget(nodes, { x: 140, y: 0, zoom: 2 }, size, 180, 370, () => true, keep);
    expect(two('filho')).toBe('filho');
    expect(two('neto')).toBe('neto');
  });
});

describe('abertura mostra todas as ramificações', () => {
  it('8 filhas com 9 netas e o pai cabem na tela do Oppo A60', () => {
    // mesma geometria do layout: anel dos filhos + círculo das netas, pai acima
    const nodes = [{ x: 0, y: 0, r: 46 }];
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + 0.35 + ((i + 0.5) / 8) * (2 * Math.PI - 0.7);
      for (let j = 0; j < 9; j++) {
        const b = (j / 9) * 2 * Math.PI;
        nodes.push({ x: Math.cos(a) * 1000 + Math.cos(b) * 230, y: Math.sin(a) * 1000 + Math.sin(b) * 230, r: 16 });
      }
    }
    nodes.push({ x: 0, y: -1400, r: 16 });
    const size = { width: 360, height: 802 };
    const camera = fitCamera(nodes, size, { around: { x: 0, y: 0 }, minZoom: 0.05, maxZoom: 1.1 });
    for (const n of nodes) {
      const p = toScreen(camera, size, n.x, n.y);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(size.width);
      expect(p.y).toBeGreaterThan(INSETS.top);
      expect(p.y).toBeLessThan(size.height - INSETS.bottom);
    }
  });
});
