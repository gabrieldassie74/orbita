# Etapa 0: referência e desempenho (2026-12-29)

O código do jogo e o artifact não foram alterados. Foram acrescentados só testes, medidor e documentação.

## Condições

Node 22.24.0, Linux x64, Intel Xeon 2,10 GHz, 4 núcleos, 16 GB. Modo automático, sem IA e sem interface. Sementes 1, 2 e 3, uma de cada vez, sem outra carga iniciada por mim. Dados completos em `desempenho.json`.

## Testes

| Conjunto | Resultado |
| --- | --- |
| Suíte antiga (`sim.test.mjs`) | 68 de 69 |
| Referência de simulação | 15 de 15 |
| Persistência | 5 de 5, mais 2 defeitos conhecidos marcados `todo` |

A referência até 500 anos foi gravada uma vez; o teste rápido confere os primeiros 50. As execuções do medidor chegaram aos mesmos estados nos quatro marcos das três sementes.

**Falha preexistente, mantida:** teste "20 anos, várias sementes: nada explode nem zera", `semente 1: USA PIB 0.598` (limite 0,6). O limite não foi alterado.

**Defeitos de salvamento reproduzidos** (com banco simulado, não no artifact):
1. Duas gravações com relógio de mesma paridade usam o mesmo conjunto.
2. Uma gravação interrompida na segunda parte deixa na conta uma mistura da partida nova com a antiga.

## Desempenho (faixa das três sementes)

| Ano | Tempo total | Por ano | Mês: mediana / p95 / máx (ms) | Heap médio / pico (MB) | Pico do processo (MB) | Salvo (MB) |
| --- | --- | --- | --- | --- | --- | --- |
| 50 | 19–21 s | 379–414 ms | 31–35 / 45–49 / 61–69 | 62–65 / 120–121 | 206–211 | 2,5 |
| 100 | 39–43 s | 391–428 ms | 33–36 / 46–51 / 61–69 | 79 / 167–175 | 287–290 | 3,5 |
| 300 | 126–132 s | 421–439 ms | 35–37 / 49–51 / 71–79 | 100–101 / 193–202 | 340–344 | 4,9 |
| 500 | 222–228 s | 443–457 ms | 37–38 / 52–54 / 74–105 | 122–123 / 258–267 | 417–436 | 6,2 |

- Memória que fica após a coleta: 25 MB aos 50 anos, 30 aos 100, 47 aos 300 e 53 aos 500.
- Coleta de lixo aos 500 anos: cerca de 4.300 a 4.400 vezes, 9 a 10 s (cerca de 4% do tempo).
- Gravar em texto aos 500 anos: 38–39 ms; ler: 29–31 ms.
- Crônica aos 500 anos: cerca de 34 a 35 mil registros.

### Tempo por etapa (semente 1, 500 anos, 225 s)

| Parte | Tempo | Parcela |
| --- | --- | --- |
| Resolver o mês (`Motor.resolverMes`) | 179 s | 79% |
| dentro dele, motores do ciclo (`Ciclo.mundo`) | 97 s | 43% |
| dentro dele, o restante (cópia do estado, ações, economia dos cinco) | 82 s | 36% |
| Fora dele (governos automáticos, segunda cópia do estado) | 46 s | 21% |
| Comércio | 36 s | 16% |
| Organizações | 23 s | 10% |
| Economia dos demais países | 14 s | 6% |
| Iniciativas | 8 s | 4% |

Comércio, organizações e as duas últimas linhas fazem parte do ciclo. Cada motor do ciclo roda uma vez por mês (6.000 chamadas).

### Variação entre execuções

A semente 1 repetida levou 22,4 s contra 19,1 s (50 anos) e 44,6 contra 40,3 s (100 anos): até 17% de diferença sem mudar nada. **Um ganho menor que isso só vale com várias repetições alternadas.**

## Limitações

- Não medidos: celular, navegador, interface, desenho das telas, tempo de resposta da IA e quantidade de alocações.
- Não medida: a frequência de chamadas entre módulos além das etapas do ciclo.
- A memória é amostrada uma vez por mês; picos dentro do mês podem escapar.
- A cópia do estado não é medida isoladamente aqui (o perfil da auditoria indicou cerca de 38%).
- A persistência foi testada com página e banco simulados; limites reais de armazenamento não foram verificados.
- O híbrido usa um plano fixo simples, que não cobre toda a variedade de respostas de uma IA.
