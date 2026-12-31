// Diplomacia · reconhecimento de governos: depois de uma ruptura, cada potência decide se reconhece o novo governo.
(function (G) {
  const IDS = G.Dados.IDS, W = () => G.Mundo;
  const contestado = (s, iso) => s.nac[iso]?.contestado > s.turno;

  function posicionar(s, id, iso, reconhece) {
    const n = s.nac[iso];
    (n.reconhecem ||= {})[id] = reconhece;
    W().mudaRel(s, id, iso, reconhece ? 10 : -20);
    if (!reconhece) n.estab = Math.max(5, n.estab - 3);
    G.Motor.kit.registrar(s, 'politica', `${W().nome(id)} ${reconhece ? 'reconhece' : 'não reconhece'} o novo governo de ${W().nome(iso)}.`, id);
  }
  // Quem não se manifesta em seis meses segue a afinidade; um governo nacionalista é mais contestado por quem já era distante.
  function passo(s) {
    for (const [iso, n] of Object.entries(s.nac)) {
      if (!n.contestado || n.decidido || s.turno - (n.contestado - 36) < 6) continue;
      n.decidido = true;
      for (const id of IDS) if (n.reconhecem?.[id] === undefined && !s.ia) posicionar(s, id, iso, W().rel(s, id, iso) > (n.linha === 'nacionalista' ? 0 : -25));
    }
  }
  function ruptura(s, iso) { Object.assign(s.nac[iso], { contestado: s.turno + 36, decidido: false, reconhecem: {} }); }
  G.Reconhecimento = { contestado, posicionar, passo, ruptura };
})(globalThis);
