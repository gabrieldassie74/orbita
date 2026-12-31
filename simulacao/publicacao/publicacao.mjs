#!/usr/bin/env node
// Monta e confere exatamente o que está publicado no artifact. Não publica nada.
//   node publicacao.mjs montar  <pasta nova> [versão]
//   node publicacao.mjs conferir <pasta>     [versão]
//   node publicacao.mjs lista   <lista.json> [versão]   (lista de arquivos devolvida pelo artifact)
//   node publicacao.mjs testar  <pasta>      [versão]
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, mkdtempSync, cpSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const AQUI = dirname(fileURLToPath(import.meta.url));
const morrer = (texto) => { console.error('ERRO: ' + texto); process.exit(1); };
const [comando, alvo, pedida] = process.argv.slice(2);
if (!['montar', 'conferir', 'lista', 'testar'].includes(comando) || !alvo) morrer('uso: node publicacao.mjs montar|conferir|lista|testar <caminho> [versão]');
const versoes = readdirSync(AQUI).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const versao = pedida || (versoes.length === 1 ? versoes[0] : morrer('há várias versões, informe uma: ' + versoes.join(', ')));
if (!versoes.includes(versao)) morrer('versão sem manifesto: ' + versao);
const m = JSON.parse(readFileSync(join(AQUI, versao + '.json'), 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const doGit = (commit, caminho) => {
  try { return execFileSync('git', ['-C', AQUI, 'show', `${commit}:${caminho}`], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch { return morrer(`não achei ${caminho} no commit ${commit}. Rode: git fetch origin ${m.branch}`); }
};
const gravar = (arquivo, dados) => { mkdirSync(dirname(arquivo), { recursive: true }); writeFileSync(arquivo, dados); };
const todos = (dir, raiz = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? todos(join(dir, e.name), raiz) : [relative(raiz, join(dir, e.name)).split(sep).join('/')]));

// compara um conjunto {caminho: hash} com o manifesto
function comparar(achados, origem) {
  const problemas = [];
  for (const [f, h] of Object.entries(m.arquivos)) {
    if (!(f in achados)) problemas.push('falta: ' + f);
    else if (achados[f] !== h) problemas.push('diferente: ' + f);
  }
  for (const f of Object.keys(achados)) if (!(f in m.arquivos)) problemas.push('sobra: ' + f);
  if (problemas.length) morrer(`${origem} não corresponde à versão ${versao}:\n  ${problemas.join('\n  ')}`);
  console.log(`CONFERE: ${origem} é a versão ${versao} (${Object.keys(m.arquivos).length} arquivos, commit ${m.commit.slice(0, 7)}).`);
}
const conferir = (dir) => comparar(Object.fromEntries(todos(dir).map((f) => [f, sha(readFileSync(join(dir, f)))])), dir);

if (comando === 'montar') {
  if (existsSync(alvo) && readdirSync(alvo).length) morrer('a pasta precisa estar vazia: ' + alvo);
  for (const f of Object.keys(m.arquivos)) gravar(join(alvo, f), doGit(m.commit, 'simulacao/' + f));
  conferir(alvo);
} else if (comando === 'conferir') conferir(alvo);
else if (comando === 'lista') {
  const lista = JSON.parse(readFileSync(alvo, 'utf8'));
  comparar(Object.fromEntries((lista.files || lista).map((x) => [x.path, x.sha256])), 'a lista do artifact');
} else {
  conferir(alvo);
  // os testes rodam numa cópia: a pasta montada continua só com o que se publica
  const copia = mkdtempSync(join(tmpdir(), 'publicacao-'));
  cpSync(resolve(alvo), copia, { recursive: true });
  gravar(join(copia, 'tests/sim.test.mjs'), doGit(m.commit, 'simulacao/tests/sim.test.mjs'));
  for (const f of ['carga.mjs', 'persistencia.test.mjs']) gravar(join(copia, 'tests/referencia', f), doGit(m.testesPersistencia, 'simulacao/tests/referencia/' + f));
  console.log('Testando em ' + copia + ' (demora vários minutos).');
  const r = spawnSync(process.execPath, ['--test', 'tests/sim.test.mjs', 'tests/referencia/persistencia.test.mjs'], { cwd: copia, stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
