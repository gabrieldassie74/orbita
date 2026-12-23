const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { chromium } = require('playwright');

const fs = require('node:fs');

// projeto: NEXUS_DIR, ou procurando a partir da pasta atual
function findApp() {
  const is = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'capacitor.config.json'), 'utf8')).appId === 'app.nexus.mapa'; } catch { return false; } };
  if (process.env.NEXUS_DIR) return path.resolve(process.env.NEXUS_DIR);
  for (let d = process.cwd(); ; d = path.dirname(d)) {
    for (const c of [d, path.join(d, 'nexus')]) if (is(c)) return c;
    if (d === path.dirname(d)) throw new Error('Projeto NEXUS não encontrado. Rode dentro do repositório ou defina NEXUS_DIR.');
  }
}
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });

function sse(out) {
  const events = [
    { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: JSON.stringify(out) } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } },
    { type: 'message_stop' },
  ];
  return events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
}

async function abrir(aparelho = {}) {
  const app = findApp();
  const port = await freePort();
  const server = spawn(process.execPath, [path.join(app, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { cwd: app, stdio: 'ignore' });
  let browser;
  const fechar = async () => { await browser?.close(); server.kill(); };
  try {
    const url = `http://127.0.0.1:${port}`;
    for (let i = 0; ; i++) {
      if (await fetch(url).then((r) => r.ok, () => false)) break;
      if (i > 50) throw new Error('O servidor não subiu. Rodou "npm run build" em nexus/?');
      await new Promise((r) => setTimeout(r, 200));
    }
    browser = await chromium.launch();
    // Oppo A60: 720x1604 px, supondo densidade 2 (360x802 pontos). CPU 4x mais lenta imita o Snapdragon 680.
    const pagina = await browser.newPage({ viewport: { width: 360, height: 802 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...aparelho });
    const cdp = await pagina.context().newCDPSession(pagina);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.NEXUS_CPU || 4) });
    const erros = [];
    pagina.on('pageerror', (e) => erros.push(e.message));
    pagina.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
    // nada sai para a API real, mesmo sem simularIA
    await pagina.route('https://api.anthropic.com/**', (r) => r.abort());
    await pagina.goto(url);
    await pagina.waitForSelector('.dock');
    // mapa vazio abre a explicação: fecha, como a pessoa faria
    if (await pagina.getByRole('button', { name: 'Começar' }).waitFor({ timeout: 2000 }).then(() => true, () => false)) {
      await pagina.getByRole('button', { name: 'Começar' }).click();
      await pagina.waitForTimeout(400);
    }

    const criar = async (nomes) => {
      await pagina.getByRole('button', { name: 'Criar' }).click();
      await pagina.locator('.sheet textarea, .sheet input').first().fill(nomes.join('\n'));
      await pagina.getByRole('button', { name: /Adicionar/ }).click();
      await pagina.waitForTimeout(600);
      if (await pagina.locator('.sheet').count()) { await pagina.goBack(); await pagina.waitForTimeout(300); }
    };
    const simularIA = (respostas) => {
      let n = 0;
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
      return pagina.route('https://api.anthropic.com/**', (r) => r.request().method() === 'OPTIONS'
        ? r.fulfill({ status: 204, headers: cors })
        : r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse(respostas[Math.min(n++, respostas.length - 1)]) }));
    };
    return { pagina, erros, criar, simularIA, fechar };
  } catch (e) {
    await fechar();
    throw e;
  }
}

module.exports = { abrir };

if (require.main === module) {
  (async () => {
    const dir = path.resolve(process.argv[2] || require('node:os').tmpdir());
    const t = await abrir();
    const p = t.pagina;
    try {
      await t.criar(['Inteligência', 'Corpo', 'Financeiro', 'Desenvolvimento pessoal']);
      await t.simularIA([
        { summary: 'ok', deepen: [], nodes: [{ ref: 'n1', parent: 'x0', title: 'Álgebra', description: 'd' }], links: [] },
        { items: [{ ref: 'n1', definition: 'def', explanation: 'exp', examples: [], applications: [], prerequisites: [], references: [] }] },
      ]);
      await p.getByRole('button', { name: 'Ajustes' }).click();
      await p.locator('input[type=password]').fill('sk-teste');
      await p.getByRole('button', { name: 'Salvar' }).click();
      await p.waitForTimeout(400); await p.goBack(); await p.waitForTimeout(300);
      await p.locator('.dock-btn', { hasText: /IA$/ }).click();
      await p.locator('.sheet textarea').fill('Desenvolva');
      await p.getByRole('button', { name: 'Gerar sugestões' }).click();
      await p.getByRole('button', { name: 'Concordo e enviar' }).click();
      await p.getByRole('button', { name: /Aprovar/ }).click();
      await p.waitForTimeout(800);
      await p.reload(); await p.waitForSelector('.dock'); await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(dir, 'nexus.png') });
      await p.getByRole('button', { name: 'Buscar' }).click();
      await p.locator('.sheet input').fill('algebra');
      const found = await p.locator('.sheet .list-item').count();
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      const ok = found === 1 && !overflow && !t.erros.length;
      console.log(ok ? 'OK' : 'FALHOU', { found, overflow, erros: t.erros, captura: path.join(dir, 'nexus.png') });
      process.exitCode = ok ? 0 : 1;
    } finally {
      await t.fechar();
    }
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
