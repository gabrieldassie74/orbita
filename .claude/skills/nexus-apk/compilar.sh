#!/usr/bin/env bash
set -euo pipefail
# projeto: NEXUS_DIR, ou procurando a partir da pasta atual (o script pode estar instalado em qualquer lugar)
dir="${NEXUS_DIR:-}"
if [ -z "$dir" ]; then
  d="$PWD"
  while :; do
    for c in "$d" "$d/nexus"; do
      if grep -q '"appId": *"app.nexus.mapa"' "$c/capacitor.config.json" 2>/dev/null; then dir="$c"; break 2; fi
    done
    [ "$d" = / ] && break
    d="$(dirname "$d")"
  done
fi
[ -n "$dir" ] || { echo "Projeto NEXUS não encontrado. Rode dentro do repositório ou defina NEXUS_DIR." >&2; exit 1; }
[ -z "${KEYSTORE:-}" ] || KEYSTORE="$(realpath "$KEYSTORE")"
cd "$dir"
export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}" JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
tmp="$(mktemp -d)"
if [ ! -d "$ANDROID_HOME/platforms/android-37.0" ]; then
  curl -sSfL -o "$tmp/ct.zip" https://dl.google.com/android/repository/commandlinetools-linux-17093898_latest.zip
  unzip -qo "$tmp/ct.zip" -d "$tmp"
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  [ -d "$ANDROID_HOME/cmdline-tools/latest" ] || mv "$tmp/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  proxy=()
  if [ -n "${HTTPS_PROXY:-}" ]; then
    hp="${HTTPS_PROXY#*://}"; hp="${hp%/}"
    proxy=(--proxy=http "--proxy_host=${hp%:*}" "--proxy_port=${hp##*:}")
  fi
  sdk="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
  yes | "$sdk" "${proxy[@]}" --licenses >/dev/null 2>&1 || true
  "$sdk" "${proxy[@]}" platform-tools "platforms;android-37.0" "build-tools;37.0.0" >/dev/null
fi
[ -d node_modules ] || npm ci
# trava: não gera APK se algum teste falhar (inclui o de ramificações se encostando)
npm test
npm run build
# trava dos testes de toque; antes e depois é um relatório para conferir (não bloqueia)
if node -e "require('playwright')" 2>/dev/null; then
  npm run teste:toque
  npm run teste:visual || [ $? -eq 2 ]
else
  echo "AVISO: sem Playwright, os testes de tela NÃO rodaram." >&2
fi
# o Capacitor CLI exige Node 24+
PATH="/opt/node24/bin:$PATH" npx cap sync android
# espelho oficial do Maven Central no Google: evita o erro 429
cat > "$tmp/mirror.gradle" <<'G'
def mirror = 'https://maven-central.storage-download.googleapis.com/maven2/'
def fix = { repos -> repos.configureEach { r -> if (r instanceof MavenArtifactRepository && r.url.toString().startsWith('https://repo.maven.apache.org')) r.url = uri(mirror) } }
beforeSettings { s -> fix(s.pluginManagement.repositories) }
allprojects { fix(buildscript.repositories); fix(repositories) }
G
(cd android && ./gradlew --no-daemon -q -I "$tmp/mirror.gradle" assembleRelease)
apk="$PWD/android/app/build/outputs/apk/release/app-release-unsigned.apk"
if [ -z "${KEYSTORE:-}" ]; then echo "Compilado sem assinatura: $apk"; exit 0; fi
: "${PW:?defina PW com a senha da chave}"
export PW
tools="$ANDROID_HOME/build-tools/37.0.0"
out="$PWD/NEXUS.apk"
"$tools/zipalign" -f -p 4 "$apk" "$tmp/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:PW --out "$out" "$tmp/aligned.apk"
"$tools/apksigner" verify "$out"
echo "APK assinado: $out"
