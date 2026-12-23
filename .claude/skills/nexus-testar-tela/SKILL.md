---
name: nexus-testar-tela
description: Testa o NEXUS no Chromium em tela de celular (360x802, como o Oppo A60, toque), com a API da Anthropic simulada. Use para conferir uma mudança de interface, tirar captura, reproduzir um bug visual ou testar o fluxo da IA sem chave real.
---

# Testar telas do NEXUS

Depois de `npm run build` em nexus/:

    node .claude/skills/nexus-testar-tela/tela.cjs [pasta-das-capturas]   # teste rápido pronto

Para um cenário próprio, escreva um script fora do repositório:

    const { abrir } = require('/caminho/do/repo/.claude/skills/nexus-testar-tela/tela.cjs');
    const t = await abrir();                 // servidor próprio em porta livre + navegador
    await t.criar(['Matemática', 'Corpo']);  // filhos do nó central
    await t.simularIA([estrutura, detalhes]); // respostas JSON, uma por chamada
    await t.pagina.screenshot({ path });
    await t.fechar();                        // encerra só o que ele abriu; t.erros tem as falhas

Não cobre aparelho Android: botão voltar nativo, exportação de arquivo, Keystore.
