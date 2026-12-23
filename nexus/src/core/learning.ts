/**
 * Lembrança (cai com o tempo, curva do FSRS), compreensão em etapas e status derivado.
 * Os campos antigos (mastery 0 a 5 e status) continuam guardados no nó, sem uso na tela.
 */
import { ROOT_ID, type MapNode } from './types';

export type Stage = 'novo' | 'aprendendo' | 'firmando' | 'consolidado' | 'esfriando';
export const STAGE_NAMES: Record<Stage, string> = {
  novo: 'Ainda não revisado', aprendendo: 'Aprendendo', firmando: 'Firmando', consolidado: 'Consolidado', esfriando: 'Esfriando',
};
export const UNDERSTANDING = ['Reconheço', 'Explico', 'Relaciono', 'Aplico'] as const;

type Learning = Pick<MapNode, 'recall' | 'stability' | 'reviewedAt' | 'understanding'>;
const DAY = 86_400_000;
/** dias de estabilidade de partida para cada domínio antigo */
const OLD_STABILITY = [2, 2, 4, 7, 14, 30];

/** converte um nó antigo: domínio 0 a 5 vira 0 a 100% de lembrança a partir de `at` */
export function upgrade(node: MapNode, at: number): MapNode {
  if (node.understanding !== undefined) return node;
  const m = Math.min(5, Math.max(0, Math.round(node.mastery || 0)));
  if (!m && node.status === 'novo') return { ...node, understanding: 0 };
  return { ...node, understanding: 0, recall: m * 20, stability: OLD_STABILITY[m]!, reviewedAt: at };
}

/** lembrança agora, de 0 a 100; null se nunca foi revisado */
export function recallNow(node: MapNode, now = Date.now()): number | null {
  const n = upgrade(node, node.updatedAt);
  if (!n.reviewedAt || !n.stability) return null;
  const days = Math.max(0, now - n.reviewedAt) / DAY;
  return Math.round((n.recall ?? 100) * Math.pow(1 + (19 / 81) * (days / n.stability), -0.5));
}

export function stageOf(node: MapNode, now = Date.now()): Stage {
  const recall = recallNow(node, now);
  if (recall === null) return 'novo';
  if (recall < 70) return 'esfriando';
  const s = upgrade(node, node.updatedAt).stability!;
  return s >= 21 ? 'consolidado' : s >= 7 ? 'firmando' : 'aprendendo';
}

/** uma revisão: lembrar aumenta a estabilidade (mais quanto mais já tinha caído); esquecer reduz */
export function review(node: MapNode, remembered: boolean, now = Date.now()): Learning {
  const n = upgrade(node, node.updatedAt);
  const recall = (recallNow(n, now) ?? 100) / 100;
  const s = n.stability ?? 0;
  const stability = !s ? 2 : remembered ? Math.min(3650, s * (1.3 + 3 * (1 - recall))) : Math.max(1, s * 0.4);
  return { understanding: n.understanding ?? 0, recall: 100, stability, reviewedAt: now };
}

/** campos de aprendizado vindos de um backup, descartando o que for inválido */
export function learningOf(n: Partial<MapNode>): Learning {
  if (!Number.isInteger(n.understanding)) return {};
  const out: Learning = { understanding: Math.min(4, Math.max(0, n.understanding!)) };
  if (Number(n.reviewedAt) > 0 && Number(n.stability) > 0) {
    out.reviewedAt = Number(n.reviewedAt);
    out.stability = Math.min(3650, Number(n.stability));
    out.recall = Math.min(100, Math.max(0, Number(n.recall ?? 100) || 0));
  }
  return out;
}

/* ---------- hábito: constância ---------- */

export const dayKey = (now = Date.now()) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** o dia anterior pelo calendário (não por 24 horas, que falha no horário de verão) */
const before = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y!, m! - 1, d! - 1, 12).getTime());
};

export const doneToday = (node: MapNode, now = Date.now()) => !!node.done?.includes(dayKey(now));

/** dias seguidos até hoje; o de hoje ainda por fazer não zera a sequência */
export function streak(node: MapNode, now = Date.now()): number {
  const done = new Set(node.done);
  let day = dayKey(now);
  if (!done.has(day)) day = before(day);
  let n = 0;
  for (; done.has(day); day = before(day)) n++;
  return n;
}

/** marca o dia de hoje; tocar de novo desmarca */
export function toggleToday(node: MapNode, now = Date.now()): string[] {
  const today = dayKey(now);
  const days = node.done ?? [];
  return days.includes(today) ? days.filter((d) => d !== today) : [...days, today].sort().slice(-1000);
}

export function habitOf(n: Partial<MapNode>): Pick<MapNode, 'habit' | 'done'> {
  // os dias ficam guardados mesmo que o tipo tenha sido trocado para "aprender"
  if (n.habit !== true && !n.done?.length) return {};
  const days = Array.isArray(n.done) ? n.done.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
  return { habit: n.habit === true, done: [...new Set(days)].sort().slice(-1000) };
}

/** nomes que costumam ser algo para fazer todo dia; a lista fica no aparelho, nada é enviado */
const HABIT_WORDS = new Set(('treino treinar academia musculacao correr corrida caminhar caminhada pedalar natacao nadar yoga ' +
  'alongar alongamento exercitar beber agua dormir sono acordar meditar meditacao orar rezar ler leitura dieta ' +
  'remedio vitamina escovar arrumar limpar praticar').split(' '));

export const suggestsHabit = (title: string) =>
  // só a primeira palavra: "Ciclo da água" é assunto de estudo, "Beber água" é rotina
  HABIT_WORDS.has(title.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().split(/[^a-z]+/).find(Boolean) ?? '');

/** Ramo que sai direto do EU: serve para organizar. Não pede lembrança, a não ser que já tenha sido revisado. */
export function isOrganizer(node: MapNode): boolean {
  return node.parentId === ROOT_ID && !node.habit && !node.reviewedAt && !node.understanding;
}
