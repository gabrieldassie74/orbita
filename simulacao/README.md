# Cinco Potências

Simulação feita a partir de `docs/plano-simulacao-geopolitica.md` (branch `claude/brave-planck-8c6sso`), publicada como artifact do Claude.

Testes: `node --test simulacao/tests/sim.test.mjs`

## Sistemas da grande atualização

| Arquivo | O que faz |
| --- | --- |
| `mundo_dados.js` | Demografia e economia (Banco Mundial, 16/12/2026) e hipóteses: setores, recursos, infraestrutura, cadeias produtivas, partidos, imprensa |
| `economia.js` | PIB por paridade, câmbio, juros, reservas, contas externas, cadeias de suprimento com substituição gradual, sociedade e infraestrutura |
| `politica.js` | Legislativo, partidos, eleições, grupos, confiança e histórico bilateral, guerra direta e cessar-fogo |
| `eventos.js` | Crises com causa e probabilidade dependentes do estado do mundo |
| `imprensa.js` | Publicações baseadas na crônica; observador histórico (anais, relatórios, consequências) |

Os scripts são carregados nesta ordem: mapa, dados, mundo_dados, economia, politica, eventos, imprensa, motor, agentes, jogo, app.

Limites conhecidos: coeficientes são hipóteses calibradas por simulação, não previsões; a guerra é abstrata e armas nucleares nunca são usadas; há três regiões internas por país, sem economia própria; partidas começadas antes da atualização abrem, mas o teste de refazer não vale para elas.
