const { chromium } = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const DIR = __dirname + '/candidata', U = 'data/users/u_teste';
const db = new Map(); for (const k of ['indice', ...Array.from({ length: 9 }, (_, i) => 'p1-' + i)]) db.set(`${U}/${k}`, fs.readFileSync(`copia/${k}.json`, 'utf8'));
let escritas = 0;
const srv = http.createServer((q, r) => { const f = path.join(DIR, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8'); r.end(fs.readFileSync(f)); });
srv.listen(0, async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\./, (r) => r.abort());
  await ctx.exposeFunction('__get', (p) => db.get(p) ?? null); await ctx.exposeFunction('__set', (p, v) => { escritas++; db.set(p, v); });
  await ctx.addInitScript(() => { window.claude = { use: async (n) => n === 'user' ? { id: async () => 'u_teste' } : n === 'db' ? { collection: (c) => ({ doc: (d) => ({ get: async () => { const t = await window.__get(c + '/' + d); return { exists: t != null, data: () => JSON.parse(t) }; }, set: async (v) => window.__set(c + '/' + d, JSON.stringify(v)), delete: async () => {} }) }) } : null }; });
  const erros = []; const url = `http://127.0.0.1:${srv.address().port}/`;
  const abrir = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.goto(url); await p.waitForTimeout(3000); return p; };
  const onde = async (p) => `${await p.textContent('#quando')} | botão: ${await p.textContent('#avancar')} | status: ${await p.textContent('#status')}`;
  const ler = () => { const i = JSON.parse(db.get(`${U}/indice`)); const t = Array.from({ length: i.partes }, (_, k) => JSON.parse(db.get(`${U}/p${i.versao}-${k}`)).t).join(''); return { i, o: JSON.parse(t), t }; };
  let p = await abrir(); console.log('abriu:', await onde(p), '| escritas ao abrir', escritas);
  const abas = await p.$$eval('#abas button', (x) => x.map((y) => y.textContent)); for (let k = 0; k < abas.length; k++) { if (!(await p.isVisible('#abas button >> nth=0'))) await p.click('#menu'); await p.click(`#abas button >> nth=${k}`); await p.waitForTimeout(400); } console.log('abas:', abas.length, abas.join(', '), '| erros', erros.length);
  if (!(await p.isVisible('#abas button >> nth=0'))) await p.click('#menu'); await p.click('#abas button >> nth=0');
  console.log('seletores salvos: periodo', await p.inputValue('#periodo'), 'parada', await p.inputValue('#sens'));
  await p.selectOption('#periodo', '1'); await p.selectOption('#sens', 'nenhuma');
  const avancar = async () => { const antes = ler().o.jogo.estado.turno; await p.click('#avancar'); await p.waitForTimeout(8000); const x = ler(); console.log('avançou:', await onde(p), `| turno na conta ${antes} -> ${x.o.jogo.estado.turno}, versão ${x.i.versao}, anterior ${x.i.anterior?.versao ?? '-'}, escritas ${escritas}`); return x; };
  await avancar(); const x2 = await avancar(); const antes = await p.textContent('#quando');
  await p.close(); await ctx.clearCookies(); p = await abrir(); await p.evaluate(() => localStorage.clear()); await p.close(); p = await abrir();
  console.log('reaberto sem cópia no aparelho:', await onde(p), '| igual ao de antes:', (await p.textContent('#quando')) === antes);
  // estraga uma letra da cópia mais nova e reabre sem cópia no aparelho
  const i0 = ler().i; const turnoDe = (v, n) => JSON.parse(Array.from({ length: n }, (_, k) => JSON.parse(db.get(`${U}/p${v}-${k}`)).t).join('')).jogo.estado.turno; console.log('antes de estragar: atual p' + i0.versao, 'turno', turnoDe(i0.versao, i0.partes), '| anterior p' + i0.anterior.versao, 'turno', turnoDe(i0.anterior.versao, i0.anterior.partes));
  const k = `${U}/p${i0.versao}-1`; const d = JSON.parse(db.get(k)); d.t = 'X' + d.t.slice(1); db.set(k, JSON.stringify(d)); await p.evaluate(() => localStorage.clear()); await p.close(); p = await abrir();
  console.log('cópia nova estragada:', await onde(p), '| erros', erros.length, erros.slice(0, 3));
  await b.close(); srv.close();
});
