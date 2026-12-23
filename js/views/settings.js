import { store, COLLECTIONS } from '../store.js';
import { h, toast, confirmDialog, field, header } from '../ui.js';
import { today } from '../dates.js';
import * as sync from '../sync.js';
import { input, button } from './tasks.js';

let installPrompt = null;
let repaintInstall = null;
if (typeof window !== 'undefined') {
  // o evento chega cedo, antes de o usuário abrir Ajustes
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; repaintInstall?.(); });
  window.addEventListener('appinstalled', () => { installPrompt = null; repaintInstall?.(); toast('Órbita instalado'); });
}

const card = (title, ...children) => h('section', { class: 'card stack' }, h('h2', { class: 'section-title' }, title), ...children);
const text = (value, cls = 'muted') => h('p', { class: cls }, value);

function installCard() {
  const body = h('div', { class: 'stack' });
  const paint = () => {
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (installed) return body.replaceChildren(text('O app já está instalado neste aparelho.'));
    body.replaceChildren(
      installPrompt ? button('Instalar app', async () => {
        const prompt = installPrompt;
        installPrompt = null;
        await prompt.prompt();
        paint();
      }, 'primary') : text('No Android, instale pelo menu do Chrome:'),
      h('ol', { class: 'steps muted' },
        h('li', {}, 'Abra este endereço no Chrome.'),
        h('li', {}, 'Toque no menu de três pontos.'),
        h('li', {}, 'Escolha “Instalar app” ou “Adicionar à tela inicial”.')));
  };
  repaintInstall = paint;
  paint();
  return card('Instalar no celular', body);
}

const fileName = (ext) => `orbita-backup-${today()}.${ext}`;
const backupText = () => JSON.stringify(store.exportData(), null, 2);

function download() {
  const url = URL.createObjectURL(new Blob([backupText()], { type: 'application/json' }));
  const a = h('a', { attrs: { href: url, download: fileName('json') } });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('Backup salvo em Downloads');
}

async function share() {
  // o Chrome do Android não compartilha .json; o mesmo conteúdo vai como .txt
  const file = new File([backupText()], fileName('txt'), { type: 'text/plain' });
  if (!navigator.canShare?.({ files: [file] })) return download();
  try {
    await navigator.share({ files: [file], title: 'Backup do Órbita' });
  } catch (e) {
    if (e.name !== 'AbortError') toast('Não foi possível compartilhar.');
  }
}

function backupCard() {
  const picker = h('input', { class: 'sr-only', attrs: { type: 'file', accept: '.json,.txt,application/json,text/plain', tabindex: '-1', 'aria-hidden': 'true' } });
  picker.onchange = async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return toast('Arquivo grande demais.');
    if (!(await confirmDialog('Importar este backup? Ele será mesclado aos dados atuais; em conflitos, vale a alteração mais recente.'))) return;
    try {
      const n = await store.importData(await file.text());
      toast(n ? `Importação concluída: ${n} ${n === 1 ? 'item atualizado' : 'itens atualizados'}` : 'Nada novo neste backup');
    } catch {
      toast('Não foi possível importar: arquivo inválido.');
    }
  };
  return card('Backup',
    text('O arquivo de backup não é criptografado. Guarde-o em local seguro.'),
    button('Exportar arquivo', download, 'primary'),
    button('Compartilhar backup', share),
    button('Importar backup', () => picker.click()),
    picker);
}

function syncCard() {
  const body = h('div', { class: 'stack' });
  const status = h('p', { class: 'muted sync-status', attrs: { 'aria-live': 'polite' } });
  let configured = sync.isConfigured();

  const paintStatus = () => {
    const s = sync.getStatus();
    status.textContent = s.state === 'syncing' ? 'Sincronizando…'
      : s.lastError ? `Erro: ${s.lastError}`
        : s.lastSync ? `Última sincronização: ${new Date(s.lastSync).toLocaleString('pt-BR')}`
          : s.configured ? 'Ainda não sincronizado.' : 'Desativada.';
  };
  const run = async () => {
    if (!navigator.onLine) return toast('Sem conexão. A sincronização fica para depois.');
    try {
      await sync.syncNow();
      toast('Sincronizado');
    } catch (e) {
      toast(e.message);
    }
  };

  const paint = () => {
    configured = sync.isConfigured();
    if (!configured) {
      const token = input('password', '', { autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
      const pass = input('password', '', { autocomplete: 'new-password' });
      body.replaceChildren(
        field('Token do GitHub (somente permissão “Gists”)', token),
        field('Senha de criptografia (recomendada)', pass),
        button('Ativar sincronização', async () => {
          if (!token.value.trim()) return toast('Informe o token.');
          if (pass.value && pass.value.length < 8) return toast('Use uma senha com pelo menos 8 caracteres.');
          if (!pass.value && !(await confirmDialog('Sincronizar sem senha? Seus dados ficarão legíveis para quem tiver o endereço do Gist.'))) return;
          sync.setConfig({ token: token.value.trim(), passphrase: pass.value, auto: true });
          paint();
          await run();
        }, 'primary'));
    } else {
      const cfg = sync.getConfig();
      const auto = h('input', { attrs: { type: 'checkbox' } });
      auto.checked = cfg.auto;
      auto.onchange = () => sync.setConfig({ auto: auto.checked });
      body.replaceChildren(
        text(cfg.passphrase ? 'Criptografia ativada.' : 'Sem criptografia: o conteúdo do Gist é legível por quem tiver o endereço.', cfg.passphrase ? 'muted' : 'form-error'),
        h('label', { class: 'toggle' }, auto, h('span', {}, 'Sincronizar automaticamente')),
        button('Sincronizar agora', run, 'primary'),
        button('Desconectar', async () => {
          if (!(await confirmDialog('Desconectar? Token e senha saem deste aparelho; os dados locais e o Gist continuam.'))) return;
          sync.disconnect();
          paint();
        }));
    }
    paintStatus();
  };
  paint();

  const element = card('Sincronização',
    text('Opcional. Usa um Gist no seu GitHub. Um Gist “secreto” não é privado: quem tiver o endereço consegue ler. Com senha, o conteúdo é criptografado; se você perdê-la, não há recuperação. Token e senha ficam guardados neste aparelho; no GitHub Pages, outros sites da mesma conta conseguem lê-los.'),
    body, status);
  const unsubscribe = sync.onStatus(() => {
    if (configured !== sync.isConfigured()) paint(); else paintStatus();
  });
  return { element, unsubscribe };
}

const formatBytes = (n) => (n < 1024 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);

function storageCard() {
  const labels = { tasks: 'Tarefas', events: 'Eventos', projects: 'Projetos', notes: 'Notas' };
  const counts = h('div', { class: 'list' });
  const usage = text('');
  const persistence = h('div', { class: 'stack' });
  const paint = () => counts.replaceChildren(...COLLECTIONS.map((c) => h('div', { class: 'row kv' }, h('span', {}, labels[c]), h('span', { class: 'muted' }, String(store.all(c).length)))));
  const paintPersistence = async () => {
    const persisted = await navigator.storage?.persisted?.();
    if (persisted) return persistence.replaceChildren(text('Armazenamento protegido contra limpeza automática.'));
    persistence.replaceChildren(
      text('O navegador pode apagar os dados se faltar espaço.'),
      navigator.storage?.persist ? button('Proteger armazenamento', async () => {
        if (!(await navigator.storage.persist())) toast('O navegador não concedeu. Instalar o app costuma ajudar.');
        paintPersistence();
      }) : '');
  };
  paint();
  paintPersistence();
  navigator.storage?.estimate?.().then(({ usage: used }) => { usage.textContent = `Espaço usado: ${formatBytes(used || 0)}`; });
  return { element: card('Armazenamento', text('Os dados ficam neste aparelho e funcionam sem internet.'), counts, usage, persistence), paint };
}

function dangerCard() {
  return card('Zona de risco',
    text('Apaga os dados deste aparelho e desativa a sincronização. Um Gist já criado permanece no GitHub.'),
    button('Apagar tudo', async () => {
      if (!(await confirmDialog('Apagar todas as tarefas, eventos, projetos e notas deste aparelho?'))) return;
      if (!(await confirmDialog('Tem certeza? Não é possível desfazer.'))) return;
      sync.disconnect();
      await store.wipe();
      toast('Dados apagados');
      location.hash = '#/inicio';
    }, 'danger'));
}

export function render(container) {
  const syncSection = syncCard();
  const storage = storageCard();
  container.append(h('div', { class: 'page settings' },
    header('Ajustes', { back: '#/inicio' }),
    installCard(),
    backupCard(),
    syncSection.element,
    storage.element,
    dangerCard(),
    card('Sobre', text('Órbita é um organizador pessoal sem anúncios, sem rastreamento e sem servidor próprio. Nada sai do aparelho, a não ser que você exporte, compartilhe ou ative a sincronização.'))));
  return {
    // não redesenha a tela toda para não apagar o que está sendo digitado
    onStoreChange: storage.paint,
    destroy() {
      syncSection.unsubscribe();
      repaintInstall = null;
    },
  };
}
