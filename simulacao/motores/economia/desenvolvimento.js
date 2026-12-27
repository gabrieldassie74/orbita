// Economia · desenvolvimento de longo prazo. A mesma regra vale para todos os países:
// quem está longe da fronteira e tem capacidade cresce mais; cada país passa por ciclos próprios.
(function (G) {
  const D = G.Dados, W = () => G.Mundo, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (s) => G.Motor.kit.aleatorio(s);

  const CICLOS = { decolagem: 'arrancada', expansao: 'expansão', maturidade: 'maturidade', estagnacao: 'estagnação', recuperacao: 'recuperação' };
  const dados = (s, iso) => (s.paises[iso] ? { p: s.paises[iso], pop: s.paises[iso].pop, pib: s.paises[iso].pib } : { n: s.nac[iso], pop: s.nac[iso].pop, pib: s.nac[iso].pib });
  const porPessoa = (s, iso) => { const d = dados(s, iso); return d.pib * 1000 / d.pop; };
  const instavel = (s, iso) => { const c = W().cap(s, iso); return c.estab < 35 || c.crise; };

  // Capacidade de 0 a 1: tecnologia, educação, infraestrutura e instituições.
  function capacidade(s, iso) {
    const c = W().cap(s, iso), p = s.paises[iso];
    const infra = p ? G.Economia.media(p.geo.infra) : 30 + c.ind;
    return lim((c.tec * 0.35 + lim(c.sup, 0, 100) * 0.2 + lim(infra, 0, 100) * 0.15 + c.estab * 0.3) / 80, 0.15, 1);
  }
  // Qualidade relativa: tecnologia, ensino, infraestrutura e instituições em comparação com o topo do mundo.
  // Por ser relativa, não satura: quando todos avançam, o que conta é quem avançou mais.
  function indiceQualidade(s, iso) {
    const c = W().cap(s, iso), p = s.paises[iso];
    const infra = p ? G.Economia.media(p.geo.infra) : 30 + c.tec * 0.5;
    return c.tec * 0.4 + lim(c.sup, 0, 100) * 0.2 + lim(infra, 0, 100) * 0.15 + c.estab * 0.25;
  }
  function topo(s) { const v = W().ISOS.map((i) => indiceQualidade(s, i)).sort((a, b) => a - b); return v[Math.floor(v.length * 0.95)]; }
  // Quanto da fronteira esse conjunto permite alcançar.
  const alcance = (s, iso) => lim(Math.pow(indiceQualidade(s, iso) / (s.topoQualidade ||= topo(s)), 3), 0.08, 1.1);

  const EFEITO = { decolagem: (cap) => 0.6 + 2 * cap, expansao: () => 0.6, maturidade: () => -0.2, estagnacao: () => -1.6, recuperacao: () => 0.8 };

  const doCiclo = (s, iso) => EFEITO[s.ciclo[iso]?.f || 'maturidade'](capacidade(s, iso));
  // Ritmo de crescimento que o estágio do país sustenta, em % ao ano.
  function ritmo(s, iso) {
    const pc = porPessoa(s, iso), cap = capacidade(s, iso);
    const patamar = s.fronteira * (s.teto[iso] ?? 1); // o que as escolhas do país sustentam hoje
    // a qualidade acumulada limita o quanto ainda se pode alcançar; ela não destrói a renda que o país já tem
    const atraso = Math.max(0, Math.log(patamar * alcance(s, iso) / Math.max(400, pc)));
    const alem = Math.max(0, Math.log(pc / patamar)); // acima do patamar, crescer exige inventar o caminho
    return 0.3 + atraso * cap * 0.9 - alem * 1.2 + doCiclo(s, iso);
  }

  // Ciclos: duram de 8 a 30 anos; a passagem depende das condições do país e de um pouco de sorte.
  function proximo(s, iso, atual) {
    const c = W().cap(s, iso), cap = capacidade(s, iso), atrasado = porPessoa(s, iso) < s.fronteira * 0.55;
    const ruim = instavel(s, iso) || c.dividaAlta;
    const pesos = {
      decolagem: atrasado && !ruim && atual !== 'decolagem' ? 0.15 + cap * 0.6 : 0,
      expansao: ruim ? 0.1 : 0.45 + cap * 0.3,
      maturidade: atrasado ? 0.15 : 0.7,
      estagnacao: (ruim ? 0.8 : 0.12) + (atual === 'decolagem' || atual === 'expansao' ? 0.2 : 0) + (atrasado ? 0 : 0.15),
      recuperacao: atual === 'estagnacao' ? 0.35 + (c.estab > 50 ? 0.4 : 0) : 0
    };
    if (atual === 'estagnacao') pesos.estagnacao *= 0.4;
    // armadilha da renda média: sair da pobreza é mais fácil que alcançar a fronteira, e instituições fracas prendem no caminho
    const nivel = porPessoa(s, iso) / s.fronteira;
    if (nivel > 0.08 && nivel < 0.5) { pesos.estagnacao += Math.max(0, 0.8 - cap) * 1.6; pesos.decolagem *= 0.6; }
    let x = rnd(s) * Object.values(pesos).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(pesos)) if ((x -= v) < 0) return k;
    return 'maturidade';
  }
  const prazo = (s, f) => s.turno + 12 * (f === 'estagnacao' || f === 'recuperacao' ? 8 + Math.floor(rnd(s) * 12) : 12 + Math.floor(rnd(s) * 19));
  function mudar(s, iso, f, motivo) {
    s.ciclo[iso] = { f, ate: prazo(s, f), desde: s.turno };
    const salto = f === 'decolagem' ? 1.6 : f === 'recuperacao' ? 1.15 : f === 'estagnacao' ? 0.65 : 1;
    s.teto[iso] = lim(s.teto[iso] * salto * (0.8 + rnd(s) * 0.45), 0.06, 1.4);
    if (motivo && (IDS.includes(iso) || W().ATORES.includes(iso))) G.Motor.kit.registrar(s, 'politica', `Economia de ${W().nome(iso)} entra em fase de ${CICLOS[f]} (${motivo}).`, IDS.includes(iso) ? iso : null);
  }

  // Estímulo de projetos e instituições: vale igual para todos, e perde força com os anos.
  function impulso(n, fator) { n.apr.ganho = Math.min(1, (n.apr.ganho || 0) + (fator - 1) * 5); }

  function iniciar(s) {
    s.ciclo ||= {};
    s.teto ||= Object.fromEntries(W().ISOS.map((i) => [i, lim(Math.pow(porPessoa(s, i) / 80000, 0.4) * Math.exp((rnd(s) - 0.45) * 2.8), 0.06, 1.4)]));
    s.demografia ||= Object.fromEntries(W().ISOS.map((i) => [i, 0.2 + rnd(s) * 1.6])); // natalidade e migração seguem caminhos próprios em cada partida
    if (s.fronteira) return;
    s.fronteira = 80000;
    for (const iso of W().ISOS) {
      const x = rnd(s), pc = porPessoa(s, iso);
      const f = pc < 30000 ? (x < 0.15 ? 'decolagem' : x < 0.5 ? 'expansao' : x < 0.8 ? 'maturidade' : 'estagnacao') : (x < 0.25 ? 'expansao' : x < 0.75 ? 'maturidade' : 'estagnacao');
      s.ciclo[iso] = { f, ate: s.turno + 12 * (3 + Math.floor(rnd(s) * 20)), desde: s.turno };
    }
  }

  function passo(s) {
    iniciar(s);
    if (s.turno % 12 !== 4) return;
    // instituições mudam devagar e de forma própria em cada país: o patamar alcançável sobe ou desce com elas
    s.topoQualidade = topo(s);
    // as escolhas de cada país variam, mas não se afastam para sempre: há uma volta lenta ao normal
    for (const i of W().ISOS) s.teto[i] = lim(s.teto[i] * Math.exp((rnd(s) - 0.5) * 0.09 + (W().cap(s, i).estab - 55) * 0.0002 - 0.012 * Math.log(s.teto[i])), 0.15, 1.4);
    // demografia de longo prazo: ondas de natalidade e migração que duram décadas, para cima ou para baixo, iguais em regra para todos
    s.onda ||= {};
    const peso = Math.min(1, s.turno / 600); // nas primeiras décadas vale a transição demográfica de partida
    for (const i of W().ISOS) {
      s.onda[i] = lim((s.onda[i] || 0) * 0.983 + (rnd(s) - 0.5) * 0.3, -1.2, 1.2); // % ao ano
      const d = s.paises[i] || s.nac[i];
      d.pop = Math.max(0.01, d.pop * (1 + s.onda[i] * peso / 100));
    }
    s.fronteira *= 1.006; // o avanço técnico do mundo, que nenhum país puxa sozinho
    s.maiorPib = Math.max(...W().ISOS.map((i) => dados(s, i).pib));
    for (const iso of W().ISOS) {
      const c = s.ciclo[iso], w = W().cap(s, iso);
      if (c.f === 'decolagem' || c.f === 'expansao') { if (w.crise && rnd(s) < 0.25) mudar(s, iso, 'estagnacao', 'uma crise interrompeu o ciclo'); }
      else if (c.f === 'estagnacao' && !w.crise && w.estab > 55 && rnd(s) < 0.05) mudar(s, iso, 'recuperacao', 'reformas e estabilidade');
      if (s.turno >= s.ciclo[iso].ate) { const f = proximo(s, iso, c.f); mudar(s, iso, f, f !== c.f ? (f === 'estagnacao' ? 'o modelo anterior se esgotou' : f === 'decolagem' ? 'capacidade acumulada começa a render' : null) : null); }
    }
  }

  G.Desenvolvimento = { alcance, doCiclo, impulso, CICLOS, iniciar, passo, ritmo, capacidade, mudar };
})(globalThis);
