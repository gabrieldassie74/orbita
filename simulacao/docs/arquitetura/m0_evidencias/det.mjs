import { readFileSync } from 'node:fs'; import vm from 'node:vm'; import { createHash } from 'node:crypto';
const W = '/tmp/claude-0/s/814665144851/scratchpad/m0', op = { rodadas: 1, teto: 1e9 };
const carregar = (b) => { const c = vm.createContext({ console }); c.window = c; for (const [, f] of readFileSync(`${b}/index.html`, 'utf8').matchAll(/src="([^"]+)"/g)) if (!/^tela\/|mapa\.js/.test(f)) vm.runInContext(readFileSync(`${b}/${f}`, 'utf8'), c, { filename: f }); return c; };
const sha = (x) => createHash('sha256').update(x).digest('hex').slice(0, 16);
const s = +process.argv[2]; const a = carregar(W + '/publicada'), b = carregar(W + '/candidata'); const x = a.Jogo.novaPartida(s), y = b.Jogo.novaPartida(s); let dif = 0, h;
for (let m = 1; m <= 2400 && !dif; m++) { await a.Jogo.avancar(x, op); await b.Jogo.avancar(y, op); h = sha(JSON.stringify(x.estado)); if (h !== sha(JSON.stringify(y.estado))) dif = m; }
console.log(JSON.stringify({ semente: s, meses: 2400, mesesComparados: 'todos', primeiraDiferenca: dif || null, hashFinal: h, auditoria: b.Motor.auditar(y.estado).length }));
