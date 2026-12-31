import { carregar, dirDe, op } from './comum.mjs';
// parcelas de crescimento dos EUA registradas em p.causas, média de 240 meses (pontos ao ano)
for (const [n, s] of [[0, 31], [13, 31], [0, 1], [13, 1], [0, 2], [13, 2]]) {
  const c = carregar(dirDe(n)); const j = c.Jogo.novaPartida(s); const soma = {}; let cr = 0, debt = 0;
  for (let m = 0; m < 240; m++) { await c.Jogo.avancar(j, op); const p = j.estado.paises.USA; cr += p.cresc / 240; for (const [k, v] of Object.entries(p.causas.cresc)) soma[k] = (soma[k] || 0) + v / 240; }
  console.log(n ? 'final' : 'publicada', 's' + s, 'PIB', (j.estado.paises.USA.pib / j.estado.paises.USA.pib0).toFixed(3), 'cresc médio', cr.toFixed(2), JSON.stringify(Object.fromEntries(Object.entries(soma).sort((a, b) => a[1] - b[1]).map(([k, v]) => [k, +v.toFixed(2)]))));
}
