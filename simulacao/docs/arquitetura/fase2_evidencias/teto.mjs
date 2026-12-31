import { carregar, dirDe, op } from './comum.mjs';
for (const [n, s] of [[0, 31], [13, 1], [0, 2]]) { const c = carregar(dirDe(n)); const j = c.Jogo.novaPartida(s); const l = [];
  for (let m = 0; m <= 240; m++) { const e = j.estado; if (m % 48 === 0 && e.teto) l.push(`${m / 12}a teto ${(e.teto.USA ?? 1).toFixed(2)} ritmo ${c.Desenvolvimento.ritmo(e, 'USA').toFixed(2)} fase ${e.ciclo?.USA?.f}`); if (m < 240) await c.Jogo.avancar(j, op); }
  console.log(n ? 'final' : 'publicada', s, l.join(' ; ')); }
