# Correção da amostra de membros

## Versão anterior preservada
Commit `a05acad` do branch `claude/determined-feynman-5oghya` (etiqueta local `antes-correcao-amostra`).
Para voltar: `git show a05acad:simulacao/motores/diplomacia/organizacoes.js`.

## Registrado antes de implementar
Arquivo único: `motores/diplomacia/organizacoes.js`. Duas funções:
- `relevancia`: apoio e ameaça passam a ouvir todos os membros (antes, os 40 primeiros da lista).
- `revisarOrg`: clima e brigas usam todos os pares de membros (antes, 24 pares sorteados entre os 40 primeiros);
  crises usam todos os membros (antes, os 40 primeiros).

Fora do escopo: os pesos, o desgaste, a entrega de resultados e a base 62.
