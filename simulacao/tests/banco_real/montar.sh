#!/bin/sh
# Monta a página de teste do salvamento no banco real:  sh montar.sh <pasta de saída>
# Publique a pasta como um artifact SEPARADO do jogo, com as capacidades db e user.
set -e
aqui=$(cd "$(dirname "$0")" && pwd); jogo="$aqui/../.."; sai="$1"; [ -n "$sai" ] || { echo "diga a pasta de saída"; exit 1; }
mkdir -p "$sai/testes"
lista=$(grep -o 'src="[^"]*"' "$jogo/index.html" | cut -d'"' -f2 | grep -v '^tela/app.js')
for f in $lista; do mkdir -p "$sai/$(dirname "$f")"; cp "$jogo/$f" "$sai/$f"; done
embrulhar() { printf 'window.%s = function (window, document, localStorage, scrollTo) {\n' "$1"; cat; printf '\n};\n'; }
embrulhar AppNovo < "$jogo/tela/app.js" > "$sai/testes/app_novo.js"
git -C "$jogo" show db38f4b:simulacao/tela/app.js | embrulhar AppAntigo > "$sai/testes/app_antigo.js"
cp "$aqui/bateria.js" "$sai/testes/"
{ cat <<'FIM'
<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Teste do salvamento (cópia)</title>
<meta name="claude:search" content="Cópia separada para testar o salvamento de um jogo no banco de dados da página. Um botão roda os testes e mostra o resultado de cada um.">
<style>body{font:16px/1.5 system-ui,sans-serif;margin:16px;background:#fff;color:#111}button{font:inherit;padding:12px 20px}pre{white-space:pre-wrap;font-size:14px}@media(prefers-color-scheme:dark){body{background:#111;color:#eee}}</style></head><body>
<h1>Teste do salvamento (cópia)</h1>
<p>Esta página é separada do jogo e não mexe na sua partida. Toque no botão, deixe a tela ligada e a página aberta até aparecer "Terminado" (pode levar mais de 10 minutos).</p>
<button id="rodar" disabled>Rodar testes</button>
<pre id="log"></pre>
FIM
for f in $lista testes/app_novo.js testes/app_antigo.js testes/bateria.js; do echo "<script src=\"$f\"></script>"; done
echo '</body></html>'; } > "$sai/index.html"
