# Etapa 1: plano técnico da persistência (nada implementado)

Regras das três partes: nenhum resultado de simulação muda (`esperado.json` intacto), nada visual, suíte antiga com os mesmos 68 de 69, artifact só depois de validado e autorizado. Um commit por parte, reversível sozinho.

Ordem: 1, 2, 3. A parte 1 é pequena e remove o risco de perda; a 2 move o código já corrigido, protegida pelos testes; a 3 usa o módulo novo.

## Parte 1. Alternância e integridade

**Arquivos:** `tela/app.js` (`salvar`, `gravarNuvem`, leitura local e da conta); `tests/referencia/persistencia.test.mjs`.

**Alterações:**
- Escolher o conjunto pelo índice já gravado (o outro), não pelo relógio.
- O índice passa a guardar, para a cópia atual e a anterior: conjunto, número de partes, momento, tamanho e soma de verificação.
- Só trocar o índice depois de todas as partes gravadas.
- Ao ler, conferir tamanho e soma; se não baterem, usar a cópia anterior.
- Índice antigo, sem soma: aceitar se o texto puder ser lido, como hoje.
- Cópia da conta ilegível não desliga mais a conta na sessão.
- Salvamento local ilegível: guardar o texto original à parte antes de sobrescrever, se couber.

**Riscos:** recusar uma partida antiga válida; a primeira gravação após a atualização sobre um índice antigo; uma cópia extra local ocupar o espaço disponível. Uma partida já misturada antes da correção pode não ter recuperação.

**Testes:** os dois `todo` passam a valer; interrupção em cada parte e no índice; soma errada; parte ausente; índice antigo; duas gravações seguidas; cópia anterior usada.

**Aceite:** em toda interrupção simulada, abrir recupera uma partida completa e idêntica a uma gravada; partidas no formato atual abrem sem mudança.

**Limite:** dois aparelhos gravando ao mesmo tempo continuam fora do escopo. Avisar o usuário quando uma cópia for recusada seria texto novo na tela; não faz parte, salvo pedido.

## Parte 2. Separar a persistência da interface

**Arquivos:** novo `persistencia/salvamento.js`; `tela/app.js`; `index.html` (uma linha de carga); `README.md`.

**Alterações:** mover empacotar, validar, gravar e carregar para o módulo, que recebe o armazenamento e o banco por parâmetro e não acessa a página. A tela mantém os mesmos momentos de chamada e as mesmas mensagens.

**Riscos:** mudar a ordem das operações na abertura (aparelho antes, conta depois); esquecer o arquivo novo ao publicar o artifact.

**Testes:** persistência sem mudar nenhuma expectativa; testes do módulo sozinho; lista de arquivos do `index.html` conferida.

**Aceite:** mesmas chaves, mesmo formato gravado, mesma quantidade de gravações; tela idêntica em capturas antes e depois.

## Parte 3. Salvar durante avanços de vários meses

**Arquivos:** `nucleo/jogo.js` (`avancarPeriodo`); `tela/app.js` (`avancar`); testes.

**Alterações:** um aviso opcional a cada 12 meses em `avancarPeriodo`, sem IA, que grava **só no aparelho**. A conta continua recebendo no fim. Ao reabrir, a partida volta no último ponto gravado; o avanço não é retomado sozinho.

**Riscos:** avanço mais lento (cada ponto custa algumas dezenas de ms neste servidor; no celular não medido); armazenamento cheio em partidas muito longas, hoje ignorado em silêncio; partida parada no meio de um período.

**Testes:** número de gravações por período; interromper no meio e reabrir; resultado idêntico com e sem os pontos; parada por fato grave; tempo medido com o medidor, em execuções alternadas.

**Aceite:** perda máxima de 12 meses simulados; estados idênticos; acréscimo de tempo medido de até 5%. Se passar disso, aumentar o intervalo.

## Decisões suas

1. Aprovar cada parte, uma por vez.
2. Na parte 3, o intervalo de 12 meses e gravar só no aparelho durante o avanço.
