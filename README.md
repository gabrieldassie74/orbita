# Órbita

Organizador pessoal (PWA) feito para celulares Android: tarefas, agenda, projetos, notas e indicadores de produtividade.
HTML, CSS e JavaScript puros, sem dependências e sem etapa de build.

## Usar

1. Publique a pasta em um servidor HTTPS estático (por exemplo, GitHub Pages; o site publicado é público,
   mas seus dados ficam só no aparelho).
2. Abra o endereço no Chrome do Android.
3. Menu do Chrome, "Adicionar à tela inicial" / "Instalar app".

Depois da primeira visita o app funciona sem internet.

## Dados

Ficam no próprio aparelho (IndexedDB). Limpar os dados do site no navegador apaga tudo: exporte um backup em Ajustes de vez em quando.

## Sincronização (opcional)

Usa um Gist do GitHub. Em cada aparelho, informe em Ajustes um token com acesso somente a Gists
e, de preferência, a mesma senha de criptografia.

- Token: no formato fine-grained, use a permissão de conta "Gists: Read and write"; no clássico, só o escopo `gist`.
- No GitHub Pages, todos os sites da mesma conta (`usuario.github.io/...`) têm a mesma origem e podem ler os dados uns dos outros,
  inclusive o token. Publique o Órbita em uma conta ou domínio sem outros sites antes de ativar a sincronização.
- Um Gist "secreto" não é privado: quem tiver o endereço consegue ler. Defina a senha para que o conteúdo seja criptografado (AES-GCM).
- Sem a senha correta não há como recuperar o backup criptografado.
- O token e a senha ficam armazenados neste aparelho e não entram no backup exportado.
- Conflitos são resolvidos item a item: vale a alteração mais recente.

## Desenvolvimento

    python3 -m http.server 8080     # abrir http://localhost:8080
    node --test tests/*.test.mjs

Ao publicar uma nova versão, aumente `VERSION` em `sw.js`.
