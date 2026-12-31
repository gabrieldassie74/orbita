import { readFileSync, writeFileSync } from 'node:fs'; import vm from 'node:vm';
const W = '/tmp/claude-0/s/814665144851/scratchpad/m0', op = { rodadas: 1, teto: 1e9 };
const carregar = (b) => { const c = vm.createContext({ console }); c.window = c; for (const [, f] of readFileSync(`${b}/index.html`, 'utf8').matchAll(/src="([^"]+)"/g)) if (!/^tela\/|mapa\.js/.test(f)) vm.runInContext(readFileSync(`${b}/${f}`, 'utf8'), c, { filename: f }); return c; };
const a = carregar(W + '/../f2/ac/02_2902eb9/simulacao'); const j = a.Jogo.novaPartida(4); for (let i = 0; i < 1164; i++) await a.Jogo.avancar(j, op);
const txt = JSON.stringify(j); writeFileSync(W + '/estado_quebra.json', txt);
for (const n of ['publicada', 'candidata']) { const p = carregar(`${W}/${n}`); p.__t = txt; const jj = vm.runInContext('(()=>{const x=JSON.parse(__t);Motor.migrar(x.estado);return x})()', p);
  try { await p.Jogo.avancar(jj, op); const um = `avançou o mês, auditoria ${p.Motor.auditar(jj.estado).length}`; for (let i = 0; i < 635; i++) await p.Jogo.avancar(jj, op); console.log(n, ':', um, `; mais 635 meses, auditoria ${p.Motor.auditar(jj.estado).length}`); } catch (e) { console.log(n, ':', e.message); } }
