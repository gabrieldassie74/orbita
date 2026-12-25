# Cinco Potências

Simulação feita a partir de `docs/plano-simulacao-geopolitica.md` (branch `claude/brave-planck-8c6sso`), publicada como artifact do Claude.

Testes: `node --test simulacao/tests/sim.test.mjs`

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `dados.js` | Cinco protagonistas, cinco grandes regiões e 19 sub-regiões |
| `geo.js` | 197 países e atores e 52 territórios dependentes (world-countries, ODbL; Banco Mundial, 16/12/2026) |
| `mapa.js` | Contorno de cada país (Natural Earth) |
| `mundo_dados.js` | Dados e hipóteses dos cinco: setores, recursos, cadeias, partidos, imprensa |
| `projetos.js` | Projetos nacionais, programa nuclear (9 áreas) e espacial (13 áreas) de qualquer país |
| `nacoes.js` | Os outros países: prioridades, diplomacia, tratados, memória, economia simplificada, influência por região |
| `economia.js`, `politica.js`, `eventos.js`, `imprensa.js` | Economia detalhada, política interna e guerra, crises, imprensa e história |
| `motor.js` | Calcula cada mês e valida toda ação; único lugar que altera o mundo |
| `agentes.js`, `jogo.js` | Pedidos à IA, avanço em lote, interrupções e relatório |
| `app.js`, `observatorio.js` | Telas |

Ordem de carga: mapa, dados, mundo_dados, geo, projetos, economia, politica, eventos, imprensa, motor, nacoes, agentes, jogo, observatorio, app.

## Vitória e regiões

Vence quem dominar (50% ou mais) as cinco grandes regiões: América; Europa; África; Ásia (com Oriente Médio e Ásia Central); Oceania e Pacífico. A influência de uma grande região é a média das suas sub-regiões; sub-regiões não contam sozinhas.

Classificações: Alemanha, Áustria, Suíça e Liechtenstein na Europa Ocidental; o resto da Europa Central e a Rússia na Europa Oriental; Chipre no sul da Europa; Turquia e Irã no oeste da Ásia; Cazaquistão na Ásia Central; Egito no norte da África; Groenlândia na América, como território dependente da Dinamarca.

## Quando a IA é consultada

Um governo protagonista é consultado no começo, quando há motivo (crise, guerra, ameaça, troca de governo, proposta nova, projeto com problema, condição que ele definiu) e no relatório periódico. Os outros países decidem por regras; os afetados entram numa chamada conjunta, no máximo uma por ano. Todo o resto é calculado pelo motor.

## Não proliferação

Quem não tem a bomba está preso ao TNP e, conforme o caso, a zonas livres de armas nucleares (Tlatelolco, Pelindaba, Bangkok, Rarotonga, Semipalatinsk), a leis próprias (Brasil, Argentina, Alemanha, Japão) e à proteção de um aliado. Abandonar isso é raro, quase só sob ameaça grave. Depois vêm controle de exportações, inspeções, sanções e a oferta de um acordo de contenção (suspensão por 15 anos em troca do fim das sanções). Os gatilhos e as probabilidades são hipóteses do modelo.

## Limites conhecidos

- Coeficientes são hipóteses calibradas por simulação, não previsões.
- A guerra é abstrata e armas nucleares nunca são usadas.
- Não há estimativas erradas ou desatualizadas: os governos veem indicadores públicos exatos (o segredo vale para memórias, mensagens e operações).
- Países fora dos cinco têm economia simplificada, sem comércio bilateral, partidos ou eleições detalhadas.
- O continuar entre governos depende das prioridades e dos projetos em curso; não há legislação específica.
- Partidas antigas abrem e continuam, mas o teste de refazer não vale para elas.

## Organizações, comércio, política interna, informação e espaço

- `organizacoes.js`: organizações com a composição real de 2025/2026 e as criadas na partida; tratados multilaterais com negociação, assinatura, ratificação, revisão e saída.
- `comercio.js`: comércio estimado entre todos os países, por setor, com restrições de venda e efeitos em cadeia.
- `sociedade.js`: partidos, parlamento, eleições e crises dos países fora do grupo dos cinco (partidos genéricos).
- `informacao.js`: estimativas de inteligência e acompanhamento da imprensa.
- `exploracao.js`: Lua, Marte, asteroides, planetas e observatórios, em etapas sem salto, sem soberania sobre corpos celestes.

Partidas longas: os últimos 100 anos ficam detalhados; antes disso ficam os marcos e um resumo por década. Refazer a partida do zero vale para os primeiros 50 anos.
Todos os valores de comércio, chances e custos espaciais são hipóteses do modelo.
