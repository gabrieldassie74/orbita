// Conflito · forças armadas dos 197 países e a avaliação feita ANTES de atacar.
// A mesma conta que pesa na decisão rege a guerra depois: quem defende, com quanto, e o que o ataque custa.
// Os pontos de partida vêm de dados/militar.js; os coeficientes são hipóteses do modelo.
(function (G) {
  const D = G.Dados, W = () => G.Mundo, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const um = (v) => Math.round(v * 100) / 100;
  const DEP = 0.08; // o equipamento e o preparo se desgastam 8% ao ano: sem verba, a força encolhe

  // ---------- retrato de cada país ----------
  const eco = (s, i) => {
    const p = s.paises[i];
    if (p) return { pib: p.pib, pop: p.pop, tec: p.tec, ind: p.industria, estab: p.estabilidade, infra: G.Economia.media(p.geo.infra), divida: p.divida / p.pib * 100 };
    const n = s.nac[i];
    return { pib: n.pib, pop: n.pop, tec: n.tec, ind: n.ind, estab: n.estab, infra: 30 + n.tec * 0.5, divida: n.divida ?? 0 }; // a dívida que o modelo acompanha (a das crises fiscais); sem dado, sem penalidade
  };
  const nuclear = (s, i) => !!(s.paises[i]?.nuclear || s.arsenais?.includes(i));

  function iniciar(s) {
    if (s.mil) return;
    s.mil = {};
    for (const i of W().ISOS) {
      const [g, , pct, , efet, , manuf, , g14, compra] = G.DadosMilitares[i] || [];
      const e = eco(s, i), base = s.paises[i] ? s.paises[i].militar : pct ?? 1.5; // sem dado publicado: hipótese de 1,5% do PIB
      const gasto = g ?? e.pib * base / 100;
      s.mil[i] = {
        k: (gasto + (g14 ?? gasto)) / 2 / DEP, g: base,
        n: efet ?? e.pop * 2.5, // milhares; sem dado: hipótese de 0,25% da população
        c: lim(Math.pow(compra ?? 1.8, 0.6), 0.8, 2.2), pc0: e.pib * 1000 / Math.max(0.1, e.pop), // o que o mesmo dólar compra ali
        mr: manuf != null ? lim(manuf / Math.max(1, e.pib * e.ind / 100), 0.3, 1.8) : 1
      };
    }
    s.mil.ref = bruta(s, 'USA');
    for (const i of IDS) { s.paises[i].defesa = indice(s, i); s.mil[i].d = s.paises[i].defesa; }
  }

  // Capacidade: equipamento acumulado (gasto, ajustado pelo custo local), efetivo, tecnologia, logística, indústria e coesão.
  function bruta(s, i) {
    const m = s.mil[i], e = eco(s, i), pc = e.pib * 1000 / Math.max(0.1, e.pop);
    const custo = 1 + (m.c - 1) * Math.min(1, Math.pow(m.pc0 / Math.max(500, pc), 0.5)); // enriquecer encarece
    const industria = 0.8 + 0.2 * Math.min(1, e.pib * e.ind / 100 * m.mr / 1000);
    return Math.pow(m.k * custo + 0.5, 0.45) * Math.pow(m.n + 10, 0.25) * (0.5 + e.tec / 100) * (0.6 + e.infra / 200) * industria * (0.85 + 0.15 * e.estab / 100);
  }
  // Índice usado pelo resto do jogo (EUA em 2025 = 90).
  const indice = (s, i) => lim(90 * Math.pow(bruta(s, i) / s.mil.ref, 0.5), 1, 300);
  const forca = (s, i) => (s.paises[i] ? s.paises[i].defesa + s.paises[i].espaco * 2 : indice(s, i));
  const SENSIB = 1 / (0.45 * 0.5); // quanto o equipamento precisa mudar para o índice mudar 1%
  const desgastar = (s, i, fracao) => { s.mil[i].k *= 1 - fracao; s.mil[i].n *= 1 - fracao / 2; if (s.paises[i]) { s.paises[i].defesa = indice(s, i); s.mil[i].d = s.paises[i].defesa; } };

  // ---------- quem defende o alvo ----------
  function proximidade(s, a, b) {
    const x = W().BASE[a], y = W().BASE[b];
    if (x.viz.includes(b)) return 1;
    if (x.sub === y.sub) return 0.8;
    if (W().regiaoDe(x.sub) === W().regiaoDe(y.sub)) return 0.6;
    return 0.25 + Math.min(0.45, s.mil[a].k / 12000); // só quem tem muito equipamento projeta força longe
  }
  // Aliados de defesa (organizações, acordos e pactos), potências amigas e vizinhos. Cada um tem uma chance de entrar:
  // a avaliação conta a ajuda esperada (força × chance); quem entra de fato só se sabe quando a guerra começa.
  function defensores(s, a, b) {
    const laco = new Map();
    for (const o of s.orgs || []) if (!o.fim && o.tipo === 'defesa' && o.membros.includes(b) && !o.membros.includes(a) && !o.suspensos.includes(b))
      for (const i of o.membros) if (i !== b && !o.suspensos.includes(i)) laco.set(i, o.nome);
    for (const x of s.acordos) if (x.tipo === 'defesa' && (x.de === b || x.para === b)) laco.set(x.de === b ? x.para : x.de, 'aliança direta');
    for (const t of s.tratados || []) if (t.status === 'vigente' && t.tipo === 'defesa' && (t.a === b || t.b === b)) laco.set(t.a === b ? t.b : t.a, 'pacto de defesa');
    // potências que preferem o alvo e vizinhos dele que temem o agressor (equilíbrio de poder)
    for (const i of ['USA', 'CHN', 'RUS', 'IND', 'GBR', 'FRA', 'DEU', 'JPN', 'BRA', 'TUR']) if (!laco.has(i) && i !== b && W().rel(s, i, b) - W().rel(s, i, a) > 30) laco.set(i, null);
    for (const i of W().BASE[b].viz) if (W().BASE[i] && !laco.has(i) && W().rel(s, i, b) > 0 && W().rel(s, i, a) < W().rel(s, i, b)) laco.set(i, null);
    laco.delete(a);
    const res = [];
    for (const [i, via] of laco) {
      let p = 0.4 + (W().rel(s, i, b) - W().rel(s, i, a)) / 150 + (via ? 0.2 : 0);
      if (nuclear(s, a) && !nuclear(s, i)) p -= 0.1;
      if (s.paises[i] && G.Motor.compromisso(s, i, b) === 'nenhum') p = 0;
      if (s.guerras.some((g) => g.a === i || g.b === i)) p -= 0.2;
      if (p >= 0.25) res.push({ o: i, via, p: um(Math.min(1, p)), f: forca(s, i) * (via ? 0.22 : 0.08) * proximidade(s, i, b) });
    }
    return res.sort((x, y) => y.f * y.p - x.f * x.p);
  }

  // Parte da economia mundial que tende a punir a agressão (pesa mais quem exporta).
  function sancoes(s, a, b) {
    let contra = 0, total = 0;
    for (const i of GRANDES) if (i !== a && i !== b) { const pib = eco(s, i).pib; total += pib; if (W().rel(s, i, b) - W().rel(s, i, a) > -15) contra += pib; } // a agressão é condenada por quem não é próximo do agressor
    return total ? contra / total : 0;
  }
  const GRANDES = 'USA CHN DEU JPN IND GBR FRA ITA BRA CAN RUS KOR MEX AUS ESP IDN TUR SAU NLD CHE POL NGA EGY ZAF IRN ARG PAK BGD VNM ARE'.split(' ');

  // Forças efetivas dos dois lados, iguais na previsão e na guerra.
  function lados(s, a, b, aliados, coligados = []) {
    const e = eco(s, a), sustento = 1 - (e.divida > 110 ? 0.1 : 0) - (e.estab < 40 ? 0.15 : 0);
    const fa = (forca(s, a) * proximidade(s, a, b) * sustento + Math.min(160, coligados.reduce((t, x) => t + x.f, 0))) * (nuclear(s, b) ? 0.6 : 1);
    const reforco = Math.min(160, aliados.reduce((t, x) => t + x.f, 0));
    return [fa, forca(s, b) * 1.25 + reforco, reforco];
  }
  const chanceDe = (fa, fd) => lim(Math.pow(fa, 3.2) / (Math.pow(fa, 3.2) + Math.pow(fd, 3.2)), 0.01, 0.97);
  // Chance prevista: média sobre o quanto a resistência pode surpreender (a mesma faixa sorteada quando a guerra começa).
  const MORAL = [0.57, 0.75, 1, 1.32, 1.75];
  const prevista = (fa, fd) => MORAL.reduce((t, m) => t + chanceDe(fa, fd * m), 0) / MORAL.length;

  // Inteligência imperfeita: cada governo erra, a cada ano, sobre a força que vai enfrentar; os mais audazes subestimam mais.
  function erro(s, a, b) {
    let h = 2166136261 ^ s.semente;
    for (const c of `${a}>${b}:${Math.floor(s.turno / 12)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return Math.exp((((h >>> 0) % 1001) / 1000 - 0.5) * 1.1 - (audacia(s, a) - 5) * 0.025);
  }
  // Governo de linha dura: nacionalista, ou (entre os cinco) de orientação audaz.
  const durao = (s, i) => (s.paises[i] ? G.Memoria.orientacao(s, i).audacia > 1 : s.nac[i].linha === 'nacionalista');
  // O custo político de não agir: uma disputa grave ou uma perda sofrida pesam, e mais sobre quem fez disso bandeira.
  function pressao(s, a, b) {
    const x = G.Memoria.ver(s, a, b);
    const causa = Math.max(x.disputa ? Math.max(0, (x.disputa.grav ?? 1) - 0.4) / 0.6 : 0, (x.v?.[a] || 0) / 80);
    return Math.min(1, causa) * (durao(s, a) ? 0.6 : 0.2);
  }
  // Só lê o mundo (nada de sorteio): pode ser consultada por qualquer governo, inclusive pela IA.
  function avaliar(s, a, b) {
    const esperado = (l) => l.map((x) => ({ ...x, f: x.f * x.p }));
    const coligados = G.Recuperacao.parceiros(s, a, b), ids = new Set(coligados.map((x) => x.o));
    const aliados = defensores(s, a, b).filter((x) => !ids.has(x.o)), [fa, fd, reforco] = lados(s, a, b, esperado(aliados), esperado(coligados)), chance = prevista(fa, fd * erro(s, a, b)); // a chance que o governo acredita ter
    const m = G.Memoria.motivo(s, a, b), sanc = sancoes(s, a, b), e = eco(s, a);
    const custo = fd / (fa + fd);
    const fragil = (e.estab < 40 ? 0.3 : 0) + (e.divida > 130 ? 0.2 : 0) + (s.paises[a] && s.paises[a].aprovacao < 30 ? 0.15 : 0);
    const nuc = (nuclear(s, b) ? 0.9 : 0) + (aliados.some((x) => x.via && nuclear(s, x.o)) ? 0.3 : 0);
    // Só um motivo grave compensa o desgaste de abrir uma guerra, mesmo contra um alvo fraco.
    const u = chance * (0.2 + 1.5 * m.nota) - (1 - chance) * 0.7 - custo * 0.3 - sanc * 0.4 - fragil - nuc - 0.4 + pressao(s, a, b); // quanto mais grave o motivo, mais risco se aceita
    // o mesmo cálculo sem ninguém de fora: serve para saber se foram terceiros que dissuadiram
    const sozinho = prevista(fa, forca(s, b) * 1.25 * erro(s, a, b));
    const semTerceiros = sozinho * (0.2 + 1.5 * m.nota) - (1 - sozinho) * 0.7 - (forca(s, b) * 1.25 / (fa + forca(s, b) * 1.25)) * 0.3 - fragil - (nuclear(s, b) ? 0.9 : 0) - 0.4 + pressao(s, a, b);
    return { a, b, coligados, semTerceiros, chance, real: prevista(fa, fd), fa, fd, reforco, aliados, sancoes: sanc, custo, nota: m.nota, causa: m.causa, utilidade: u };
  }

  // Alvos que o governo tem motivo para considerar: disputas, mágoas e rivalidades, nunca um país qualquer.
  // Laços de cada país, numa única varredura.
  function porPais(s) {
    const m = {};
    for (const k in s.lacos) { const l = s.lacos[k]; if (!l.disputa && !(l.rancor > 0.5)) continue; const i = k.indexOf('-'), x = k.slice(0, i), y = k.slice(i + 1); (m[x] ||= []).push([y, l]); (m[y] ||= []).push([x, l]); }
    return m;
  }
  function alvos(s, a, indiceLacos = porPais(s)) {
    const cand = new Set();
    for (const [o, l] of indiceLacos[a] || []) if (l.disputa || l.rancor > 30 || l.v?.[a] > 20) cand.add(o);
    if (IDS.includes(a)) for (const o of IDS) cand.add(o);
    cand.delete(a);
    const res = [];
    for (const b of cand) {
      if (G.Politica.validarAtaque(s, a, b) || W().rel(s, a, b) >= -25) continue;
      const m = G.Memoria.motivo(s, a, b);
      if (!m.causa || m.nota <= 0.3) continue;
      res.push(avaliar(s, a, b));
    }
    return res.sort((x, y) => y.utilidade - x.utilidade);
  }
  const limiar = (audacia) => 0.3 - audacia * 0.025;
  // Probabilidade, por ano, de um governo que já julga a guerra vantajosa de fato declará-la.
  const disposicao = (av, audacia) => (av.utilidade <= limiar(audacia) ? 0 : Math.min(0.35, (av.utilidade - limiar(audacia)) * 0.25 * (0.4 + audacia / 10)));
  // Temperamento dos governos sem ficha própria: muda a cada ciclo político e de partida para partida.
  function audacia(s, i) {
    if (s.paises[i]) return Math.max(1, D.PERFIS[i].risco + G.Memoria.orientacao(s, i).audacia);
    let h = 2166136261 ^ s.semente;
    for (const c of `${i}:${Math.floor(s.turno / 96)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return 1 + ((h >>> 0) % 9);
  }

  // O agredido procura proteção: um pacto com a potência mais forte que desconfia do agressor e o aceita.
  function buscarAliado(s, i, lacos) {
    const ferida = (lacos || []).filter(([, l]) => (l.v?.[i] || 0) > 20).sort((a, b) => b[1].v[i] - a[1].v[i])[0];
    if (!ferida || rnd(s) >= 0.3) return;
    const agressor = ferida[0];
    const o = GRANDES.filter((o) => o !== i && o !== agressor && W().rel(s, o, agressor) < -15 && W().rel(s, o, i) > -5 && !(s.tratados || []).some((t) => t.status === 'vigente' && t.tipo === 'defesa' && ((t.a === i && t.b === o) || (t.a === o && t.b === i))))
      .sort((x, y) => forca(s, y) - forca(s, x))[0];
    if (o) W().firmar(s, i, o, 'defesa', 0.5);
  }

  // ---------- evolução mensal ----------
  function passo(s) {
    iniciar(s);
    const ano = s.turno % 12 === 2, lacos = ano ? porPais(s) : null;
    for (const i of W().ISOS) {
      const m = s.mil[i], e = eco(s, i);
      if (s.paises[i]) { // efeitos das ações e acordos sobre a defesa viram capacidade, sem voltar a um valor fixo
        const p = s.paises[i], delta = p.defesa - m.d;
        if (Math.abs(delta) > 1e-9) m.k *= lim(Math.pow(lim((m.d + delta) / Math.max(1, m.d), 0.5, 1.5), SENSIB), 0.2, 3);
      }
      m.k += e.pib * m.g / 100 / 12 - m.k * DEP / 12;
      if (ano) { // orçamento: reage a ameaças e apertos, e deriva com as escolhas de cada país
        const guerra = s.guerras.some((g) => g.a === i || g.b === i);
        const ameaca = guerra ? 1 : Math.min(1, (lacos[i] || []).reduce((t, [, l]) => t + (l.disputa ? 0.4 : 0) + l.rancor / 150, 0));
        const ferida = Math.min(1, (lacos[i] || []).reduce((t, [, l]) => t + (l.v?.[i] || 0) / 60, 0)); // quem foi agredido se rearma
        const alvo = 1.6 + ameaca * 2.5 + ferida * 2 - (e.divida > 120 ? 0.4 : 0) - (e.estab < 35 ? 0.3 : 0);
        m.g = lim(m.g + (alvo - m.g) * 0.06 + (rnd(s) - 0.5) * 0.3, 0.2, 9);
        const efetivo = e.pop * (2 + ameaca * 3); // mobilização possível, em milhares
        m.n += (efetivo - m.n) * 0.04;
        if (s.paises[i]) s.paises[i].militar = um(m.g);
        buscarAliado(s, i, lacos[i]);
      }
      if (s.paises[i]) { s.paises[i].defesa = indice(s, i); m.d = s.paises[i].defesa; }
    }
  }

  // Quem pode cogitar uma guerra: tem forças armadas e orçamento para elas, e um governo de pé. Se compensa, e o que
  // custa (força, aliados, sanções, fragilidade, arsenais), é a avaliação de risco que decide, não o tamanho do país.
  const podeIniciar = (s, i) => s.mil[i].n > 0 && s.mil[i].g > 0 && eco(s, i).estab >= 30;

  // Uma vez por ano, cada país fora dos cinco pesa seus motivos (os cinco decidem pela própria pauta).
  function decidir(s) {
    const lacos = porPais(s);
    for (let k = s.turno % 12; k < W().ISOS.length; k += 12) {
      const a = W().ISOS[k];
      if (!lacos[a] || s.ocupados?.[a] || G.Politica.inimigos(s, a).length || !podeIniciar(s, a)) continue;
      const todos = alvos(s, a, lacos), corte = limiar(audacia(s, a));
      for (const v of todos) if (v.utilidade <= corte && v.semTerceiros > corte) registrarEvitada(s, a, v.b, 'dissuasão', v.aliados[0]?.o ?? null);
      const av = todos[0];
      if (!IDS.includes(a) && av && rnd(s) < disposicao(av, audacia(s, a)) && !intervir(s, a, av.b)) G.Politica.atacar(s, a, av.b);
    }
  }
  function registrarEvitada(s, a, b, como, terceiro) {
    const lista = (s.evitadas ||= []);
    if (lista.some((x) => x.como === como && x.a === a && x.b === b && s.turno - x.t < 120)) return false;
    lista.push({ a, b, t: s.turno, como, terceiro });
    if (lista.length > 300) lista.shift();
    return true;
  }
  // Antes dos primeiros tiros, uma potência com acesso ao agressor pode barrar a guerra.
  function intervir(s, a, b) {
    const o = GRANDES.filter((o) => o !== a && o !== b && W().rel(s, o, a) > 10 && W().rel(s, o, b) > -10).sort((x, y) => forca(s, y) - forca(s, x))[0];
    if (!o) return false;
    const chance = lim(0.1 + W().rel(s, o, a) / 250 + (forca(s, o) > forca(s, a) ? 0.12 : 0) - (audacia(s, a) - 5) * 0.02, 0, 0.5);
    if (rnd(s) >= chance) return false;
    (s.treguas ||= {})[par(a, b)] = s.turno + 36;
    const d = G.Memoria.ver(s, a, b).disputa;
    if (d) d.grav = (d.grav ?? 1) * 0.6;
    registrarEvitada(s, a, b, 'mediação', o);
    G.Motor.kit.registrar(s, 'acordo', `${W().nome(o)} intervém e evita uma guerra entre ${W().nome(a)} e ${W().nome(b)}.`, IDS.includes(a) ? a : null);
    return true;
  }

  G.Forcas = { podeIniciar, durao, pressao, iniciar, passo, decidir, intervir, forca, bruta, indice, desgastar, nuclear, eco, proximidade, defensores, sancoes, lados, chanceDe, avaliar, alvos, limiar, disposicao, audacia };
})(globalThis);
