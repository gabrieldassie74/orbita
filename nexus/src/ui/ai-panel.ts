import { MODELS } from '../ai/client';
import { setSelected } from '../ai/engine';
import type { ProposalItem } from '../ai/types';
import type { App } from './app';
import { aiController, hasContent, readAttachment, selectAll, selectedCounts, type PanelLink } from './ai-state';
import { h, sheet, toast } from './dom';

const SUGGESTIONS = [
  'desenvolva completamente',
  'estrutura do básico ao avançado',
  'identifique o que falta',
  'aprofunde o que está superficial',
  'organize o necessário para dominar',
];

const PHASE_WARNING = 'A geração foi interrompida: alguns itens ainda estão sem conteúdo. Você pode continuar ou aprovar assim mesmo.';

export function openAiPanel(app: App, targetId: string): void {
  const ai = aiController(app);
  let unsubscribe = () => {};
  const panel = sheet('Desenvolver com IA', { tall: true, onClose: () => unsubscribe() });
  const collapsed = new Set<string>();
  let bar: HTMLElement | null = null;
  let status: HTMLElement | null = null;
  let reading = false;

  const pathOf = (id: string) => app.store.path(id).map((n) => n.title).join(' › ') || '(ramo excluído)';
  const safely = (p: Promise<unknown>) => p.catch((e) => toast(e instanceof Error ? e.message : 'Erro inesperado.'));

  function showProgress() {
    const p = ai.progress;
    if (!bar || !status) return;
    bar.style.width = `${p && p.phase === 'detalhes' && p.total ? Math.round((p.done / p.total) * 100) : 5}%`;
    status.textContent = p?.message ?? 'Preparando…';
  }

  function render() {
    bar = status = null;
    const scroll = panel.body.scrollTop;
    const job = ai.job;
    const parts: Node[] = [
      h('p', { class: 'muted' }, job ? 'Ramo desta geração: ' : 'Ramo alvo: ', h('strong', {}, pathOf(job?.targetId ?? targetId))),
    ];
    if (job && job.targetId !== targetId) {
      parts.push(h('p', { class: 'warn' }, 'Só é possível uma geração por vez. Aprove ou descarte esta antes de gerar no ramo que você selecionou.'));
    }
    if (ai.error) parts.push(h('p', { class: 'warn', role: 'alert' }, ai.error));
    if (!ai.config.apiKey && job?.phase !== 'pronto') parts.push(noKey());

    if (!job) parts.push(form());
    else if (ai.running) parts.push(progressView());
    else {
      if (job.phase !== 'pronto') parts.push(resumeView());
      if (job.items.length || job.links.length) parts.push(preview());
      else if (job.phase === 'pronto') {
        parts.push(h('p', {}, job.summary || 'A IA não sugeriu nada novo.'), discardButton('Fechar esta geração'));
      }
    }
    panel.body.replaceChildren(...parts);
    showProgress();
    panel.body.scrollTop = scroll;
  }

  function noKey() {
    return h('div', { class: 'stack' },
      h('p', {}, 'Para usar a IA é preciso uma chave de API da Anthropic. Sem a chave nada é gerado.'),
      h('h3', {}, 'Como conseguir a chave'),
      h('ol', {},
        h('li', {}, 'Abra o site da Anthropic pelo botão abaixo e crie uma conta.'),
        h('li', {}, 'Em “Billing” (cobrança), coloque créditos. A chave não funciona sem eles.'),
        h('li', {}, 'Em “API keys”, toque em “Create Key” e copie a chave. Ela aparece uma única vez.'),
        h('li', {}, 'Volte ao app, abra Ajustes, cole a chave e salve.')),
      h('p', { class: 'muted' }, 'Cada uso tem um pequeno custo, descontado dos seus créditos. Não mostre a chave a ninguém.'),
      h('a', { class: 'btn primary', href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noopener noreferrer' }, 'Abrir o site da Anthropic'),
      h('button', { class: 'btn', onclick: () => app.openSettings() }, 'Abrir Ajustes'));
  }

  function fileField(label: string) {
    const input = h('input', {
      type: 'file', accept: '.pdf,.txt,.md,application/pdf,text/plain,text/markdown',
      onchange: async () => {
        const file = input.files?.[0];
        if (!file) return;
        reading = true;
        try {
          ai.attachment = await readAttachment(file);
          ai.error = null;
        } catch (e) {
          ai.error = e instanceof Error ? e.message : 'Não foi possível ler o arquivo.';
        }
        reading = false;
        render();
      },
    });
    return h('div', { class: 'stack' },
      h('label', { class: 'field' }, h('span', {}, label), input),
      ai.attachment && h('div', { class: 'row' },
        h('span', {}, `Anexo: ${ai.attachment.name}`),
        h('button', { class: 'btn small', onclick: () => { ai.attachment = null; render(); } }, 'Remover')));
  }

  function form() {
    const text = h('textarea', { rows: 4, oninput: () => { ai.setDraft(text.value); sync(); } });
    text.value = ai.draft;
    const send = h('button', {
      class: 'btn primary',
      onclick: () => {
        const command = text.value.trim();
        if (!command || reading) return;
        confirmSend(command, () => safely(ai.start(targetId, command)));
      },
    }, 'Gerar sugestões');
    const sync = () => { send.disabled = !ai.config.apiKey || !text.value.trim(); };
    sync();
    return h('div', { class: 'stack' },
      h('label', { class: 'field' }, h('span', {}, 'O que a IA deve fazer neste ramo?'), text),
      h('div', { class: 'row' }, ...SUGGESTIONS.map((s) =>
        h('button', { class: 'chip', type: 'button', onclick: () => { text.value = s; ai.setDraft(s); sync(); } }, s))),
      fileField('Anexar documento (opcional: .pdf até 20 MB; .txt ou .md até 1 MB)'),
      h('p', { class: 'muted' }, 'Nada entra no mapa sem a sua aprovação. Suas notas pessoais não são enviadas.'),
      send);
  }

  /** Pede consentimento antes de todo envio, mostrando ramo, modelo e conteúdo. */
  function confirmSend(command: string, go: () => void) {
    const file = ai.attachment;
    const box = sheet('O que sai do seu aparelho');
    box.body.append(h('div', { class: 'stack' },
      h('p', {}, 'Serão enviados à API da Anthropic, com a sua chave:'),
      h('ul', {},
        h('li', {}, `o seu comando: “${command}”`),
        h('li', {}, `os títulos do ramo selecionado e o caminho até ele (${pathOf(ai.job?.targetId ?? targetId)}), indicando quais itens ainda não têm conteúdo`),
        h('li', {}, 'os itens sugeridos pela própria IA, nas etapas seguintes'),
        file && h('li', {}, `o arquivo “${file.name}” inteiro (reenviado em cada etapa, o que aumenta o custo)`)),
      h('p', {}, h('strong', {}, 'Nesta geração, suas notas pessoais e os textos das fichas não são enviados.')),
      h('p', {}, `Modelo: ${MODELS.find((m) => m.id === ai.config.model)?.label}. No Opus e no Sonnet, se ele recusar, outro modelo da Anthropic pode receber o mesmo conteúdo.`),
      h('p', {}, 'O uso é cobrado de você pela Anthropic, na conta da chave.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: box.close }, 'Cancelar'),
        h('button', {
          class: 'btn primary',
          onclick: () => { box.close(); go(); },
        }, 'Concordo e enviar'))));
  }

  function progressView() {
    bar = h('i', {});
    status = h('p', { role: 'status' });
    return h('div', { class: 'stack' },
      h('div', { class: 'progress' }, bar),
      status,
      h('p', { class: 'muted' }, 'Pode fechar este painel: a geração continua enquanto o app estiver aberto.'),
      h('button', { class: 'btn danger', onclick: () => ai.cancel() }, 'Cancelar geração'));
  }

  function resumeView() {
    const job = ai.job!;
    const needsFile = !!job.source && !ai.attachment;
    return h('div', { class: 'stack' },
      h('p', {}, `Comando: “${job.command}”`),
      job.phase === 'detalhes'
        ? h('p', { class: 'warn' }, PHASE_WARNING)
        : h('p', { class: 'muted' }, 'A geração parou antes de montar a estrutura.'),
      job.source && fileField(`Para continuar, selecione novamente o arquivo “${job.source}”`),
      h('div', { class: 'row' },
        h('button', {
          class: 'btn primary', disabled: !ai.config.apiKey || needsFile,
          onclick: () => confirmSend(job.command, () => safely(ai.run())),
        }, 'Continuar'),
        discardButton('Descartar')));
  }

  /** Descarte em dois toques, sem diálogo do navegador. */
  function discardButton(label: string) {
    let armed = false;
    const button = h('button', {
      class: 'btn danger',
      onclick: () => {
        if (armed) { safely(ai.discard()); return; }
        armed = true;
        button.textContent = 'Toque de novo para confirmar';
        setTimeout(() => { armed = false; button.textContent = label; }, 4000);
      },
    }, label);
    return button;
  }

  function preview() {
    const job = ai.job!;
    const links = job.links as PanelLink[];
    const refs = new Set(job.items.map((i) => i.ref));
    const kids = new Map<string, ProposalItem[]>();
    for (const item of job.items) kids.set(item.parent, [...(kids.get(item.parent) ?? []), item]);
    const titleOf = (ref: string) =>
      job.items.find((i) => i.ref === ref)?.title ?? app.store.nodes.get(job.ids[ref] ?? '')?.title ?? '?';

    const checks = new Map<string, HTMLInputElement>();
    const linkRows: Array<{ link: PanelLink; box: HTMLInputElement; text: HTMLElement }> = [];
    const count = h('p', { role: 'status' });
    const approve = h('button', { class: 'btn primary', onclick: () => safely(doApprove()) }, 'Aprovar selecionados');

    // atualiza no lugar, sem redesenhar os 150 itens
    function sync() {
      for (const item of job.items) checks.get(item.ref)!.checked = item.selected;
      const usable = (ref: string) => ref in job.ids || !!job.items.find((i) => i.ref === ref)?.selected;
      for (const { link, box, text } of linkRows) {
        const possible = usable(link.from) && usable(link.to);
        box.disabled = !possible;
        box.checked = possible && !link.off;
        text.textContent = `${titleOf(link.from)} → ${titleOf(link.to)} (${link.kind}${link.label ? `: ${link.label}` : ''})`;
      }
      const n = selectedCounts(job);
      count.textContent = `${n.items} de ${job.items.length} itens e ${n.links} de ${links.length} ligações selecionados`;
      approve.disabled = !n.items && !n.links;
    }
    const changed = () => { sync(); safely(ai.persist()); };

    function branch(item: ProposalItem, depth: number): HTMLElement {
      const children = kids.get(item.ref) ?? [];
      const box = h('input', {
        type: 'checkbox', 'aria-label': `Selecionar ${item.title}`,
        onchange: () => { setSelected(job, item.ref, box.checked); changed(); },
      });
      checks.set(item.ref, box);
      const sub = h('div', { hidden: collapsed.has(item.ref) }, ...children.map((c) => branch(c, depth + 1)));
      const toggle = h('button', {
        class: 'icon-btn', type: 'button', disabled: !children.length,
        'aria-label': 'Expandir ou recolher', 'aria-expanded': String(!collapsed.has(item.ref)),
        onclick: () => {
          sub.hidden = !sub.hidden;
          if (sub.hidden) collapsed.add(item.ref); else collapsed.delete(item.ref);
          toggle.textContent = sub.hidden ? '▸' : '▾';
          toggle.setAttribute('aria-expanded', String(!sub.hidden));
        },
      }, children.length ? (collapsed.has(item.ref) ? '▸' : '▾') : '·');
      const mark = item.existingId ? ' (completar)' : '';
      const name = h('span', { class: 'title' }, item.title + mark);
      const note = h('span', { class: 'sub muted' });
      const describe = () => {
        name.textContent = item.title + mark;
        const under = refs.has(item.parent) ? '' : `em ${titleOf(item.parent)}`;
        const missing = job.phase !== 'pronto' && !item.detailed && !hasContent(item) ? 'sem conteúdo' : '';
        note.textContent = [under, missing].filter(Boolean).join(' · ');
      };
      describe();
      return h('div', {},
        h('div', { class: 'tree-row', style: `padding-left:${Math.min(depth, 8) * 16}px` },
          toggle, box,
          h('button', { class: 'list-item', type: 'button', onclick: () => editItem(item, () => { describe(); sync(); }) }, name, note)),
        sub);
    }

    const roots = job.items.filter((i) => !refs.has(i.parent));
    const tree = h('div', { class: 'tree' }, ...roots.map((r) => branch(r, 0)));
    const linkList = h('div', { class: 'list' }, ...links.map((link) => {
      const box = h('input', { type: 'checkbox', onchange: () => { link.off = !box.checked; changed(); } });
      const text = h('span', {});
      linkRows.push({ link, box, text });
      return h('label', { class: 'row' }, box, text);
    }));
    sync();

    return h('div', { class: 'stack' },
      job.summary && h('p', {}, job.summary),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: () => { selectAll(job, true); changed(); } }, 'Marcar tudo'),
        h('button', { class: 'btn small', onclick: () => { selectAll(job, false); changed(); } }, 'Desmarcar tudo')),
      h('p', { class: 'muted' }, 'Toque num item para ver ou editar o conteúdo antes de inserir.'),
      tree,
      links.length ? h('h3', {}, 'Ligações propostas') : null,
      linkList,
      count,
      h('p', { class: 'muted' }, 'Conteúdo gerado por IA pode conter erros. Confira antes de confiar, principalmente as referências.'),
      h('div', { class: 'row' }, approve, discardButton('Rejeitar tudo')));
  }

  async function doApprove() {
    const result = await ai.approve();
    if (!result) return;
    if (!result.changed) { toast('Nada novo para adicionar: o que foi marcado já está no mapa.'); return; }
    panel.close();
    toast(result.added ? `${result.added} itens adicionados ao mapa` : 'Ligações adicionadas ao mapa',
      { label: 'Desfazer', run: () => { app.store.undo(); } });
  }

  function editItem(item: ProposalItem, done: () => void) {
    const box = sheet('Item sugerido', {
      tall: true,
      onClose: () => { done(); safely(ai.persist()); },
    });
    const field = (label: string, value: string, rows: number, set: (v: string) => void) => {
      const el = rows > 1 ? h('textarea', { rows }) : h('input', { type: 'text' });
      el.value = value;
      el.addEventListener('input', () => set(el.value));
      el.addEventListener('change', () => safely(ai.persist()));
      return h('label', { class: 'field' }, h('span', {}, label), el);
    };
    const text = (label: string, key: 'description' | 'definition' | 'explanation', rows: number) =>
      field(label, item[key], rows, (v) => {
        item[key] = v;
        // impede que "Continuar" sobrescreva o que o usuário escreveu
        if (key !== 'description') item.detailed = true;
      });
    const lines = (label: string, key: 'examples' | 'applications' | 'prerequisites' | 'references') =>
      field(`${label} (um por linha)`, item[key].join('\n'), 3, (v) => {
        item[key] = v.split('\n').map((s) => s.trim()).filter(Boolean);
        item.detailed = true;
      });
    box.body.append(h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'As alterações valem ao digitar.'),
      field('Título', item.title, 1, (v) => { if (v.trim() && !item.existingId) item.title = v.trim(); }),
      text('Descrição', 'description', 2),
      text('Definição', 'definition', 3),
      text('Explicação', 'explanation', 8),
      lines('Exemplos', 'examples'),
      lines('Aplicações', 'applications'),
      lines('Pré-requisitos', 'prerequisites'),
      lines('Referências', 'references'),
      h('button', { class: 'btn primary', onclick: box.close }, 'Concluir')));
  }

  panel.body.append(h('p', { class: 'muted' }, 'Carregando…'));
  safely(ai.load().then(() => {
    if (!panel.el.isConnected) return;
    unsubscribe = ai.subscribe((kind) => (kind === 'progress' ? showProgress() : render()));
    render();
  }));
}
