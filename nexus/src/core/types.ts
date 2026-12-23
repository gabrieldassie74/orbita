export const ROOT_ID = 'root';

export type Status = 'novo' | 'estudando' | 'revisar' | 'dominado';
export type EdgeKind = 'relacionado' | 'prerequisito' | 'aplicacao' | 'complementa';

/** Textos longos ficam no nó; o canvas só mostra o título. */
export interface NodeContent {
  description: string;
  definition: string;
  explanation: string;
  examples: string[];
  applications: string[];
  prerequisites: string[];
  references: string[];
  notes: string;
}

export interface MapNode extends NodeContent {
  id: string;
  /** null apenas na raiz EU */
  parentId: string | null;
  title: string;
  /** posição manual relativa ao pai; ausente = layout radial automático */
  pos?: { x: number; y: number };
  collapsed: boolean;
  /** 0 a 5 */
  mastery: number;
  status: Status;
  /** 0 a 4: reconheço, explico, relaciono, aplico (ver core/learning.ts) */
  understanding?: number;
  /** lembrança no momento da última revisão, 0 a 100 */
  recall?: number;
  stability?: number;
  reviewedAt?: number;
  /** ramo de hábito: mede constância em vez de lembrança */
  habit?: boolean;
  /** dias cumpridos, AAAA-MM-DD na hora local, em ordem */
  done?: string[];
  /** só nos ramos principais: cor escolhida (índice da paleta); ausente = pela posição */
  color?: number;
  /** só nos ramos principais: as cores variam dentro do ramo */
  pattern?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Edge {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  label: string;
}

export interface Change<T> { before: T | null; after: T | null }

export interface HistoryEntry {
  seq: number;
  label: string;
  at: number;
  nodes: Change<MapNode>[];
  edges: Change<Edge>[];
}

export const emptyContent = (): NodeContent => ({
  description: '', definition: '', explanation: '', examples: [],
  applications: [], prerequisites: [], references: [], notes: '',
});
