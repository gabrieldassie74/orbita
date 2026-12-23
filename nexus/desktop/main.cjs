// Teia no computador: a mesma versão web, servida de dentro do instalador. Nada é baixado de fora.
const { app, BrowserWindow, Menu, net, protocol, session, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.join(__dirname, 'app');
const ORIGEM = 'teia://app';

// origem própria e estável: o mapa fica guardado nela entre atualizações
protocol.registerSchemesAsPrivileged([{ scheme: 'teia', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/** caminho do arquivo pedido, sempre dentro de app/ */
function arquivo(url) {
  const { host, pathname } = new URL(url);
  const alvo = path.join(RAIZ, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  const dentro = path.relative(RAIZ, alvo);
  return host === 'app' && !dentro.startsWith('..') && !path.isAbsolute(dentro) ? alvo : null;
}

function abrirJanela() {
  const janela = new BrowserWindow({
    width: 1280, height: 800, minWidth: 360, minHeight: 560,
    backgroundColor: '#080a14', title: 'Teia', show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: !app.isPackaged, spellcheck: false },
  });
  janela.once('ready-to-show', () => { janela.maximize(); janela.show(); });
  // links das referências abrem no navegador; a janela do app nunca sai do app
  const fora = (url) => { if (url.startsWith('https://')) shell.openExternal(url); };
  janela.webContents.setWindowOpenHandler(({ url }) => { fora(url); return { action: 'deny' }; });
  janela.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(`${ORIGEM}/`)) { e.preventDefault(); fora(url); } });
  janela.loadURL(`${ORIGEM}/index.html`);
}

// duas cópias abertas gravariam uma por cima da outra
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const [janela] = BrowserWindow.getAllWindows();
    if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); }
  });
  app.whenReady().then(() => {
    protocol.handle('teia', (req) => {
      const alvo = arquivo(req.url);
      return alvo ? net.fetch(pathToFileURL(alvo).toString()) : new Response('', { status: 404 });
    });
    // nenhuma permissão (câmera, microfone, localização...) além de copiar o backup
    session.defaultSession.setPermissionRequestHandler((_c, permissao, responder) => responder(permissao === 'clipboard-sanitized-write'));
    Menu.setApplicationMenu(null);
    abrirJanela();
  });
  app.on('window-all-closed', () => app.quit());
}
