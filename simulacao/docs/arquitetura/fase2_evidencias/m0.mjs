import { carregar, dirDe, op, sha, F } from './comum.mjs';
const s = +process.argv[2]; const a = carregar(dirDe(0)), b = carregar(F + '/../f3/m0'); const x = a.Jogo.novaPartida(s), y = b.Jogo.novaPartida(s); let dif = 0;
for (let m = 1; m <= 2400 && !dif; m++) { await a.Jogo.avancar(x, op); await b.Jogo.avancar(y, op); if (sha(JSON.stringify(x.estado)) !== sha(JSON.stringify(y.estado))) dif = m; }
console.log('semente', s, dif ? 'difere no mês ' + dif : 'idêntica por 200 anos');
