import type { App } from './app';
import { h, sheet } from './dom';

export const isDesktop = () => matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)').matches;

/** explicação curta: aparece sozinha só com o mapa vazio; depois, pelos Ajustes */
export function openIntro(app: App): void {
  const { body, close } = sheet('Como usar a Teia');
  const lines = isDesktop()
    ? ['Você é o EU, no centro. Crie ramos com o botão ＋ (tecla N).',
      'Clique em um item para entrar nele; clique de novo para abrir a ficha.',
      'A roda do mouse aproxima e afasta. Arraste para andar pelo mapa.',
      'Teclas: / busca, M mapa inteiro, F ficha, I IA, H início.',
      'Tudo fica neste aparelho. Exporte um backup de vez em quando, em ⚙.']
    : ['Você é o EU, no centro. Crie ramos com o botão ＋.',
      'Toque em um item para entrar nele; toque de novo para abrir a ficha.',
      'Abra dois dedos para ver as ramificações; feche para voltar.',
      'O botão ⌕ acha qualquer item.',
      'Tudo fica neste aparelho. Exporte um backup de vez em quando, em ⚙.'];
  body.append(h('div', { class: 'stack' },
    ...lines.map((l) => h('p', {}, l)),
    h('button', { class: 'btn primary', onclick: close }, 'Começar')));
  app.db.write({ meta: [['intro', true]] }).catch(() => {});
}
