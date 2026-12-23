/** Estado e regras do painel de IA, sem DOM: a geração continua mesmo com o painel fechado. */
import { claudeAsk, errorMessage, MODELS, type AiConfig, type Ask } from '../ai/client';
import { applyJob, newJob, orphaned, runJob } from '../ai/engine';
import type { Attachment, Job, Progress, ProposalItem, ProposalLink } from '../ai/types';
import type { Database } from '../core/db';
import type { Store } from '../core/store';
import { isAndroid, Secure, type Sealed } from './secure';

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_TEXT_BYTES = 1024 * 1024;
/** páginas *.github.io da mesma conta dividem o armazenamento: não guardar chave lá */
const sharedOrigin = () => typeof location !== 'undefined' && location.hostname.endsWith('.github.io');

/** `off` marca uma ligação que o usuário desmarcou; fica salva junto com o job. */
export type PanelLink = ProposalLink & { off?: boolean };

export function mediaTypeFor(name: string): Attachment['mediaType'] | null {
  if (/\.pdf$/i.test(name)) return 'application/pdf';
  if (/\.(txt|md)$/i.test(name)) return 'text/plain';
  return null;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** PDF vai em base64 (sem prefixo data:); texto vai como texto. */
export async function readAttachment(file: File): Promise<Attachment> {
  const mediaType = mediaTypeFor(file.name);
  if (!mediaType) throw new Error('Formato não aceito. Use .pdf, .txt ou .md.');
  if (file.size > MAX_FILE_BYTES) throw new Error('O arquivo passa de 20 MB.');
  if (mediaType === 'text/plain' && file.size > MAX_TEXT_BYTES) throw new Error('Arquivos de texto podem ter até 1 MB.');
  if (!file.size) throw new Error('O arquivo está vazio.');
  const data = mediaType === 'application/pdf' ? toBase64(new Uint8Array(await file.arrayBuffer())) : await file.text();
  return { name: file.name, mediaType, data };
}

export function selectedCounts(job: Job) {
  const chosen = new Set(job.items.filter((i) => i.selected).map((i) => i.ref));
  const usable = (ref: string) => chosen.has(ref) || ref in job.ids;
  return {
    items: chosen.size,
    links: (job.links as PanelLink[]).filter((l) => !l.off && usable(l.from) && usable(l.to)).length,
  };
}

export function selectAll(job: Job, selected: boolean) {
  for (const i of job.items) i.selected = selected;
  for (const l of job.links as PanelLink[]) l.off = !selected;
}

const CONTENT_FIELDS = ['definition', 'explanation', 'examples', 'applications', 'prerequisites', 'references'] as const;
export const hasContent = (i: ProposalItem) => CONTENT_FIELDS.some((k) => i[k].length > 0);

export class AiController {
  job: Job | null = null;
  config: AiConfig = { apiKey: '', model: MODELS[0].id };
  running = false;
  progress: Progress | null = null;
  error: string | null = null;
  /** rascunho: sobrevive ao fechar o painel */
  draft = '';
  attachment: Attachment | null = null;

  private abort: AbortController | null = null;
  private loading: Promise<void> | null = null;
  private listeners = new Set<(kind: 'state' | 'progress') => void>();

  constructor(private db: Database, private store: Store, private makeAsk: (c: AiConfig) => Ask = claudeAsk) {}

  load(): Promise<void> {
    return (this.loading ??= (async () => {
      const config = await this.db.get<AiConfig & { sealed?: Sealed }>('meta', 'ai');
      let apiKey = config?.apiKey ?? '';
      if (config?.sealed) apiKey = await Secure.open(config.sealed).then((r) => r.text, () => {
        this.error = 'Não foi possível ler a chave guardada. Informe-a de novo em Ajustes.';
        return '';
      });
      if (config) this.config = { apiKey, model: MODELS.some((m) => m.id === config.model) ? config.model : MODELS[0].id };
      this.draft = (await this.db.get<string>('meta', 'aiDraft')) ?? '';
      this.job = (await this.db.get<Job>('meta', 'job')) ?? null;
    })());
  }

  subscribe(fn: (kind: 'state' | 'progress') => void) {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }
  private emit(kind: 'state' | 'progress' = 'state') { for (const fn of this.listeners) fn(kind); }

  async saveConfig(config: AiConfig) {
    const next = { apiKey: config.apiKey.trim(), model: config.model };
    if (next.apiKey && sharedOrigin()) throw new Error('Neste endereço a chave ficaria exposta a outros sites. Use o aplicativo Android.');
    // no Android a chave só vai para o disco cifrada pelo Keystore
    const stored = isAndroid() && next.apiKey
      ? { apiKey: '', model: next.model, sealed: await Secure.seal({ text: next.apiKey }) }
      : next;
    await this.db.write({ meta: [['ai', stored]] });
    this.config = next;
    if (!next.apiKey) this.cancel();
    this.emit();
  }

  setDraft(text: string) {
    this.draft = text;
    this.db.write({ meta: [['aiDraft', text]] }).catch(() => {});
  }

  /** Grava o job atual (após edições e marcações na prévia). */
  persist(): Promise<void> {
    return this.db.write({ meta: [['job', this.job]] });
  }

  /** Inicia uma geração nova. Só existe uma por vez. */
  start(targetId: string, command: string): Promise<void> {
    if (this.job || this.running) return Promise.resolve();
    this.job = newJob(targetId, command, this.attachment?.name ?? null);
    this.job.sourceSize = this.attachment?.data.length;
    return this.run();
  }

  /** Executa ou retoma o job atual. */
  async run(): Promise<void> {
    const job = this.job;
    if (!job || this.running || job.phase === 'pronto') return;
    this.error = null;
    if (!this.config.apiKey) { this.error = 'Configure sua chave de API em Ajustes.'; this.emit(); return; }
    if (job.source && !this.attachment) { this.error = 'Selecione o arquivo novamente para continuar.'; this.emit(); return; }
    if (job.source && job.sourceSize !== undefined && this.attachment!.data.length !== job.sourceSize) {
      this.error = 'Este não é o mesmo arquivo do início. Selecione o original ou descarte a geração.';
      this.emit();
      return;
    }
    const abort = (this.abort = new AbortController());
    this.running = true;
    this.progress = null;
    this.emit();
    // um job descartado não pode voltar ao disco
    const save = async () => { if (this.job === job) await this.persist(); };
    try {
      await save();
      await runJob(this.store, job, this.makeAsk(this.config), {
        signal: abort.signal,
        save,
        attachment: job.source ? this.attachment! : undefined,
        onProgress: (p) => { if (this.abort === abort) { this.progress = p; this.emit('progress'); } },
      });
      if (this.abort === abort) this.attachment = null;
    } catch (e) {
      if (this.abort === abort) this.error = abort.signal.aborted ? 'Geração cancelada.' : errorMessage(e);
    } finally {
      if (this.abort === abort) {
        this.abort = null;
        this.running = false;
        this.progress = null;
        this.emit();
      }
    }
  }

  cancel() { this.abort?.abort(); }

  async discard() {
    this.abort?.abort();
    this.abort = null;
    this.running = false;
    this.progress = null;
    this.error = null;
    this.draft = this.job?.command ?? this.draft;
    this.job = null;
    this.attachment = null;
    this.emit();
    await this.persist();
  }

  /**
   * Insere o que foi aprovado. Devolve null se não há o que aprovar;
   * `changed: false` significa que nada mudou no mapa (e o job é mantido).
   */
  async approve(): Promise<{ added: number; changed: boolean } | null> {
    const job = this.job;
    if (!job || this.running) return null;
    if (!this.store.nodes.has(job.targetId)) throw new Error('O ramo de destino foi excluído. Descarte esta geração.');
    const lost = orphaned(this.store, job);
    if (lost.length) throw new Error(`O destino de "${lost[0]}"${lost.length > 1 ? ` e mais ${lost.length - 1}` : ''} foi excluído. Desmarque ou desfaça a exclusão.`);
    let changed = false;
    const off = this.store.subscribe(() => { changed = true; });
    let added = 0;
    try {
      added = applyJob(this.store, { ...job, links: (job.links as PanelLink[]).filter((l) => !l.off) });
    } finally {
      off();
    }
    if (changed) {
      this.running = true; // um segundo toque não aplica de novo
      try {
        await this.store.flush();
      } catch (e) {
        // não gravou: desfaz e mantém a geração para tentar outra vez
        this.store.undo();
        throw e;
      } finally {
        this.running = false;
      }
      this.job = null;
      this.attachment = null;
      this.setDraft('');
      this.error = null;
      await this.persist();
      this.emit();
    }
    return { added, changed };
  }
}

const controllers = new WeakMap<Database, AiController>();

export function aiController(app: { db: Database; store: Store }): AiController {
  let c = controllers.get(app.db);
  if (!c) controllers.set(app.db, (c = new AiController(app.db, app.store)));
  return c;
}
