import { isMeal } from '../src/ai/client';
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { Ask } from '../src/ai/client';
import { applyJob, newJob, orphaned, runJob, setSelected } from '../src/ai/engine';
import { exportBackup, importBackup } from '../src/core/backup';
import { Database } from '../src/core/db';
import { Store } from '../src/core/store';
import { ROOT_ID } from '../src/core/types';

const detail = (ref: string) => ({ ref, definition: 'd', explanation: 'e', examples: ['1'], applications: [], prerequisites: [], references: [] });

describe('motor de IA (modelo simulado)', () => {
  it('deduplica, não envia notas, retoma após falha e aplica só o aprovado', async () => {
    const store = await Store.load(await Database.open('ai'));
    const math = store.run('x', (t) => {
      const m = t.add(ROOT_ID, { title: 'Matemática', notes: 'SEGREDO' });
      t.add(m, { title: 'Álgebra' });
      return m;
    });
    const prompts: string[] = [];
    let fail = true;
    const ask: Ask = async ({ prompt }) => {
      prompts.push(prompt);
      if (prompts.length === 1) return {
        summary: 's',
        nodes: [
          { ref: 'n1', parent: 'x0', title: 'algebra', description: '' },
          { ref: 'n2', parent: 'n1', title: 'Equações', description: '' },
          { ref: 'n3', parent: 'x0', title: 'Geometria', description: '' },
          { ref: 'n4', parent: 'n3', title: 'Triângulos', description: '' },
          { ref: 'n5', parent: 'zzz', title: 'Órfão', description: '' },
        ],
        links: [{ from: 'n2', to: 'n4', kind: 'prerequisito', label: '' }],
      };
      if (fail) { fail = false; throw new Error('rede'); }
      return { items: ['n2', 'n3', 'n4'].map(detail) };
    };
    const job = newJob(math, 'Desenvolva');
    await expect(runJob(store, job, ask)).rejects.toThrow('rede');
    expect(job.phase).toBe('detalhes');
    await runJob(store, job, ask);
    expect(job.phase).toBe('pronto');
    expect(job.items.map((i) => i.title)).toEqual(['Equações', 'Geometria', 'Triângulos']);
    expect(prompts.join()).not.toContain('SEGREDO');
    expect(store.nodes.size).toBe(3);

    setSelected(job, 'n3', false);
    expect(applyJob(store, job)).toBe(1);
    expect(store.search('Equações')[0]!.definition).toBe('d');
    store.undo();
    expect(store.nodes.size).toBe(3);
  });
});

describe('aplicar depois de o mapa mudar', () => {
  it('mantém a ordem proposta, avisa destino excluído e importa na mesma ordem', async () => {
    const store = await Store.load(await Database.open('ai-order'));
    const job = newJob(ROOT_ID, 'x');
    await runJob(store, job, async ({ prompt }) => prompt.includes('Em nodes')
      ? { summary: '', links: [], nodes: ['Zebra', 'Meio', 'Abelha'].map((title, i) => ({ ref: `n${i}`, parent: 'x0', title, description: '' })) }
      : { items: [] });
    expect(orphaned(store, job)).toEqual([]);
    applyJob(store, job);
    expect(store.children(ROOT_ID).map((n) => n.title)).toEqual(['Zebra', 'Meio', 'Abelha']);
    const other = await Store.load(await Database.open('ai-order-2'));
    importBackup(other, exportBackup(store));
    expect(other.children(ROOT_ID).map((n) => n.title)).toEqual(['Zebra', 'Meio', 'Abelha']);
    job.ids = { x0: 'apagado' };
    expect(orphaned(store, job)).toHaveLength(3);
  });

  it('aprofunda assunto existente sem sobrescrever', async () => {
    const store = await Store.load(await Database.open('ai-deep'));
    const id = store.run('x', (t) => t.add(ROOT_ID, { title: 'Frações', definition: 'minha', description: 'PRIVADO', notes: 'PRIVADO' }));
    const ask: Ask = async ({ prompt }) => (expect(prompt).not.toContain('PRIVADO'), prompt.includes('Em nodes'))
      ? { summary: '', deepen: ['x0'], nodes: [], links: [] }
      : { items: [detail('x0')] };
    const job = newJob(id, 'Aprofunde');
    await runJob(store, job, ask);
    expect(applyJob(store, job)).toBe(1);
    expect(store.nodes.get(id)).toMatchObject({ definition: 'minha', explanation: 'e' });
    expect(store.nodes.size).toBe(2);
  });
});

describe('refeições', () => {
  it('reconhece itens sobre comida pelo caminho', () => {
    expect(isMeal(['EU', 'Saúde', 'Refeições', 'Segunda'])).toBe(true);
    expect(isMeal(['EU', 'Almoço'])).toBe(true);
    expect(isMeal(['EU', 'Matemática'])).toBe(false);
    // a palavra inteira: um pedaço dela não conta
    expect(isMeal(['EU', 'Avalanche'])).toBe(false);
    expect(isMeal(['EU', 'Alimentador de código'])).toBe(false);
    expect(isMeal(['EU', 'Lanches da tarde'])).toBe(true);
  });
});
