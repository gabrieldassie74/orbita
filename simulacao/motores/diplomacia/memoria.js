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

  // Motivo concreto para um conflito, menos os freios. Sem causa não há guerra.
  function motivo(s, a, b) {
    const x = ver(s, a, b), rel = s.relacoes[par(a, b)], P = s.paises;
    const regioes = Object.keys(D.SUB).filter((k) => s.influencia[k][a] >= 20 && s.influencia[k][b] >= 20);
    const causas = [];
    if (x.disputa) causas.push([0.6, `disputa sobre ${x.disputa.tema}`]);
    if (x.rancor > 20) causas.push([x.rancor / 100, x.guerras ? 'revanche de uma guerra anterior' : 'anos de hostilidade acumulada']);
    if (regioes.length >= 2) causas.push([Math.min(0.45, regioes.length * 0.1), `rivalidade por influência em ${D.SUB[regioes[0]][0]}`]);
    if (!causas.length) return { nota: 0, causa: null };
    const aliados = G.Motor.aliados(s, b).filter((o) => o !== a).length;
    const trocas = (D.COMERCIO[a][b] + D.COMERCIO[b][a]) / P[a].pib0 * 100;
    const freio = aliados * 0.15 + (P[b].nuclear ? 0.35 : 0) + (P[a].estabilidade < 35 ? 0.25 : 0) + (P[a].divida > P[a].pib * 1.3 ? 0.15 : 0) + Math.min(0.3, trocas * 0.05) + x.elo / 250;
    causas.sort((p, q) => q[0] - p[0]);
    return { nota: causas.reduce((t, c) => t + c[0], Math.max(0, -rel) / 100) - freio, causa: causas[0][1] };
  }

  function passo(s) {
    s.lacos ||= {};
    for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
      const a = IDS[i], b = IDS[j], k = par(a, b), x = laco(s, a, b);
      const acordos = s.acordos.filter((y) => par(y.de, y.para) === k).length;
      x.elo = lim(x.elo * 0.997 + acordos * 0.25 + (s.relacoes[k] > 30 ? 0.05 : 0), 0, 100);
      x.rancor = lim(x.rancor * (0.994 - x.elo * 0.00006) + (s.sancoes[a + '>' + b] || s.sancoes[b + '>' + a] ? 0.08 : 0) + (s.embargos?.[a + '>' + b] || s.embargos?.[b + '>' + a] ? 0.12 : 0), 0, 100);
      if (x.disputa && (s.turno >= x.disputa.ate || (x.elo > 45 && rnd(s) < 0.02))) {
        G.Motor.kit.registrar(s, 'acordo', `${W().nome(a)} e ${W().nome(b)} encerram a disputa sobre ${x.disputa.tema}.`, a);
        x.disputa = null; x.rancor *= 0.6;
      }
      // disputas nascem de circunstâncias: mais provável onde já há atrito ou interesses sobrepostos
      else if (!x.disputa && s.turno % 12 === 8 && rnd(s) < 0.004 + x.rancor / 5000 + (s.relacoes[k] < -30 ? 0.004 : 0)) {
        x.disputa = { tema: TEMAS[Math.floor(rnd(s) * TEMAS.length)], t: s.turno, ate: s.turno + 12 * (6 + Math.floor(rnd(s) * 20)) };
        G.Motor.kit.registrar(s, 'acordo', `Surge uma disputa entre ${W().nome(a)} e ${W().nome(b)} sobre ${x.disputa.tema}.`, a);
      }
    }
  }

  G.Memoria = { laco, ver, marcar, ancora, motivo, orientacao, passo };
})(globalThis);
