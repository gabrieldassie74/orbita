# NEXUS: relatório de privacidade e segurança

Base: duas auditorias independentes do código e de fluxos com a API simulada, seguidas de correções e novos testes.
Nada foi verificado em um aparelho Android nem com a API real.

## O que é guardado, e onde
No armazenamento local do app (IndexedDB): mapa, textos, notas, ligações, histórico de desfazer (200 passos,
inclui textos excluídos; há botão para apagar), chave da API, modelo, rascunho e geração em andamento.
Não há conta, servidor próprio, telemetria nem anúncios.

## O que é transmitido
Somente ao usar a IA, para api.anthropic.com, com a sua chave e após confirmação a cada geração:
o comando; os títulos do ramo selecionado (até 600) e o caminho até ele; os itens sugeridos; o arquivo anexado.
Notas e textos das fichas não vão nas gerações. A exceção é o botão “Comentário da IA” (itens de refeição): ao tocar, envia o nome, a descrição e as anotações daquele item. A retenção pela Anthropic segue as políticas dela.
Exportar ou copiar backup entrega o mapa (com notas, sem a chave) ao destino que você escolher.

## Proteções
Permissão única: INTERNET. Backup e transferência automática do Android desativados. No Android a chave é cifrada pelo Keystore;
capturas de tela e a prévia nos apps recentes são bloqueadas. Logs do Capacitor
desligados; APK de entrega sem depuração. Sem texto claro. Política de conteúdo restringe conexões à Anthropic.
Sem HTML montado a partir de texto. Importação nunca apaga. Nada da IA entra sem aprovação.

## Corrigido após as auditorias
Descrição de fichas podia ir para a IA; título gigante travava o app; restauração de backup perdia dados;
cópia do backup ficava no cache; FileProvider amplo; consentimento valia para sempre; falha de gravação
perdia a geração; transferência entre aparelhos; delimitação do prompt; validação da resposta da IA.

## Riscos que continuam
- Nada disto foi executado em um aparelho: cifragem da chave, bloqueio de tela e cópia sensível só compilaram.
- A chave é cifrada pelo Keystore, mas o próprio app (ou um aparelho com root) consegue usá-la. Prefira uma chave
  dedicada, com limite de gasto.
- O texto copiado por "Copiar backup" fica na área de transferência (marcado como sensível).
- Documentos hostis podem induzir a IA a sugerir conteúdo falso; revise a prévia.
- Uma versão publicada em github.io dividiria a origem com outros sites; lá o app recusa salvar a chave.
