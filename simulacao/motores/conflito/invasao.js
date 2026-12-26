// Conflito · invasão e ocupação de regiões.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const { registrar, mudaRelacao, aleatorio } = G.Motor.kit;
  const { aliados, compromisso, dono, dominadas } = G.Motor;

  // Quem domina a região a defende, com ajuda dos seus aliados (a defesa mútua é automática; o ataque conjunto, não).
  function resistencia(s, id, k) {
    let r = D.BENEFICIOS[k].resistencia;
    const d = dono(s, k);
    if (d && d !== id) r += forca(s, d, k) * 0.25 + aliados(s, d).filter((o) => o !== id).reduce((t, o) => t + forca(s, o, k) * { total: 0.15, limitado: 0.07, nenhum: 0 }[compromisso(s, o, d)], 0);
    return r;
  }
  // Poder militar e tamanho da economia, reduzidos pela distância.
  function forca(s, id, k) {
    const p = s.paises[id], a = D.ALCANCE[id];
    return (p.defesa * 0.7 + Math.min(30, p.pib / 1000) + 1.5 * dominadas(s, id).length) * // influência dominante também é força
      (a.perto.includes(k) ? 1 : a.longe);
  }
  function chance(s, id, k, apoios = []) { // 0 = impossível
    const f = forca(s, id, k) + apoios.reduce((t, a) => t + forca(s, a.de, k) * (a.nivel === 'limitado' ? 0.12 : 0.35), 0), r = resistencia(s, id, k);
    return f < r * D.FORCA_MINIMA ? 0 : lim(0.5 + (f - r) / 60, 0.05, 0.9);
  }

  function invadir(s, id, k, apoios) {
    const p = s.paises[id], nome = D.PERFIS[id].nome, legal = (s.autorizacoes[id + '>' + k] || 0) > s.turno;
    const venceu = aleatorio(s) < chance(s, id, k, apoios);
    const anterior = s.ocupacoes[k]?.por;
    for (const o of aliados(s, id)) if (!apoios.some((a) => a.de === o)) mudaRelacao(s, id, o, -4); // o aliado que ficou de fora é cobrado
    for (const { de: o, nivel } of apoios) { // quem apoia divide o custo e a culpa; apoio limitado (logística) expõe menos
      s.paises[o].defesa -= nivel === 'limitado' ? 0.5 : 2;
      if (!legal && nivel === 'limitado') s.paises[o].prestigio -= 1;
      else if (!legal) { s.paises[o].prestigio -= 4; s.condenacoes[o] = Math.max(s.condenacoes[o] || 0, s.turno + 18); for (const x of IDS) if (x !== o && x !== id) mudaRelacao(s, o, x, -10); }
      registrar(s, 'guerra', `${D.PERFIS[o].nome} dá apoio ${nivel === 'limitado' ? 'limitado' : 'total'} à invasão de ${nome}.`, o);
    }
    p.defesa -= 4; // perdas do próprio invasor
    p.aprovacao -= legal ? 3 : 8;
    for (const o of IDS) if (o !== id) mudaRelacao(s, id, o, apoios.some((a) => a.de === o) ? 3 : aliados(s, id).includes(o) ? (legal ? 0 : -8) : legal ? -5 : -25);
    if (venceu) {
      s.ocupacoes[k] = { por: id, desde: s.turno, legal };
      const r = s.influencia[k];
      for (const o of Object.keys(r)) if (o !== id) r[o] *= 0.3;
      r[id] = Math.min(100 - Object.keys(r).reduce((t, o) => t + (o === id ? 0 : r[o]), 0), Math.max(r[id], 60));
    } else { p.defesa -= 4; p.prestigio -= 4; }
    registrar(s, 'guerra', `${nome} invade ${D.SUB[k][0]}${legal ? ' com' : ' SEM'} autorização da ONU: ${venceu ? (anterior ? 'expulsa o ocupante e toma o controle' : 'toma o controle') : 'a invasão fracassa'}.`, id);
    if (!legal) {
      p.prestigio -= 10; p.rupturas++;
      s.condenacoes[id] = s.turno + 36;
      registrar(s, 'onu', `Assembleia Geral condena ${nome}; sanções internacionais, ativos congelados e investigação no Tribunal Penal Internacional.`, id);
    }
  }

  function guerra(s) { // custos e ganhos que duram enquanto houver ocupação ou domínio
    for (const [k, o] of Object.entries(s.ocupacoes)) {
      const p = s.paises[o.por], meses = s.turno - o.desde, res = D.BENEFICIOS[k].resistencia;
      p.gastos.push({ c: res / 100 * 0.08, m: 1 }); // tropas e administração
      p.aprovacao -= Math.min(1.2, 0.2 + meses * 0.02);
      p.defesa -= res / 600;
      if (aleatorio(s) < res / 3000 + Math.max(0, 25 - p.aprovacao) / 500) {
        delete s.ocupacoes[k];
        s.influencia[k][o.por] *= 0.3; p.prestigio -= 5;
        registrar(s, 'guerra', `Resistência em ${D.SUB[k][0]} força a saída de ${D.PERFIS[o.por].nome}.`, o.por);
      }
    }
    for (const k of Object.keys(D.SUB)) {
      const id = dono(s, k);
      if (!id) continue;
      const p = s.paises[id], b = D.BENEFICIOS[k];
      p.tec += b.tec || 0; p.defesa += b.defesa || 0; p.prestigio += b.prestigio || 0; p.industria += b.industria || 0;
      if (b.energia && p.energiaImp > 0) p.energiaImp -= b.energia;
    }
  }

  G.Invasao = { resistencia, chance, invadir, guerra };
})(globalThis);
