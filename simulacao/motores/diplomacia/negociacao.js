// Diplomacia · o que é comum a toda negociação com convite (tratados multilaterais, organizações e iniciativas).
(function (G) {
  const lista = (s) => s.multi.concat(s.inic || [], s.procs || []); // processos das instituições também ouvem os governos
  const achar = (s, id) => lista(s).find((x) => x.id === id);
  // negociações abertas que esperam a posição deste país
  const convites = (s, iso) => lista(s).filter((x) => x.status === 'negociacao' && x.convidados.includes(iso));
  const posicionar = (s, id, iso, apoia) => { const x = achar(s, id); if (x) (x.posicao ||= {})[iso] = apoia; };
  // o que o governo disse vale; sem isso, avalia-se (só então, para não gastar sorteios à toa)
  const decidir = (x, iso, avaliar) => x.posicao?.[iso] ?? avaliar();
  G.Negociacao = { lista, achar, convites, posicionar, decidir };
})(globalThis);
