import { describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { Database } from '../src/core/db';
import { Store } from '../src/core/store';
import { exportBackup, importBackup } from '../src/core/backup';
import { suggestsHabit, habitOf, streak, toggleToday, learningOf, recallNow, review, stageOf, upgrade } from '../src/core/learning';
import type { MapNode } from '../src/core/types';

const DAY = 86_400_000;
const node = (p: Partial<MapNode> = {}) => ({ mastery: 0, status: 'novo', updatedAt: 1000, ...p }) as MapNode;

describe('aprendizado', () => {
  it('converte o domínio antigo sem apagar o valor', () => {
    const n = upgrade(node({ mastery: 5, status: 'dominado' }), 1000);
    expect([recallNow(n, 1000), n.mastery, n.status, stageOf(n, 1000)]).toEqual([100, 5, 'dominado', 'consolidado']);
    expect(recallNow(upgrade(node(), 1000))).toBeNull();
  });
  it('a lembrança cai com o tempo e revisar fortalece', () => {
    const first = node(review(node(), true, 1000));
    expect(stageOf(first, 1000)).toBe('aprendendo');
    expect(recallNow(first, 1000 + 2 * DAY)).toBe(90);
    expect(stageOf(first, 1000 + 30 * DAY)).toBe('esfriando');
    const again = review(first, true, 1000 + 2 * DAY);
    expect(again.stability!).toBeGreaterThan(first.stability!);
    expect(review(first, false, 1000 + 2 * DAY).stability!).toBeLessThan(first.stability!);
  });
  it('ignora campos inválidos de backup', () => {
    expect(learningOf({ understanding: 9, reviewedAt: -1 })).toEqual({ understanding: 4 });
    expect(learningOf({})).toEqual({});
  });
});

describe('dados de versões anteriores', () => {
  it('são convertidos ao abrir e continuam guardados', async () => {
    const db = await Database.open('migracao');
    await db.write({ nodes: [['root', node({ id: 'root', parentId: null, title: 'EU', mastery: 3, status: 'revisar' })]] });
    await Store.load(db);
    const [saved] = await db.all<MapNode>('nodes');
    expect([saved!.mastery, saved!.status, saved!.recall, saved!.understanding]).toEqual([3, 'revisar', 60, 0]);
  });
});

describe('hábito', () => {
  const at = (d: number) => new Date(2026, 2, d, 12).getTime();
  it('conta dias seguidos e desfaz o de hoje', () => {
    let n = node({ habit: true });
    for (const d of [1, 3, 4]) n = node({ habit: true, done: toggleToday(n, at(d)) });
    expect([streak(n, at(4)), streak(n, at(5)), streak(n, at(6))]).toEqual([2, 2, 0]);
    expect(toggleToday(n, at(4))).toEqual(['2026-03-01', '2026-03-03']);
  });
  it('limpa o que vem de um backup', () => {
    expect(habitOf({ habit: true, done: ['2026-03-02', 'x', '2026-03-02'] })).toEqual({ habit: true, done: ['2026-03-02'] });
    expect(habitOf({ done: ['2026-03-02'] })).toEqual({ habit: false, done: ['2026-03-02'] });
    expect(habitOf({})).toEqual({});
  });
});

describe('importar por cima', () => {
  it('junta os dias do hábito e não troca o que já existe', async () => {
    const make = async (name: string, done: string[]) => {
      const store = await Store.load(await Database.open(name));
      store.run('criar', (tx) => { tx.add('root', { title: 'Água', habit: true, done }); });
      return store;
    };
    const old = await make('velho', ['2026-03-01', '2026-03-02']);
    const now = await make('novo', ['2026-03-03']);
    importBackup(now, JSON.parse(JSON.stringify(exportBackup(old))));
    expect(now.children('root').map((n) => n.done)).toEqual([['2026-03-01', '2026-03-02', '2026-03-03']]);
  });
});

describe('sugestão de tipo pelo nome', () => {
  it('reconhece palavras inteiras, com ou sem acento', () => {
    expect(['Treino', 'Beber água', 'Meditação'].map(suggestsHabit)).toEqual([true, true, true]);
    expect(['História', 'Aguarela', 'Matemática', ''].map(suggestsHabit)).toEqual([false, false, false, false]);
  });
});
