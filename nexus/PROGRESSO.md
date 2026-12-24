# NEXUS: andamento

## Feito
- App, IA com prévia, importação, backup; 21 testes e fluxos no Chromium (360 px)
- Revisão final e duas auditorias, com correções (docs/PRIVACIDADE.md)
- APK release compila e é assinado; lint sem erros (na versão debug)

## Pendente (só se confirma em aparelho ou com chave real)
- Botão voltar, gestos, exportação de arquivo, cifragem da chave, bloqueio de tela
- IA com chamada real

## Regra de revisão

Revisão independente automática a cada 5 versões, contando a partir da 2.2 (próximas: 2.7, 2.12, ...).

## Regra de consentimento

Nenhuma mudança no aplicativo é aceita nem recusada sem o consentimento do dono, a menos que ele peça para agir sem isso. O que ele mesmo sugeriu não precisa de nova aprovação.

## Aprovado e implementado na 2.6

Substituir domínio 0 a 5 e status por algo mais refinado: lembrança de 0 a 100% que cai com o tempo (estilo FSRS); compreensão em etapas (reconhece, explica, relaciona, aplica); status aprendendo, firmando, consolidado, esfriando.

## Preferência de visual

Sem brilho pulsante nem luz que chame atenção e tire o foco do mapa. A decoração de fundo (estrelas) fica.

## Depois da 4.1

- Evoluir os testes: testes de toque, comparação de antes e depois, melhoria dos atuais.

## Teia V1 (1.0, versionCode 36)

Primeira versão oficial. Tudo até a 4.4 (NEXUS) conta como Beta. O versionCode continua subindo para instalar por cima.

## 1.2 (versionCode 38)

Pedida por voz (ideias da outra sessão): mapa inteiro, atalhos e painéis laterais no computador; lembrete de revisão no Android (desligado por padrão); aviso de backup; explicação na primeira abertura. A busca já existia. Botão "Reclamar" fica fora até o dono mandar o e-mail novo.

## 1.2 no computador

Instalador para Windows em `desktop/` (`npm run instalador`; precisa do `makensis`). Pedido por voz: instalável no PC, sem publicar. Não testado em Windows de verdade.

## 1.2.1 (só computador)
- "Mapa inteiro" refeito: os anéis ficavam desorganizados numa árvore grande (retorno do uso no notebook). Agora é um mapa mental com EU no meio, um item por linha, nomes em todos e botão "Ver tudo"/"Aproximar".
- Testado no Chromium a 1366x768 e 1920x1080 com árvore de exemplo; instalador não testado no Windows.

## 1.2.2 (só computador)
- Roda do mouse/touchpad agora volta para o ramo de cima (um nível por giro) e entra no ramo ao aproximar; antes só o gesto de dois dedos fazia isso.
- Barra de baixo mostra a tecla de cada botão no computador (H, Ctrl+Z, N, I, Ctrl+Y, F); Ctrl+Y passou a refazer.
- Testado no Chromium com roda simulada; não testado no Windows nem com touchpad real.

## 1.2.3 (só computador)
- Botões da barra de baixo passam a ser F1 a F6, na ordem (as letras antigas continuam valendo).
- Testado no Chromium; não testado no Windows.

## 1.3 (versionCode 39)
- A barra de baixo pode ser minimizada (▾) e reaberta (▴ Barra), no celular e no computador; a escolha fica guardada.
- F1–F6 continuam valendo com a barra minimizada.
- Regra do dono (dita em chamada, repassada por outra sessão): mudança de funcionalidade vai também para o celular.
- "Mapa inteiro" agora no celular (botão ⛶ no topo): arrastar, zoom com dois dedos, toque leva ao item. Roda do mouse e F1–F6 são só do computador.
