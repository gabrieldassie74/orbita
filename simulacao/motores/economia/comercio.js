// Comércio mundial agregado entre todos os países, por setor. Recalculado aos poucos e quando algo muda.
// Parcelas e perfis são hipóteses do modelo (gravidade: tamanho, proximidade, relação, blocos e barreiras).
(function (G) {
  const D = G.Dados, W = G.Mundo, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const L = (t) => t.split(' ');
  const rnd = (s) => G.Motor.kit.aleatorio(s);
  const anotar = (s, tipo, texto, pais) => G.Motor.kit.registrar(s, tipo, texto, IDS.includes(pais) ? pais : null);
  const SETORES = { energia: 'Energia', alimentos: 'Alimentos', tecnologia: 'Tecnologia', industria: 'Indústria', materias: 'Matérias-primas', servicos: 'Serviços' };
  const FORTES = {
    energia: L('SAU RUS NOR ARE QAT KWT IRQ IRN NGA DZA AGO LBY KAZ VEN AZE OMN CAN USA AUS TKM GUY GNQ GAB COG'),
    alimentos: L('BRA USA ARG UKR AUS CAN NZL THA VNM PRY URY FRA NLD IDN CIV GHA KEN ETH UZB'),
    tecnologia: L('CHN USA KOR TWN JPN DEU NLD SGP ISR IRL MYS CHE SWE FIN'),
    industria: L('CHN DEU JPN KOR ITA MEX CZE POL TUR VNM THA IND BGD SVK HUN AUT'),
    materias: L('CHL AUS COD ZAF PER BRA ZMB MNG BOL BWA NAM GIN IDN RUS KAZ CHN MAR'),
    servicos: L('USA GBR CHE LUX IRL SGP IND FRA PHL PAN CYP MLT MUS')
  };
  const ABERTURA = { SGP: 1.2, HKG: 1.2, LUX: 1.1, IRL: 0.9, NLD: 0.75, BEL: 0.75, VNM: 0.8, DEU: 0.42, CHN: 0.2, USA: 0.11, BRA: 0.18, RUS: 0.25, IND: 0.22, JPN: 0.2 };
  const perfis = {};
  function perfil(iso) {
    if (perfis[iso]) return perfis[iso];
    const v = Object.fromEntries(Object.keys(SETORES).map((k) => [k, FORTES[k].includes(iso) ? 1 : 0.18]));
    const t = Object.values(v).reduce((a, b) => a + b, 0);
    return (perfis[iso] = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x / t])));
  }
  const abertura = (s, iso) => ABERTURA[iso] ?? lim(0.62 - Math.log10(W.cap(s, iso).pib + 10) * 0.09, 0.12, 0.55);

  // Barreiras: embargo corta tudo; sanção, guerra e tarifa reduzem.
  function barreira(s, a, b) {
    let f = 1;
    if (IDS.includes(a) && IDS.includes(b)) { // embargos, sanções e tarifas só existem entre os protagonistas
      if (s.embargos[a + '>' + b] || s.embargos[b + '>' + a]) return 0;
      if (s.sancoes[a + '>' + b] || s.sancoes[b + '>' + a]) f *= 0.4;
      f *= 1 - 0.12 * ((s.tarifas[a + '>' + b] || 0) + (s.tarifas[b + '>' + a] || 0));
    }
    if (s.nac[a]?.sancao > s.turno || s.nac[b]?.sancao > s.turno) f *= 0.6;
    return Math.max(0, f);
  }
  function afinidade(s, a, b, blocos, tratados) {
    const x = W.BASE[a], y = W.BASE[b], r = W.rel(s, a, b);
    let v = x.viz.includes(b) ? 4 : x.sub === y.sub ? 2.2 : W.regiaoDe(x.sub) === W.regiaoDe(y.sub) ? 1.5 : 1;
    v *= lim(1 + r / 120, 0.15, 1.8);
    if (blocos.some((m) => m.has(b))) v *= 1.7;
    if (tratados.has(b)) v *= 1.45;
    return v;
  }
  // Recalcula os principais parceiros e fornecedores de um país.
  function calcular(s, iso) {
    const c = W.cap(s, iso), export_ = c.pib * abertura(s, iso);
    const blocos = G.Org.atuantes(s, iso).filter((o) => o.tipo === 'economico').map((o) => new Set(o.membros));
    const tratados = new Set(W.vigentes(s, iso).filter((t) => t.tipo === 'comercio' || t.tipo === 'investimento').map((t) => (t.a === iso ? t.b : t.a)));
    for (const t of G.Org.tratadosDe(s, iso)) if (t.cat === 'comercio' || t.cat === 'economia') for (const i of t.partes) if (i !== iso) tratados.add(i);
    for (const i of G.Inic.parceirosComerciais(s, iso)) tratados.add(i); // contratos de iniciativas em vigor
    const pesos = [];
    for (const o of W.ISOS) {
      if (o === iso) continue;
      const b = barreira(s, iso, o);
      if (b) pesos.push([o, Math.pow(W.cap(s, o).pib, 0.85) * afinidade(s, iso, o, blocos, tratados) * b]);
    }
    pesos.sort((a, b) => b[1] - a[1]);
    const soma = pesos.reduce((a, x) => a + x[1], 0) || 1;
    // quem busca autonomia limita a concentração em um só parceiro
    const teto = W.prioridades(s, iso).autonomia > 0.7 ? 0.22 : 0.6;
    const p = pesos.slice(0, 8).map(([o, w]) => [o, Math.round(Math.min(teto, w / soma) * 1000) / 1000]);
    const meu = perfil(iso), falta = Object.keys(SETORES).filter((k) => meu[k] < 0.15);
    const forn = {};
    for (const k of falta) {
      const lista = pesos.slice(0, 60).map(([o, w]) => [o, w * perfil(o)[k]]).sort((a, b) => b[1] - a[1]).slice(0, 3), t = lista.reduce((a, x) => a + x[1], 0) || 1;
      forn[k] = lista.map(([o, w]) => [o, Math.round(w / t * 100) / 100]);
    }
    s.com[iso] = { x: Math.round(export_), p, f: forn };
  }

  function iniciar(s) {
    s.restricoes ||= [];
    if (!s.com) { s.com = {}; for (const i of W.ISOS) calcular(s, i); s.comSinal = assinatura(s); }
  }
  const assinatura = (s) => Object.keys(s.embargos).sort().join() + '|' + Object.keys(s.sancoes).sort().join() + '|' + s.guerras.map((g) => g.a + g.b).join() + '|' + Object.entries(s.tarifas).filter((x) => x[1]).map(([k, v]) => k + v).join() + '|' + s.restricoes.filter((r) => r.ate > s.turno).length;

  // Parcela do comércio de `iso` que passa por `o`.
  const parcela = (s, iso, o) => s.com[iso]?.p.find((x) => x[0] === o)?.[1] || 0;
  // Dependência em % do PIB.
  const dependencia = (s, iso, o) => parcela(s, iso, o) * abertura(s, iso) * 100;

  // Choque de parceiros e de fornecedores sobre o crescimento (pontos ao ano) e a inflação.
  function choque(s, iso) {
    const c = s.com[iso];
    let cresc = 0, inf = 0, causa = null;
    if (!c) return { cresc, inf, causa };
    const emCrise = (o) => s.nac[o]?.crise > s.turno || s.crises.some((x) => x.pais === o && (x.tipo === 'financeira' || x.tipo === 'instabilidade')) || s.guerras.some((g) => g.a === o || g.b === o);
    const ab = abertura(s, iso);
    for (const [o, w] of c.p) if (emCrise(o)) { const d = w * ab * 6; cresc -= d; if (d > 0.1) causa = `crise em ${W.nome(o)}, parceiro importante`; }
    for (const r of s.restricoes) {
      if (r.ate <= s.turno || r.de === iso) continue;
      const quota = c.f[r.setor]?.find((x) => x[0] === r.de)?.[1] || 0;
      if (quota > 0.15) { cresc -= quota * 1.2; inf += quota * (r.setor === 'energia' || r.setor === 'alimentos' ? 4 : 1.5); causa = `${W.nome(r.de)} restringe a venda de ${SETORES[r.setor].toLowerCase()}`; }
    }
    return { cresc: lim(cresc, -2.5, 0), inf: lim(inf, 0, 6), causa };
  }

  function passo(s) {
    s.restricoes = s.restricoes.filter((r) => r.ate > s.turno);
    const sinal = assinatura(s);
    const mudou = sinal !== s.comSinal;
    s.comSinal = sinal;
    W.ISOS.forEach((i, k) => { if (k % 12 === s.turno % 12 || (mudou && IDS.includes(i))) calcular(s, i); });
    // países em guerra ou crise grave seguram a venda do que produzem
    if (s.turno % 3 === 0) {
      const apertados = W.ISOS.filter((o) => ['energia', 'alimentos', 'materias', 'tecnologia'].some((k) => FORTES[k].includes(o)) && (s.guerras.some((g) => g.a === o || g.b === o) || s.nac[o]?.crise > s.turno || s.crises.some((c) => c.pais === o && (c.tipo === 'seca' || c.tipo === 'instabilidade'))));
      const i = apertados[Math.floor(rnd(s) * apertados.length)];
      const setor = ['energia', 'alimentos', 'materias', 'tecnologia'].find((k) => FORTES[k].includes(i));
      const emGuerra = s.guerras.some((g) => g.a === i || g.b === i), crise = s.nac[i]?.crise > s.turno || s.crises.some((c) => c.pais === i && (c.tipo === 'seca' || c.tipo === 'instabilidade'));
      if (i && setor && (emGuerra || crise) && !s.restricoes.some((r) => r.de === i) && rnd(s) < 0.25) {
        s.restricoes.push({ de: i, setor, ate: s.turno + 12, t: s.turno });
        anotar(s, 'crise', `${W.nome(i)} restringe as exportações de ${SETORES[setor].toLowerCase()}. Causa: ${emGuerra ? 'guerra' : 'crise interna'}.`, i);
      }
    }
  }
  G.Comercio = { SETORES, iniciar, calcular, passo, parcela, dependencia, choque, abertura, perfil };
})(globalThis);
