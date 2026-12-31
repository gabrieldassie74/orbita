// Núcleo · a ordem em que os motores rodam a cada mês. A ordem importa: não trocar sem comparar partidas.
(function (G) {
  const IDS = G.Dados.IDS;

  function mundo(s) {
    G.Desenvolvimento.passo(s);
    G.Memoria.passo(s);
    s.porPais = {}; for (const t of s.tratados) if (t.status === 'vigente') { (s.porPais[t.a] ||= []).push(t); (s.porPais[t.b] ||= []).push(t); }
    G.Mundo.passoNacoes(s); // diplomacia: economia simples e decisões dos outros países
    G.Mundo.passoProjetos(s); // projetos nacionais
    G.Mundo.passoNuclear(s);
    G.Mundo.passoInfluencia(s);
    delete s.porPais;
    G.Forcas.passo(s); // orçamento, equipamento e efetivo de todos
    G.Recuperacao.passo(s); G.Forcas.decidir(s);
    for (const id of IDS) s.paises[id].tec = Math.min(100, s.paises[id].tec); // índice de 0 a 100
    G.Sociedade.passo(s);
    G.Org.passo(s);
    G.Inic.passo(s);
    G.Reconhecimento.passo(s);
    G.Comercio.passo(s);
    G.Cosmos.passo(s);
    s.tratados = s.tratados.filter((t) => t.status === 'vigente' || s.turno - t.fim < 60);
    s.ofertas = s.ofertas.filter((o) => s.turno - o.t < 6);
    s.pauta = s.pauta.filter((x) => s.turno - x.t < 12).slice(-20);
  }

  G.Ciclo = { mundo };
})(globalThis);
