# NEXUS: identidade visual

**2.4, "constelação"** (substitui o que abaixo disser o contrário): fundo `#080a14` com estrelas em paralaxe; uma cor por ramificação (`theme.branches`), herdada pela família; linhas curvas com luz correndo do centro; centro com brilho e dois satélites; onda no toque; barra em vidro com o botão de IA em destaque. O movimento de ambiente para após 20 s sem toque e com "reduzir movimento".

Escura, sóbria e mínima. Grafite como base, azul só para foco e ação. O mapa é o protagonista; os controles flutuam e não competem com ele.

## Paleta

| Uso | Cor |
| --- | --- |
| Fundo | `#0b0d10` |
| Superfícies (painel, campo/linha, pressionado) | `#12151a`, `#181c23`, `#222833` |
| Linha decorativa / borda de controle | `#2a313c` / `#66738a` |
| Texto / secundário | `#eef1f6` / `#9aa5b5` |
| Destaque | `#6b9dff` |
| Botão primário (texto branco) | `#2a62e0` |
| Perigo / aviso | `#ff8a8a` / `#f0bd6a` |

Estados: novo (cinza `#8b96a8`), estudando (azul), revisar (âmbar `#e0a84e`), dominado (verde-água `#48c2a2`). A cor nunca deve ser o único sinal: nas telas, acompanhe com o nome do estado.

Contraste (WCAG): texto principal 13:1 ou mais nas superfícies; secundário 5,9:1 ou mais; destaque 5,5:1 ou mais; branco no primário 5,35:1. Borda de campo 3,6:1 ou mais sobre as superfícies.

## Tipografia

Somente fontes do sistema (sem rede). Corpo 16px/1,5; título de tela 22px; título de painel 18px; apoio 14px; rótulo da barra inferior 12px. Pesos 400, 600 e 650.

## Espaçamento e forma

Múltiplos de 4px (8, 12, 16). Raio de 12px nos controles, 20px em painéis e barra inferior, pílula nos chips. Alvos de toque de no mínimo 48px, inclusive `.btn.small` (menor só no texto e no respiro). Áreas seguras via `env(safe-area-inset-*)`.

## Movimento

Curto e funcional: toque 120ms, véu 180ms, painel sobe em 240ms com `cubic-bezier(.2,.8,.2,1)`. Com `prefers-reduced-motion`, o CSS praticamente zera as durações; as animações do canvas (câmera) precisam checar a mesma preferência em JavaScript.

## Hierarquia no canvas

1. EU: azul cheio (`rootFill`).
2. Foco: fundo azul profundo e contorno de destaque (`focusFill`, `focusStroke`), maior raio.
3. Filhos: `nodeFill` com contorno `nodeStroke`, rótulo em `text`.
4. Netos, pai e vizinhos: menores, rótulo em `textDim`.

Ligações da árvore são neutras (`edge`); o caminho ativo usa `edgeStrong`. Ligações cruzadas: relacionado (cinza), pré-requisito (âmbar), aplicação (verde-água), complementa (violeta). Recomenda-se tracejado nas cruzadas para não depender só da cor.

Cores do canvas ficam em `src/canvas/theme.ts`; as da interface, nas variáveis de `src/ui/styles.css`.
