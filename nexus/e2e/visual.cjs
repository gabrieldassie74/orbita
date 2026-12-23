// Antes e depois: fotografa telas fixas e diz quais mudaram em relação a e2e/base.
// Rodar em nexus/: npm run build && npm run teste:visual
// Mudança intencional conferida nas fotos: npm run teste:visual -- --atualizar
const fs = require('node:fs');
const path = require('node:path');
const { preparar } = require('./comum.cjs');

const BASE = path.join(__dirname, 'base');
const SAIDA = path.join(__dirname, 'saida');
const atualizar = process.argv.includes('--atualizar');

/** quantos pontos mudaram entre duas fotos (ignora diferença mínima de suavização) */
const comparar = (p, a, b) => p.evaluate(async ([a, b]) => {
  const ler = async (d) => {
    const img = new Image();
    img.src = `data:image/png;base64,${d}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d');
    c.drawImage(img, 0, 0);
    return c.getImageData(0, 0, img.width, img.height).data;
  };
  const [x, y] = [await ler(a), await ler(b)];
  if (x.length !== y.length) return -1;
  let n = 0;
  for (let i = 0; i < x.length; i += 4) {
    if (Math.abs(x[i] - y[i]) > 24 || Math.abs(x[i + 1] - y[i + 1]) > 24 || Math.abs(x[i + 2] - y[i + 2]) > 24) n++;
  }
  return n;
}, [a, b]);

(async () => {
  const t = await preparar();
  const { p, esperar, botao, irPara } = t;
  const mudou = [];
  try {
    // sem animação, a mesma tela sai igual a cada vez
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await t.criar(['Inteligência', 'Arte', 'Corpo', 'Refeições']);
    await irPara('Inteligência');
    await t.criar(['Mat', 'His', 'Artes']);
    await botao('Início');
    const telas = {
      inicio: async () => {},
      ramo: () => irPara('Inteligência'),
      'ficha-ramo': () => botao('Ficha'),
      criar: () => botao('Criar'),
      ia: () => botao('IA'),
      'ficha-eu': async () => { await botao('Início'); await botao('Ficha'); },
      ajustes: () => botao('Ajustes'),
    };
    fs.mkdirSync(SAIDA, { recursive: true });
    fs.mkdirSync(BASE, { recursive: true });
    for (const [nome, abrirTela] of Object.entries(telas)) {
      await t.fecharPaineis();
      await abrirTela();
      await esperar(4000); // avisos somem
      const foto = await p.screenshot({ scale: 'css' });
      fs.writeFileSync(path.join(SAIDA, `${nome}.png`), foto);
      const antes = path.join(BASE, `${nome}.png`);
      if (atualizar || !fs.existsSync(antes)) { fs.writeFileSync(antes, foto); console.log('nova base', nome); continue; }
      const n = await comparar(p, fs.readFileSync(antes).toString('base64'), foto.toString('base64'));
      if (n === -1 || n > 40) { mudou.push(nome); console.log('MUDOU', nome, n === -1 ? '(tamanho)' : `(${n} pontos)`); }
      else console.log('igual', nome);
    }
  } finally {
    await t.encerrar();
  }
  if (mudou.length) console.log(`Confira em e2e/saida se só mudou o que era para mudar: ${mudou.join(', ')}`);
  process.exit(mudou.length ? 2 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
