import { dayKey, recallNow, stageOf } from './learning';
import type { MapNode } from './types';

/** quantos avisos ficam marcados de uma vez */
export const REMINDER_DAYS = 14;
/** até onde procurar: um item bem lembrado pode demorar meses para esfriar */
const HORIZON = 730;

/**
 * Um aviso por dia, na hora escolhida, só nos dias em que há item esfriando.
 * Calcula com o que se sabe agora; é refeito a cada mudança no mapa.
 */
export function planReminders(nodes: Iterable<MapNode>, hour: number, now = Date.now()): Array<{ at: Date; count: number }> {
  const reviewed = [...nodes].filter((n) => !n.habit && recallNow(n, now) !== null);
  const today = new Date(now);
  const out: Array<{ at: Date; count: number }> = [];
  for (let i = 0; out.length < REMINDER_DAYS && i <= HORIZON; i++) {
    const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, hour);
    if (at.getTime() <= now) continue;
    const count = reviewed.filter((n) => stageOf(n, at.getTime()) === 'esfriando').length;
    if (count) out.push({ at, count });
  }
  return out;
}

export const BACKUP_EVERY_DAYS = 7;
const DAY = 86_400_000;

/** vale avisar do backup? há mudança sem cópia há uma semana, e o aviso não apareceu hoje */
export function backupOverdue(nodes: Iterable<MapNode>, lastBackup: number | undefined, lastNudge: number | undefined, now = Date.now(), lastAction = 0): boolean {
  if (lastNudge && dayKey(lastNudge) === dayKey(now)) return false;
  const items = [...nodes].filter((n) => n.parentId !== null);
  const since = lastBackup ?? Math.min(...items.map((n) => n.createdAt));
  return now - since > BACKUP_EVERY_DAYS * DAY && (lastAction > (lastBackup ?? 0) || items.some((n) => n.updatedAt > (lastBackup ?? 0)));
}
