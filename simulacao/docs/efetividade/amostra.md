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

## Implementado
- Clima e brigas: todos os pares, cada um uma vez; brigas continuam na escala de 0 a 24.
- Crises, apoio e ameaça: todos os membros, sem repetidos.
- Os 48 números aleatórios do sorteio antigo continuam sendo consumidos, para manter a sequência das partidas.

## Verificação
- 5 sementes de 100 anos, 14.514 revisões (maior organização: 197 membros): todos os pares contados,
  mesmo resultado com a lista invertida, nenhuma repetição na lista de membros.
- Tempo (3 sementes de 100 anos, medido duas vezes): antes 135 e 152 s; depois 149 e 154 s.
- Testes: 68 de 69. Falha o mesmo teste da versão anterior, com o mesmo valor
  ("20 anos, várias sementes": PIB dos EUA 0,598 na semente 1, limite 0,6).

## Efeitos (sementes 1 a 15, 300 anos; antes → depois)
| Medida | Antes | Depois |
|---|---|---|
| Organizações vivas no fim | 46 | 41 |
| Reformas por partida | 100 | 88 |
| Universais encerradas | 56% | 51% |
| Anos sem ONU | 12 | 26 |
| Meses com função sem responsável | 0,23 | 0,38 |
| Guerras (soma) | 82 | 82 |
| Redução das crises pelas instituições (12 sementes de 30 anos) | 20% | 24% |
| PIB mundial (vezes o inicial) | 44 | 39 |

A efetividade média por categoria mudou menos de 1 ponto. A queda nas reformas é a principal diferença
consistente entre sementes; o restante está em boa parte dentro da variação entre elas.

## Fora do escopo, ainda por posição na lista
A afinidade para entrar numa organização (15 primeiros) e o atrito ao sair (20 primeiros).
