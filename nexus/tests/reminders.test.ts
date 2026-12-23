import 'fake-indexeddb/auto';
import { Database } from '../src/core/db';
import { Store } from '../src/core/store';
import { describe, expect, it } from 'vitest';
import { backupOverdue, planReminders, REMINDER_DAYS } from '../src/core/reminders';
import { emptyContent, type MapNode } from '../src/core/types';

const DAY = 86_400_000;
const now = new Date(2026, 5, 10, 10).getTime();
const node = (extra: Partial<MapNode> = {}): MapNode => ({
  ...emptyContent(), id: 'a', parentId: 'root', title: 'A', collapsed: false, mastery: 0, status: 'novo',
  createdAt: now, updatedAt: now, ...extra,
});

describe('avisos de revisão', () => {
  it('nada revisado, nenhum aviso', () => expect(planReminders([node()], 19, now)).toEqual([]));

  it('começa no dia em que o item esfria, na hora escolhida, sem contar hábito', () => {
    const fresh = node({ understanding: 0, recall: 100, stability: 2, reviewedAt: now });
    const plan = planReminders([fresh, { ...fresh, id: 'h', habit: true }], 19, now);
    // estabilidade 2 cai abaixo de 70% perto de 9 dias depois
    expect(Math.round((plan[0]!.at.getTime() - now) / DAY)).toBeGreaterThanOrEqual(8);
    expect(plan[0]!.at.getHours()).toBe(19);
    expect(plan[0]!.count).toBe(1);
    expect(plan.length).toBeLessThanOrEqual(REMINDER_DAYS);
  });

  it('item bem lembrado, que só esfria daqui a meses, continua marcado', () => {
    const solid = node({ understanding: 0, recall: 100, stability: 30, reviewedAt: now });
    const plan = planReminders([solid], 19, now);
    expect(plan.length).toBe(REMINDER_DAYS);
    expect((plan[0]!.at.getTime() - now) / DAY).toBeGreaterThan(100);
  });

  it('item já esfriado avisa ainda hoje, se a hora não passou', () => {
    const cold = node({ understanding: 0, recall: 100, stability: 1, reviewedAt: now - 60 * DAY });
    expect(planReminders([cold], 19, now)[0]!.at.getDate()).toBe(10);
    expect(planReminders([cold], 8, now)[0]!.at.getDate()).toBe(11);
  });
});

describe('aviso de backup', () => {
  const old = node({ createdAt: now - 30 * DAY, updatedAt: now - DAY });
  it('só com uma semana sem cópia e algo mudado, uma vez por dia', () => {
    expect(backupOverdue([old], undefined, undefined, now)).toBe(true);
    expect(backupOverdue([old], undefined, now, now)).toBe(false);
    expect(backupOverdue([old], now - 3 * DAY, undefined, now)).toBe(false);
    expect(backupOverdue([old], now - 10 * DAY, undefined, now)).toBe(true);
    expect(backupOverdue([{ ...old, updatedAt: now - 20 * DAY }], now - 10 * DAY, undefined, now)).toBe(false);
    // só excluiu ou ligou depois da cópia: também conta
    expect(backupOverdue([{ ...old, updatedAt: now - 20 * DAY }], now - 10 * DAY, undefined, now, now - DAY)).toBe(true);
    expect(backupOverdue([], undefined, undefined, now)).toBe(false);
  });
});

describe('última mudança do mapa', () => {
  it('excluir, desfazer e apagar o histórico não escondem a mudança', async () => {
    const db = await Database.open('mudanca');
    const store = await Store.load(db);
    expect(store.lastChangeAt).toBe(0);
    store.run('Criar', (tx) => tx.add('root', { title: 'A' }));
    store.lastChangeAt = 1;
    store.undo();
    expect(store.lastChangeAt).toBeGreaterThan(1);
    await store.clearHistory();
    expect((await Store.load(db)).lastChangeAt).toBe(store.lastChangeAt);
    db.close();
  });
});
