import { describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { Database } from '../src/core/db';
import { Store } from '../src/core/store';
import { learningOf, recallNow, review, stageOf, upgrade } from '../src/core/learning';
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
