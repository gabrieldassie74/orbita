// lê os acontecimentos mês a mês (antes de o histórico ser resumido) e testa a partida com nova organização na versão publicada
import { carregar, dirDe, op } from './comum.mjs'; import vm from 'node:vm';
const [,, n, s] = process.argv; const c = carregar(dirDe(Number(n))); const j = c.Jogo.novaPartida(Number(s));
const alvos = { assume: /passa a exercer a função/, novaUniversal: /nova organização universal com/, fracassa: /Fracassa a negociação de uma nova organização universal/, semConselho: /não há mais organização universal/, consultaEncerra: /Os membros decidem encerrar/, perdeRelev: /perde relevância/, voltaRelev: /volta a ter relevância/ };
const vistos = new WeakSet(), achados = {}; let salvo = null;
for (let m = 1; m <= 3600; m++) {
  await c.Jogo.avancar(j, op);
  for (const e of j.estado.cronica.slice(-200)) { if (vistos.has(e)) continue; vistos.add(e); const t = e.texto ?? JSON.stringify(e); for (const [k, re] of Object.entries(alvos)) if (re.test(t)) (achados[k] ||= []).push(m); }
  if (achados.novaUniversal && !salvo) salvo = JSON.stringify(j);
}
let voltaPublicada = 'não houve nova organização';
if (salvo) { try { const p = carregar(dirDe(0)); p.__t = salvo; const jj = vm.runInContext('(()=>{const x=JSON.parse(__t);Motor.migrar(x.estado);return x})()', p); for (let i = 0; i < 600; i++) await p.Jogo.avancar(jj, op); voltaPublicada = 'ok, auditoria ' + p.Motor.auditar(jj.estado).length; } catch (e) { voltaPublicada = 'ERRO ' + e.message; } }
console.log(JSON.stringify({ n: +n, s: +s, achados: Object.fromEntries(Object.entries(achados).map(([k, v]) => [k, [v.length, v[0]]])), dormentes: (j.estado.orgs || []).filter((o) => o.dormente && !o.fim).length, voltaPublicada }));
