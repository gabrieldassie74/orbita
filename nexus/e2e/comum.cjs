// apoio dos testes de tela: abre o app num celular simulado (ver a skill nexus-testar-tela)
const path = require('node:path');
process.env.NEXUS_DIR ??= path.join(__dirname, '..');
const { abrir } = require('../../.claude/skills/nexus-testar-tela/tela.cjs');

async function preparar(aparelho) {
  const t = await abrir(aparelho);
  const p = t.pagina;
  const esperar = (ms = 700) => p.waitForTimeout(ms);
  const fechar = async () => {
    for (let i = 0; i < 5 && await p.locator('.sheet-wrap').count(); i++) {
      await p.getByRole('button', { name: 'Fechar' }).last().click();
      await esperar(500);
    }
  };
  const botao = async (nome) => { await p.getByRole('button', { name: nome, exact: true }).last().click(); await esperar(); };
  const irPara = async (nome) => {
    await botao('Buscar');
    await p.locator('.sheet input').fill(nome);
    await p.locator('.sheet .list-item').first().click();
    await esperar(900);
  };
  const caminho = async () => (await p.locator('.crumbs button').allInnerTexts()).join(' > ');
  /** tudo o que está gravado sobre os itens, para saber se algo mudou */
  const dados = () => p.evaluate(() => new Promise((ok, falha) => {
    const req = indexedDB.open('nexus');
    req.onerror = () => falha(req.error);
    req.onsuccess = () => {
      const all = req.result.transaction('nodes').objectStore('nodes').getAll();
      all.onsuccess = () => ok(JSON.stringify(all.result));
    };
  }));
  return { ...t, p, esperar, fechar, botao, irPara, caminho, dados, encerrar: t.fechar, fecharPaineis: fechar };
}
module.exports = { preparar };
