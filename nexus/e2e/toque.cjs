// Testes de toque: cada um repete um erro que já aconteceu de verdade.
// Rodar em nexus/: npm run build && npm run teste:toque
const assert = require('node:assert/strict');
const { preparar } = require('./comum.cjs');

(async () => {
  const t = await preparar();
  const { p, esperar, botao, irPara, caminho, dados } = t;
  let falhas = 0;
  const caso = async (nome, fn) => {
    try { await fn(); console.log('ok   ', nome); }
    catch (e) { falhas++; console.log('FALHA', nome, '\n     ', e.message.split('\n')[0]); }
    await t.fecharPaineis();
  };
  const marcados = async () => (await p.locator('.sheet .chip.on').allInnerTexts()).join(', ');

  try {
    await t.criar(['Inteligência', 'Arte', 'Corpo', 'Refeições']);
    await irPara('Inteligência');
    await t.criar(['Mat', 'His']);
    await botao('Ficha');
    await botao('Roxo');
    await t.fecharPaineis();
    await esperar(1500);
    // o ramo centralizado fica no meio da área livre
    const centro = { x: 180, y: 439 };

    await caso('tocar no ramo centralizado abre a ficha sem mudar nada', async () => {
      const antes = await dados();
      await p.touchscreen.tap(centro.x, centro.y);
      await esperar(900);
      assert.equal(await p.locator('.sheet-wrap').count(), 1, 'a ficha não abriu');
      assert.match(await marcados(), /Roxo/);
      assert.equal(await dados(), antes, 'só de abrir, algo foi gravado');
    });

    await caso('toque duplo no ramo centralizado também não muda nada', async () => {
      const antes = await dados();
      await p.touchscreen.tap(centro.x, centro.y);
      await p.touchscreen.tap(centro.x, centro.y);
      await esperar(900);
      assert.equal(await dados(), antes);
    });

    await caso('depois de aberta, a ficha responde ao toque', async () => {
      await botao('Ficha');
      await p.getByRole('button', { name: 'Verde' }).tap();
      await esperar();
      assert.match(await marcados(), /Verde/);
    });

    await caso('cor diferente num ramo de dentro mostra "Personalizado"', async () => {
      await irPara('Mat');
      await botao('Ficha');
      await botao('Rosa');
      await t.fecharPaineis();
      await irPara('Inteligência');
      await botao('Ficha');
      assert.match(await marcados(), /Personalizado/);
    });

    await caso('voltar não desce depois de subir', async () => {
      await irPara('Mat');
      await p.locator('.crumbs button', { hasText: 'Inteligência' }).click();
      await esperar(900);
      await p.goBack();
      await esperar(900);
      assert.doesNotMatch(await caminho(), /Mat/);
    });

    await caso('voltar não desce depois de excluir o ramo aberto', async () => {
      await irPara('Arte');
      await t.criar(['Pintura']);
      await irPara('Pintura');
      await botao('Ficha');
      await botao('Excluir ramo');
      await botao('Confirmar exclusão');
      await esperar(900);
      assert.match(await caminho(), /Arte$/, 'deveria ficar no ramo de cima');
      await p.goBack();
      await esperar(1200);
      assert.doesNotMatch(await caminho(), /Arte|Pintura/);
    });

    await caso('ramo que só organiza não pede lembrança', async () => {
      await irPara('Corpo');
      await t.criar(['Sono']);
      await irPara('Corpo');
      await botao('Ficha');
      const ficha = p.locator('.sheet-body');
      assert.match(await ficha.innerText(), /organiza os itens/);
      assert.equal(await p.getByRole('button', { name: 'Lembrei', exact: true }).count(), 0);
      await botao('Revisar este também');
      assert.equal(await p.getByRole('button', { name: 'Lembrei', exact: true }).count(), 1);
      await t.fecharPaineis();
    });

    await caso('comentário da IA só aparece em item de refeição', async () => {
      await irPara('Refeições');
      await botao('Ficha');
      assert.equal(await p.getByRole('heading', { name: 'Refeição', exact: true }).count(), 1);
      await t.fecharPaineis();
      await irPara('Arte');
      await botao('Ficha');
      assert.equal(await p.getByRole('heading', { name: 'Refeição', exact: true }).count(), 0);
    });

    await caso('sem erros no console', async () => assert.deepEqual(t.erros, []));
  } finally {
    await t.encerrar();
  }
  console.log(falhas ? `${falhas} teste(s) de toque falharam` : 'todos os testes de toque passaram');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
