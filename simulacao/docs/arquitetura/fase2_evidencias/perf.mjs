import { carregar, dirDe, op } from './comum.mjs';
const [,, n, s, rep] = process.argv; const c = carregar(dirDe(+n)); const j = c.Jogo.novaPartida(+s); const t = []; let heap = 0;
const T0 = performance.now();
for (let m = 0; m < 1200; m++) { const a = performance.now(); await c.Jogo.avancar(j, op); t.push(performance.now() - a); if (m % 12 === 0) heap = Math.max(heap, process.memoryUsage().heapUsed); }
const total = performance.now() - T0, o = t.slice().sort((a, b) => a - b);
console.log(JSON.stringify({ n: +n, s: +s, rep: +rep, total: total / 1000, media: total / 1200, p50: o[600], p95: o[1140], max: o.at(-1), heap: heap / 1e6, rss: process.resourceUsage().maxRSS / 1e3, salvo: JSON.stringify(j.estado).length / 1e6 }));
