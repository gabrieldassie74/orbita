# Cinco Potências

Simulação feita a partir de `docs/plano-simulacao-geopolitica.md` (branch `claude/brave-planck-8c6sso`), publicada como artifact do Claude.

Testes: `node --test simulacao/tests/sim.test.mjs`

## Arquitetura: poucos motores, cada um com módulos

| Pasta | Módulos |
| --- | --- |
| `motores/economia/` | `economia` (contas dos cinco), `comercio`, `sociedade` (política dos outros países), `politica` (política interna dos cinco) |
| `motores/projetos/` | `projetos` (nacionais, nuclear, espacial), `iniciativas`, `exploracao` |
| `motores/diplomacia/` | `paises` (os outros países e tratados), `organizacoes`, `negociacao` (peça comum dos convites), `instituicoes` e `processos` (o que cada organização propõe, vota e executa), `defesa` (OTAN e CSTO), `fiscalizacao`, `acordos`, `confianca`, `onu` |
| `motores/conflito/` | `guerra`, `invasao`, `coercao`, `espionagem`, `eventos`, `imprensa`, `informacao` |
| `nucleo/` | `motor` (valida ações e calcula o mês), `ciclo` (ordem dos motores), `historico` (resumo e auditoria), `jogo` (avanço e modos) |
| `ia/` | `agentes` (pedidos), `planos` (plano de cada governo) |
| `dados/`, `tela/` | dados de partida; interface |

A ordem de carga é a do `index.html`; os testes leem a mesma lista.

Os módulos de um mesmo assunto compartilham um objeto (`G.Politica` é montado por `politica`, `confianca` e `guerra`). `nucleo/motor.js` e `motores/diplomacia/paises.js` continuam os maiores arquivos.

## Instituições

Cada organização tem competências próprias (`instituicoes.js`): FMI e BRICS fazem resgates com condições, Banco Mundial faz obras, OMS campanhas sanitárias, OMC julga tarifas e autoriza retaliação, OPEP muda cotas, UE e Mercosul criam fundos, ONU vota sanções (com veto), cessar-fogo e missões. Os processos (`s.procs`) duram meses, são votados pelos membros e têm efeito mensal. A fiscalização só acusa conduta que o jogo registrou. A defesa coletiva nunca põe um país em guerra: garante apoio limitado, e o apoio total é escolha do governo. Os valores dos efeitos são estimativas de jogo.

Há 64 tipos de iniciativa. As de `iniciativas_extras.js` dependem da situação (reconstruir um país atingido, mediar uma disputa real, gerir rios com vizinhos), e acordos como fornecimento e proteção de investimentos continuam valendo depois e podem ser descumpridos. Toda iniciativa passa por proposta, negociação, financiamento, execução e resultados. Falta de dinheiro paralisa e leva a procurar investidor, governo novo revê compromissos, um participante em crise atrasa o conjunto e as conclusões abrem continuações (`SEQUENCIA`). A execução anda por etapas avaliadas pelas condições reais dos participantes: cada etapa entrega uma parte do resultado, pode falhar e ser refeita, e a segunda falha encerra a iniciativa. A tela mostra o diário das etapas e o que a iniciativa mudou em quem ela beneficia. Depois de uma ruptura interna, as potências decidem se reconhecem o novo governo.

## Vitória e regiões

Vence quem dominar (50% ou mais) as cinco grandes regiões: América; Europa; África; Ásia (com Oriente Médio e Ásia Central); Oceania e Pacífico. A influência de uma grande região é a média das suas sub-regiões; sub-regiões não contam sozinhas.

Classificações: Alemanha, Áustria, Suíça e Liechtenstein na Europa Ocidental; o resto da Europa Central e a Rússia na Europa Oriental; Chipre no sul da Europa; Turquia e Irã no oeste da Ásia; Cazaquistão na Ásia Central; Egito no norte da África; Groenlândia na América, como território dependente da Dinamarca.

## Modos e quando a IA é consultada

| Modo | Como funciona |
| --- | --- |
| Claude planeja, o jogo executa (padrão) | Cada governo formula um plano (objetivo, iniciativas, postura, metas, condições). O motor executa mês a mês, sem consulta |
| Claude mês a mês | Negociação e decisão por chamadas separadas; muito mais lento |
| Automáticos | Regras simples, sem IA |

No modo de planos, um governo é consultado de novo quando começa ou termina uma guerra (sem espera); após 6 meses, por crise, mudança de governo, ato hostil, votação ou proposta não prevista; após 12, por ameaça, convite, mudança no equilíbrio de poder ou condição do plano; e na revisão periódica (24 meses por padrão). Os planos anteriores e seus resultados acompanham o novo pedido.

As consultas do mesmo mês saem em paralelo, todas da mesma situação do mundo, cada uma só com a memória do próprio governo. As respostas são aplicadas depois, em ordem fixa.

Iniciativas próprias (nome, propósito e convidados de organizações e tratados) usam os efeitos das categorias que o motor já tem; não criam mecânicas novas.

Os outros países decidem por regras; os afetados entram numa chamada conjunta, no máximo uma por ano.

## Iniciativas

Os cinco governos (por plano, decisão ou regra) e os outros países (por regra) propõem iniciativas. As internacionais passam por convite e negociação; sem adesão, quem propõe oferece pagar uma parte maior uma vez antes de desistir. A execução leva anos, custa orçamento, pode atrasar, perder participantes ou ser abandonada. Os efeitos são simplificados: moeda comum e união política não fundem moedas nem territórios.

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

- `organizacoes`: organizações com a composição real de 2025/2026 e as criadas na partida; tratados multilaterais com negociação, assinatura, ratificação, revisão e saída.
- `comercio`: comércio estimado entre todos os países, por setor, com restrições de venda e efeitos em cadeia.
- `sociedade`: partidos, parlamento, eleições e crises dos países fora do grupo dos cinco (partidos genéricos).
- `informacao`: estimativas de inteligência e acompanhamento da imprensa.
- `exploracao`: Lua, Marte, asteroides, planetas e observatórios, em etapas sem salto, sem soberania sobre corpos celestes.

Partidas longas: os últimos 100 anos ficam detalhados; antes disso ficam os marcos e um resumo por década. Refazer a partida do zero vale para os primeiros 50 anos.
Todos os valores de comércio, chances e custos espaciais são hipóteses do modelo.

## Diversidade histórica

- `motores/economia/desenvolvimento.js`: a mesma regra de crescimento para todos os países, com ciclos (arrancada, expansão, maturidade, estagnação, recuperação), patamar próprio e demografia que variam por partida.
- `motores/diplomacia/memoria.js`: rancor, cooperação e disputas entre países puxam as relações no lugar do retrato fixo de 2025; guerra exige causa concreta.
- `motores/diplomacia/organizacoes.js`: reforma, dissidência, extinção e sucessora que herda a função.

## Guerra e poder militar

- `dados/militar.js`: gasto militar, efetivo, indústria e poder de compra por país (Banco Mundial/SIPRI/IISS), com ano de referência; `null` quando a fonte não publica.
- `motores/conflito/forcas.js`: capacidade militar que segue orçamento, desgaste, efetivo, tecnologia e logística; avaliação antes do ataque (defesa coletiva, ajuda provável, sanções, custo); decisão dos países fora dos cinco.
- Cada guerra fica em `estado.registroGuerras` (até 200): causa, chance vista e realista, forças, aliados previstos e efetivos, resultado e consequências.
- Não há dados de reservas nem de capacidade por terra, ar e mar: não entraram na base.
