import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { Ask } from '../src/ai/client';
import { exportBackup } from '../src/core/backup';
import { Database } from '../src/core/db';
import { Store } from '../src/core/store';
import { ROOT_ID } from '../src/core/types';
import { AiController, MAX_FILE_BYTES, readAttachment, selectedCounts, selectAll } from '../src/ui/ai-state';

const outline = {
  summary: 's',
  nodes: [
    { ref: 'n1', parent: 'x0', title: 'A', description: '' },
    { ref: 'n2', parent: 'n1', title: 'B', description: '' },
  ],
  links: [{ from: 'n1', to: 'n2', kind: 'prerequisito', label: '' }],
};

async function setup(name: string, ask: Ask) {
  const db = await Database.open(name);
  const store = await Store.load(db);
  const ai = new AiController(db, store, () => ask);
  await ai.load();
  return { db, store, ai };
}

describe('estado do painel de IA', () => {
  it('salva o parcial, retoma após reinício e aprova uma única vez; chave fora do backup', async () => {
    const { db, store, ai } = await setup('ui-1', async ({ prompt }) => {
      if (prompt.startsWith('Ramo')) return outline;
      throw new Error('rede');
    });
    await ai.saveConfig({ apiKey: ' sk-teste ', model: 'claude-sonnet-5-6' });
    await ai.start(ROOT_ID, 'vai');
    expect(ai.error).toBe('rede');
    expect(ai.running).toBe(false);

    const again = new AiController(db, store, () => async () => ({ items: [] }));
    await again.load();
    expect(again.config).toEqual({ apiKey: 'sk-teste', model: 'claude-sonnet-5-6' });
    expect(again.job?.phase).toBe('detalhes');
    expect(selectedCounts(again.job!)).toEqual({ items: 2, links: 1 });
    selectAll(again.job!, false);
    expect(selectedCounts(again.job!)).toEqual({ items: 0, links: 0 });
    expect(await again.approve()).toEqual({ added: 0, changed: false });
    expect(again.job).not.toBeNull();
    selectAll(again.job!, true);
    const [first, second] = await Promise.all([again.approve(), again.approve()]);
    expect(first).toEqual({ added: 2, changed: true });
    expect(second).toBeNull();
    expect(await db.get('meta', 'job')).toBeUndefined();
    expect(JSON.stringify(exportBackup(store))).not.toContain('sk-teste');
    expect(store.edges.size).toBe(1);
    store.undo();
    expect(store.nodes.size).toBe(1);
  });

  it('descartar durante a geração não deixa o job voltar', async () => {
    let release!: (v: unknown) => void;
    const { db, ai } = await setup('ui-2', () => new Promise((ok) => { release = ok; }));
    await ai.saveConfig({ apiKey: 'k', model: 'claude-opus-5-6' });
    const done = ai.start(ROOT_ID, 'vai');
    await new Promise((r) => setTimeout(r, 20));
    await ai.discard();
    release(outline);
    await done;
    expect(ai.job).toBeNull();
    expect(await db.get('meta', 'job')).toBeUndefined();
  });

  it('valida anexos', async () => {
    await expect(readAttachment(new File(['x'], 'a.docx'))).rejects.toThrow('Formato');
    await expect(readAttachment(new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'a.txt'))).rejects.toThrow('20 MB');
    expect(await readAttachment(new File(['%PDF'], 'A.PDF'))).toEqual({ name: 'A.PDF', mediaType: 'application/pdf', data: 'JVBERg==' });
    expect((await readAttachment(new File(['# oi'], 'n.md'))).data).toBe('# oi');
  });
});
