# Plano técnico: simulação de cinco potências (Brasil, EUA, China, Rússia, Alemanha)

Status: planejamento. Nada foi implementado nem testado.

## 1. Decisão principal: onde roda

Um app web instalável (PWA) no celular, em JavaScript puro, sem servidor. Os cinco governos são chamadas separadas à API do Claude, com a sua chave.

- O Agent Teams não é usado dentro da simulação. Ele serve para programar; os governos são agentes do próprio app.
- A simulação avança só com o app aberto, porque o Android pode suspender abas em segundo plano. Cada etapa é salva, e o turno continua de onde parou.
- A chave da API fica no aparelho. Use uma chave só para isto, com limite de gasto, e publique o app em uma origem sem outros sites (no GitHub Pages, todos os sites da mesma conta compartilham a origem).
- Fica em um repositório novo, separado do Órbita.

## 2. Peças

| Peça | Função |
|---|---|
| Orquestrador | Controla o calendário e a ordem das chamadas. Não decide resultados. |
| 5 agentes | Recebem o que o país sabe e propõem ações. |
| Motor de consequências | Código determinístico, sem IA: valida, calcula e atualiza o mundo. |
| Registro de eventos | Histórico imutável, com semente aleatória, que permite refazer a partida. |
| Tela do observador | Mapa, indicadores, diplomacia, crises, hegemonia e linha do tempo. |

## 3. Independência dos agentes

- Cada país tem seu próprio prompt, histórico, memória privada e estratégia (curto, médio e longo prazo).
- O pedido de cada país é montado só com: estado público, memória dele e mensagens endereçadas a ele.
- Os cinco decidem sobre a mesma fotografia do mundo, sem ver as escolhas dos outros no mesmo turno.
- Consultar um agente usa uma cópia da memória. A resposta não volta para a simulação.

Limite honesto: se os cinco usam o mesmo modelo, têm contextos independentes, mas podem raciocinar de forma parecida. Personalidade e interesses diferentes reduzem isso, sem eliminar.

## 4. O turno (1 mês simulado; o calendário mostra os dias)

1. O motor publica o estado e os acontecimentos.
2. Negociação: até 3 rodadas de mensagens privadas ou públicas.
3. Decisão: cada país envia ações em formato estruturado (`output_config.format`), tiradas de um catálogo fechado.
4. O motor valida recursos e prazos, e resolve as ações simultâneas juntas.
5. Efeitos imediatos e atrasados são aplicados (educação leva anos).
6. Cada agente atualiza sua memória.

Um acordo só existe se as duas partes aceitarem a mesma versão do texto. Ações inválidas são recusadas com o motivo.

## 5. Motor de consequências

- Estado por país: população, PIB, inflação, emprego, dívida, orçamento, energia, indústria, comércio por parceiro, tecnologia, defesa, aprovação, estabilidade e grupos de pressão.
- Política interna: governo, oposição, instituições, opinião pública e eleições ou sucessões segundo as regras de cada regime.
- Imprevistos: crises e choques sorteados com probabilidades que dependem do estado do mundo.
- Hegemonia: índice com economia, tecnologia, indústria, diplomacia, defesa e prestígio. Os pesos ficam visíveis na tela.
- Território só muda por evento validado pelo motor. Conflitos são abstratos, sem detalhe operacional.

As fórmulas são hipóteses do modelo, não previsões. Cada coeficiente fica em um arquivo, com justificativa, para ser ajustado.

## 6. Dados iniciais

| Tema | Fonte pretendida |
|---|---|
| Economia e indicadores sociais | Banco Mundial, FMI (WEO) |
| População | ONU (World Population Prospects) |
| Comércio | UN Comtrade |
| Defesa | SIPRI |
| Instituições | V-Dem |

Nem tudo de 2026 estará publicado. Cada número guarda fonte, ano e tipo (observado, estimativa ou projeção). O que faltar aparece como lacuna, não é inventado. Resultados de eleições de 2026 serão conferidos na coleta. Os governantes simulados são fictícios, para não atribuir falas a pessoas reais.

## 7. Testes

- **Vazamento:** um código secreto é plantado na memória de cada país; o teste falha se ele aparecer no pedido de outro. Roda sem gastar API.
- **Mensagens:** só o destinatário recebe as privadas.
- **Motor:** orçamento e comércio fecham; nenhum recurso é criado do nada; mesma semente e mesmas ações dão o mesmo resultado.
- **Robustez:** ações impossíveis, resposta malformada, recusa do modelo e queda de rede.
- **Comportamento:** em partidas com a API real, medir se as estratégias divergem e se mudam diante de crises.
- **Longo prazo:** 20 anos com agentes falsos, para achar economias que explodem ou zeram.

## 8. Custo estimado

Suposição por mês simulado: 280 mil tokens de entrada e 35 mil de saída no total (decisão e 3 rodadas de negociação para 5 países). Sem descontos. Preços consultados em referência de 10/12/2026.

| Modelo | Por mês simulado | Por ano simulado |
|---|---|---|
| Claude Opus 5.6 (US$ 4 / 20 por milhão) | ~US$ 1,82 | ~US$ 22 |
| Claude Sonnet 5.6 (US$ 2 / 10) | ~US$ 0,91 | ~US$ 11 |
| Claude Haiku 5.5 (US$ 0,10 / 0,50) | ~US$ 0,05 | ~US$ 0,55 |

O raciocínio do modelo conta como saída e pode aumentar bastante esses valores; o primeiro protótipo mede o gasto real. O app terá um teto de gasto e mostrará o consumo. O cache de prompt reduz a entrada repetida. A API em lote custa metade, mas demora e não combina com negociação em rodadas.

## 9. Etapas

1. Motor e testes, com agentes falsos (custo zero).
2. Dados iniciais com fontes.
3. Agentes reais, memória e teste de vazamento.
4. Diplomacia e política interna.
5. Tela do observador no celular.
6. Partidas longas e calibração.

Pronto significa: cinco governos com estratégias próprias, decisões mudando o mesmo mundo ao longo de anos e todos os testes passando.

## 10. Decisões suas

1. Qual modelo usar (ou um para decidir e outro mais barato para negociar).
2. O teto de gasto por partida.
3. Criar o repositório novo.
