// Cenários de referência: os mesmos para gravar (gerar.mjs) e para conferir (referencia.test.mjs).
import { carregar, resumo, OPCOES, iaFalsa } from './carga.mjs';

export const SEMENTES = [1, 2, 3];
export const MARCOS = [50, 100, 300, 500];

const retrato = (j) => ({ estado: resumo(j.estado), partida: resumo(j), turno: j.estado.turno, rng: j.estado.rng });

export async function automatico(semente, ate, aoMarcar) {
  const { Jogo } = carregar(), j = Jogo.novaPartida(semente), r = {};
  for (const anos of MARCOS.filter((a) => a <= ate)) {
    while (j.estado.turno < anos * 12) await Jogo.avancar(j, OPCOES);
    r[anos] = retrato(j);
    aoMarcar?.(anos, r[anos]);
  }
  return r;
}

export async function comIA(semente, hibrido, meses) {
  const { Jogo } = carregar(), j = Jogo.novaPartida(semente);
  await Jogo.avancarPeriodo(j, meses, { ...OPCOES, hibrido, ia: iaFalsa, sensibilidade: 'nenhuma', intervalo: 24 });
  return { ...retrato(j), chamadas: j.chamadas };
}
