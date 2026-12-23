/** Cores e fonte do canvas. Espelham os tokens de src/ui/styles.css (ver docs/DESIGN.md). */
export const theme = {
  bg: '#080a14',
  grid: '#39456b',
  edge: '#56647a',
  edgeStrong: '#6b9dff',
  crossRelated: '#8b96a8',
  crossPrereq: '#e0a84e',
  crossApply: '#48c2a2',
  crossComplement: '#ab94f5',
  nodeFill: '#161a21',
  nodeStroke: '#5a6678',
  focusFill: '#14264a',
  focusStroke: '#6b9dff',
  rootFill: '#ffffff',
  rootCore: '#cfd8ea',
  text: '#eef1f6',
  textDim: '#9aa5b5',
  accent: '#6b9dff',
  badgeBg: '#262d38',
  badgeText: '#d5dbe5',
  font: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
  /** uma cor por ramificação; a família inteira herda */
  // as quatro primeiras são as principais; as outras esperam novos ramos (depois da 8ª, repete)
  branches: ['#4d8dff', '#ff5d6c', '#ffd23f', '#3fd66f', '#b38cff', '#ff9f45', '#4fd1ff', '#ff7ad9'],
  status: { novo: '#8b96a8', aprendendo: '#6b9dff', firmando: '#b38cff', consolidado: '#48c2a2', esfriando: '#e0a84e' },
};
