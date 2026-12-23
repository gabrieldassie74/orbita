// Tamanhos de tela: repete o uso básico em celulares, tablets e computador (só no motor do Chrome).
// Rodar em nexus/: npm run build && npm run teste:aparelhos
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { preparar } = require('./comum.cjs');

const tela = (width, height, deviceScaleFactor = 2) => ({ viewport: { width, height }, deviceScaleFactor });
const computador = (width, height) => ({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
const APARELHOS = {
  'celular-pequeno-320x568': tela(320, 568),
  'celular-360x640': tela(360, 640),
  'oppo-a60-360x802': tela(360, 802),
  'celular-grande-430x932': tela(430, 932, 3),
  'deitado-802x360': tela(802, 360),
  'tablet-800x1280': tela(800, 1280),
  'computador-1366x768': computador(1366, 768),
  'monitor-1920x1080': computador(1920, 1080),
};
const SAIDA = path.join(__dirname, 'saida', 'aparelhos');

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  let falhas = 0;
  for (const [nome, aparelho] of Object.entries(APARELHOS)) {
    const t = await preparar(aparelho);
    const { p, esperar, botao, irPara, caminho } = t;
    const { width, height } = aparelho.viewport;
    const erros = [];
    const conferir = async (rotulo, fn) => {
      try { await fn(); } catch (e) { erros.push(`${rotulo}: ${e.message.split('\n')[0]}`); await t.fecharPaineis().catch(() => {}); }
    };
    const foto = (tipo) => p.screenshot({ path: path.join(SAIDA, `${nome}-${tipo}.png`), scale: 'css' });
    /** botões visíveis que saem da tela ou são pequenos demais para o dedo */
    const botoesRuins = (area) => p.evaluate((area) => [...document.querySelectorAll(`${area} button, ${area} a.btn`)].flatMap((b) => {
      const r = b.getBoundingClientRect();
      if (!r.width) return [];
      const nome = b.getAttribute('aria-label') || b.textContent.trim().slice(0, 20);
      const fora = r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1;
      return fora ? [`${nome} (fora da tela)`] : r.height < 40 || r.width < 40 ? [`${nome} (${Math.round(r.width)}x${Math.round(r.height)})`] : [];
    }), area);

    try {
      await conferir('criar', async () => {
        await t.criar(['Inteligência', 'Arte', 'Corpo', 'Refeições', 'Financeiro', 'Lazer', 'Trabalho', 'Família']);
        await irPara('Inteligência');
        await t.criar(['Matemática', 'Idiomas', 'Ciências']);
        await botao('Início');
        await esperar(2500);
      });
      await foto('inicio');
      await conferir('barras', async () => {
        assert.deepEqual(await botoesRuins('#chrome .dock'), []);
        assert.deepEqual(await botoesRuins('#chrome .topbar'), []);
        const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(sobra <= 0, `rola para o lado (${sobra}px)`);
        const cortados = await p.evaluate(() => [...document.querySelectorAll('.dock-btn small')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
        assert.deepEqual(cortados, [], 'nome cortado na barra');
      });
      await conferir('abrir ramo pela busca e voltar', async () => {
        await irPara('Inteligência');
        await botao('Início');
        await esperar(1500);
        assert.equal(await caminho(), 'EU');
        await irPara('Arte');
        await p.goBack();
        await esperar(900);
        assert.equal(await caminho(), 'EU');
      });
      await conferir(aparelho.hasTouch === false ? 'clicar no mapa' : 'tocar no mapa', async () => {
        await irPara('Arte');
        await esperar(900);
        // procura o ramo do centro para baixo; tocar no vazio não faz nada
        for (let y = height / 2 - 20; y < height / 2 + 100; y += 12) {
          if (aparelho.hasTouch === false) await p.mouse.click(width / 2, y);
          else await p.touchscreen.tap(width / 2, y);
          await esperar(600);
          if (await p.locator('.sheet-wrap').count()) break;
        }
        assert.match(await p.locator('.sheet-head').innerText(), /Arte/);
        await t.fecharPaineis();
        await botao('Início');
        await esperar(900);
      });
      await conferir('ficha', async () => {
        await irPara('Inteligência');
        await botao('Ficha');
        assert.deepEqual(await botoesRuins('.sheet-head'), []);
        await foto('ficha');
        const ultimo = p.getByRole('button', { name: 'Excluir ramo' });
        await ultimo.scrollIntoViewIfNeeded();
        const r = await ultimo.boundingBox();
        assert.ok(r && r.y >= 0 && r.y + r.height <= height + 1, 'não dá para rolar até o último botão');
        await t.fecharPaineis();
      });
      for (const [painel, abrirPainel] of [['criar', () => botao('Criar')], ['ia', () => botao('IA')], ['ajustes', () => botao('Ajustes')], ['buscar', () => botao('Buscar')]]) {
        await conferir(`painel ${painel}`, async () => {
          await abrirPainel();
          assert.deepEqual(await botoesRuins('.sheet-head'), []);
          const larga = await p.evaluate(() => { const b = document.querySelector('.sheet-body'); return b.scrollWidth - b.clientWidth; });
          assert.ok(larga <= 1, `conteúdo cortado na largura (${larga}px)`);
          const apertada = await p.evaluate(() => [...document.querySelectorAll('.sheet-body select')].filter((s) => {
            const e = getComputedStyle(s);
            const c = document.createElement('canvas').getContext('2d');
            c.font = `${e.fontSize} ${e.fontFamily}`;
            // 20px: a setinha da lista
            return c.measureText(s.options[s.selectedIndex]?.text ?? '').width > s.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight) - 20;
          }).map((s) => s.options[s.selectedIndex].text));
          assert.deepEqual(apertada, [], 'nome cortado na lista');
          await foto(painel);
          await t.fecharPaineis();
        });
      }
      await conferir('zoom', async () => {
        await botao('Início');
        await esperar(1200);
        const antes = await p.screenshot();
        if (aparelho.hasTouch === false) {
          await p.mouse.move(width / 2, height / 2);
          await p.mouse.wheel(0, -300);
        } else {
          const cdp = await p.context().newCDPSession(p);
          const dedos = (d) => [{ x: width / 2 - d, y: height / 2, id: 1 }, { x: width / 2 + d, y: height / 2, id: 2 }];
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: dedos(30) });
          for (let d = 35; d <= 90; d += 5) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: dedos(d) });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        }
        await esperar(900);
        assert.ok(!antes.equals(await p.screenshot()), 'o zoom não mexeu no mapa');
      });
      if (aparelho.hasTouch === false) {
        await conferir('teclado fecha o painel', async () => {
          await botao('Ficha');
          await p.keyboard.press('Escape');
          await esperar(700);
          assert.equal(await p.locator('.sheet-wrap').count(), 0);
        });
      }
      await conferir('girar a tela', async () => {
        await p.setViewportSize({ width: height, height: width });
        await esperar(900);
        assert.deepEqual(await botoesRuins('#chrome'), []);
      });
      await conferir('console', async () => assert.deepEqual(t.erros, []));
    } finally {
      await t.encerrar();
    }
    falhas += erros.length;
    console.log(erros.length ? 'FALHA' : 'ok   ', nome, erros.map((e) => `\n      ${e}`).join(''));
  }
  console.log(falhas ? `${falhas} problema(s)` : 'todos os tamanhos passaram', `- fotos em e2e/saida/aparelhos`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
