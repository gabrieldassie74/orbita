import { carregar, dirDe, op, sha } from './comum.mjs';
const [,, n, s, meses = '2400'] = process.argv; const c = carregar(dirDe(Number(n))); const j = c.Jogo.novaPartida(Number(s)); let i = 0;
try { for (; i < Number(meses); i++) await c.Jogo.avancar(j, op); console.log(JSON.stringify({ n: +n, s: +s, ok: true, aud: c.Motor.auditar(j.estado).length, h: sha(JSON.stringify(j.estado)) })); }
catch (e) { console.log(JSON.stringify({ n: +n, s: +s, ok: false, mes: i + 1, erro: e.message, onde: e.stack.split('\n').slice(1, 4).join(' | ') })); }
