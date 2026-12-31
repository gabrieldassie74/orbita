// Conflito · operações secretas, denúncias e blefes descobertos.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const { registrar, mudaRelacao, aleatorio } = G.Motor.kit;
  const { parceiros } = G.Motor;

  function expor(s, seg, por) {
    seg.publico = true;
    const autor = D.PERFIS[seg.autor].nome, vit = D.PERFIS[seg.vitima].nome;
    mudaRelacao(s, seg.autor, seg.vitima, seg.tipo === 'sabotagem' ? -30 : -18);
    s.paises[seg.autor].prestigio -= seg.tipo === 'sabotagem' ? 6 : 3;
    Object.assign(registrar(s, 'blefe', `${por ? D.PERFIS[por].nome + ' informa: ' : 'Descoberto: '}${autor} fez ${seg.tipo} contra ${vit}.`, seg.autor) || {}, { alvo: seg.vitima, acao: seg.tipo === 'sabotagem' ? 'sabotar' : 'espionar' });
  }

  // Operações secretas não geram registro público. Só viram notícia se forem descobertas ou contadas.
  function operar(s, id, a, tipo) {
    const p = s.paises[id], v = s.paises[a];
    const seg = { id: 'S' + s.seq++, autor: id, vitima: a, tipo: tipo === 'sabotar' ? 'sabotagem' : 'espionagem', t: s.turno, sabem: [], publico: false };
    seg.deuCerto = aleatorio(s) < lim(0.6 + (p.espaco - v.espaco) * 0.08 + (p.tec - v.tec) / 300, 0.2, 0.9);
    if (seg.deuCerto && tipo === 'sabotar') { v.tec -= 2; v.choque -= 0.4; v.industria -= 0.3; }
    s.segredos.push(seg);
    for (const o of parceiros(s, a)) if (o !== id && aleatorio(s) < 0.1 + s.paises[o].espaco * 0.1) seg.sabem.push(o);
    if (aleatorio(s) < (tipo === 'sabotar' ? 0.2 : 0.08) + v.espaco * 0.05) expor(s, seg);
  }
  function informar(s, id, a) {
    for (const seg of s.segredos) if (!seg.publico && seg.vitima === a && seg.sabem.includes(id)) { mudaRelacao(s, id, a, 8); mudaRelacao(s, id, seg.autor, -8); expor(s, seg, id); }
  }

  function descobrirFarsas(s) {
    s.segredos = s.segredos.filter((x) => s.turno - x.t < 12);
    s.farsas = s.farsas.filter((f) => {
      if (f.t >= s.turno) return true;
      // satélites de quem foi enganado, ou de rivais, ajudam a descobrir
      const vigia = Math.max(...IDS.filter((o) => o !== f.de && (!f.alvo || o === f.alvo)).map((o) => s.paises[o].espaco));
      if (aleatorio(s) >= 0.04 + 0.025 * vigia) return s.turno - f.t < 24; // depois de 2 anos, ninguém mais descobre
      const nome = D.PERFIS[f.de].nome;
      s.paises[f.de].prestigio -= 5; s.paises[f.de].aprovacao -= 1;
      if (f.regiao) {
        s.influencia[f.regiao][f.de] = Math.max(0, s.influencia[f.regiao][f.de] - f.ganho * 1.8);
        registrar(s, 'blefe', `Descoberto: ${nome} mentiu para ${D.SUB[f.regiao][0]} e perde influência.`, f.de);
      } else {
        mudaRelacao(s, f.de, f.alvo, -20);
        registrar(s, 'blefe', `Descoberto: a ameaça de ${nome} contra ${D.PERFIS[f.alvo].nome} era blefe.`, f.de);
      }
      return false;
    });
    for (const r of Object.values(s.coacao)) for (const o of Object.keys(r)) r[o] *= 0.95;
  }

  G.Espionagem = { expor, operar, informar, descobrirFarsas };
})(globalThis);
