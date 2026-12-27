// Diplomacia · Conselho de Segurança.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const par = (a, b) => [a, b].sort().join('-');
  const { registrar, mudaRelacao, aleatorio } = G.Motor.kit;

  // Conselho de Segurança: o pedido fica em pauta e é votado no mês seguinte pelos outros quatro.
  // EUA, China e Rússia têm veto. Passa sem veto e com mais votos a favor do que contra.
  // O Conselho é um órgão da organização universal (a ONU ou a sucessora dela): sem ela, não há Conselho, e o
  // veto é o que a organização dá a cada um (uma reforma que redistribui o poder muda quem veta).
  const organizacao = (s) => (s.orgs || []).find((o) => !o.fim && G.Org.papel(o) === 'ONU');
  function conselho(s) {
    const o = organizacao(s);
    return o ? { org: o, veto: IDS.filter((i) => o.veto.includes(i)), membros: IDS.filter((i) => o.membros.includes(i)) } : null;
  }

  // Chance de cada cadeira de uma região votar a favor: sobe com a influência de quem pede e cai com a de quem é contra.
  function apoioRegional(s, de, k, contra = []) {
    const r = s.influencia[k], rival = Math.max(0, ...contra.map((o) => r[o]));
    return lim(0.2 + r[de] * 0.017 - rival * 0.012, 0.02, 0.95);
  }
  const votosEsperados = (s, de) => Object.entries(D.CADEIRAS).reduce((t, [k, n]) => t + n * apoioRegional(s, de, k), 0);
  function pedirONU(s, id, k) {
    const c = conselho(s);
    if (!c || !c.membros.includes(id) || s.resolucoes.some((r) => r.de === id && r.regiao === k)) return;
    s.resolucoes.push({ id: 'R' + s.seq++, de: id, regiao: k, t: s.turno });
    registrar(s, 'onu', `${D.PERFIS[id].nome} pede ao Conselho de Segurança autorização para intervir em ${D.SUB[k][0]}.`, id);
  }
  function apurar(s, votos) {
    const c = conselho(s);
    s.resolucoes = s.resolucoes.filter((r) => {
      if (r.t >= s.turno) return true;
      if (!c) { registrar(s, 'onu', `O pedido de ${D.PERFIS[r.de].nome} para ${D.SUB[r.regiao][0]} cai: não há mais organização universal nem Conselho de Segurança.`, r.de); return false; }
      const v = Object.fromEntries(IDS.filter((o) => o !== r.de).map((o) => [o, ['favor', 'contra'].includes(votos?.[o]?.[r.id]) ? votos[o][r.id] : 'abstencao']));
      const conta = (x) => Object.values(v).filter((y) => y === x).length;
      const vetos = c.veto.filter((o) => v[o] === 'contra');
      const contra = Object.keys(v).filter((o) => v[o] === 'contra');
      let regionais = 0;
      for (const [k, n] of Object.entries(D.CADEIRAS)) for (let i = 0; i < n; i++) if (aleatorio(s) < apoioRegional(s, r.de, k, contra)) regionais++;
      const total = 1 + conta('favor') + regionais; // quem pede vota a favor
      const passou = !vetos.length && total >= D.MAIORIA_ONU;
      if (passou) s.autorizacoes[r.de + '>' + r.regiao] = s.turno + 12;
      registrar(s, 'onu', `Conselho de Segurança ${passou ? 'APROVA' : 'rejeita'} o pedido de ${D.PERFIS[r.de].nome} para ${D.SUB[r.regiao][0]}: ${Object.entries(v).map(([o, x]) => `${o} ${x === 'favor' ? 'a favor' : x === 'contra' ? 'contra' : 'abstém'}`).join(', ')}; outras regiões ${regionais} de 10. Total ${total} de 15, precisa de ${D.MAIORIA_ONU}${vetos.length ? ', mas houve veto' : ''}.`, r.de);
      return false;
    });
  }

  G.ONU = { conselho, votosEsperados, pedirONU, apurar };
})(globalThis);
