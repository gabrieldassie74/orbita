import Anthropic from '@anthropic-ai/sdk';
import type { Attachment } from './types';

export const MODELS = [
  { id: 'claude-opus-5-6', label: 'Claude Opus 5.6 (melhor qualidade)' },
  { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6 (mais barato)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (econômico)' },
] as const;

export interface AiConfig { apiKey: string; model: string }

export interface AskOptions {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  attachment?: Attachment;
  signal?: AbortSignal;
  onText?: (chars: number) => void;
}

/** Função que o motor usa para falar com o modelo; os testes injetam outra. */
export type Ask = (o: AskOptions) => Promise<unknown>;

/** Chamada direta do aparelho para api.anthropic.com com a chave do próprio usuário. */
export function claudeAsk({ apiKey, model }: AiConfig): Ask {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  return async ({ system, prompt, schema, attachment, signal, onText }) => {
    const content: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (attachment?.mediaType === 'application/pdf') {
      content.push({ type: 'document', title: attachment.name, source: { type: 'base64', media_type: 'application/pdf', data: attachment.data } });
    } else if (attachment) {
      content.push({ type: 'document', title: attachment.name, source: { type: 'text', media_type: 'text/plain', data: attachment.data } });
    }
    content.push({ type: 'text', text: prompt });
    const fallback = model !== 'claude-haiku-5-5';
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 64000,
      system,
      messages: [{ role: 'user', content }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
      ...(fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
    }, { signal, maxRetries: attachment ? 0 : 2 });
    let chars = 0;
    stream.on('text', (delta) => onText?.((chars += delta.length)));
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw new Error('O modelo recusou este pedido. Reformule o comando.');
    if (message.stop_reason === 'max_tokens') throw new Error('A resposta ficou grande demais. Peça um recorte menor do assunto.');
    if (message.stop_reason !== 'end_turn') throw new Error('A resposta veio incompleta. Tente novamente.');
    const text = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    return JSON.parse(text);
  };
}

const MEAL_WORDS = /\b(refeicao|refeicoes|alimentacao|alimentos?|comidas?|almocos?|jantar|cafe da manha|lanches?|dietas?)\b/;
/** o item (ou um ramo acima dele) é sobre comida */
export const isMeal = (titles: string[]) =>
  titles.some((t) => MEAL_WORDS.test(t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()));

const MEAL_SYSTEM = 'Você comenta, em português do Brasil, a anotação de uma refeição. Responda em no máximo duas frases curtas e simples, ' +
  'dizendo o que parece bom e o que pode faltar (por exemplo: "falta verdura"). Não calcule calorias, não prescreva dieta, ' +
  'não faça diagnóstico nem aja como nutricionista. Se o texto não descrever comida, diga só isso.';

/** Um comentário curto sobre a refeição; só é chamado quando a pessoa toca no botão. */
export async function commentMeal({ apiKey, model }: AiConfig, text: string): Promise<string> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const fallback = model !== 'claude-haiku-5-5';
  const message = await client.beta.messages.stream({
    model,
    max_tokens: 2000,
    system: MEAL_SYSTEM,
    messages: [{ role: 'user', content: text.slice(0, 4000) }],
    output_config: { effort: 'low' },
    ...(fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  }, { maxRetries: 1 }).finalMessage();
  const out = message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim();
  if (message.stop_reason === 'refusal' || !out) throw new Error('A IA não comentou este texto. Tente escrever de outro jeito.');
  return out;
}

/** Mensagem segura para a tela: nunca inclui chave, cabeçalhos nem o conteúdo enviado. */
export function errorMessage(e: unknown): string {
  if (e instanceof Anthropic.APIUserAbortError) return 'Geração cancelada.';
  if (e instanceof Anthropic.AuthenticationError) return 'Chave de API inválida. Confira em Ajustes.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Sua chave não tem acesso a este modelo.';
  if (e instanceof Anthropic.RateLimitError) return 'Limite de uso atingido. Aguarde um pouco e continue.';
  if (e instanceof Anthropic.APIConnectionError) return 'Sem conexão com a API. Você pode continuar depois.';
  if (e instanceof Anthropic.APIError && e.status === 400) return 'A API recusou o pedido (erro 400). Se anexou um arquivo, ele pode ser grande demais ou estar protegido.';
  if (e instanceof Anthropic.APIError && !e.status) return 'A API interrompeu a resposta. Aguarde um pouco e continue.';
  if (e instanceof Anthropic.APIError) return `A API respondeu com erro ${e.status}. Tente novamente.`;
  if (e instanceof SyntaxError) return 'A resposta da IA veio inválida. Tente novamente.';
  return e instanceof Error ? e.message : 'Erro inesperado.';
}
