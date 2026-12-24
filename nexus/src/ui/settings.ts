import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { MODELS } from '../ai/client';
import { exportBackup, importBackup } from '../core/backup';
import { aiController } from './ai-state';
import type { App } from './app';
import { h, sheet, toast } from './dom';
import { openIntro } from './intro';
import { canRemind, HOURS, loadReminder, reminderAllowed, saveReminder, type Reminder } from './reminders';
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

  function reminderSection(reminder: Reminder, allowed: boolean) {
    if (!canRemind()) return h('section', { class: 'stack' }, h('h3', {}, 'Lembrete de revisão'),
      h('p', { class: 'muted' }, 'Os avisos de revisão funcionam só no aplicativo Android.'));
    const toggle = h('input', { type: 'checkbox', checked: reminder.on && allowed });
    const hour = h('select', {}, ...HOURS.map((v) => h('option', { value: String(v) }, `Por volta das ${v}h`)));
    hour.value = String(reminder.hour);
    const save = async () => {
      if (await saveReminder(app, { on: toggle.checked, hour: Number(hour.value) })) return toast(toggle.checked ? 'Lembrete ligado' : 'Lembrete desligado');
      toggle.checked = false;
      await saveReminder(app, { on: false, hour: Number(hour.value) });
      toast('O Android não liberou as notificações da Teia');
    };
    toggle.addEventListener('change', () => save().catch(fail));
    hour.addEventListener('change', () => save().catch(fail));
    return h('section', { class: 'stack' },
      h('h3', {}, 'Lembrete de revisão'),
      h('label', { class: 'tree-row' }, toggle, h('span', {}, 'Avisar quando houver item para revisar')),
      h('label', { class: 'field' }, h('span', {}, 'Horário'), hour),
      h('p', { class: 'muted' }, 'O aviso diz só quantos itens são, sem nomes. O Android pode atrasar um pouco.'));
  }

  /** anota quando saiu a última cópia */
  async function backedUp() {
    await app.db.write({ meta: [['lastBackup', Date.now()]] });
    await showLastBackup();
  }
  const lastInfo = h('p', { class: 'muted' });
  async function showLastBackup() {
    const last = await app.db.get<number>('meta', 'lastBackup');
    const days = last ? Math.floor((Date.now() - last) / 86_400_000) : 0;
    lastInfo.textContent = `${!last ? 'Nenhum backup feito por esta versão ainda.' : `Último backup: ${days === 0 ? 'menos de um dia atrás' : days === 1 ? 'há 1 dia' : `há ${days} dias`}.`} Antes de instalar uma versão nova, exporte um.`;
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
        await backedUp();
      } catch {
        fallback.textContent = 'O arquivo não foi salvo. Tente de novo ou use "Copiar backup".';
      }
      return;
    }
    for (const file of candidates) {
      if (!navigator.canShare?.({ files: [file] })) continue;
      try {
        await navigator.share({ files: [file], title: 'Backup da Teia' });
        await backedUp();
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
    // sem confirmação de que o arquivo saiu: não conta como backup
    // o navegador não diz se o arquivo foi salvo: quem confirma é a pessoa
    const confirm = h('button', { class: 'btn small', onclick: () => backedUp().then(() => fallback.replaceChildren('Backup anotado.'), fail) }, 'O arquivo foi salvo');
    fallback.replaceChildren('Download solicitado. Se o arquivo não aparecer, use "Copiar backup". ', confirm);
  }

  async function copy(fallback: HTMLElement) {
    const json = backupJson();
    try {
      if (isAndroid()) await Secure.copySensitive({ text: json });
      else await navigator.clipboard.writeText(json);
      toast('Backup copiado');
      await backedUp();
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
      lastInfo,
      h('label', { class: 'field' }, h('span', {}, 'Importar de um arquivo'), file),
      h('label', { class: 'field' }, h('span', {}, 'Ou colar o backup'), pasted),
      h('button', { class: 'btn', onclick: () => { if (pasted.value.trim()) confirmImport(pasted.value, importInfo); } }, 'Importar texto colado'),
      importInfo);
  }

  function privacySection() {
    return h('section', { class: 'stack' },
      h('h3', {}, 'Privacidade'),
      h('p', {}, 'Seu mapa fica guardado neste aparelho. A Teia não tem conta nem servidor próprio.'),
      h('p', { class: 'muted' }, 'Teia 1.2.1. As versões anteriores, com o nome NEXUS, eram Beta.'),
      h('p', {}, 'Só há envio para fora quando você usa a IA: o comando, os títulos do ramo escolhido e o caminho até ele, os itens sugeridos e o arquivo que você anexar vão para a API da Anthropic, com a sua chave. Notas pessoais e textos das fichas não vão nessas gerações; só o botão “Comentário da IA”, em itens de refeição, envia o nome, a descrição e as anotações daquele item, quando você toca.'),
      h('p', {}, 'O histórico de desfazer guarda textos que você já excluiu.'),
      h('button', { class: 'btn', onclick: () => app.store.clearHistory().then(() => toast('Histórico apagado'), fail) }, 'Apagar histórico de desfazer'),
      h('p', {}, 'No Android a chave é cifrada pelo sistema (Keystore); no navegador ela fica sem criptografia própria. Não a salve em um aparelho compartilhado e remova-a quando quiser.'),
      h('p', {}, 'Desinstalar o app ou limpar os dados do navegador apaga o mapa: exporte backups.'));
  }

  let reminder: Reminder = { on: false, hour: 19 };
  async function render() {
    reminder = await loadReminder(app);
    const allowed = await reminderAllowed();
    await showLastBackup();
    panel.body.replaceChildren(aiSection(), backupSection(), reminderSection(reminder, allowed),
      h('button', { class: 'btn', onclick: () => openIntro(app) }, 'Como usar a Teia'), privacySection());
  }

  ai.load().then(render).catch(fail);
}
