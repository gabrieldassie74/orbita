// Diplomacia · memória histórica entre países. Guerras, sanções, acordos e disputas deixam marcas
// que mudam devagar e passam a puxar as relações, no lugar do retrato fixo de 2025.
(function (G) {
  const D = G.Dados, W = () => G.Mundo, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const TEMAS = ['fronteiras marítimas', 'rotas de energia', 'influência sobre vizinhos', 'controle de tecnologia', 'regras de comércio', 'recursos minerais'];

  const laco = (s, a, b) => ((s.lacos ||= {})[par(a, b)] ||= { rancor: 0, elo: 0, guerras: 0, disputa: null });
  const ver = (s, a, b) => s.lacos?.[par(a, b)] || { rancor: 0, elo: 0, guerras: 0, disputa: null };
  function marcar(s, a, b, rancor, elo = 0) { const x = laco(s, a, b); x.rancor = lim(x.rancor + rancor, 0, 100); x.elo = lim(x.elo + elo, 0, 100); }

  // Cada governo tem uma orientação externa; ela muda quando o governo muda, de forma diferente em cada partida.
  // Só lê o mundo (nada de sorteio aqui): sai da semente da partida e do governo no poder.
  function orientacao(s, id) {
    const p = s.paises[id];
    let h = 2166136261 ^ s.semente;
    for (const c of `${id}:${p.governante}:${p.pol.governo}:${p.pol.trocas}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return { eixo: ((h >>> 0) % 201 - 100) / 100, audacia: ((h >>> 8) % 11) - 5 };
  }

  // Para onde a relação tende. O retrato inicial perde peso com as décadas (meia-vida perto de 30 anos).
  function ancora(s, a, b) {
    const w = Math.exp(-s.turno / 500), protagonistas = IDS.includes(a) && IDS.includes(b);
    const inicial = protagonistas ? (D.RELACOES[par(a, b)] ?? 0) : G.Mundo.relBase(a, b);
    const afinidade = protagonistas ? 25 - Math.abs(orientacao(s, a).eixo - orientacao(s, b).eixo) * 40 : G.Mundo.relBase(a, b) * 0.4;
    const x = ver(s, a, b);
    return lim(inicial * w + afinidade * (1 - w) + x.elo * 0.6 - x.rancor * 0.7 - (x.disputa ? 25 : 0), -90, 90);
  }

  const rel = (s, a, b) => (IDS.includes(a) && IDS.includes(b) ? s.relacoes[par(a, b)] : W().rel(s, a, b));

  // Uma guerra deixa a mágoa maior em quem foi atacado; só esse lado pode querer revanche, e ela esfria com o tempo.
  function agressao(s, a, b) {
    const x = laco(s, a, b);
    x.guerras++; x.elo *= 0.3; x.rancor = lim(x.rancor + 30, 0, 100);
    (x.v ||= {})[b] = lim((x.v?.[b] || 0) + 60, 0, 100);
    if (x.v[a]) x.v[a] *= 0.5;
  }
  function reconciliar(x, fator) { x.rancor *= fator; for (const k of Object.keys(x.v || {})) x.v[k] *= fator * fator; }

  // Motivo concreto para um conflito. Os custos e a defesa do alvo são pesados em G.Forcas.avaliar. Sem causa não há guerra.
  function motivo(s, a, b) {
    if (Math.min(W().BASE[a].pop, W().BASE[b].pop) < 0.2) return { nota: 0, causa: null }; // com microestados, nada passa de atrito diplomático
    const x = ver(s, a, b), r = rel(s, a, b), causas = [];
    const regioes = Object.keys(D.SUB).filter((k) => s.influencia[k][a] >= 20 && s.influencia[k][b] >= 20);
    if (x.disputa) causas.push([0.2 + 0.7 * (x.disputa.grav ?? 1), `disputa sobre ${x.disputa.tema}`]);
    if (x.v?.[a] > 20) causas.push([x.v[a] / 100, 'revanche de uma agressão sofrida']);
    if (!x.guerras && x.rancor > 35) causas.push([x.rancor / 150, 'anos de hostilidade acumulada']);
    if (regioes.length >= 2) causas.push([Math.min(0.45, regioes.length * 0.1), `rivalidade por influência em ${D.SUB[regioes[0]][0]}`]);
    if (!causas.length) return { nota: 0, causa: null };
    const trocas = IDS.includes(a) && IDS.includes(b) ? (D.COMERCIO[a][b] + D.COMERCIO[b][a]) / s.paises[a].pib0 * 100 : 0;
    causas.sort((p, q) => q[0] - p[0]);
    // Freios: integração em um mesmo bloco, amizade de longa data, comércio e cooperação.
    const bloco = Object.entries(W().BLOCOS).some(([n, m]) => n !== 'BRICS' && n !== 'União Africana' && m.includes(a) && m.includes(b));
    const amizade = IDS.includes(a) && IDS.includes(b) ? 0 : Math.max(0, W().relBase(a, b)) / 80;
    return { nota: causas.reduce((t, c) => t + c[0], Math.max(0, -r) / 200) - (bloco ? 0.5 : 0) - amizade - Math.min(0.3, trocas * 0.05) - x.elo / 250, causa: causas[0][1] };
  }

  function disputar(s, a, b, chance) {
    const x = laco(s, a, b);
    if (x.disputa || rnd(s) >= chance) return;
    x.disputa = { tema: TEMAS[Math.floor(rnd(s) * TEMAS.length)], t: s.turno, ate: s.turno + 12 * (6 + Math.floor(rnd(s) * 20)), grav: rnd(s) ** 2 }; // a maioria nunca passa de atrito diplomático
    if (Math.min(W().BASE[a].pop, W().BASE[b].pop) < 0.2) x.disputa.grav = 0; // com microestados, nada passa de atrito diplomático
    if (!(IDS.includes(a) && IDS.includes(b))) { W().mudaRel(s, a, b, -30); x.disputa.baixou = true; } // entre os cinco, a âncora já cuida disso
    G.Motor.kit.registrar(s, 'acordo', `Surge uma disputa entre ${W().nome(a)} e ${W().nome(b)} sobre ${x.disputa.tema}.`, a);
  }

  // Rivalidades que já existem no começo (relação muito ruim em 2025) entram como disputas abertas, com duração sorteada.
  function semear(s) {
    if (s.semeado) return;
    s.semeado = true;
    const I = W().ISOS;
    for (let i = 0; i < I.length; i++) for (let j = i + 1; j < I.length; j++) {
      const a = I[i], b = I[j], v = IDS.includes(a) && IDS.includes(b) ? D.RELACOES[par(a, b)] ?? 0 : W().relBase(a, b);
      if (v <= -45) laco(s, a, b).disputa = { tema: W().BASE[a].viz.includes(b) ? 'território e fronteiras' : TEMAS[Math.floor(rnd(s) * TEMAS.length)], t: s.turno, ate: s.turno + 12 * (8 + Math.floor(rnd(s) * 30)), grav: 0.2 + rnd(s) * 0.8 }; // a mesma rivalidade começa mais ou menos quente em cada partida
    }
  }

  function encerrarDisputa(s, a, b, como) {
    const x = laco(s, a, b), d = x.disputa;
    x.disputa = null; x.fim = { t: s.turno, como }; reconciliar(x, como === 'diplomacia' ? 0.5 : 0.8);
    if (IDS.includes(a) && IDS.includes(b)) return;
    if (d.baixou) W().mudaRel(s, a, b, como === 'diplomacia' ? 25 : 20);
    else if (como === 'diplomacia') W().mudaRel(s, a, b, 20);
  }

  // Uma vez por ano a rivalidade reage ao que acontece: governos novos, negociação, pressão de fora e escalada.
  const marcaGoverno = (s, i) => (s.paises[i] ? `${s.paises[i].governante}|${s.paises[i].pol.governo}|${s.paises[i].pol.trocas}` : `${s.nac[i].linha}|${s.nac[i].trocas}`);
  const dureza = (s, i) => (s.paises[i] ? (orientacao(s, i).audacia > 0 ? 1 : -1) : s.nac[i].linha === 'nacionalista' ? 1 : -1);
  function evoluir(s, a, b, x, r) {
    const d = x.disputa;
    d.grav ??= 1;
    const marcas = [marcaGoverno(s, a), marcaGoverno(s, b)];
    if (d.gov) [a, b].forEach((i, n) => {
      if (marcas[n] === d.gov[n]) return;
      const antes = d.grav;
      d.grav = lim(d.grav + dureza(s, i) * (0.1 + rnd(s) * 0.2), 0, 1); // governo duro acirra, conciliador alivia
      if (d.grav !== antes) (s.efeitosGoverno ||= []).push({ k: par(a, b), pais: i, t: s.turno, d: Math.round((d.grav - antes) * 100) / 100 });
    });
    d.gov = marcas;
    if (s.guerras.some((g) => par(g.a, g.b) === par(a, b))) return;
    // negociação direta, e mediação de uma potência que se dá bem com os dois
    const estaveis = G.Forcas.eco(s, a).estab > 50 && G.Forcas.eco(s, b).estab > 50;
    const mediador = ['USA', 'CHN', 'RUS', 'DEU', 'BRA', 'IND', 'FRA', 'GBR', 'JPN', 'TUR'].find((o) => o !== a && o !== b && W().rel(s, o, a) > 10 && W().rel(s, o, b) > 10);
    // com a disputa quente e governos de linha dura, as conversas continuam, mas rendem menos
    const trava = 1 - 0.3 * (d.grav ?? 1) - 0.25 * [a, b].filter((i) => G.Forcas.durao(s, i)).length;
    if (rnd(s) < (0.025 + (estaveis ? 0.025 : 0) + x.elo / 1000 + (mediador ? 0.025 : 0)) * Math.max(0.15, trava)) {
      d.grav = lim(d.grav - 0.2 - rnd(s) * 0.25, 0, 1);
      if (d.grav <= 0.2) {
        G.Motor.kit.registrar(s, 'acordo', `${W().nome(a)} e ${W().nome(b)} resolvem pela negociação a disputa sobre ${d.tema}${mediador ? `, com mediação de ${W().nome(mediador)}` : ''}.`, a);
        encerrarDisputa(s, a, b, 'diplomacia');
      }
    } else if (r < -40 && rnd(s) < 0.08 && Math.min(W().BASE[a].pop, W().BASE[b].pop) >= 0.2) d.grav = Math.min(1, d.grav + 0.25);
  }

  function passo(s) {
    s.lacos ||= {};
    semear(s);
    for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) laco(s, IDS[i], IDS[j]);
    for (const [k, x] of Object.entries(s.lacos)) {
      const [a, b] = k.split('-'), principais = IDS.includes(a) && IDS.includes(b);
      const acordos = principais ? s.acordos.filter((y) => par(y.de, y.para) === k).length : 0;
      const r = rel(s, a, b);
      x.elo = lim(x.elo * 0.997 + acordos * 0.25 + (r > 30 ? 0.05 : 0), 0, 100);
      const atrito = principais ? (s.sancoes[a + '>' + b] || s.sancoes[b + '>' + a] ? 0.08 : 0) + (s.embargos?.[a + '>' + b] || s.embargos?.[b + '>' + a] ? 0.12 : 0) : 0;
      const esquece = 0.994 - x.elo * 0.00006;
      x.rancor = lim(x.rancor * esquece + atrito, 0, 100);
      for (const q of Object.keys(x.v || {})) x.v[q] = x.v[q] < 0.5 ? 0 : x.v[q] * (esquece + 0.002) /* quem foi agredido esquece devagar */;
      if (x.disputa && (s.turno >= x.disputa.ate || (x.elo > 45 && rnd(s) < 0.02))) {
        G.Motor.kit.registrar(s, 'acordo', `${W().nome(a)} e ${W().nome(b)} encerram a disputa sobre ${x.disputa.tema}.`, a);
        // acordo (pela cooperação) ou esfriamento pelo tempo: só o acordo melhora uma relação que a disputa não tinha piorado aqui
        encerrarDisputa(s, a, b, s.turno >= x.disputa.ate ? 'esfriou' : 'diplomacia');
      }
      else if (x.disputa && s.turno % 12 === 8) evoluir(s, a, b, x, r);
      // disputas nascem de circunstâncias: mais provável onde já há atrito ou interesses sobrepostos
      else if (principais && s.turno % 12 === 8) disputar(s, a, b, 0.004 + x.rancor / 5000 + (r < -30 ? 0.004 : 0));
    }
    // entre vizinhos (todos os países): disputas de fronteira e de recursos, mais comuns onde a relação já é ruim
    if (s.turno % 12 === 8) for (const a of W().ISOS) for (const b of W().BASE[a].viz) {
      if (a > b || !W().BASE[b] || (IDS.includes(a) && IDS.includes(b))) continue;
      const r = rel(s, a, b);
      disputar(s, a, b, (W().relBase(a, b) > 20 ? 0.0003 : 0.002) + (r < -10 ? 0.015 : 0) + (s.lacos[par(a, b)]?.rancor || 0) / 3000);
    }
  }

  G.Memoria = { laco, ver, marcar, ancora, motivo, orientacao, passo, agressao, reconciliar };
})(globalThis);
