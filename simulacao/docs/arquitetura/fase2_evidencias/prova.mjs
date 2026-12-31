// estado do ponto 2 um mês antes da quebra, avançado um mês pelo código PUBLICADO
import { carregar, dirDe, op } from './comum.mjs'; import vm from 'node:vm';
const a = carregar(dirDe(2)); const j = a.Jogo.novaPartida(4); for (let i = 0; i < 1164; i++) await a.Jogo.avancar(j, op);
const txt = JSON.stringify(j);
for (const n of [0, 2, 3]) { const p = carregar(dirDe(n)); p.__t = txt; const jj = vm.runInContext('(()=>{const x=JSON.parse(__t);Motor.migrar(x.estado);return x})()', p);
  try { await p.Jogo.avancar(jj, op); console.log('código', n, ': avançou o mês'); } catch (e) { console.log('código', n, ':', e.message, '|', e.stack.split('\n').filter((l) => /organizacoes|paises/.test(l)).slice(0, 5).map((l) => l.trim().replace(/\/tmp.*simulacao\//, '')).join(' < ')); } }
