# Fase 1 da estratégia C: linha de publicação reproduzível (2026-12-31)

Nada foi publicado, nenhum arquivo funcional do jogo mudou e nenhum dos commits pendentes foi integrado. O banco e as partidas não foram tocados.

## Referências

| O quê | Identificação |
| --- | --- |
| Artifact principal, versão descrita | `1798671844-ea09` |
| Código antes do ajuste de persistência | commit `229623f` |
| Ajuste de persistência | `git diff db38f4b 049a395 -- simulacao/tela/app.js` (commits `1581a85`, `0aefa08`, `049a395`) |
| **Referência da versão publicada** | commit `00b37aad245312cbc09902f598b707047391a91f`, filho de `229623f`, com um único arquivo alterado: `tela/app.js` |
| Branch permanente | `claude/publicado-1798671844-ea09` |
| Manifesto e ferramenta | `simulacao/publicacao/` (branch `claude/determined-feynman-5oghya`, commit `9f3a781`) |

O ajuste não é só o commit `049a395`: são os três commits de persistência, até ele.

A tag pedida como primeira opção (`publicado/1798671844-ea09`) foi **recusada pelo servidor** (HTTP 403). Usei uma branch. A identificação que não muda é o hash do commit, gravado no manifesto.

## Criado

- A branch de referência (um commit; nenhum histórico reescrito).
- `publicacao/1798671844-ea09.json`: 45 hashes SHA-256, **tirados da lista de arquivos do próprio artifact**, não da pasta montada.
- `publicacao/publicacao.mjs`: comandos `montar`, `conferir`, `lista`, `testar`. Não publica.
- `publicacao/README.md`: uso e regras para publicar.

## Procedimento

```sh
git fetch origin claude/publicado-1798671844-ea09
cd simulacao/publicacao
node publicacao.mjs montar <pasta vazia>
node publicacao.mjs conferir <pasta>
node publicacao.mjs testar <pasta>
node publicacao.mjs lista <lista de arquivos do artifact em JSON>
```

## Testado (numa cópia limpa, clonada do GitHub)

| Verificação | Resultado |
| --- | --- |
| Montar a partir do git | 45 arquivos conferem |
| Arquivos baixados do artifact contra o manifesto | conferem |
| Lista de hashes no formato do artifact (`lista`) | confere |
| Um byte alterado em `nucleo/motor.js` | recusado, aponta o arquivo |
| Arquivo a mais | recusado |
| Arquivo a menos | recusado |
| Montar em pasta não vazia | recusado |
| `testar`: suíte da época (64) e persistência (45) | **109 de 109**, cerca de 11 minutos |
| Cópia limpa depois de tudo | sem arquivos alterados |

## Comprovado

- A pasta montada a partir do commit `00b37aa` tem, byte a byte, os 45 arquivos que o artifact informa para a versão `1798671844-ea09`.
- A montagem depende só do repositório: não usa arquivo temporário nem edição manual.
- Os testes rodam sobre os mesmos bytes que estão no ar.

## Não comprovado

- Comportamento no ambiente real: os testes usam Node, com página e banco simulados. No celular só houve abertura e navegação.
- Que não haja outra versão publicada depois desta leitura.

## Limitações

- A branch pode ser movida ou apagada no GitHub; não há proteção configurada por esta etapa. O manifesto detecta a troca de conteúdo, mas não impede a perda do commit.
- `lista` precisa da lista de arquivos do artifact, que se obtém por uma sessão do Claude.
- A ferramenta não impede alguém de publicar sem usá-la.
- A suíte da época usa menos sementes. A verificação de estabilidade com 40 sementes falha nesta versão na semente 31 (PIB dos EUA 0,565), como registrado na auditoria.
- `implantacao/` continua com cópias avulsas do `app.js`; a referência agora é a branch.

## Riscos pendentes

- 13 commits de motor fora da publicação.
- `tela/app.js` do desenvolvimento não pode ser publicado sobre os motores atuais do artifact.
- Avançar e salvar sem teste no banco real na versão publicada.
- Itens abertos em `etapa1_parte1_encerramento.md`.
- Dois defeitos de interface relatados no celular (cabeçalho ao puxar além do fim; rolagem sob o menu), não corrigidos.

## Publicações futuras

Seguir `simulacao/publicacao/README.md`. Em resumo: commit em branch própria, montar, testar a pasta montada, conferir o que está no ar, pedir aprovação, publicar essa pasta e registrar um novo manifesto sem apagar o anterior.

## Manifesto (arquivos incluídos)

| Arquivo | SHA-256 |
| --- | --- |
| `dados/dados.js` | `0cd3570cd785d03fd55babf9fbb20cb9bc633128d34f9df2fa4304a1e3b7d543` |
| `dados/geo.js` | `c4114ff7c6ad599a8f9c5e11010656e49631fba6283d42ace13f504179d8ff08` |
| `dados/mapa.js` | `6cd270fb0d530ba7639e273f3d93318438324650396761897ba408f61456b435` |
| `dados/militar.js` | `17abdbd9777a9fccb60be6ad3cc13587f5424a142d72bea986af7a3c5f4ddb55` |
| `dados/mundo_dados.js` | `4c78484557a2c6aed7ba398f3c9d51b64ebcae0f477ca79d0ed9c3a3e1095aaa` |
| `estilo.css` | `23e798a9e6ced50d06df8b0e7cf607c1585279f233f925b3eac7784259efb9fb` |
| `ia/agentes.js` | `8f91ef0e66a3956167dbf08886775d11c713a9e446e81ff68f7301bd79083c87` |
| `ia/planos.js` | `af14057db619b10744ee479c240f9495e8298fdaa1ef08a37dcf09308dfd672b` |
| `index.html` | `12bad3cfddcdb47b84d2438fd4aacbd1a1736e6f97d2ed7901520c416d624d3d` |
| `motores/conflito/coercao.js` | `8647097baee05f1750a82d4062112dbf5df6fd2441fc745384df730ec22775e9` |
| `motores/conflito/espionagem.js` | `98383a6d3fa8f3df20a3d7fb5e9513602d762981ff2487adc7da35b0cc408231` |
| `motores/conflito/eventos.js` | `eb396edaa3fa8b852c78026558c65355b600bb5c95ff4ba3917a464e1c01ac38` |
| `motores/conflito/forcas.js` | `9dc3940a2b186ca1c799e95f55714c1817c24c939b31d9fdf942a64ea2c39f44` |
| `motores/conflito/guerra.js` | `0cfe8b0ddde6a875e1fdada760a8490c82153d69928509024cca38534dcb5fc3` |
| `motores/conflito/imprensa.js` | `ef5412db78b3b44de8e0d5ca522583c2c87f75a683cebedfe6d2464d1d2edd4d` |
| `motores/conflito/informacao.js` | `ae77c14d1d4e518663f668c508c6eb9ea16230ab780d4b108cf3b6248831df88` |
| `motores/conflito/invasao.js` | `03adb02db6b5548739819a3743398c32e47dd281c62ce561ec106c416894ef2a` |
| `motores/diplomacia/acordos.js` | `549413532a747ea0eab94a938efb636e5299c2077c7cd6035afed9c9838bcd1d` |
| `motores/diplomacia/confianca.js` | `89cb73bef6e1512bc377962b668e98da9f6f8d5613135bee795ebabe9121749e` |
| `motores/diplomacia/defesa.js` | `3bcd451b99dfb09c48c07ad1131340198758d44bfb00d471f020f2776de9c3d9` |
| `motores/diplomacia/fiscalizacao.js` | `086ba666677c8929d07848192a968d956d0e6b3f7b16c80e3b1be24823044e49` |
| `motores/diplomacia/instituicoes.js` | `4d0df30e10e14e5fe167d9d22bb1a18b56a237dda3abe9205b947ccd98cc61bd` |
| `motores/diplomacia/memoria.js` | `493c0a301172f5f9ff92b0bb799eb188be4dce5f619a7353a8729e67c96b2f0f` |
| `motores/diplomacia/negociacao.js` | `0263f86f86a2ccc12be4be80fdbe5b5b36ef6ec94fd3178394780e8d1f960050` |
| `motores/diplomacia/onu.js` | `3448e846a9c31c1eddb83ec374a26190e8edd0867c2efc9be61a73937858d92b` |
| `motores/diplomacia/organizacoes.js` | `e7efdc55492c0220196f58effd25468428cb414c6f6c816ab4983d54437badec` |
| `motores/diplomacia/paises.js` | `faf0053895bc6b344739c2c4d9279a0febc2dd27c261e8807ca5661b73d46407` |
| `motores/diplomacia/processos.js` | `34fda0d6b4c83c67c9b2f8d79227b4e8e7887b04b13252e7c6e81079f8749539` |
| `motores/diplomacia/reconhecimento.js` | `b29955b90ca15f656b6eeb3a3e075e4b2490ac33e0d52adae0918eac439fdee0` |
| `motores/economia/comercio.js` | `1537dfd5af70b4c0ba57c473fdc948956099b56dc5650182e5d4d5eb018697c9` |
| `motores/economia/desenvolvimento.js` | `226128ca5fa7a0a140b0b5b9cd63021d75721704fa3c545e238d1a16e3cfc36d` |
| `motores/economia/economia.js` | `ba71f59178052320752618f026fcd20c3d21b33f1a4d861cc21ebcc15ac69156` |
| `motores/economia/politica.js` | `592f638e72714f64b23f4fa2d3a81e456b28816ab4f6c7da36d2fb3c6a0a5094` |
| `motores/economia/sociedade.js` | `a15def34966e001181f3cbe7f706942abdb4c6f7efd48b74d4d7ac16dd09f486` |
| `motores/projetos/exploracao.js` | `5bcff4f88008c3e38606e32343ac1926c2cc177903e0e0be87796abc1839fcbe` |
| `motores/projetos/iniciativas.js` | `98fae2bd06fbc186ef7b3ca7357c1eb2e418659cf92f79adf73fe8d8cf11ef5f` |
| `motores/projetos/iniciativas_extras.js` | `e8b0d83e4cd4eb140245ad23f6de829fea19792f153a4a45bacb364d4222d919` |
| `motores/projetos/iniciativas_fases.js` | `d4f50f970698960d1f69795e5e75bd31953f1319b73935b53924f36d92bde2bf` |
| `motores/projetos/projetos.js` | `7b7ba9222fcaa761bfee951f90acad2ebe9a9612994643113c162ea15a538718` |
| `nucleo/ciclo.js` | `02c4e2ea9931183ecbe74a95bea0f114437fc367059f0c9490ca55bcfac47ebb` |
| `nucleo/historico.js` | `2755254c1dbfb34ab89ceac1f6ffdd0e07c1cbd91bf242155982a42be86c5e94` |
| `nucleo/jogo.js` | `cd16e93be42a86f87cbd5416f9bb17f60742e04066986fe0e91ff7eb3b59dfef` |
| `nucleo/motor.js` | `223fc757ec9be3049b4a5acc7838af5275bbfc91b0bad83423d7df87ff4e921c` |
| `tela/app.js` | `747d6a1238fa071d3b99bdee1d100b435f79e7b80879dc6f6e190538d3a6f6c9` |
| `tela/observatorio.js` | `68ff1b3530eda76d4b56296b19a1103d3904ef21959f79af9585c0277601b34f` |
