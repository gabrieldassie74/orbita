# Etapa 1, parte 1: persistência na conta (encerramento, 2026-12-30)

Registro formal da intervenção. O histórico detalhado das medições está em `etapa1_banco_real.md`; o plano, em `etapa1_plano.md`.

## 1. Problema original e causa

| Problema | Causa |
| --- | --- |
| As duas cópias da conta podiam não se alternar: uma gravação sobrescrevia o conjunto que o índice apontava, e uma interrupção deixava a partida misturada | o conjunto era escolhido por `quando % 2`, ou seja, pelo relógio em milissegundos |
| Uma cópia misturada ou truncada não era detectada | sem tamanho nem soma de verificação; só `versao === 1` |
| Sem cópia de reserva utilizável | o índice guardava apenas a cópia atual |
| Uma falha de leitura ao abrir desligava a conta até reabrir | a conta só era ligada depois de uma leitura bem-sucedida |

Achado na auditoria por leitura do código e reproduzido com banco simulado (2 testes `todo` na Etapa 0). **Não há registro de que tenha corrompido uma partida real.**

## 2. O que foi alterado

Código do jogo: **somente `tela/app.js`**. Fora dele: testes (`tests/referencia/persistencia.test.mjs`, `tests/banco_real/`), cópias de implantação (`implantacao/`) e documentação. Motores, regras e formato do estado não mudaram.

| Commit | Alteração |
| --- | --- |
| `1581a85` | alternância pelo índice, releitura e conferência, recuperação da cópia anterior |
| `0aefa08` | conferência em segundo plano, antes da primeira gravação; reservas |
| `049a395` | uma repetição quando o banco está indisponível |

Mudanças de comportamento perceptíveis: avisos "Partida salva só neste aparelho." em mais situações (conta lenta ou ausente); um texto novo quando conta e aparelho falham ("Partida não salva: ..."); uma partida já avançada no aparelho deixa de ser trocada pela da conta.

## 3. Estratégia

**Formato.** Partida em partes de 60 mil caracteres, em dois conjuntos (`p0-*`, `p1-*`). O documento `indice` guarda da cópia atual: conjunto, número de partes, momento, tamanho e soma FNV-1a; e os mesmos dados da anterior, em `anterior`.

**Gravação.** (1) grava as partes no conjunto que não é o da cópia boa; (2) relê e compara o texto inteiro; (3) só então grava o índice. A gravação só conta como concluída depois do passo 3. Uma gravação por vez, em fila; pedidos feitos enquanto há uma na fila são agrupados no mais recente.

**Abertura.** A partida do aparelho carrega na hora. A fila espera a conta conectar e conferir a cópia (a atual; se não passar, a anterior). Nada é gravado na conta antes disso. Se a conferência falhar, a próxima gravação tenta de novo.

**Versões que seriam substituídas.** Se a conta tem partida mais nova e a do aparelho já foi avançada, fica a do aparelho e a da conta vai para `reserva-<momento>`. Se o aparelho não tinha partida, vale a da conta, e o que foi avançado na espera vai para `reserva-sessao-<momento>`. O campo `aguardando`, só no aparelho, marca avanços feitos antes da conferência.

**Repetição.** No máximo uma por gravação (incluindo a conferência), após 1 a 2 s, **somente** para o código `unavailable`. Erros permanentes e de integridade não são repetidos. A repetição ocorre dentro da própria fila.

## 4. Testes

### Simulados (código do repositório, banco de mentira)

| Conjunto | Resultado |
| --- | --- |
| Persistência | 45 de 45 |
| Referência da simulação até 500 anos | 15 de 15, hashes idênticos |
| Suíte antiga | 68 de 69; a falha é anterior à intervenção (PIB dos EUA 0,598 < 0,6) |
| Formato antigo, com o `app.js` de antes da correção | 2 de 2 |

### Banco real, em artifact separado (celular Android 14, pelo aplicativo)

| Execução | Código | Resultado |
| --- | --- | --- |
| Bateria completa | `1581a85` | 13 de 13 |
| Bateria completa | `0aefa08` | 10 de 10 executados; incompleta (3 não rodaram) |
| Dirigida | `0aefa08` | 3 de 4; reprovada a gravação de 6,2 milhões, por um `unavailable` |
| 6,2 milhões | `049a395` | 2 de 2; abrir 27 s, duas gravações 138 s |

A repetição **não foi exercida no banco real**: nenhum `unavailable` ocorreu depois dela.

### Versão implantada (`app.js` adaptado sobre os motores do principal)

Persistência 45/45; partida real (cópia local, banco simulado) abre, avança, salva e recupera; a versão anterior lê o que a nova grava; 7 abas sem erro no Chromium.

## 5. Compatibilidade com o formato antigo

Índice sem soma é aceito se o texto for legível. A primeira gravação nova não toca o conjunto da cópia antiga. A versão anterior do programa abre partidas gravadas pela nova. Uma partida que já estivesse misturada antes da correção pode não ter recuperação.

## 6. Integração no artifact principal

| | Versão do artifact | `tela/app.js` (SHA-256, início) | Cópia |
| --- | --- | --- | --- |
| Anterior | `1798331354-8a0d` | `3e401f041513` (commit `1700896`) | `implantacao/app_anterior_1798331354-8a0d.js` |
| Atual | `1798671844-ea09` | `747d6a1238fa` | `implantacao/app_implantado.js` |

Autorizada em 2026-12-30, só para esse arquivo. Os outros 44 arquivos e as capacidades (`db`, `sample`, `user`) ficaram iguais.

**A versão implantada não é o `tela/app.js` do repositório.** O principal tem motores anteriores; o arquivo do repositório chama `ONU.conselho`, inexistente lá, e quebraria uma aba. A implantada é o `app.js` anterior mais `git diff db38f4b 049a395 -- simulacao/tela/app.js`.

**Volta atrás:** publicar `implantacao/app_anterior_1798331354-8a0d.js` como `tela/app.js`. Isso traz de volta o defeito original de alternância.

## 7. O banco original não foi alterado

Durante a intervenção, o banco do principal foi apenas lido. Conferido depois da atualização: `indice` com `updatedAt` 2026-12-27T00:53:07Z e versão 1614, anteriores à intervenção; 65 documentos e 4.048.859 bytes, como antes. O jogo passará a gravar nele quando for usado.

## 8. Limitações e riscos não resolvidos

1. **Abertura no celular, com a versão implantada, ainda não verificada.**
2. Dois aparelhos ou abas gravando ao mesmo tempo: sem proteção.
3. Partidas grandes são lentas: a cópia inteira é lida a cada abertura e relida a cada gravação.
4. A suspensão do Android parece pausar gravações ao sair do aplicativo (indício, não confirmado).
5. Duas falhas temporárias na mesma gravação: ela falha e só a seguinte tenta de novo. Sem novas gravações, a conta fica atrasada.
6. Reservas sem interface de recuperação e nunca apagadas; partes sobrando de partidas maiores também ficam. Ocupam a cota de 100 MB.
7. Falha ao gravar no aparelho: os avisos de conta lenta ou ausente ainda dizem "salva só neste aparelho".
8. Partida local ilegível é descartada sem aviso. O plano previa guardar o texto original; **não foi feito**.
9. O aviso de falha permanece na tela mesmo que uma gravação posterior dê certo.
10. Se a cópia da conta for carregada, ajustes mudados durante a espera podem ser substituídos.
11. Não testados: falta de rede real, cota cheia, fechar o aplicativo no meio de uma gravação de propósito.
12. Repositório e principal divergem; os testes automáticos rodam o código do repositório, e a versão adaptada foi conferida à parte, uma vez.

## 9. Pendente, sem autorização

Parte 2 (separar a persistência da interface), parte 3 (gravar durante avanços longos), levar ao principal as demais mudanças do repositório.
