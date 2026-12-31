# Linha de publicação

O que está no artifact é descrito por um manifesto por versão (`<versão>.json`): commit exato e SHA-256 de cada arquivo.
O `tela/app.js` e os motores do branch de desenvolvimento **não** são o que está publicado.

## Conferir o que está no ar

```sh
git fetch origin claude/publicado-1798671844-ea09
cd simulacao/publicacao
node publicacao.mjs montar /tmp/publicado      # pasta nova e vazia
node publicacao.mjs conferir /tmp/publicado
node publicacao.mjs testar /tmp/publicado      # suíte da época + persistência
node publicacao.mjs lista lista.json           # lista.json: arquivos informados pelo artifact (list_files)
```

## Antes de qualquer publicação futura

1. Partir do commit publicado (ou de outro ponto do histórico, escolhido e aprovado), nunca de arquivos soltos.
2. Fazer a mudança num commit, numa branch própria `claude/publicado-<nome>`. Não mover nem reescrever as anteriores.
3. `lista` com a lista atual do artifact: confirmar que ninguém publicou por fora.
4. Montar uma pasta desse commit e rodar os testes **nessa pasta**.
5. Pedir aprovação. Publicar os arquivos **dessa pasta**, sobre a versão conferida no passo 3.
6. Criar o manifesto `<nova versão>.json` com os hashes da lista do artifact e conferir com `conferir` e `lista`.
7. Guardar o manifesto anterior: é por ele que se volta atrás.
