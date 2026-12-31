# Testes de referência e medidor de desempenho

Registram o comportamento atual do jogo, para que uma reorganização do código não o mude sem aviso. Só leem o código.

```
node --test simulacao/tests/referencia/*.test.mjs                     # cerca de 3 min
REFERENCIA=completa node --test simulacao/tests/referencia/referencia.test.mjs   # até 500 anos, cerca de 12 min
node --expose-gc simulacao/tests/referencia/desempenho.mjs 1,2,3 500 saida.json  # cerca de 12 min
node --test simulacao/tests/sim.test.mjs                              # suíte antiga, cerca de 27 min
```

| Arquivo | Conteúdo |
| --- | --- |
| `referencia.test.mjs` | resultado por semente (automático, híbrido e IA mensal simulados), ordem dos motores, salvar/carregar, pureza, migração, refazer, referências entre entidades |
| `persistencia.test.mjs` | salvamento e carregamento executando `tela/app.js` com página, armazenamento e banco de mentira |
| `esperado.json` | valores de referência (`gerar.mjs` os regrava) |
| `desempenho.mjs` | medidor |

- Os casos `todo` são defeitos conhecidos: falham e não derrubam a suíte. Ao corrigir, tire a marca.
- Só regrave `esperado.json` quando uma mudança de comportamento tiver sido decidida e explicada.
- A referência foi gerada com Node 22 em Linux x64. Outra versão ou máquina pode dar outros valores sem que o código tenha mudado; confira primeiro nas mesmas condições.
