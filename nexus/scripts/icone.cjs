// Gera o ícone (cérebro) e a tela de abertura. Rodar em nexus/: node scripts/icone.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const FUNDO = '#101a38';
// cérebro visto de cima, num quadro de 108 (a área segura do ícone vai de 21 a 87)
const metade = 'M52.5 28 C47 23 37 25 36 32 C29 32 25 39 28 45 C22 49 22 59 28 63 C25 70 31 78 38 76 C39 83 48 85 52.5 80 Z';
const sulcos = 'M36 32 C37 37 41 39 45 38 M28 45 C33 44 37 47 37 52 M28 63 C32 59 37 59 40 62 M38 76 C37 71 40 68 45 68 M52.5 47 C47 46 44 50 45 55';
const cerebro = `<path d="${metade}" fill="#f27aa8"/><path d="${sulcos}" fill="none" stroke="#8e2f5c" stroke-width="2.6" stroke-linecap="round"/>`;
const desenho = `${cerebro}<g transform="translate(108 0) scale(-1 1)">${cerebro}</g>`;
const svg = (caixa, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="${caixa}">${extra}${desenho}</svg>`;
const RES = 'android/app/src/main/res';

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const gerar = async (arquivo, html, transparente) => {
    const d = fs.readFileSync(arquivo);
    const width = d.readUInt32BE(16), height = d.readUInt32BE(20);
    await p.setViewportSize({ width, height });
    await p.setContent(`<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}svg{display:block}</style>${html(width, height)}`);
    await p.screenshot({ path: arquivo, omitBackground: transparente });
  };
  for (const pasta of fs.readdirSync(RES)) {
    const em = (nome) => path.join(RES, pasta, nome);
    if (pasta.startsWith('mipmap-') && fs.existsSync(em('ic_launcher.png'))) {
      await gerar(em('ic_launcher_foreground.png'), () => svg('0 0 108 108'), true);
      await gerar(em('ic_launcher.png'), () => svg('18 18 72 72', `<rect width="108" height="108" fill="${FUNDO}"/>`));
      await gerar(em('ic_launcher_round.png'), () => svg('18 18 72 72', `<circle cx="54" cy="54" r="36" fill="${FUNDO}"/>`), true);
    }
    if (fs.existsSync(em('splash.png'))) {
      await gerar(em('splash.png'), (w, h) => {
        const lado = Math.min(w, h) * 0.34;
        return `<div style="background:#0b0d11;width:100%;height:100%;display:grid;place-items:center"><div style="width:${lado}px;height:${lado}px">${svg('20 20 68 68')}</div></div>`;
      });
    }
  }
  // ícone do aplicativo de computador (desktop/)
  await p.setViewportSize({ width: 512, height: 512 });
  await p.setContent(`<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}svg{display:block}</style>${svg('18 18 72 72', `<rect x="18" y="18" width="72" height="72" rx="14" fill="${FUNDO}"/>`)}`);
  await p.screenshot({ path: 'desktop/icon.png', omitBackground: true });
  await b.close();
})();
