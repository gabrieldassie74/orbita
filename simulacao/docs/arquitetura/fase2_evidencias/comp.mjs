// separa "campo novo no estado" de mudança de comportamento (300 anos)
import { carregar, dirDe, op, sha } from './comum.mjs';
const [,, s] = process.argv;
const rodar = async (n) => { const c = carregar(dirDe(n)); const j = c.Jogo.novaPartida(Number(s)); const P = [], O = []; for (let m = 0; m < 3600; m++) { await c.Jogo.avancar(j, op); const e = j.estado; P.push(sha(JSON.stringify([e.paises, e.relN, e.relacoes, e.guerras]))); O.push(sha(JSON.stringify((e.orgs || []).map((o) => [o.nome, o.membros.length, o.lider, o.efet, !!o.fim])))); } return { P, O }; };
let ant = await rodar(6); const d = (a, b) => { const i = a.findIndex((x, k) => x !== b[k]); return i < 0 ? 'nunca' : i + 1; };
for (const n of [7, 8, 9, 10, 11]) { const x = await rodar(n); console.log(JSON.stringify({ s: +s, commit: n, paises: d(ant.P, x.P), orgs: d(ant.O, x.O) })); ant = x; }
