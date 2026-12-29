// Medidor de desempenho do motor (modo automático, sem interface e sem IA). Só lê o código do jogo.
//   node --expose-gc desempenho.mjs [sementes=1,2,3] [anos=500] [saida.json]
// Cada semente roda sozinha, uma depois da outra. Não rode outra coisa pesada junto.
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { cpus, totalmem } from 'node:os';
import { PerformanceObserver } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { carregar, resumo, OPCOES } from './carga.mjs';

const ETAPAS = ['Desenvolvimento.passo', 'Memoria.passo', 'Mundo.passoNacoes', 'Mundo.passoProjetos', 'Mundo.passoNuclear', 'Mundo.passoInfluencia', 'Forcas.passo', 'Recuperacao.passo', 'Forcas.decidir', 'Sociedade.passo', 'Org.passo', 'Inic.passo', 'Reconhecimento.passo', 'Comercio.passo', 'Cosmos.passo', 'Ciclo.mundo', 'Imprensa.passo', 'Eventos.sortear', 'Motor.resolverMes'];
const MARCOS = [50, 100, 300, 500];
const mb = (b) => Math.round(b / 1e6);
const um = (v) => Math.round(v * 10) / 10;

async function medir(semente, ate) {
  const G = carregar(), tempo = {}, chamadas = {};
  for (const nome of ETAPAS) {
    const [m, f] = nome.split('.'), o = G[m], original = o?.[f];
    if (!original) continue;
    o[f] = function (...a) { const t = performance.now(); try { return original.apply(this, a); } finally { tempo[nome] = (tempo[nome] || 0) + performance.now() - t; chamadas[nome] = (chamadas[nome] || 0) + 1; } };
  }
  let coletas = 0, msColeta = 0;
  const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) { coletas++; msColeta += e.duration; } });
  obs.observe({ entryTypes: ['gc'] });
  const j = G.Jogo.novaPartida(semente), marcos = {}, meses = [];
  let somaHeap = 0, picoHeap = 0, picoRss = 0, gasto = 0;
  const cpu0 = process.cpuUsage();
  for (const anos of MARCOS.filter((a) => a <= ate)) {
    while (j.estado.turno < anos * 12) {
      const t = performance.now(); await G.Jogo.avancar(j, OPCOES); const dt = performance.now() - t;
      meses.push(dt); gasto += dt;
      const m = process.memoryUsage(); somaHeap += m.heapUsed; picoHeap = Math.max(picoHeap, m.heapUsed); picoRss = Math.max(picoRss, m.rss);
    }
    await new Promise((r) => setTimeout(r, 100)); // dá tempo de chegarem os avisos de coleta de lixo
    const cpu = process.cpuUsage(cpu0), ord = [...meses].sort((a, b) => a - b);
    const t0 = performance.now(), texto = JSON.stringify(j), t1 = performance.now(); JSON.parse(texto); const t2 = performance.now();
    globalThis.gc?.();
    marcos[anos] = {
      tempo_total_s: um(gasto / 1000), ms_por_ano: Math.round(gasto / anos), cpu_s: um((cpu.user + cpu.system) / 1e6),
      mes_ms: { media: um(gasto / meses.length), mediana: um(ord[ord.length >> 1]), p95: um(ord[Math.floor(ord.length * 0.95)]), maximo: um(ord.at(-1)) },
      memoria_mb: { heap_medio: mb(somaHeap / meses.length), heap_pico: mb(picoHeap), heap_retido_apos_coleta: mb(process.memoryUsage().heapUsed), rss_pico: mb(picoRss) },
      coleta_de_lixo: { vezes: coletas, total_s: um(msColeta / 1000) },
      salvo_mb: Math.round(texto.length / 1e4) / 100, salvo_caracteres: texto.length, serializar_ms: um(t1 - t0), ler_ms: um(t2 - t1),
      registros: { cronica: j.estado.cronica.length, anais: j.estado.anais.length, tratados: j.estado.tratados.length, organizacoes: j.estado.orgs.length, cooldown: Object.keys(j.estado.cooldown).length },
      etapas_s: Object.fromEntries(Object.entries(tempo).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, um(v / 1000)])), chamadas: { ...chamadas },
      hash_estado: resumo(j.estado)
    };
  }
  obs.disconnect();
  return marcos;
}

if (process.argv[2] === '--filha') {
  process.stdout.write(JSON.stringify(await medir(+process.argv[3], +process.argv[4])));
} else {
  const sementes = (process.argv[2] || '1,2,3').split(',').map(Number), ate = +(process.argv[3] || 500), saida = process.argv[4];
  const r = { condicoes: { data: new Date().toISOString().slice(0, 10), node: process.version, sistema: `${process.platform} ${process.arch}`, processador: cpus()[0].model, nucleos: cpus().length, memoria_gb: Math.round(totalmem() / 2 ** 30), modo: 'automático, sem IA, sem interface', sementes, anos: ate }, sementes: {} };
  for (const s of sementes) {
    r.sementes[s] = JSON.parse(execFileSync(process.execPath, ['--expose-gc', fileURLToPath(import.meta.url), '--filha', s, ate], { maxBuffer: 1e8 }));
    for (const [a, m] of Object.entries(r.sementes[s])) console.log(`semente ${s} ano ${a}: ${m.tempo_total_s} s, mês mediana ${m.mes_ms.mediana} p95 ${m.mes_ms.p95} ms, heap pico ${m.memoria_mb.heap_pico} MB, salvo ${m.salvo_mb} MB`);
    if (saida) writeFileSync(saida, JSON.stringify(r, null, 2) + '\n');
  }
}
