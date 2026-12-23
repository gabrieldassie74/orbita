---
name: nexus-apk
description: Compila o APK de release do NEXUS (nexus/) e, com a chave de assinatura do dono, assina e verifica. Use quando pedirem APK, versão para instalar no Android ou conferir se o código nativo compila.
---

# APK do NEXUS

    bash .claude/skills/nexus-apk/compilar.sh                    # só compila (sem assinatura, não instala)
    KEYSTORE=/caminho/nexus-assinatura.jks PW=... bash .claude/skills/nexus-apk/compilar.sh

- A primeira vez baixa o Android SDK de dl.google.com, que precisa estar liberado no ambiente.
- A chave de assinatura fica com o dono, nunca no repositório. Peça o arquivo; não gere outra,
  porque o Android recusa atualização assinada com chave diferente.
- Passe a senha só pela variável PW, sem gravá-la em arquivo do projeto.
- Rode `npm test` em nexus/ antes de entregar. Compilar não é testar em aparelho.
