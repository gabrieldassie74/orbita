# Etapa 1, parte 1: testes no banco real (2026-12-29)

Artifact separado, com banco próprio. O artifact principal não foi alterado (só houve leitura do salvamento existente). Bateria: `tests/banco_real/`. Uma execução, num celular Android 14 pelo aplicativo, numa única rede.

## Resultado: 13 de 13

| Verificação | Resultado |
| --- | --- |
| Tamanho de documento | 60 mil (inclusive pior caso) e 250 mil caracteres gravam; 270 mil é recusado |
| Ler logo após gravar, 40 vezes | 0 leituras antigas, nenhuma do cache |
| Gravar e ler; alternância | conjuntos 0,1,0,1,0,1 |
| Interrupção na 1ª parte, na última e no índice | cópia preservada |
| Recuperação: caractere trocado; parte apagada | volta a anterior |
| Falha de leitura ao abrir (simulada) | nada é gravado |
| Formato antigo aberto pelo novo, e o contrário | funciona |
| 200 gravações seguidas (70 s) e 100 simultâneas (3 s) | sem recusa por ritmo |

Operações: 1.413 escritas, 1.367 leituras, 796 exclusões; um único erro (o documento grande demais, proposital).

## Tempo no celular

| Partida (caracteres) | Partes | Duas gravações seguidas | Abrir |
| --- | --- | --- | --- |
| 2,6 milhões | 43 | 59 s | 12 s |
| 3,6 milhões | 60 | 81 s | 15 s |
| 6,3 milhões | 105 | 139 s | 27 s |

Gravar e reler uma parte: mediana 0,61 s, p95 0,69 s. A gravação corre em segundo plano.

## Problema encontrado na própria correção

Ao abrir, o jogo passou a ler a cópia da conta inteira mesmo quando a do aparelho é mais nova, e a conta só é ligada depois. Um avanço feito nesse intervalo fica só no aparelho até a gravação seguinte.

## Não testado

Fechar o aplicativo no meio de uma gravação (a interrupção foi simulada), falta de rede real, dois aparelhos, cota cheia, limite de 25 mil documentos e de 100 MB, jogo com interface aberta durante a gravação.

## Partida real

Salvamento do artifact principal: íntegro, mês 13, cerca de 536 mil caracteres em 9 partes. O código novo o abriu e avançou numa cópia local.

## Ajuste posterior: conferência em segundo plano

A fila de gravações espera a conta conectar e a cópia ser conferida. Versão que seria substituída vai para `reserva-*` (sem interface para recuperar, nunca apagada). Persistência 30/30, formato antigo 2/2, referência completa 15/15 idênticos, suíte antiga 68/69 (a mesma falha anterior). No banco real (2026-12-29): 10 de 13 passaram, sem falhas; a execução não terminou (faltaram a partida de 6,2 milhões, o limite de ritmo e a limpeza). Há sinais de que a página é suspensa quando o aplicativo sai da tela, o que também pausaria uma gravação do jogo (não confirmado).

Limitações: sem nova tentativa automática se a conferência falhar (a próxima gravação tenta); falha ao gravar no aparelho continua silenciosa; dois aparelhos ao mesmo tempo sem proteção.

## Validação dirigida (2026-12-30), `tests/banco_real/dirigida.js`

3 de 4. Passaram: abrir a cópia de 6,2 milhões interrompida (31 s, sem gravar); 9 avanços em sequência (4 gravações na conta, uma por vez, em ordem; aparelho atrasado não sobrescreveu); limpeza (334 apagados, 0 sobras).

Reprovada: gravar 6,2 milhões. O banco devolveu um `unavailable` (sem suspensão do navegador nesse teste), o jogo não repete a operação e avisou que a cópia na conta falhou. Ao reabrir, a partida estava na conta (turno 1), sem aviso. Gravar duas vezes levou 155 s; abrir, 32 s. A documentação do banco recomenda repetir uma vez após `unavailable`.

## Repetição após indisponibilidade (2026-12-30)

Uma repetição por gravação, só para `unavailable`. Persistência 45/45, formato antigo 2/2, referência completa 15/15 idênticos, suíte antiga 68/69 (a mesma falha anterior). Falta o teste de 6,2 milhões no banco real.

## 6,2 milhões após a repetição (2026-12-30)

2 de 2. Abrir 27 s, duas gravações 138 s, nenhum erro do banco (a repetição não foi exercida no banco real), 5 s fora da tela, 211 documentos apagados, 0 sobras.

## Implantação no artifact principal

O principal (versão 1798331354-8a0d) usa o `tela/app.js` do commit 1700896 e motores anteriores ao repositório. **Não publicar o `app.js` do repositório:** a aba com o Conselho de Segurança chama `ONU.conselho`, que não existe lá. Publicar o `app.js` do principal com o patch `git diff db38f4b 049a395 -- simulacao/tela/app.js` (só persistência). Essa versão: persistência 45/45, salvamento real 1/1, 7 abas sem erro no Chromium.

## Implantado (2026-12-30)

Versão 1798671844-ea09 (anterior: 1798331354-8a0d). Só `tela/app.js` mudou. Cópias em `simulacao/implantacao/`. Depois: persistência 45/45, partida real (cópia) abre, avança e recupera, a versão anterior lê o que a nova grava, 7 abas sem erro. Falta a abertura no celular do usuário.
