/** tela = (mundo - camera) * zoom + metade da tela */
export interface Camera { x: number; y: number; zoom: number }
export interface Size { width: number; height: number }
export const toScreen = (c: Camera, s: Size, x: number, y: number) =>
  ({ x: (x - c.x) * c.zoom + s.width / 2, y: (y - c.y) * c.zoom + s.height / 2 });
export const toWorld = (c: Camera, s: Size, x: number, y: number) =>
  ({ x: (x - s.width / 2) / c.zoom + c.x, y: (y - s.height / 2) / c.zoom + c.y });
