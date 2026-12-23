import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { MODELS } from '../ai/client';
import { exportBackup, importBackup } from '../core/backup';
import { aiController } from './ai-state';
import type { App } from './app';
import { h, sheet, toast } from './dom';
import { isAndroid, Secure } from './secure';

const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

/** apaga cópias de backup deixadas no cache por uma exportação anterior */
export async function clearExports() {
  if (!Capacitor.isNativePlatform()) return;
  await Filesystem.rmdir({ path: 'export', directory: Directory.Cache, recursive: true }).catch(() => {});
}

export function openSettings(app: App): void {
  const ai = aiController(app);
  const panel = sheet('Ajustes', { tall: true });
  const fail = (e: unknown) => toast(e instanceof Error ? e.message : 'Erro inesperado.');
  panel.body.append(h('p', { class: 'muted' }, 'Carregando…'));

  function aiSection() {
    const key = h('input', {
      type: 'password', autocomplete: 'off', spellcheck: false, autocapitalize: 'off',
      placeholder: ai.config.apiKey ? 'Chave salva (deixe vazio para manter)' : 'sk-ant-…',
    });
    const model = h('select', {}, ...MODELS.map((m) => h('option', { value: m.id }, m.label)));
    model.value = ai.config.model;
    let armed = false;
    const remove = h('button', {
      class: 'btn danger',
      onclick: () => {
        if (!armed) { armed = true; remove.textContent = 'Toque de novo para remover'; return; }
        ai.saveConfig({ apiKey: '', model: model.value }).then(() => { toast('Chave removida deste aparelho'); render(); }, fail);
      },
    }, 'Remover chave');
    return h('section', { class: 'stack' },
      h('h3', {}, 'Inteligência artificial'),
      h('label', { class: 'field' }, h('span', {}, 'Chave de API da Anthropic'), key),
      h('label', { class: 'field' }, h('span', {}, 'Modelo'), model),
      h('div', { class: 'row' },
        h('button', {
          class: 'btn primary',
          onclick: () => ai.saveConfig({ apiKey: key.value.trim() || ai.config.apiKey, model: model.value })
            .then(() => { toast('Ajustes salvos'); render(); }, fail),
        }, 'Salvar'),
        ai.config.apiKey ? remove : null));
  }

  function backupJson() {
    return JSON.stringify(exportBackup(app.store));
  }

  async function saveFile(fallback: HTMLElement) {
    const json = backupJson();
    const name = `teia-backup-${new Date().toLocaleDateString('sv')}`;
    // alguns navegadores só compartilham .txt, não .json
    const candidates = [
      new File([json], `${name}.json`, { type: 'application/json' }),
      new File([json], `${name}.txt`, { type: 'text/plain' }),
    ];
    if (Capacitor.isNativePlatform()) {
      try {
        await clearExports();
        const { uri } = await Filesystem.writeFile({ path: `export/${candidates[0]!.name}`, data: json, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true });
        await Share.share({ title: 'Backup da Teia', files: [uri] });
      } catch {
        fallback.textContent = 'O arquivo não foi salvo. Tente de novo ou use "Copiar backup".';
      }
      return;
    }
    for (const file of candidates) {
      if (!navigator.canShare?.({ files: [file] })) continue;
      try {
        await navigator.share({ files: [file], title: 'Backup da Teia' });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
        break;
      }
    }
    const url = URL.createObjectURL(candidates[0]!);
    const link = h('a', { href: url, download: candidates[0]!.name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    fallback.textContent = 'Download solicitado. Se o arquivo não aparecer, use "Copiar backup".';
  }

  async function copy(fallback: HTMLElement) {
    const json = backupJson();
    try {
      if (isAndroid()) await Secure.copySensitive({ text: json });
      else await navigator.clipboard.writeText(json);
      toast('Backup copiado');
    } catch {
      const area = h('textarea', { rows: 6, readOnly: true });
      area.value = json;
      fallback.replaceChildren('Não foi possível copiar sozinho. Selecione o texto e copie:', area);
      area.select();
    }
  }

  function confirmImport(text: string, result: HTMLElement) {
    const box = sheet('Importar backup');
    box.body.append(h('div', { class: 'stack' },
      h('p', {}, 'Nada será apagado. Itens que ainda não existem são acrescentados; nos que já existem, só os campos vazios são preenchidos.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: box.close }, 'Cancelar'),
        h('button', {
          class: 'btn primary',
          onclick: () => { box.close(); runImport(text, result).catch(fail); },
        }, 'Importar'))));
  }

  async function runImport(text: string, result: HTMLElement) {
    result.className = 'muted';
    let changed = false;
    const off = app.store.subscribe(() => { changed = true; });
    try {
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('O conteúdo não é um JSON válido. O backup pode estar incompleto.');
      }
      const { added, merged, orphans } = importBackup(app.store, raw);
      await app.store.flush();
      result.textContent = `Importação concluída: ${added} itens acrescentados, ${merged} já existentes mesclados.${orphans ? ` ${orphans} sem pai no arquivo foram colocados sob EU.` : ''}`;
      // sem mudança não há o que desfazer: desfazer apagaria outra ação
      toast('Backup importado', changed ? { label: 'Desfazer', run: () => { app.store.undo(); } } : undefined);
    } catch (e) {
      result.className = 'warn';
      result.textContent = `Não foi possível importar: ${e instanceof Error ? e.message : 'erro inesperado'}`;
    } finally {
      off();
    }
  }

  function backupSection() {
    const exportInfo = h('div', { class: 'muted', role: 'status' });
    const importInfo = h('p', { class: 'muted', role: 'status' });
    const file = h('input', {
      type: 'file', accept: '.json,.txt,application/json,text/plain',
      onchange: async () => {
        const chosen = file.files?.[0];
        file.value = '';
        if (!chosen) return;
        if (chosen.size > MAX_BACKUP_BYTES) { toast('Arquivo grande demais (máximo 50 MB)'); return; }
        try { confirmImport(await chosen.text(), importInfo); } catch (e) { fail(e); }
      },
    });
    const pasted = h('textarea', { rows: 3, placeholder: 'Cole aqui o texto de um backup' });
    return h('section', { class: 'stack' },
      h('h3', {}, 'Backup'),
      h('p', { class: 'muted' }, 'Inclui o mapa inteiro, com notas e ligações. A chave de API não entra no backup.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => saveFile(exportInfo).catch(fail) }, 'Exportar backup'),
        h('button', { class: 'btn', onclick: () => copy(exportInfo).catch(fail) }, 'Copiar backup')),
      exportInfo,
      h('label', { class: 'field' }, h('span', {}, 'Importar de um arquivo'), file),
      h('label', { class: 'field' }, h('span', {}, 'Ou colar o backup'), pasted),
      h('button', { class: 'btn', onclick: () => { if (pasted.value.trim()) confirmImport(pasted.value, importInfo); } }, 'Importar texto colado'),
      importInfo);
  }

  function privacySection() {
    return h('section', { class: 'stack' },
      h('h3', {}, 'Privacidade'),
      h('p', {}, 'Seu mapa fica guardado neste aparelho. A Teia não tem conta nem servidor próprio.'),
      h('p', { class: 'muted' }, 'Teia V1 (1.0). As versões anteriores, com o nome NEXUS, eram Beta.'),
      h('p', {}, 'Só há envio para fora quando você usa a IA: o comando, os títulos do ramo escolhido e o caminho até ele, os itens sugeridos e o arquivo que você anexar vão para a API da Anthropic, com a sua chave. Notas pessoais e textos das fichas não vão nessas gerações; só o botão “Comentário da IA”, em itens de refeição, envia o nome, a descrição e as anotações daquele item, quando você toca.'),
      h('p', {}, 'O histórico de desfazer guarda textos que você já excluiu.'),
      h('button', { class: 'btn', onclick: () => app.store.clearHistory().then(() => toast('Histórico apagado'), fail) }, 'Apagar histórico de desfazer'),
      h('p', {}, 'No Android a chave é cifrada pelo sistema (Keystore); no navegador ela fica sem criptografia própria. Não a salve em um aparelho compartilhado e remova-a quando quiser.'),
      h('p', {}, 'Desinstalar o app ou limpar os dados do navegador apaga o mapa: exporte backups.'));
  }

  function render() {
    panel.body.replaceChildren(aiSection(), backupSection(), privacySection());
  }

  ai.load().then(render, fail);
}
