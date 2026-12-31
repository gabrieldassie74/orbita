// Diplomacia · defesa coletiva. O ataque a um membro obriga consulta e auxílio; cada país decide quanto. Ninguém entra em guerra sozinho.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const nome = (i) => G.Mundo.nome(i);
  const CLAUSULAS = { OTAN: 'artigo 5', 'Tratado de Segurança Coletiva (CSTO)': 'artigo 4' };

  // Um mês depois do ataque, quem a avaliação previu que ajudaria se apresenta; a força deles já está na conta da guerra.
  function passo(s) {
    for (const g of s.guerras) {
      if (g.defesa || s.turno <= g.t) continue; // um mês de consultas
      g.defesa = true;
      const entram = (g.aliados || []).map((x) => x.o);
      for (const i of entram) {
        if (IDS.includes(i) && !g.apoios[i]) g.apoios[i] = { lado: g.b, nivel: 'limitado' };
        G.Mundo.mudaRel(s, i, g.a, -10);
      }
      const alianca = (s.orgs || []).find((x) => !x.fim && x.tipo === 'defesa' && x.membros.includes(g.b) && !x.membros.includes(g.a));
      const negam = alianca ? alianca.membros.filter((i) => IDS.includes(i) && i !== g.b && !entram.includes(i)) : [];
      for (const i of negam) { s.paises[i].prestigio -= 4; G.Mundo.mudaRel(s, i, g.b, -15); }
      if (entram.length || negam.length) {
        const lista = entram.slice(0, 6).map(nome).join(', ') + (entram.length > 6 ? ` e mais ${entram.length - 6}` : '');
        G.Motor.kit.registrar(s, 'guerra', `${alianca ? `${alianca.nome} invoca o ${CLAUSULAS[alianca.nome] || 'compromisso de defesa mútua'} em favor de ${nome(g.b)}` : `Defesa de ${nome(g.b)}`}: ${entram.length ? 'ajudam ' + lista : 'ninguém ajuda'}${negam.length ? `; ${negam.map(nome).join(', ')} nega auxílio` : ''}.`, IDS.includes(g.b) ? g.b : null);
      }
    }
  }
  G.Defesa = { passo, CLAUSULAS };
})(globalThis);
