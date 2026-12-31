# Cinco Potências: auditoria arquitetural e proposta

**Estado:** diagnóstico e proposta. **Nenhum código foi alterado.** Nada da estrutura proposta existe ainda.

Marcação usada: **[C]** problema comprovado (código ou medição), **[R]** risco potencial, **[O]** oportunidade.

## 0. Resumo

- **A base é saudável no essencial:** determinística, igual depois de salvar e carregar, sem erro na auditoria interna em 3 sementes de 500 anos.
- **Persistência é o ponto mais frágil:** há um defeito que pode corromper o salvamento na conta.
- **O maior custo de CPU medido é copiar o estado**, não a simulação.
- **O texto dos acontecimentos é parte da lógica:** mudar uma frase pode mudar a partida.
- **Recomendo um monólito modular por domínios**, por etapas. Não recomendo reescrever.

## 1. Inventário

Cerca de 5.300 linhas em `nucleo/`, `motores/` e `ia/`, mais dados e tela. São scripts globais (`G.Nome`), carregados na ordem do `index.html`.

| Área | Arquivos principais (linhas) | O que faz de fato |
| --- | --- | --- |
| `nucleo/motor.js` (539) | catálogo de ações, validação, execução, economia mensal, cópia do estado, sorteio, registro, vitória | concentra responsabilidades demais |
| `nucleo/ciclo.js` (29) | ordem dos motores no mês | claro |
| `nucleo/jogo.js` (239) | avanço, IA, modos, relatório, refazer | mistura orquestração e relatório |
| `nucleo/historico.js` (61) | compactação e auditoria | claro |
| `diplomacia/paises.js` (460) | relações, países, tratados, projetos, nuclear, influência, regiões | segundo maior acúmulo |
| `diplomacia/organizacoes.js` (420) | organizações e tratados multilaterais | coeso, porém grande |
| `diplomacia/` (outros) | instituições, processos, memória, ONU, acordos | pequenos e coesos |
| `conflito/` | guerra, forças, invasão, coerção, espionagem, eventos, imprensa | razoável |
| `economia/` | contas, comércio, sociedade, política, desenvolvimento | razoável |
| `projetos/` | projetos, iniciativas (3 arquivos), exploração | iniciativas montadas em partes |
| `ia/` | pedidos e planos | claro; monta textos longos |
| `tela/app.js` (427) | interface **e salvamento** | persistência no lugar errado |

**Diferenças entre o documentado e o real:**
- O `README` chama o núcleo de validador e calculador; `motor.js` também executa todas as ações e a economia.
- `G.Politica` é montado por três arquivos de três pastas, e `G.Inic` por três.
- Em `guerra.js`, `W` é `G.MundoDados`; nos outros arquivos, `W` costuma ser `G.Mundo`.

## 2. Dados e autoridade

Há **um único objeto de estado** (`jogo.estado`), modificado diretamente por quase todos os módulos.

| Dado | Quem escreve | Quem lê | Dono claro? |
| --- | --- | --- | --- |
| `paises` (os cinco) | 19+ arquivos | 32 | não |
| `nac` (demais países) | 6+ | 21 | não |
| `relacoes` e `relN` | 2 a 3 | muitos, via `rel()` | parcial: duas estruturas |
| `sancoes`, `tarifas` | motor, instituições, coerção | 8 a 10 | não |
| `condenacoes` | guerra, invasão, motor, países | 7 | não |
| `orgs` | organizações, processos, exploração | 10 | parcial |
| `rng` | só `motor.js` | | sim |
| `inic`, `procs`, `mem`, `com`, `prog` | um módulo principal | | sim |

A contagem é estática (expressões regulares) e **subestima** escritas feitas por variável intermediária.

- **[C]** O acontecimento consome sorteio: `registrar()` sorteia o dia (`motor.js`). Registrar ou não um texto muda todos os sorteios seguintes.
- **[C]** A repetição é detectada pelo texto, numa janela de 250 eventos. Essa janela também afeta a sequência de sorteios.
- **[C]** Há lógica que lê o texto por expressão regular: motivo de consulta à IA (`/assume/`), interrupção (`/militar/`), relatório (`/concluído/`), marcos do histórico.
- **[R]** Organizações identificadas pelo nome ou função em texto (`'ONU'`).
- **[R]** As memórias dos governos mudam antes de o mês ser resolvido. Um erro em `resolverMes` deixaria memória nova com estado antigo.

## 3. Dependências

- **[C]** Os 28 módulos lógicos de simulação formam **um único componente cíclico**: cada um alcança e é alcançado pelos outros.
- **Legítimo:** a simulação é interligada, e a ordem do mês está explícita em `ciclo.js`.
- **Problemático:** chamadas diretas entre domínios nos dois sentidos, uso de `G.Motor.kit` por todos (o núcleo depende dos módulos e vice-versa) e dependência da ordem de carga.
- **Consequência:** não dá para testar um motor sem carregar o jogo inteiro. Os testes fazem exatamente isso.

## 4. Duplicação e complexidade

- **[C]** `lim` é redefinida em 28 arquivos, `par` em 14 (duas escritas diferentes), `rnd` em 9, `anotar` em 7.
- **[C]** Funções longas: `resolverMes` (147 linhas), `automaticoDecisao` (87), `executar` (80), `avancar` (69).
- **[C]** 278 linhas passam de 200 colunas, o que dificulta revisão.
- **[O]** `executar` e `validar` são cadeias de `if` por tipo de ação; uma tabela por ação reuniria regra e efeito.

## 5. Desempenho (medido)

Node 22, servidor de 4 núcleos, modo automático (sem IA). **Não foi medido no celular**, que tende a ser mais lento.

### 5.1. Campanhas (sementes 1, 2 e 3, rodando ao mesmo tempo)

| Ano | Tempo acumulado | Mês: mediana / p95 | Pico de memória | Estado salvo |
| --- | --- | --- | --- | --- |
| 50 | 21–22 s | 33–36 / 51–56 ms | 65–85 MB | 2,2 MB |
| 100 | 43–44 s | 36 / 54 ms | 82–126 MB | 3,5 MB |
| 300 | 137–139 s | 38–39 / 56–57 ms | 145–166 MB | 4,9 MB |
| 500 | 236–242 s | 41–42 / 60–61 ms | 184–203 MB | 6,2 MB |

O tempo por mês cresce pouco (cerca de 25% em 500 anos).

### 5.2. Onde a CPU é gasta (perfil de 100 anos, semente 1)

| Parte | Tempo próprio | Observação |
| --- | --- | --- |
| Copiar o estado em `resolverMes` (`copia`) | 24,6% | ida e volta por JSON todo mês |
| Copiar o estado em `visao` (`jogo.js`) | 13,8% | segunda cópia, quando há propostas |
| Coleta de lixo | 10,0% | em boa parte ligada às cópias (inferência) |
| `rel` e `relBase` | 12,4% | montam uma chave de texto a cada consulta |
| Comércio (`calcular`, `afinidade`) | cerca de 11% | percorre e ordena os 196 parceiros |

- **[C]** Cerca de 38% do tempo é copiar o estado.
- **[O]** Cópia seletiva do que muda, chaves de relação pré-calculadas e reuso da fotografia. **O ganho ainda não foi medido.**

### 5.3. Complexidade

| Ponto | Ordem | Frequência |
| --- | --- | --- |
| Comércio por país | países × países, com ordenação | 1/12 dos países por mês, mais os cinco quando algo muda |
| Influência estrutural | atores × sub-regiões × membros | anual |
| Organizações (pares de membros) | membros² | anual por organização |
| Foto anual | países × organizações | anual |

O número de países é fixo; o que cresce com o tempo são históricos e registros.

### 5.4. Modo com IA

Cada pedido de plano tem de 30 mil a 36 mil caracteres. O tempo das respostas não foi medido aqui; ele deve dominar o do motor.

## 6. Longa duração

### 6.1. Tempo e determinismo

- Ordem fixa em `ciclo.js`; revisões escalonadas por `turno % 12` e `turno % 3`.
- Mesma semente no mesmo processo: **idêntico** (240 meses).
- Salvar no mês 120, recarregar e seguir 240 meses: **idêntico, mês a mês**.
- `resolverMes` não altera o estado anterior (60 meses). Migrar duas vezes não muda nada.
- **[R]** Um único gerador para tudo: acrescentar um sorteio em qualquer módulo muda a partida inteira.
- **[R]** Igualdade entre navegadores diferentes não foi verificada.
- **[C]** "Refazer" só vale para os primeiros 50 anos.

### 6.2. Salvamento, carregamento e recuperação

- **[C] A alternância de cópias na conta não alterna.** `versao = p.quando % 2`, e `quando` é o relógio em milissegundos. Duas gravações seguidas podem cair no mesmo conjunto e sobrescrever o que o índice aponta. Uma interrupção no meio deixa a partida misturada.
- **[C]** Sem IA, um avanço de vários meses só é salvo no fim. Fechar o app no meio perde o avanço.
- **[C]** Se a leitura da conta falhar, o salvamento na conta fica desligado naquela sessão.
- **[C]** Não há soma de verificação nem validação do estado carregado, só `versao === 1`.
- **[R]** O salvamento local passa de 5 milhões de caracteres por volta do ano 330. É um limite comum de `localStorage`, e o erro é ignorado em silêncio. O limite dentro do artifact não foi verificado.
- **[R]** Um salvamento local corrompido é descartado sem aviso e pode ser sobrescrito.
- **[R]** Aos 500 anos, cada gravação na conta são cerca de 104 escritas em sequência.
- **[C]** Migração por preenchimento de campos ausentes, sem versões numeradas.

### 6.3. Integridade e estados residuais

`auditar()` a cada 10 anos, sementes 1 a 3, 500 anos: **0 erros**. Verificações extras (semente 2, 300 anos) não acharam referências quebradas em organizações, processos ou guerras.

- **[C]** Esperas vencidas (`cooldown`) e tréguas vencidas nunca são removidas. O impacto é pequeno.
- Tratados encerrados ficam 60 meses, de propósito.
- **[C]** A crônica cresce sem parar: cerca de 28 mil registros aos 300 anos; 3,0 MB aos 500, quase metade do estado. Os anais vêm em seguida (1,9 MB).
- **[O]** `auditar()` só roda onde é chamada nos testes; poderia rodar após carregar.

## 7. Áreas saudáveis, que não precisam de reestruturação

- Gerador aleatório guardado no estado.
- Ordem mensal em um só arquivo.
- Separação entre memórias dos governos, com teste de vazamento.
- Módulos pequenos de `diplomacia/` e `conflito/`.
- `resolverMes` sem efeito sobre o estado anterior.
- Suíte com 69 testes.

## 8. Arquitetura proposta

### 8.1. Alternativas

| Alternativa | A favor | Contra | Migração |
| --- | --- | --- | --- |
| Manter como está | sem risco | problemas continuam | nenhuma |
| **Monólito modular por domínios** | contratos claros, mesma linguagem, sem custo de comunicação | exige disciplina | média, em etapas |
| Componentes e dados (tipo ECS) | laços rápidos | reescreve quase tudo | muito alta |
| Serviços ou workers por domínio | isolamento | copiar estado entre eles é caro, e já é o maior custo | alta |
| Híbrido: modular, com o motor num worker | tela não trava | mexe na integração com a tela; suporte no artifact não verificado | média, depois |

**Recomendo o monólito modular.** O híbrido fica como possibilidade posterior. Nenhum ganho de desempenho está comprovado.

### 8.2. Fronteiras propostas

| Camada | Responsabilidade | Pode depender de |
| --- | --- | --- |
| `base` | utilitários, chaves, sorteio | nada |
| `estado` | criação, migração, cópia, validação | base |
| `dominios` (economia, diplomacia, conflito, projetos) | cada um dono dos seus dados | base, estado, consultas de outros domínios |
| `nucleo` | ciclo, ações, registro de eventos | domínios |
| `aplicacao` | avanço, IA, relatório | núcleo |
| `persistencia` | salvar, carregar, verificar | estado |
| `tela` | apresentação | aplicação e consultas |

**Contratos principais:**
- Cada domínio expõe **consultas** e **pedidos de mudança**; só o dono escreve nos seus dados.
- Dados compartilhados ganham dono: sanções e condenações (diplomacia), relações (diplomacia), indicadores dos países (economia).
- Cada evento passa a ter **tipo e campos**, além do texto. A lógica lê os campos.
- Toda ação declara validação e efeito no mesmo lugar.
- Proibido: domínio chamar a tela; lógica ler texto; escrever em dado de outro dono.

Evitar um barramento de eventos genérico ou um gerenciador central: custo e indireção sem necessidade demonstrada.

## 9. Testes e referência

**Situação atual:** 69 testes; 68 passam. O teste 8 falha (PIB dos EUA 0,598 contra 0,60, semente 1). É falha anterior a esta etapa. A medição é do mesmo código, que desde então só recebeu documentos.

**Referência para a migração** (início do SHA-256 do estado, modo automático, Node 22):

| Semente | 50 anos | 100 anos | 300 anos | 500 anos |
| --- | --- | --- | --- | --- |
| 1 | `19fa6f5f02a08645` | `ab3a8fad0ac9b662` | `5ac67246663b57b7` | `a49c903288cffa8f` |
| 2 | `7524838203b791c9` | `0d9eef272f2360ca` | `833a9dc16bbff8e0` | `b4a3c5687af1ee07` |
| 3 | `fb1818f1c2598001` | `aa005942d2cb6f19` | `832113c3aa236752` | `1a78f8ae7e9d0ca9` |

Ainda faltam testes de caracterização para: modos com IA simulada em partidas longas, persistência (hoje sem nenhum, por estar na tela) e partidas antigas.

## 10. Plano de migração

Uma etapa por vez, cada uma reversível. **Aceite comum:** hashes iguais, mesmos resultados de teste, `auditar` sem erro, tempo medido antes e depois.

| Etapa | O que faz | Risco | Observação |
| --- | --- | --- | --- |
| 0 | Transformar a referência em testes e criar um medidor de desempenho | nenhum no jogo | só acrescenta testes |
| 1 | Tirar a persistência de `tela/app.js`; corrigir alternância, verificação e salvamento durante o avanço | médio | **precisa da sua autorização** para mexer em `tela/` |
| 2 | Cópia do estado e chaves de relação mais baratas | médio | hashes iguais obrigatórios |
| 3 | Utilitários únicos em `base` | baixo | mudança mecânica |
| 4 | Eventos com tipo e campos; lógica deixa de ler texto | alto | manter a ordem dos sorteios |
| 5 | Dividir `motor.js` (ações, economia, registro) | médio | sem mudar ordem de execução |
| 6 | Dividir `paises.js` | médio | idem |
| 7 | Donos dos dados e contratos por domínio | alto | domínio a domínio |
| 8 | Avaliar worker e tamanho do histórico | a avaliar | decisão separada |

Reduzir o histórico mudaria o que a partida lembra. Isso é mudança funcional e fica fora desta reestruturação, salvo decisão sua.

**Fora do escopo** (já registrado): as nove pendências institucionais (`../institucional/pendencias.md`) e a guerra sem Conselho de Segurança (`../pendencias.md`).

## 11. Limitações desta auditoria

- Inventário por módulo; não revisei função por função. `tela/` só onde toca o salvamento e o avanço.
- Grafo e escritores obtidos por análise de texto, não por um analisador de código.
- Não medidos: celular ou navegador, número de alocações, frequência de coleta de lixo, cobertura de testes, grau de duplicação além dos casos citados, tempo com IA real.
- Os tempos por campanha foram medidos com três execuções simultâneas.
- O defeito de salvamento foi identificado pela leitura do código; não o reproduzi no artifact.
- Recuperação após interrupção real não foi testada no artifact.
