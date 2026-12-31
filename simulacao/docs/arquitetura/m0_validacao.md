# M0: preparação e validação isolada (2026-12-31)

M0 = versão publicada (`00b37aa`, artifact `1798671844-ea09`) + uma linha de `422e4fe`. **Não publicado no artifact principal.**

## Origem e correção

- Commit candidato: `204b5d3cbfa63ee8b984b770134e21cd553f650d`, filho direto de `00b37aa`, 1 arquivo, 1 linha. Está na história do branch `claude/determined-feynman-5oghya` por uma união que não muda arquivos (`-s ours`). A branch local `claude/publicado-m0` não foi enviada.
- Arquivo: `motores/diplomacia/organizacoes.js`, função `cindir`:

```diff
   function cindir(s, o) {
+    if (!o.lider) return; // sem comando não há de quem discordar
```

Do commit `422e4fe` ficaram de fora o relatório em `docs/` e a mudança de sementes num teste.

## Manifesto e comandos

Manifesto: `simulacao/publicacao/m0-candidata.json`. Como agora há dois manifestos, informe sempre a versão.

```sh
cd simulacao/publicacao
node publicacao.mjs montar /caminho/candidata m0-candidata      # pasta nova e vazia
node publicacao.mjs conferir /caminho/candidata m0-candidata
node publicacao.mjs testar /caminho/candidata m0-candidata      # 64 históricos + 45 de persistência
node publicacao.mjs lista lista.json m0-candidata               # lista.json = list_files do artifact
```

Scripts das demais validações em `m0_evidencias/` (os caminhos apontam para cópias temporárias).

## Resultados sobre a pasta candidata

| Validação | Resultado |
| --- | --- |
| Montagem e conferência | 45 arquivos, confere |
| Diferença para a publicada (`diff -r`) | só a linha acima; nenhum arquivo a mais ou a menos |
| Suíte histórica | **64/64** |
| Persistência | **45/45** |
| Estado que quebrava (semente 4, turno 1164) | publicada: erro `reading 'sub'`; M0: avança, auditoria 0, e mais 635 meses |
| 200 anos, semente 1, mês a mês | idêntica (`50405c1b8737b597`), auditoria 0 |
| 200 anos, semente 2 | idêntica (`2b316bc64289fd51`), auditoria 0 |
| 200 anos, semente 3 | idêntica (`b0be86aec3ae06eb`), auditoria 0 |

O estado que quebrava foi gerado pelo código dos commits `7409acd`+`2902eb9` (a publicada não chegou a ele nas sementes testadas).

## Artifact de teste

| | |
| --- | --- |
| Nome | Cinco Potências — TESTE M0 |
| Endereço | https://claude.ai/artifact/JEDN3J2A63guhbtVfzU5Mw |
| Identificador | `8b83a521-b63a-47ef-b6af-b79aac261a56` |
| Versão | `1798694366-f30a`, contrato 0.2.111, só o dono |
| Arquivos | lista do próprio artifact confere com `m0-candidata` (45) |
| Banco | próprio; cópia da partida: `indice` + 9 partes, turno 13, 535.578 caracteres |

A cópia veio de um arquivo local com a partida (formato antigo, mesma data do índice atual do principal). Do banco principal houve **só leitura**.

## Simulação no navegador (banco e conta **simulados**)

Chromium, tela 360×740, mesma pasta candidata.

| Passo | Resultado |
| --- | --- |
| Abrir a cópia | fev/2028, mês 14, "Continuar o mês"; nada gravado ao abrir |
| 7 abas | sem erro |
| Avançar 1 mês, duas vezes | turno 13 → 14 → 15, gravado com cópia anterior |
| Reabrir sem cópia no aparelho | mesmo mês |
| Estragar a cópia mais nova e reabrir | abre sem erro no mesmo mês (a anterior tem o mesmo turno, então a tela não distingue) |

Sem IA: a simulação usou governos automáticos.

**Atenção:** a partida guarda o seletor de período em **50 anos**. Tocar em "Continuar o mês" sem trocar avança 600 meses.

## Testes no artifact de teste com banco real

**Ainda não feitos.** Dependem de você abrir no celular:

1. Abrir o artifact de teste. Esperado: fev/2028, mês 14.
2. **Antes de qualquer botão**, escolher "1 mês" no seletor.
3. Abrir as sete abas pelo menu ☰.
4. Tocar em "Continuar o mês" uma vez; esperar terminar. Com "planos do Claude", usa o seu uso do Claude.
5. Tocar em "Avançar" (1 mês) e esperar um minuto, sem sair da tela.
6. Fechar o aplicativo e reabrir. Anotar mês e mensagens.
7. Avisar. Eu leio o banco de teste, estrago um caractere da cópia mais nova **só nele**, e você reabre.

## Reversão

- Hoje não há o que reverter: o principal segue em `1798671844-ea09` (conferido pela lista de arquivos).
- Se o M0 vier a ser publicado: `montar` a versão `1798671844-ea09`, publicar essa pasta sobre a versão nova e conferir com `lista`. Guardar antes uma cópia da partida. Voltar traz a quebra de volta.
- O artifact de teste pode ser apagado depois, a seu pedido.

## Problemas, limitações e riscos residuais

- Nenhum problema que exigisse mudar mais que a linha.
- A correção evita a quebra; a ONU continua sem líder, como antes.
- Partida que já tenha quebrado no meio de um mês: comportamento da tela não testado.
- A comparação idêntica cobre 3 sementes; a equivalência fora delas vem da leitura do código (sem líder, a publicada sempre quebra nesse ponto).
- Não testados: modo com IA, celular, banco real, fechar o aplicativo no meio de uma gravação.
- Os riscos já conhecidos da versão publicada continuam (PIB dos EUA em algumas sementes, dois defeitos de interface, pendências institucionais).

## Arquivos e hashes SHA-256

| Arquivo | SHA-256 | |
| --- | --- | --- |
| `dados/dados.js` | `0cd3570cd785d03fd55babf9fbb20cb9bc633128d34f9df2fa4304a1e3b7d543` | |
| `dados/geo.js` | `c4114ff7c6ad599a8f9c5e11010656e49631fba6283d42ace13f504179d8ff08` | |
| `dados/mapa.js` | `6cd270fb0d530ba7639e273f3d93318438324650396761897ba408f61456b435` | |
| `dados/militar.js` | `17abdbd9777a9fccb60be6ad3cc13587f5424a142d72bea986af7a3c5f4ddb55` | |
| `dados/mundo_dados.js` | `4c78484557a2c6aed7ba398f3c9d51b64ebcae0f477ca79d0ed9c3a3e1095aaa` | |
| `estilo.css` | `23e798a9e6ced50d06df8b0e7cf607c1585279f233f925b3eac7784259efb9fb` | |
| `ia/agentes.js` | `8f91ef0e66a3956167dbf08886775d11c713a9e446e81ff68f7301bd79083c87` | |
| `ia/planos.js` | `af14057db619b10744ee479c240f9495e8298fdaa1ef08a37dcf09308dfd672b` | |
| `index.html` | `12bad3cfddcdb47b84d2438fd4aacbd1a1736e6f97d2ed7901520c416d624d3d` | |
| `motores/conflito/coercao.js` | `8647097baee05f1750a82d4062112dbf5df6fd2441fc745384df730ec22775e9` | |
| `motores/conflito/espionagem.js` | `98383a6d3fa8f3df20a3d7fb5e9513602d762981ff2487adc7da35b0cc408231` | |
| `motores/conflito/eventos.js` | `eb396edaa3fa8b852c78026558c65355b600bb5c95ff4ba3917a464e1c01ac38` | |
| `motores/conflito/forcas.js` | `9dc3940a2b186ca1c799e95f55714c1817c24c939b31d9fdf942a64ea2c39f44` | |
| `motores/conflito/guerra.js` | `0cfe8b0ddde6a875e1fdada760a8490c82153d69928509024cca38534dcb5fc3` | |
| `motores/conflito/imprensa.js` | `ef5412db78b3b44de8e0d5ca522583c2c87f75a683cebedfe6d2464d1d2edd4d` | |
| `motores/conflito/informacao.js` | `ae77c14d1d4e518663f668c508c6eb9ea16230ab780d4b108cf3b6248831df88` | |
| `motores/conflito/invasao.js` | `03adb02db6b5548739819a3743398c32e47dd281c62ce561ec106c416894ef2a` | |
| `motores/diplomacia/acordos.js` | `549413532a747ea0eab94a938efb636e5299c2077c7cd6035afed9c9838bcd1d` | |
| `motores/diplomacia/confianca.js` | `89cb73bef6e1512bc377962b668e98da9f6f8d5613135bee795ebabe9121749e` | |
| `motores/diplomacia/defesa.js` | `3bcd451b99dfb09c48c07ad1131340198758d44bfb00d471f020f2776de9c3d9` | |
| `motores/diplomacia/fiscalizacao.js` | `086ba666677c8929d07848192a968d956d0e6b3f7b16c80e3b1be24823044e49` | |
| `motores/diplomacia/instituicoes.js` | `4d0df30e10e14e5fe167d9d22bb1a18b56a237dda3abe9205b947ccd98cc61bd` | |
| `motores/diplomacia/memoria.js` | `493c0a301172f5f9ff92b0bb799eb188be4dce5f619a7353a8729e67c96b2f0f` | |
| `motores/diplomacia/negociacao.js` | `0263f86f86a2ccc12be4be80fdbe5b5b36ef6ec94fd3178394780e8d1f960050` | |
| `motores/diplomacia/onu.js` | `3448e846a9c31c1eddb83ec374a26190e8edd0867c2efc9be61a73937858d92b` | |
| `motores/diplomacia/organizacoes.js` | `01d1ff23b397090c1dab55dfb0cc516ab1baa7be61ae0f7ae351ab12c8dc4fbd` | **alterado** |
| `motores/diplomacia/paises.js` | `faf0053895bc6b344739c2c4d9279a0febc2dd27c261e8807ca5661b73d46407` | |
| `motores/diplomacia/processos.js` | `34fda0d6b4c83c67c9b2f8d79227b4e8e7887b04b13252e7c6e81079f8749539` | |
| `motores/diplomacia/reconhecimento.js` | `b29955b90ca15f656b6eeb3a3e075e4b2490ac33e0d52adae0918eac439fdee0` | |
| `motores/economia/comercio.js` | `1537dfd5af70b4c0ba57c473fdc948956099b56dc5650182e5d4d5eb018697c9` | |
| `motores/economia/desenvolvimento.js` | `226128ca5fa7a0a140b0b5b9cd63021d75721704fa3c545e238d1a16e3cfc36d` | |
| `motores/economia/economia.js` | `ba71f59178052320752618f026fcd20c3d21b33f1a4d861cc21ebcc15ac69156` | |
| `motores/economia/politica.js` | `592f638e72714f64b23f4fa2d3a81e456b28816ab4f6c7da36d2fb3c6a0a5094` | |
| `motores/economia/sociedade.js` | `a15def34966e001181f3cbe7f706942abdb4c6f7efd48b74d4d7ac16dd09f486` | |
| `motores/projetos/exploracao.js` | `5bcff4f88008c3e38606e32343ac1926c2cc177903e0e0be87796abc1839fcbe` | |
| `motores/projetos/iniciativas.js` | `98fae2bd06fbc186ef7b3ca7357c1eb2e418659cf92f79adf73fe8d8cf11ef5f` | |
| `motores/projetos/iniciativas_extras.js` | `e8b0d83e4cd4eb140245ad23f6de829fea19792f153a4a45bacb364d4222d919` | |
| `motores/projetos/iniciativas_fases.js` | `d4f50f970698960d1f69795e5e75bd31953f1319b73935b53924f36d92bde2bf` | |
| `motores/projetos/projetos.js` | `7b7ba9222fcaa761bfee951f90acad2ebe9a9612994643113c162ea15a538718` | |
| `nucleo/ciclo.js` | `02c4e2ea9931183ecbe74a95bea0f114437fc367059f0c9490ca55bcfac47ebb` | |
| `nucleo/historico.js` | `2755254c1dbfb34ab89ceac1f6ffdd0e07c1cbd91bf242155982a42be86c5e94` | |
| `nucleo/jogo.js` | `cd16e93be42a86f87cbd5416f9bb17f60742e04066986fe0e91ff7eb3b59dfef` | |
| `nucleo/motor.js` | `223fc757ec9be3049b4a5acc7838af5275bbfc91b0bad83423d7df87ff4e921c` | |
| `tela/app.js` | `747d6a1238fa071d3b99bdee1d100b435f79e7b80879dc6f6e190538d3a6f6c9` | |
| `tela/observatorio.js` | `68ff1b3530eda76d4b56296b19a1103d3904ef21959f79af9585c0277601b34f` | |
