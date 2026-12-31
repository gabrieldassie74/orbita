// observa as condições dos commits de instituições, só lendo o estado (300 anos)
import { carregar, dirDe, op, sha } from './comum.mjs';
const [,, n, s] = process.argv; const c = carregar(dirDe(Number(n))); const j = c.Jogo.novaPartida(Number(s));
const marcas = [], prim = {}, marcar = (k, m) => (prim[k] ??= m);
for (let m = 1; m <= 3600; m++) {
  await c.Jogo.avancar(j, op); const e = j.estado; marcas.push(sha(JSON.stringify(e)));
  const orgs = e.orgs || [], vivas = orgs.filter((o) => !o.fim);
  if (orgs.some((o) => o.fim)) marcar('primeira organização encerrada', m);
  if (orgs.some((o) => o.antecessora)) marcar('primeira sucessora', m);
  if (orgs.some((o) => o.funcoes)) marcar('campo funcoes existe', m);
  if (e.semUniversal !== undefined) marcar('mundo sem organização universal', m);
  if (orgs.some((o) => o.fim && (o.nome === 'ONU' || o.funcao === 'ONU'))) marcar('ONU ou sucessora encerrada', m);
}
const e = j.estado, hist = (e.orgs || []).flatMap((o) => (o.hist || o.historico || []).map((h) => JSON.stringify(h)));
const cron = (e.cronica || []).map((x) => x.texto ?? x[3] ?? '');
const conta = (re) => cron.filter((t) => re.test(t)).length;
console.log(JSON.stringify({ n: Number(n), s: Number(s), marcas, prim, assume: conta(/passa a exercer a função/), nasce: conta(/Nasce a /), fracassa: conta(/Fracassa a negociação de uma nova organização universal/), semConselho: conta(/não há mais organização universal/), funcoes: (e.orgs || []).filter((o) => !o.fim && o.funcoes).length, sucessoras: (e.orgs || []).filter((o) => o.antecessora).length, encerradas: (e.orgs || []).filter((o) => o.fim).length, chaves: Object.keys((e.orgs || [])[0] || {}) }));
