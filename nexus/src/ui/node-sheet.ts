import { commentMeal, errorMessage, isMeal } from '../ai/client';
import { theme } from '../canvas/theme';
import { aiController } from './ai-state';
import { COLOR_NAMES, colorIndexer } from '../core/colors';
import { suggestsHabit, doneToday, recallNow, streak, toggleToday, review, isOrganizer, stageOf, STAGE_NAMES, UNDERSTANDING } from '../core/learning';
import { ROOT_ID, type Edge, type EdgeKind, type MapNode, type NodeContent } from '../core/types';
import type { App } from './app';
import { h, sheet, toast } from './dom';

type TextKey = 'description' | 'definition' | 'explanation' | 'notes';
type ListKey = 'examples' | 'applications' | 'prerequisites' | 'references';
type FieldKey = 'title' | TextKey | ListKey;

const FIELDS: Array<{ key: TextKey | ListKey; label: string; list?: boolean }> = [
  { key: 'description', label: 'Descrição' },
  { key: 'definition', label: 'Definição' },
  { key: 'explanation', label: 'Explicação' },
  { key: 'examples', label: 'Exemplos', list: true },
  { key: 'applications', label: 'Aplicações', list: true },
  { key: 'prerequisites', label: 'Pré-requisitos', list: true },
  { key: 'references', label: 'Referências', list: true },
  { key: 'notes', label: 'Anotações' },
];
const KINDS: Array<[EdgeKind, string]> = [['relacionado', 'Relacionado'], ['prerequisito', 'Pré-requisito'], ['aplicacao', 'Aplicação'], ['complementa', 'Complementa']];

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
const pathText = (app: App, id: string) => app.store.path(id).map((n) => n.title).join(' › ');

function kindText(e: Edge, id: string): string {
  const out = e.from === id;
  if (e.kind === 'prerequisito') return out ? 'É pré-requisito de' : 'Depende de';
  const name = KINDS.find((k) => k[0] === e.kind)?.[1] ?? e.kind;
  return e.kind === 'relacionado' ? name : `${name} ${out ? '→' : '←'}`;
}

/** Roda uma mutação mostrando o erro em vez de estourar. */
function attempt(fn: () => void): boolean {
  try { fn(); return true; } catch (e) { toast(e instanceof Error ? e.message : String(e)); return false; }
}

/** Campo de busca de nós com lista de resultados (para mover e conectar). */
function nodePicker(app: App, accept: (n: MapNode) => boolean, pick: (n: MapNode) => void, listWhenEmpty: boolean) {
  const results = h('div', { class: 'list' });
  const input = h('input', { type: 'search', placeholder: 'Buscar…', autocomplete: 'off', oninput: () => draw() });
  const draw = () => {
    const q = input.value.trim();
    const found = q ? app.store.search(q, Infinity) : listWhenEmpty ? app.store.subtree(ROOT_ID) : [];
    const shown = found.filter(accept).slice(0, 50);
    results.replaceChildren(...shown.map((n) =>
      h('button', { class: 'list-item', type: 'button', onclick: () => pick(n) },
        h('span', { class: 'title' }, n.title), h('span', { class: 'sub' }, pathText(app, n.id)))));
    if (!shown.length && (q || listWhenEmpty)) results.append(h('p', { class: 'muted' }, 'Nada encontrado.'));
  };
  draw();
  return h('div', { class: 'stack' }, h('label', { class: 'field' }, h('span', {}, 'Buscar'), input), results);
}

export function openAddChild(app: App, parentId: string): void {
  const parent = app.store.nodes.get(parentId);
  if (!parent) return;
  const { body, close } = sheet(`Adicionar em ${parent.title}`);
  const names = h('textarea', { rows: 5, placeholder: 'Um nome por linha' });
  // o nome sugere o tipo; depois que a pessoa toca numa opção, vale a escolha dela
  let habit = false;
  let chosen = false;
  const kinds = h('div', { class: 'row' });
  const drawKinds = () => kinds.replaceChildren(...([[false, 'Estudo'], [true, 'Rotina']] as const).map(([value, name]) => h('button', {
    class: habit === value ? 'chip on' : 'chip', type: 'button', 'aria-pressed': String(habit === value),
    onclick: () => { habit = value; chosen = true; drawKinds(); },
  }, name)));
  drawKinds();
  names.addEventListener('input', () => {
    if (chosen) return;
    const titles = lines(names.value);
    const next = titles.length > 0 && titles.every(suggestsHabit);
    if (next !== habit) { habit = next; drawKinds(); }
  });
  const add = () => {
    const titles = lines(names.value);
    if (!titles.length) return toast('Digite ao menos um nome.');
    const ok = attempt(() => app.store.run('Adicionar itens', (tx) => {
      const now = Date.now();
      titles.forEach((title, i) => tx.add(parentId, { title, createdAt: now + i, ...(habit ? { habit: true, done: [] } : {}) }));
      if (app.store.nodes.get(parentId)?.collapsed) tx.update(parentId, { collapsed: false });
    }));
    if (!ok) return;
    names.value = '';
    toast(titles.length === 1 ? 'Item adicionado.' : `${titles.length} itens adicionados.`);
    close();
  };
  body.append(h('div', { class: 'stack' },
    h('label', { class: 'field' }, h('span', {}, 'Nomes (um por linha)'), names),
    h('h3', {}, 'É estudo ou rotina?'),
    kinds,
    h('p', { class: 'muted' }, 'Estudo acompanha a lembrança. Rotina conta os dias seguidos, como beber água.'),
    h('button', { class: 'btn primary', onclick: add }, 'Adicionar')));
  names.focus();
}

export function openNodeSheet(app: App, id: string, startConnect: (fromId: string, kind: EdgeKind, label: string) => void): void {
  const store = app.store;
  const first = store.nodes.get(id);
  if (!first) return;

  let editing = false;
  let closing = false;
  let childOpen = 0;
  let after: (() => void) | undefined;
  let pause: ReturnType<typeof setTimeout> | undefined;
  const fields: Array<{ key: FieldKey; input: HTMLInputElement | HTMLTextAreaElement; base: string }> = [];

  const toText = (n: MapNode, key: FieldKey): string => {
    const v = n[key as keyof NodeContent | 'title'];
    return Array.isArray(v) ? v.join('\n') : v;
  };
  const isList = (key: FieldKey) => FIELDS.some((f) => f.key === key && f.list);
  const parse = (key: FieldKey, raw: string) => (isList(key) ? lines(raw) : key === 'title' ? raw.trim() : raw);

  /** Grava num único passo de desfazer só o que o usuário alterou. */
  const commit = () => {
    const node = store.nodes.get(id);
    if (!node) return;
    const patch: Record<string, unknown> = {};
    for (const f of fields) {
      if (f.input.value === f.base) continue;
      if (f.key === 'title' && !f.input.value.trim()) {
        f.input.value = f.base = node.title;
        toast('O nome não pode ficar vazio');
        continue;
      }
      f.base = f.input.value;
      const value = parse(f.key, f.base);
      if (JSON.stringify(value) !== JSON.stringify(node[f.key])) patch[f.key] = value;
    }
    if (Object.keys(patch).length) attempt(() => store.run('Editar conteúdo', (tx) => tx.update(id, patch)));
  };

  const onHidden = () => {
    if (document.visibilityState === 'hidden') commit();
    else if (!editing) render();
  };
  let unsubscribe = () => {};
  const { body, close, el } = sheet(first.title, {
    tall: true,
    onClose: () => {
      closing = true;
      clearTimeout(pause);
      commit();
      unsubscribe();
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', commit);
      after?.();
    },
  });
  const heading = el.querySelector('h2')!;
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('pagehide', commit);

  /** fecha o painel e só então executa (o fechamento é assíncrono) */
  const closeThen = (fn?: () => void) => {
    if (closing) return;
    closing = true;
    after = fn;
    close();
  };
  const checkGone = () => {
    if (!childOpen && !store.nodes.has(id)) closeThen();
  };
  /** painel empilhado sobre este */
  const child = (title: string, tall: boolean, then: () => (() => void) | undefined) => {
    childOpen++;
    return sheet(title, { tall, onClose: () => { childOpen--; then()?.(); checkGone(); } });
  };

  const mutate = (label: string, fn: Parameters<typeof store.run>[1]) => {
    commit();
    attempt(() => store.run(label, fn));
  };

  const addChild = () => {
    commit();
    // openAddChild abre o próprio painel; o redesenho vem pela assinatura do store
    openAddChild(app, id);
  };

  const openMove = () => {
    commit();
    let target: string | undefined;
    const s = child('Mover para…', true, () => () => {
      if (target) mutate('Mover item', (tx) => tx.move(id, target!));
    });
    const own = new Set(store.subtree(id).map((n) => n.id));
    const current = store.nodes.get(id)?.parentId;
    s.body.append(nodePicker(app, (n) => !own.has(n.id) && n.id !== current, (n) => { target = n.id; s.close(); }, true));
  };

  const openConnect = () => {
    commit();
    let kind: EdgeKind = 'relacionado';
    let done: (() => void) | undefined;
    const s = child('Conectar', true, () => done);
    const label = h('input', { type: 'text', placeholder: 'Opcional', maxLength: 80 });
    const chips = KINDS.map(([k, name]) => h('button', {
      class: k === kind ? 'chip on' : 'chip', type: 'button',
      onclick: () => { kind = k; chips.forEach((c, i) => c.classList.toggle('on', KINDS[i]![0] === k)); },
    }, k === 'prerequisito' ? 'É pré-requisito de' : name));
    s.body.append(h('div', { class: 'stack' },
      h('div', { class: 'row' }, ...chips),
      h('label', { class: 'field' }, h('span', {}, 'Rótulo'), label),
      h('button', {
        class: 'btn', type: 'button',
        onclick: () => {
          const k = kind, text = label.value.trim();
          done = () => closeThen(() => startConnect(id, k, text));
          s.close();
        },
      }, 'Tocar no mapa'),
      nodePicker(app, (n) => n.id !== id, (n) => {
        const k = kind, text = label.value.trim();
        done = () => mutate('Conectar itens', (tx) => { tx.connect(id, n.id, k, text); });
        s.close();
      }, false)));
  };

  const remove = (button: HTMLButtonElement, warning: HTMLElement) => {
    const count = store.subtree(id).length - 1;
    if (button.dataset.armed !== '1') {
      button.dataset.armed = '1';
      button.textContent = 'Confirmar exclusão';
      warning.textContent = count === 0 ? 'Este item será excluído.'
        : `Este item e ${count} ${count === 1 ? 'descendente serão excluídos' : 'descendentes serão excluídos'}.`;
      return;
    }
    const title = store.nodes.get(id)?.title ?? '';
    commit();
    if (!attempt(() => store.run('Excluir ramo', (tx) => tx.remove(id)))) return;
    toast(`"${title}" excluído.`, { label: 'Desfazer', run: () => { store.undo(); } });
  };

  const connections = (node: MapNode) => {
    const items = store.edgesOf(node.id).map((e) => {
      const other = store.nodes.get(e.from === id ? e.to : e.from);
      if (!other) return null;
      return h('div', { class: 'row' },
        h('button', { class: 'list-item', type: 'button', onclick: () => closeThen(() => app.focus(other.id)) },
          h('span', { class: 'title' }, other.title),
          h('span', { class: 'sub' }, [kindText(e, id), e.label].filter(Boolean).join(' · '))),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remover conexão com ${other.title}`, onclick: () => mutate('Remover conexão', (tx) => tx.disconnect(e.id)) }, '✕'));
    });
    return h('div', { class: 'stack' },
      h('h3', {}, 'Conexões'),
      items.length ? h('div', { class: 'list' }, ...items) : h('p', { class: 'muted' }, 'Sem conexões.'),
      h('button', { class: 'btn', type: 'button', onclick: openConnect }, 'Conectar'));
  };

  const colors = (node: MapNode) => {
    const chip = (label: string, on: boolean, patch: Partial<MapNode>, dot?: string) => h('button', {
      class: on ? 'chip on' : 'chip', type: 'button', 'aria-pressed': String(on),
      onclick: () => mutate('Alterar cor', (tx) => tx.update(id, patch)),
    }, ...(dot ? [h('span', { class: 'dot', style: `background:${dot}` })] : []), label);
    const varied = store.path(id).slice(1).reduce((v, n) => n.pattern ?? v, false);
    // "uma cor só" deixa de ser verdade quando algum ramo de dentro tem outra cor
    const at = colorIndexer(store);
    const custom = !varied && [...store.nodes.values()].some((n) => at(n.id) !== at(id) && store.path(n.id).some((p) => p.id === id));
    return h('div', { class: 'stack' },
      h('h3', {}, 'Cor do ramo'),
      h('div', { class: 'row' },
        chip('Automática', node.color === undefined, { color: undefined }),
        ...COLOR_NAMES.map((name, i) => chip(name, node.color === i, { color: i }, theme.branches[i]))),
      h('div', { class: 'row' },
        custom ? h('span', { class: 'chip on' }, 'Personalizado') : chip('Uma cor só', !varied, { pattern: false }),
        chip('Cores variadas', varied, { pattern: true })));
  };

  /** corrige o tipo depois de criado; nada do que já foi registrado se perde */
  const kind = (node: MapNode) => h('div', { class: 'row' }, ...([[false, 'Estudo'], [true, 'Rotina']] as const).map(([value, name]) => h('button', {
    class: !!node.habit === value ? 'chip on' : 'chip', type: 'button', 'aria-pressed': String(!!node.habit === value),
    onclick: () => mutate('Alterar tipo', (tx) => tx.update(id, { habit: value })),
  }, name)));

  const habitProgress = (node: MapNode) => {
    const days = streak(node);
    const done = doneToday(node);
    return h('div', { class: 'stack' },
      h('h3', {}, 'Constância'),
      h('p', {}, days === 1 ? '1 dia seguido' : `${days} dias seguidos`),
      h('button', {
        class: done ? 'btn' : 'btn primary', type: 'button', 'aria-pressed': String(done),
        onclick: () => {
          const now = store.nodes.get(id)!;
          // virou o dia com a ficha aberta: só atualiza, para não marcar o dia errado
          if (doneToday(now) !== done) return render();
          mutate('Marcar hábito', (tx) => tx.update(id, { done: toggleToday(now) }));
        },
      }, done ? '✓ Feito hoje (toque para desfazer)' : 'Fiz hoje'));
  };

  // fica só na tela: não é gravado, e some ao fechar a ficha
  let meal: { text: string; comment: string } | null = null;
  let asking = false;

  const mealText = (node: MapNode) => [node.title, node.description, node.notes].map((t) => t.trim()).filter(Boolean).join('\n');

  const askMeal = async () => {
    commit();
    const node = store.nodes.get(id);
    if (!node || asking) return;
    const ai = aiController(app);
    await ai.load();
    if (!ai.config.apiKey) { toast('Para isso é preciso a chave da API. Veja o passo a passo no botão IA.'); return; }
    const text = mealText(node);
    asking = true;
    meal = null;
    render();
    try {
      meal = { text, comment: await commentMeal(ai.config, text) };
      const now = store.nodes.get(id);
      if (now && mealText(now) !== text) toast('O texto mudou enquanto a IA respondia. Peça o comentário de novo.');
    } catch (e) {
      toast(errorMessage(e));
    }
    asking = false;
    if (!closing && !editing) render();
  };

  const mealComment = (node: MapNode) => {
    const written = !!(node.description.trim() || node.notes.trim());
    return h('div', { class: 'stack' },
      h('h3', {}, 'Refeição'),
      h('p', { class: 'muted' }, written
        ? 'Ao tocar, o nome, a descrição e as anotações deste item vão para a API da Anthropic, com a sua chave. Cada uso tem um pequeno custo.'
        : 'Escreva em Anotações o que você comeu (toque em Editar) para pedir um comentário.'),
      written && h('button', { class: 'btn', type: 'button', disabled: asking, onclick: askMeal }, asking ? 'Comentando…' : 'Comentário da IA'),
      // texto alterado depois: o comentário antigo não vale mais
      meal && meal.text === mealText(node) && h('p', { role: 'status', style: 'white-space:pre-wrap' }, meal.comment));
  };

  // "também quero revisar este": vale enquanto a ficha está aberta; depois de revisar, o registro mantém
  let reviewToo = false;

  /** o EU e os ramos que só organizam não se aprendem: mostram como estão os itens de dentro */
  const summary = () => {
    const inside = store.subtree(id).filter((n) => n.id !== id);
    const items = inside.filter((n) => !n.habit && !isOrganizer(n));
    const counts = new Map<string, number>();
    for (const n of items) counts.set(stageOf(n), (counts.get(stageOf(n)) ?? 0) + 1);
    const habits = inside.filter((n) => n.habit);
    return h('div', { class: 'stack' },
      h('h3', {}, 'Resumo dos ramos'),
      !items.length && !habits.length && h('p', { class: 'muted' }, 'Nenhum ramo ainda.'),
      ...(Object.keys(STAGE_NAMES) as (keyof typeof STAGE_NAMES)[])
        .filter((stage) => counts.has(stage)).map((stage) => h('p', {}, `${STAGE_NAMES[stage]}: ${counts.get(stage)}`)),
      !!habits.length && h('p', {}, `Rotinas feitas hoje: ${habits.filter((n) => doneToday(n)).length} de ${habits.length}`),
      id !== ROOT_ID && h('p', { class: 'muted' }, 'Este ramo organiza os itens, então não pede revisão.'),
      id !== ROOT_ID && h('button', { class: 'btn', type: 'button', onclick: () => { reviewToo = true; render(); } }, 'Revisar este também'));
  };

  const progress = (node: MapNode) => {
    if (node.habit) return habitProgress(node);
    const recall = recallNow(node);
    const level = node.understanding ?? 0;
    const answer = (label: string, remembered: boolean) => h('button', {
      class: 'btn', type: 'button',
      onclick: () => mutate('Revisar', (tx) => tx.update(id, review(node, remembered))),
    }, label);
    return h('div', { class: 'stack' },
      h('h3', {}, 'Lembrança'),
      h('p', {}, recall === null ? STAGE_NAMES.novo : `${recall}% · ${STAGE_NAMES[stageOf(node)]}`),
      h('p', { class: 'muted' }, 'Cai com o tempo. Toque depois de tentar lembrar sem olhar.'),
      h('div', { class: 'row' }, answer('Lembrei', true), answer('Esqueci', false)),
      h('h3', {}, 'Compreensão'),
      h('div', { class: 'row' }, ...UNDERSTANDING.map((name, i) => h('button', {
        class: level > i ? 'chip on' : 'chip', type: 'button', 'aria-pressed': String(level > i),
        // tocar de novo na etapa atual volta uma
        onclick: () => mutate('Alterar compreensão', (tx) => tx.update(id, { understanding: level === i + 1 ? i : i + 1 })),
      }, name))));
  };

  const readView = (node: MapNode) => h('div', { class: 'stack' },
    ...FIELDS.map((f) => {
      const v = node[f.key];
      if (Array.isArray(v) ? !v.length : !v.trim()) return null;
      return h('div', { class: 'stack' }, h('h3', {}, f.label),
        Array.isArray(v) ? h('ul', {}, ...v.map((x) => h('li', {}, x))) : h('p', { style: 'white-space:pre-wrap' }, v));
    }),
    FIELDS.every((f) => !String(node[f.key]).trim()) && h('p', { class: 'muted' }, 'Sem conteúdo ainda. Toque em Editar.'));

  const editView = (node: MapNode) => {
    const field = (key: FieldKey, label: string, input: HTMLInputElement | HTMLTextAreaElement) => {
      input.value = toText(node, key);
      // base lida de volta: o input pode normalizar quebras de linha
      fields.push({ key, input, base: input.value });
      input.addEventListener('change', commit);
      input.addEventListener('blur', commit);
      // grava também na pausa da digitação: o app pode ser encerrado sem 'blur'
      input.addEventListener('input', () => {
        clearTimeout(pause);
        pause = setTimeout(() => { if (key !== 'title' || input.value.trim()) commit(); }, 1200);
      });
      return h('label', { class: 'field' }, h('span', {}, label), input);
    };
    return h('div', { class: 'stack' },
      field('title', 'Nome', h('input', { type: 'text' })),
      ...FIELDS.map((f) => field(f.key, f.list ? `${f.label} (um por linha)` : f.label, h('textarea', { rows: f.key === 'description' ? 2 : 4 }))));
  };

  const actions = (node: MapNode) => {
    const isRoot = id === ROOT_ID;
    const warning = h('p', { class: 'warn', role: 'status' });
    const del = h('button', { class: 'btn danger', type: 'button', onclick: () => remove(del, warning) }, 'Excluir ramo');
    return h('div', { class: 'stack' },
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: addChild }, 'Adicionar filho'),
        !isRoot && h('button', { class: 'btn', type: 'button', onclick: openMove }, 'Mover'),
        store.children(id).length > 0 && h('button', { class: 'btn', type: 'button', onclick: () => mutate(node.collapsed ? 'Expandir' : 'Recolher', (tx) => tx.update(id, { collapsed: !node.collapsed })) }, node.collapsed ? 'Expandir' : 'Recolher'),
        node.pos && h('button', { class: 'btn', type: 'button', onclick: () => mutate('Redefinir posição', (tx) => tx.update(id, { pos: undefined })) }, 'Redefinir posição'),
        !isRoot && del),
      warning);
  };

  const render = () => {
    const node = store.nodes.get(id);
    if (!node) return;
    heading.textContent = node.title;
    fields.length = 0;
    body.replaceChildren(h('div', { class: 'stack' },
      h('div', { class: 'row' },
        h('span', { class: 'muted' }, pathText(app, id)),
        h('button', {
          class: editing ? 'btn small primary' : 'btn small', type: 'button',
          onclick: () => { commit(); editing = !editing; render(); },
        }, editing ? 'Concluir' : 'Editar')),
      editing ? editView(node) : readView(node),
      // no modo de edição ficam só os campos, para não redesenhar enquanto se digita
      ...(editing ? [] : [...(node.parentId === null ? [] : [colors(node)]), node.parentId === null || (!reviewToo && isOrganizer(node)) ? summary() : progress(node), ...(isMeal(store.path(id).map((n) => n.title)) ? [mealComment(node)] : []), ...(node.parentId === null ? [] : [kind(node)]), connections(node), actions(node)])));
  };

  unsubscribe = store.subscribe(() => {
    const node = store.nodes.get(id);
    if (!node) return checkGone();
    if (!editing) return render();
    heading.textContent = node.title;
    // desfazer/outras mudanças: atualiza apenas campos sem alteração pendente
    for (const f of fields) {
      if (f.input.value !== f.base) continue;
      if (JSON.stringify(parse(f.key, f.base)) === JSON.stringify(node[f.key])) continue;
      f.input.value = toText(node, f.key);
      f.base = f.input.value;
    }
  });
  render();
}
