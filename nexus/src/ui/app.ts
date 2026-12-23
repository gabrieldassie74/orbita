import type { Database } from '../core/db';
import type { Store } from '../core/store';
import type { CanvasView } from '../canvas/view';

/** Contexto que as telas recebem. main.ts implementa. */
export interface App {
  store: Store;
  db: Database;
  view: CanvasView;
  /** centraliza o nó no canvas */
  focus(id: string): void;
  /** nó no centro agora */
  readonly focusId: string;
  openNode(id: string): void;
  openSearch(): void;
  /** painel da IA tendo o nó como ramo alvo */
  openAi(id: string): void;
  openSettings(): void;
}
