# Fase 2: avaliação dos 13 commits pendentes e plano de integração (2026-12-31)

Só análise. Nenhum commit integrado, nada publicado, artifact, banco e branch de referência intocados.

Base: commit `00b37aa` (branch `claude/publicado-1798671844-ea09`, artifact `1798671844-ea09`, 45 hashes).

## Resumo

1. Os 13 commits **aplicam sem conflito, na ordem do histórico**, sobre a base, e o resultado é igual ao código de jogo atual do repositório.
2. **Cada um dos 13 pontos da sequência carrega, roda 50 anos e passa nos testes rápidos.**
3. **Não se deve parar em `2902eb9`:** ali reproduzi uma quebra (semente 4, mês 1.165) que `422e4fe` corrige.
4. Proponho **três marcos cumulativos**: `f768ad8`, `0466d9a` e `59a9585`.
5. **Ainda não há informação suficiente para recomendar publicar nenhum marco.** Faltam as validações da seção 9.

## 1. Como foi medido

Cópias isoladas (clone local, uma árvore por cenário), Node 22.24, Linux, 4 núcleos, governos automáticos.

| Experimento | O que fez |
| --- | --- |
| Acumulado | base + commits 1..N, para N de 1 a 13 |
| Sozinho | base + um commit |
| Sem um | base + todos menos um |
| Simulação | sementes 1 a 3, 50 anos; comparação mês a mês com o ponto anterior |
| Partidas | salva num lado após 50 anos e continua 50 no outro, nos dois sentidos |
| Partida salva real | cópia local, avançada 50 anos em cada ponto, sem IA |
| Testes rápidos | 58 testes da suíte publicada em cada ponto (excluídos os longos) |
| Testes do próprio commit | os testes novos existentes no commit, no ponto exato |

Os scripts e as árvores são temporários. Não são campanhas longas nem substituem a suíte completa.

## 2. Inventário e validação

"Suíte completa registrada" vem dos relatórios em `docs/`. Que ela tenha rodado exatamente sobre os bytes do commit é **inferência**: o registro não guarda o hash testado.

| # | Commit | O que faz / objetivo | Arquivos de jogo | Suíte completa registrada | 1ª diferença em relação ao anterior | Testes próprios (hoje, exato) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `7409acd` | ajuda ao agredido, parceiros, contenção | `recuperacao.js` (novo), `forcas`, `guerra`, `ciclo`, `index` | não encontrada | mês 8 | 3/3 |
| 2 | `2902eb9` | crescimento por qualidade, demografia longa, pressão política na guerra | `desenvolvimento`, `forcas`, `guerra`, `memoria`, `paises` | 65/66 numa variante da rodada; commit exato incerto | mês 1 | 3/3 |
| 3 | `422e4fe` | corrige quebra em organização sem líder | `organizacoes` | não encontrada | nenhuma em 50 anos | 3/3 |
| 4 | `ea3d663` | qualidade limita o alcance sem destruir renda | `desenvolvimento`, `paises` | 66/66 ("G2") | mês 1 | 3/3 |
| 5 | `495d8df` | remove o piso de 20 mil militares | `forcas` | não encontrada ("H1") | mês 7 | 3/3 |
| 6 | `f768ad8` | usa a dívida de cada país no risco | `forcas` | **65/67** ("H2"): estabilidade e sucessão de organizações | meses 9 a 51 | 4/4 |
| 7 | `cc48d5d` | funções como atributo da organização | `instituicoes`, `organizacoes` | não encontrada | nenhuma em 50 anos | 4/4 |
| 8 | `1700896` | função sem dono pode ser assumida | `instituicoes`, `organizacoes` | não encontrada | nenhuma em 50 anos | 4/4 |
| 9 | `863e40c` | Conselho como órgão da organização universal | `onu`, `motor`, `agentes`, `app` | não encontrada | nenhuma em 50 anos | 5/5 |
| 10 | `94898d9` | sucessora sem bônus extra | `organizacoes` | não encontrada | nenhuma em 50 anos | 5/5 |
| 11 | `0466d9a` | pode surgir nova organização universal | `organizacoes` | 67/68 (estabilidade) | nenhuma em 50 anos | 5/5 |
| 12 | `de6e150` | relevância, dormência e consulta aos membros | `organizacoes`, `paises`, `comercio`, `observatorio` | 68/69 (estabilidade) | mês 1 | 6/6 |
| 13 | `59a9585` | amostra com todos os membros | `organizacoes` | 68/69 (PIB dos EUA 0,598, semente 1) | meses 1 a 2 | 6/6 |

**Medições de comportamento** existem em `docs/guerras/` (rodadas 1 a 6) e `docs/efetividade/amostra.md`. Várias foram feitas em variantes ou cópias, com o commit marcado "em medição". Não há registro de aprovação do resultado para publicação, exceto que você autorizou `59a9585` no código principal.

**Referência determinística:** `esperado.json` descreve o repositório atual, não os pontos intermediários.

## 3. Dependências

### Entre commits (fato: aplicação de patches)

| Commit | Aplica sozinho na base? | Dá para retirar da sequência? |
| --- | --- | --- |
| `7409acd` | sim | não (`2902eb9` conflita) |
| `2902eb9` | não | não (`ea3d663` conflita) |
| `422e4fe` | sim | sim |
| `ea3d663` | não | sim |
| `495d8df` | não | sim |
| `f768ad8` | sim | sim |
| `cc48d5d` | sim | sim |
| `1700896` | sim | não (`0466d9a` conflita) |
| `863e40c` | sim | sim |
| `94898d9` | sim | não (`0466d9a` conflita) |
| `0466d9a` | não | não (`de6e150` conflita) |
| `de6e150` | não | não (`59a9585` conflita) |
| `59a9585` | não | sim |

Aplicar sem conflito não prova que faz sentido sozinho.

### Entre módulos

| Contrato | Quem cria | Quem usa |
| --- | --- | --- |
| `Recuperacao.passo`, `.parceiros` | 1 | `ciclo.js`, `forcas.js` |
| `Forcas.durao`, `.pressao` | 2 | `guerra.js`, `memoria.js` |
| `ONU.conselho` | 9 | `motor.js`, `agentes.js`, `app.js` |
| `Org.atuantes` | 12 | `paises.js`, `comercio.js` |
| `o.funcoes` | 7 | 8, 10, 11, 12 |
| `o.dormente` | 12 | `observatorio.js`, `organizacoes.js` |
| `g.coligados`, `s.onda`, `s.topoQualidade`, `s.semUniversal` | 1, 2, 4, 11 | estado salvo |

Os campos do estado são dependências silenciosas: sem o código que os lê, não há erro, só ausência de efeito.

### Efeitos cruzados

- O commit 2 quebra um sistema que não altera: a mudança de economia e guerra leva a `organizacoes.js` a uma situação sem líder (semente 4, mês 1.165: `Cannot read properties of undefined (reading 'sub')`). Com o commit 3, a mesma semente roda 150 anos. É a prova de que os grupos "guerra" e "instituições" interagem.
- Os commits 7 a 11 não mudaram nada em 50 anos nas três sementes. **Os testes curtos não os validam.**

## 4. Riscos

| Risco | Evidência | Situação |
| --- | --- | --- |
| Quebra em campanha longa | reproduzida no ponto 2 | corrigida no ponto 3 |
| Outras quebras longas nos pontos 3 a 13 | não procuradas | desconhecido |
| Rumo da partida muda | a partir do ponto 1 (mês 8) e do 2 (mês 1) | certo |
| Aleatoriedade | o commit 2 acrescenta sorteios (demografia); o 13 mantém os 48 antigos | pela leitura do código |
| Desempenho | 100 anos: 29 s na base, 33 s no final, duas repetições: **+13 a 15%** | medido aqui, não no celular |
| Tamanho do salvamento | praticamente igual aos 50 e 100 anos | medido |
| Partidas entre versões | ida e volta sem erro em todos os pontos | não prova que o significado se preserva |
| Partida salva real | avançou 50 anos em todos os pontos, auditoria limpa | sem IA; a partida usa o modo híbrido |
| Teste de estabilidade | falha na publicada (semente 31, 0,565) e no final (semente 1, 0,598) | aberto nos dois |
| Carga | `recuperacao.js` precisa entrar no `index.html` antes de `guerra.js` | coberto pelo commit 1 |

## 5. Alternativas

| Alternativa | Vantagens | Desvantagens e riscos | Custo |
| --- | --- | --- | --- |
| A. Os 13 de uma vez | uma validação, uma publicação; é o código já mais testado | se algo falhar, não se sabe qual parte; volta tudo | menor |
| B. Marcos cumulativos na ordem do histórico | cada ponto já existiu e carrega; isola guerra/economia de instituições; volta por marco | três validações; o rumo da partida muda até três vezes | médio |
| C. Reordenar (instituições antes) | poderia adiantar 7 a 10 | cria combinações nunca testadas; 11 a 13 não aplicam sozinhos | alto |
| D. Deixar parte fora | publica antes o que tem mais evidência | 6 dos 13 não saem sem reescrever outros; retirar exige código novo | médio a alto |

## 6. Recomendação: B

Validar em três marcos, sempre cumulativos:

| Marco | Commits | Conteúdo | Por que o corte ali |
| --- | --- | --- | --- |
| M1 = `f768ad8` | 1 a 6 | guerra, recuperação, economia | inclui a correção da quebra (3) e a da economia (4); parar antes publicaria comportamento já corrigido depois |
| M2 = `0466d9a` | 7 a 11 | instituições | grupo de um só tema |
| M3 = `59a9585` | 12 e 13 | ciclo de vida e amostra | o 13 corrige o cálculo que o 12 usa |

**Pontos proibidos como publicação:** 2 (quebra), 1 e 3 (economia intermediária). O ponto 12 não é recomendado sem o 13.

Publicar em cada marco é opcional. Se você preferir mudar o rumo da partida uma vez só, valide os três marcos e publique M3; os marcos servem então para localizar falhas.

`app.js`: até M1, o publicado sem mudança; a partir do commit 9, o publicado mais uma linha (igual ao do repositório hoje).

## 7. Testes obrigatórios (recomendados, ainda não feitos)

**Em todo marco, na pasta montada:**
1. Suíte completa do commit do marco, mais os 45 de persistência.
2. Referência determinística nova para o marco, gerada duas vezes com o mesmo resultado.
3. Campanhas: ao menos 12 sementes de 200 anos sem quebra e com auditoria limpa.
4. Partidas: publicada → marco → publicada, inclusive a cópia da partida real.
5. Desempenho alternado, no mesmo ambiente.
6. Manifesto novo e conferência (`publicacao.mjs`).
7. Antes de publicar: artifact de teste separado, com essa mesma pasta, no banco real: abrir, avançar, salvar, reabrir.

**Específicos:**
- **M1:** guerras, crises e PIB em 5 e 15 sementes de 300 anos, comparados à base; o que piorou, por commit.
- **M2:** 300 anos, pois não há efeito em 50: organizações sem função, sucessões, nova organização universal; salvamentos com organização refundada abertos pela versão anterior.
- **M3:** dormência e encerramentos em 300 anos; tempo com 197 membros.

## 8. Critérios de aprovação e de volta

**Aprovar um marco:** nenhuma falha nova na suíte; a falha conhecida de estabilidade não pode ter mais sementes nem valor pior, e precisa do seu aceite (ou de correção antes); zero quebras; auditoria limpa; partidas abrem nos dois sentidos; desempenho até 20% acima da base (limite proposto, a confirmar); manifesto confere; teste no banco real aprovado; sua aprovação.

**Voltar:** quebra, erro ao abrir ou salvar, ou partida incoerente. Publicar a pasta do manifesto anterior sobre a versão atual e conferir com `lista`. Guardar antes uma cópia da partida: voltar o código não desfaz o que ela avançou.

## 9. O que falta para recomendar uma publicação

1. Suíte completa sobre o commit exato de M1 e M2. O último registro de M1 tem duas falhas.
2. Campanhas longas nos pontos 3 a 13.
3. Qualquer evidência atual de efeito dos commits 7 a 11 (os relatórios existem, mas não foram refeitos).
4. Decisão sua sobre o teste de estabilidade.
5. Comportamento com IA (modo híbrido) em campanhas, por marco.
6. Avançar e salvar no banco real, nunca testado nem na versão publicada.

## 10. Fatos, inferências, hipóteses, desconhecido

- **Fatos (medidos hoje):** aplicação dos patches, igualdade do acumulado com o repositório, carga e simulação de 50 anos, testes rápidos e próprios, quebra no ponto 2, partidas entre versões, desempenho.
- **Inferências:** correspondência entre os números de suíte dos relatórios e os commits; aleatoriedade pela leitura do código.
- **Hipóteses:** os marcos separam bem a origem de uma falha; o celular terá aumento de tempo parecido.
- **Desconhecido:** tudo da seção 9.

## 11. Pendências que continuam

As nove institucionais (`docs/institucional/pendencias.md`), os riscos de persistência (`etapa1_parte1_encerramento.md`), as partes 2 e 3 da Etapa 1, os dois defeitos de interface do celular e a falta de proteção da branch de referência.
