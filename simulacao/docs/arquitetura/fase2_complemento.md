# Fase 2: complemento da investigação (2026-12-31)

Complementa `fase2_planejamento.md`, que fica preservado. Só investigação: nenhum commit integrado, nada publicado, nenhum arquivo do jogo, save ou banco alterado. Scripts e resultados brutos em `fase2_evidencias/`.

Ambiente: Linux, Node 22.24, 4 núcleos, governos automáticos (sem IA), cópias isoladas. "Publicada" = commit `00b37aa`. M1 = `f768ad8`, M2 = `0466d9a`, M3 = `59a9585`, cada um sendo a publicada mais os commits até ali.

## 0. Correções ao relatório original

| O relatório dizia | O que a investigação mostrou |
| --- | --- |
| O commit `2902eb9` introduz uma quebra | **A quebra é da versão publicada.** O commit só levou uma partida até ela |
| Perda de desempenho de 13 a 15% | **+9,5%** nesta medição, toda nos commits 12 e 13 |
| Commits 7 a 11 sem mudança observável | Mudam o comportamento depois de 55 a 130 anos |

## 1. A quebra

**Local:** `motores/diplomacia/organizacoes.js`, função `cindir` (linha 208 na publicada), chamada por `revisarOrg`. O erro estoura em `paises.js:59` (`relInicial`), chamada por `W.rel(s, i, o.lider)`.

**Estado registrado** (semente 4, ponto 2, turno 1.164):

```
OBS cindir sem lider {"turno":1164,"nome":"ONU","tipo":"coalizao","membros":197,
 "veto":["USA","CHN","RUS","GBR","FRA"],"lider":null,"efet":18,"regra":"veto",
 "hist":[... [960,"reforma barrada"], [1068,"reforma barrada"], [1164,"reforma barrada"]]}
QUEBRA mês 1165 Cannot read properties of undefined (reading 'sub')
  at relInicial (paises.js:59) < relBase < Object.rel < organizacoes.js (cindir)
```

**Condição:** efetividade abaixo de 42, reforma barrada, mais de 8 membros, ao menos 2 brigas na amostra, sorteio abaixo de 0,6, **e organização sem líder**.

**Causa:** a ONU nasce com `lider: null`. Em `revisarOrg`, ela sai cedo (`if (... papel(o) === 'ONU') return`) antes do trecho que elege líder, mas **depois** da chamada a `cindir`. Então a ONU pode ser cindida sem nunca ter tido líder.

**Prova de que é da publicada:** o mesmo estado, carregado no código de cada versão e avançado um mês:

```
código publicado : Cannot read properties of undefined (reading 'sub')  (cindir, linha 209)
código do ponto 2: Cannot read properties of undefined (reading 'sub')
código do ponto 3: avançou o mês
```

**Correção de `422e4fe`:** uma linha, `if (!o.lider) return; // sem comando não há de quem discordar`. Resolve a causa da quebra: a função supunha um líder. Não muda o fato de a ONU não ter líder, o que parece intencional (inferência). Na publicada, chegar a esse ponto sem líder **sempre** quebra; portanto a linha não muda nenhuma partida que não quebraria (dedução da leitura do código).

**Situações semelhantes:** os outros usos de `o.lider` em `organizacoes.js` têm proteção ou só registram o nome. Os `x.lider` de `iniciativas*.js` parecem sempre preenchidos (leitura parcial). Em execução: nenhuma quebra em 36 campanhas de 200 anos (12 sementes por marco) e em 40 da publicada. Os pontos 4, 5, 7 a 10 e 12 não tiveram campanha longa.

**Frequência na publicada:** 0 em 40 sementes de 200 anos. É rara, mas possível. O que a tela faz quando ela ocorre não foi testado.

### 1.1 Opção nova: M0 = publicada + só essa linha

Testada em cópia: suíte publicada **64/64**, persistência **45/45**, **idêntica à publicada por 200 anos** nas sementes 1 a 3, e o estado que quebrava avança.

## 2. Os três marcos

### Suíte completa sobre o commit exato

| Marco | Resultado | Falhas |
| --- | --- | --- |
| M1 | **110/112** | "20 anos, várias sementes" (EUA PIB 0,598, semente 1); "fim com sucessora, que herda a função" (ONU continuou em 0 de 3) |
| M2 | **112/113** | "20 anos" (sementes 1 e 31: 0,598 e 0,576) |
| M3 | **113/114** | "20 anos" (semente 1: 0,598) |

Sobre a segunda falha de M1: o registro histórico (`docs/guerras/etapas4.md`) mede 39 de 45 sementes com a função continuando, contra 40 antes. Isso sugere teste frágil com 3 sementes, mas **não refiz a medição**.

### Outros testes

| Teste | M1 | M2 | M3 |
| --- | --- | --- | --- |
| 12 sementes × 200 anos: sem quebra e auditoria limpa | 12/12 | 12/12 | 12/12 |
| Mesma semente duas vezes, estado final idêntico (200 anos, semente 1) | sim | sim | sim |
| Partidas publicada ↔ marco (50 anos, rodada anterior) | ok | ok | ok |
| Partida salva real, 50 anos (rodada anterior) | ok | ok | ok |
| Partida com nova organização universal aberta na publicada, +50 anos | n/a | 3 de 3 ok | 1 de 1 ok |

### Sistemas, dependências e riscos

| | M1 | M2 | M3 |
| --- | --- | --- | --- |
| Exercitado | guerra, recuperação, crescimento, demografia, limite militar, dívida | funções, sucessão, Conselho, nova organização universal | dormência e retorno, amostra completa |
| Sem efeito observado | organizações em 50 anos | nada em 50 anos | **encerramento por consulta aos membros: zero casos** em 6 sementes × 300 anos |
| Depende de | publicada | M1 (a quebra e os fins de organização) | M2 (`o.funcoes`, organização universal) |
| Arquivo ou estado novo | `recuperacao.js`, `g.coligados`, `s.onda`, `s.topoQualidade` | `o.funcoes`, `s.semUniversal`, `ONU.conselho` | `o.dormente`, `Org.atuantes` |
| Risco principal | rumo da partida muda desde o mês 1; potências crescem menos | efeitos tardios, pouco cobertos por teste | desempenho |

Em nenhum marco foram exercitados: IA (modo híbrido), telas no celular e banco real.

## 3. Os cinco commits de instituições

Método: 300 anos, sementes 1 a 4, só lendo o estado. Comparei mês a mês países, relações e guerras (comportamento) entre um commit e o anterior.

| Commit | 1º mês com comportamento diferente, sementes 1 a 4 | Diagnóstico |
| --- | --- | --- |
| 7 `cc48d5d` funções | 1554, nunca, nunca, nunca | quase só organiza dados (campo novo); efeito raro |
| 8 `1700896` função sem dono | 1317, 837, 1341, 933 | funciona; a condição demora |
| 9 `863e40c` Conselho | 1321, 892, 1575, 1028 | idem |
| 10 `94898d9` sucessora sem bônus | 666, 3478, nunca, 1542 | idem |
| 11 `0466d9a` nova universal | nunca, 897, 1401, 993 | idem |

**Conclusão:** as condições não ocorrem nos primeiros 50 anos. A primeira organização encerrada aparece entre os meses 218 e 925; o fim da ONU ou sucessora, entre 829 e 1.333. Os testes de 50 anos (600 meses) não podiam ver isso.

Acontecimentos vistos (6 sementes, 300 anos, até M2): função assumida e fracasso de negociação em 3 sementes; nova organização universal em 3.

Não encontrei indício de defeito de implementação nem de dependência bloqueando. Isso não prova que as regras produzem o resultado desejado: a correção de cada efeito só é coberta pelos testes da suíte.

## 4. Desempenho

100 anos (1.200 meses), sementes 1 a 3, 4 repetições alternando a ordem, uma execução por vez: 48 execuções.

| Versão | Tempo total (média, mín–máx das repetições) | ms/mês | p95 ms | Pior mês ms | Memória heap / RSS MB | Salvo MB |
| --- | --- | --- | --- | --- | --- | --- |
| Publicada | 38,8 s (38,4–39,1) | 32,4 | 42,5 | 58 | 134 / 242 | 3,55 |
| M1 | 39,1 s (38,6–39,6), +0,6% | 32,6 | 42,6 | 69 | 134 / 246 | 3,53 |
| M2 | 39,0 s (38,3–39,6), +0,5% | 32,5 | 42,5 | 63 | 135 / 244 | 3,54 |
| M3 | 42,5 s (41,9–42,8), **+9,5%** | 35,4 | **48,8** (+15%) | 66 | 133 / 241 | 3,51 |

Por semente e repetição, a razão M3/publicada foi de 1,04 a 1,15. Medição extra (2 repetições): M2 40,3 s, commit 12 41,0 s, M3 42,8 s, ou seja, o **commit 13 responde pela maior parte**.

**Origem** (perfil de CPU, semente 1, uma execução por versão): `paises.js` passa de 8,8 s para 11,8 s (funções `rel` e `relBase`) e `organizacoes.js` de 0,4 s para 1,1 s. M3 calcula a efetividade sobre todos os membros em vez de uma amostra, o que consulta muito mais relações. A ligação com o commit 13 é inferência apoiada nas duas medições.

As trajetórias divergem entre versões, então "mesma semente" não é a mesma carga. Os tempos absolutos variam entre sessões (ontem 29 s contra 33 s); vale a comparação dentro da mesma rodada. Nada foi medido no celular.

## 5. Estabilidade ("20 anos": PIB acima de 60% do inicial)

| Versão | Sementes que falham em 40 | Em 100 |
| --- | --- | --- |
| Publicada | 1 (31) | 2 (31, 92) |
| Ponto 1 | 2 | — |
| Pontos 2, 3, 4 | 1 | — |
| Ponto 5, M1, ponto 9, M2 | 2 (1, 31) | M1: 3 (1, 31, 74) |
| Ponto 12, M3 | 1 (1) | M3: 3 (1, 67, 74) |

Todas as falhas são o **PIB dos EUA**; a dívida nunca falhou.

| 100 sementes, EUA | Média | 5º percentil | Mínimo |
| --- | --- | --- | --- |
| Publicada | 0,889 | 0,646 | 0,565 |
| M1 | 0,877 | 0,631 | 0,576 |
| M3 | 0,874 | 0,611 | 0,588 |

Diferença pareada contra a publicada: M1 −0,011 ± 0,029; M3 −0,015 ± 0,028 (intervalo de 95%). Pioraram 52 sementes e melhoraram 47 ou 48.

**Diagnóstico**
- **Mesmo problema nas sementes 31 e 1:** nos dois casos pesa a parcela "estágio de desenvolvimento" (−2,2 a −3,0 pontos ao ano), seguida de ciclo econômico negativo, crises e peso da dívida.
- **Mecanismo:** o patamar (`s.teto`) dos EUA cai por sorteio (`desenvolvimento.js`); a renda fica acima do patamar e a economia encolhe. Na semente 31 publicada o teto está em 0,31 aos 4 anos; na semente 1 do M3, cai de 0,92 para 0,46. Na semente 2, que passa, fica acima de 1,2.
- **Preexistente:** ocorre na publicada com frequência parecida.
- **Efeito dos 13 commits:** frequência e gravidade sem diferença detectável. Há leve piora da cauda (5º percentil), dentro da incerteza.
- **Commit culpado:** nenhum identificado. A semente 1 cruza o limite no commit 5, mas a mudança de sorteios desloca quais sementes falham.
- **Desconhecido:** se os EUA perderem 40% do PIB em 20 anos é defeito ou comportamento aceitável. É decisão de projeto.

Observação separada: em M1 e M3 o PIB médio das outras potências em 20 anos é menor que na publicada (Brasil 1,36 → 1,31; Rússia 1,17 → 1,08; China 1,32 → 1,26). É mudança de comportamento a aceitar ou não.

## 6. Critérios de aprovação e rollback

### Valem para todo marco (falhar bloqueia)

| Área | Critério |
| --- | --- |
| Integridade | pasta montada confere com o manifesto novo |
| Funcional | suíte do marco + 45 de persistência; nenhuma falha além das aceitas por escrito |
| Determinismo | duas execuções de 200 anos com o mesmo estado final; referência do marco gerada |
| Campanhas | 12 sementes × 200 anos, zero quebra, auditoria limpa |
| Saves | publicada → marco → publicada, inclusive a cópia da partida real, com mais 50 anos |
| Regressão | 100 sementes × 20 anos: no máximo 3 falhas, nenhuma abaixo de 0,56 e nenhuma por dívida |
| Desempenho | total até +20% e p95 até +25% sobre a publicada, em 3 repetições alternadas (limites propostos) |
| Real | artifact de teste com a mesma pasta, banco real: abrir, avançar, salvar, reabrir |

### Específicos

| Marco | Antes de publicar |
| --- | --- |
| M0 | suíte, idêntica à publicada em 200 anos, teste real |
| M1 | refazer "função continua" com 45 sementes: não pior que a publicada em mais de 2 |
| M2 | cada efeito dos commits 8 a 11 observado em campanha de 300 anos; save com `funcoes` e `semUniversal` reaberto na publicada |
| M3 | encerramento por consulta exercitado ao menos num teste; save com organização dormente reaberto na publicada; tempo no celular |

### Bloqueia ou acompanha

**Bloqueia:** quebra, falha de persistência, save que não abre, resultado não determinístico, auditoria com violação, falha nova na suíte, limite de desempenho estourado.

**Pode ser acompanhado, com seu aceite:** falha do PIB dos EUA dentro dos limites acima; encerramento por consulta nunca observado; pendências institucionais; defeitos de interface já anotados; modo com IA sem campanha longa.

**Rollback:** publicar a pasta do manifesto anterior e conferir com `lista`. Guardar antes uma cópia da partida. Voltar para antes do M0 traz a quebra de volta.

## 7. Recomendação

1. **Publicar primeiro o M0.** Corrige uma quebra que existe no jogo no ar, sem mudar nenhuma partida que não quebraria. Exige manifesto novo, teste real e sua autorização.
2. **Validar M1 e M2 como pontos de controle, sem publicá-los.** M1 tem duas falhas de suíte e M2 uma com duas sementes.
3. **Publicar o M3 uma única vez**, depois dos critérios da seção 6, mudando o rumo da sua partida só uma vez.

Antes do item 3, você precisa decidir: aceitar a falha do PIB dos EUA como risco acompanhado, aceitar o custo de cerca de 10% e aceitar que as potências cresçam um pouco menos.

## 8. Limitações

- Nenhum teste com IA, no celular ou no banco real.
- Poucas sementes nos diagnósticos de instituições (4 a 6) e no perfil de CPU (1).
- Campanhas longas sem quebra não provam ausência de quebra.
- Partidas entre versões: abrir sem erro não prova que o significado se preserva; organizações dormentes e funções não foram reabertas na publicada em caso dirigido.
- A frequência da quebra na publicada é desconhecida além de "rara".
