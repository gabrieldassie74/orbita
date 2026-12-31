// Carrega o jogo sem a interface, na ordem do index.html. Só lê o código; não altera nada.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

export const RAIZ = new URL('../../', import.meta.url);
const ler = (f) => readFileSync(new URL(f, RAIZ), 'utf8');
export const scripts = () => [...ler('index.html').matchAll(/src="([^"]+)"/g)].map((m) => m[1]);

export function carregar() {
  if (!globalThis.Jogo) for (const f of scripts()) if (!/^tela\/|mapa\.js/.test(f)) vm.runInThisContext(ler(f), { filename: f });
  return globalThis;
}

export const resumo = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
export const OPCOES = { rodadas: 1, teto: 1e9 };

// IA de mentira, determinística: cada governo recebe sempre o mesmo plano simples.
export const iaFalsa = async () => ({
  titulo: 'Plano de referência', objetivo: 'crescer', justificativa: 'referência', horizonte_meses: 36,
  iniciativas: [{ acao: { tipo: 'investir_educacao' }, cada: 12 }, { acao: { tipo: 'investir_infraestrutura' }, cada: 18 }]
});

// Primeira diferença entre dois valores, para apontar onde divergiu.
export function diferenca(a, b, caminho = 'estado') {
  if (a === b) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return `${caminho}: ${JSON.stringify(a)?.slice(0, 80)} ≠ ${JSON.stringify(b)?.slice(0, 80)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diferenca(a[k], b[k], `${caminho}.${k}`); if (d) return d; }
  return null;
}
