// mesmo critério do teste "20 anos, várias sementes"
import { carregar, dirDe, op, IDS } from './comum.mjs';
const [,, n, de, ate] = process.argv; const c = carregar(dirDe(Number(n)));
for (let k = Number(de); k <= Number(ate); k++) {
  const j = c.Jogo.novaPartida(k); for (let i = 0; i < 240; i++) await c.Jogo.avancar(j, op);
  const r = {}, fora = [];
  for (const id of IDS) { const p = j.estado.paises[id]; r[id] = +(p.pib / p.pib0).toFixed(3); if (!(p.pib > p.pib0 * 0.6 && p.pib < p.pib0 * 4)) fora.push(`${id} PIB ${r[id]}`); if (!(p.divida / p.pib < 2)) fora.push(`${id} dívida ${(p.divida / p.pib).toFixed(2)}`); }
  console.log(JSON.stringify({ n: Number(n), k, r, fora }));
}
