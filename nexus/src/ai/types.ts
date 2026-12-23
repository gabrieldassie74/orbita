import type { EdgeKind } from '../core/types';

export interface ItemContent {
  description: string; definition: string; explanation: string;
  examples: string[]; applications: string[]; prerequisites: string[]; references: string[];
}
/** Um nó sugerido. parent é o ref de outra sugestão ou o ref de um nó existente (ids.x). */
export interface ProposalItem extends ItemContent {
  ref: string; parent: string; title: string;
  selected: boolean; detailed: boolean;
  /** preenchido quando é um assunto que já existe: aprovar só completa campos vazios */
  existingId?: string;
}
export interface ProposalLink { from: string; to: string; kind: EdgeKind; label: string }

export interface Attachment { name: string; mediaType: 'application/pdf' | 'text/plain'; data: string }

export interface Job {
  id: string;
  targetId: string;
  command: string;
  /** nome do arquivo quando é importação; o conteúdo não é guardado no job */
  source: string | null;
  /** tamanho do conteúdo, para conferir se o arquivo reanexado é o mesmo */
  sourceSize?: number;
  phase: 'estrutura' | 'detalhes' | 'pronto';
  summary: string;
  items: ProposalItem[];
  links: ProposalLink[];
  /** ref curto usado com o modelo -> id real no mapa */
  ids: Record<string, string>;
  createdAt: number;
}

export interface Progress { phase: Job['phase']; done: number; total: number; message: string }
