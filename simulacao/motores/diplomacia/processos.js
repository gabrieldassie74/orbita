// Diplomacia · processos das instituições: abrem sozinhos, são votados, viram medidas e são cobrados. Vivem em s.procs.
(function (G) {
  const D = G.Dados, IDS = D.IDS;
  const nome = (i) => G.Mundo.nome(i);
  const anotar = (s, texto, pais, tipo = 'acordo') => G.Motor.kit.registrar(s, tipo, texto, IDS.includes(pais) ? pais : null);
  const INTERVALO = 72, ABERTOS_POR_ORG = 2, ABERTOS_NO_MUNDO = 14;

  function iniciar(s) {
    s.procs ||= []; s.seqProc ||= 1; s.cooldown ||= {};
    for (const [n, tipo, regra, fora] of s.agencias ? [] : G.Instituicoes.AGENCIAS) // criadas uma vez: se forem extintas, não renascem sozinhas
     if (!s.orgs.some((o) => (o.funcao || o.nome) === n)) {
      const onu = s.orgs.find((o) => !o.fim && (o.funcao || o.nome) === 'ONU');
      s.orgs.push({ id: 'I' + n, nome: n, tipo, tecnica: true, membros: onu.membros.filter((i) => !fora.split(' ').includes(i)), fundadores: null, desde: null, lider: null, regra, veto: n === 'OMS' ? [] : ['USA'], efet: 60, contrib: 0.01, suspensos: [], hist: [], fim: null });
    }
    s.agencias = true;
  }

  const aberto = (p) => p.status === 'negociacao' || p.status === 'em_execucao';
  const orgDe = (s, p) => s.orgs.find((o) => o.id === p.org);
  const membros = (o) => o.membros.filter((i) => !o.suspensos.includes(i));

  // Voto de cada membro pelo interesse (ou pelo que o governo declarou) e contagem pela regra da instituição.
  function apurar(s, o, p, T) {
    const v = membros(o), voto = v.map((i) => [i, G.Negociacao.decidir(p, i, () => T.interesse(s, p, i) > (o.regra === 'consenso' ? -0.15 : 0.1))]);
    const favor = voto.filter((x) => x[1]).length;
    const vetoEm = o.veto;
    const veto = voto.find(([i, ok]) => !ok && vetoEm.includes(i) && !((o.funcao || o.nome) === 'ONU' && p.tipo !== 'sancao' && p.tipo !== 'missao' && p.tipo !== 'paz'))?.[0];
    let passou;
    if (o.regra === 'pib') { const peso = (i) => G.Mundo.cap(s, i).pib; passou = voto.reduce((a, [i, ok]) => a + (ok ? peso(i) : 0), 0) / v.reduce((a, i) => a + peso(i), 0) > 0.6; }
    else passou = favor >= (o.regra === 'consenso' ? v.length : o.regra === 'qualificada' ? Math.ceil(v.length * 2 / 3) : Math.floor(v.length / 2) + 1);
    // quem recebe a ajuda precisa aceitá-la
    if (p.alvo && ['resgate', 'obra', 'missao'].includes(p.tipo) && voto.some(([i, ok]) => i === p.alvo && !ok)) passou = false;
    return { passou: passou && !veto, veto, favor, total: v.length };
  }

  const titulo = (s, o, p, T) => `${o.nome}: ${T.rotulo}${p.alvo ? (p.tipo === 'painel' ? ` contra ${nome(p.alvo)}` : ` para ${p.outro ? nome(p.alvo) + ' e ' + nome(p.outro) : nome(p.alvo)}`) : ''}`;

  function abrir(s, o, tipo, caso) {
    const T = G.Instituicoes.TIPOS[tipo], chave = `${o.id}:${tipo}:${caso.alvo || ''}:${caso.outro || ''}`;
    if (s.cooldown[chave] > s.turno || s.cooldown[`${o.id}:${tipo}`] > s.turno) return false;
    // duas instituições não fazem a mesma coisa pelo mesmo país ao mesmo tempo
    if (tipo !== 'sancao' && s.procs.some((p) => aberto(p) && p.tipo === tipo && p.alvo === (caso.alvo ?? null) && p.outro === (caso.outro ?? null))) return false;
    const p = { id: 'P' + s.seqProc++, org: o.id, tipo, alvo: caso.alvo ?? null, outro: caso.outro ?? null, modo: caso.modo, causa: caso.causa, status: 'negociacao', desde: s.turno, prazo: s.turno + T.meses, hist: [] };
    p.convidados = tipo === 'painel' ? [p.alvo] : membros(o).filter((i) => IDS.includes(i));
    // o governo só precisa ser ouvido fora de hora se a medida cair sobre ele
    p.urgente = caso.urgente ? p.convidados.filter((i) => i === p.alvo || i === p.outro) : [];
    p.nome = titulo(s, o, p, T); p.proponente = o.nome; p.proposito = caso.causa;
    s.cooldown[chave] = s.turno + INTERVALO; s.cooldown[`${o.id}:${tipo}`] = s.turno + (T.intervalo || 12);
    s.procs.push(p);
    if (p.urgente.length) anotar(s, `${p.nome} entra em pauta. Motivo: ${p.causa}.`, p.alvo);
    return true;
  }

  function registrarFim(s, o, p, status, texto) {
    p.status = status; p.fim = s.turno; p.resultado = texto;
    o.hist.push([s.turno, `${p.nome}: ${texto}`]); if (o.hist.length > 12) o.hist.shift();
  }

  function decidir(s, o, p, T) {
    if (T.semVoto) { const r = T.aplicar(s, p); registrarFim(s, o, p, 'concluido', r); return anotar(s, `${p.nome}: ${r}.`, p.alvo); }
    if (T.encerra?.(s, p)) return registrarFim(s, o, p, 'concluido', 'perdeu o objeto antes da votação');
    const r = apurar(s, o, p, T);
    p.votos = `${r.favor} de ${r.total}`;
    if (!r.passou) {
      registrarFim(s, o, p, 'rejeitado', r.veto ? `vetado por ${nome(r.veto)}` : `rejeitado (${p.votos} a favor)`);
      return (r.veto || p.convidados.length) && anotar(s, `${p.nome}: ${p.resultado}.`, p.alvo);
    }
    p.status = 'em_execucao'; p.inicio = s.turno; p.ate = s.turno + T.dura;
    T.aplicar?.(s, p, o);
    o.hist.push([s.turno, `${p.nome} aprovado (${p.votos})`]); if (o.hist.length > 12) o.hist.shift();
    anotar(s, `${p.nome} é aprovado (${p.votos} a favor).`, p.alvo);
  }

  function executar(s, o, p, T) {
    T.mensal?.(s, p, o);
    const falta = s.turno % 6 === 0 && T.revisar?.(s, p);
    if (falta) {
      registrarFim(s, o, p, 'suspenso', `suspenso: ${nome(p.alvo)} ${falta}`);
      if (s.paises[p.alvo]) s.paises[p.alvo].prestigio -= 3;
      return anotar(s, `${p.nome} é suspenso: ${nome(p.alvo)} ${falta}.`, p.alvo);
    }
    if (s.turno < p.ate && !T.encerra?.(s, p)) return;
    T.fim?.(s, p);
    registrarFim(s, o, p, 'concluido', 'concluído');
  }

  function passo(s) {
    iniciar(s);
    for (const p of s.procs.filter(aberto)) {
      const o = orgDe(s, p), T = G.Instituicoes.TIPOS[p.tipo];
      if (!o || o.fim) { T.fim?.(s, p); p.status = 'concluido'; p.fim = s.turno; continue; }
      if (p.status === 'em_execucao') executar(s, o, p, T);
      else if (s.turno >= p.prazo) decidir(s, o, p, T);
    }
    // cada instituição olha o mundo uma vez por trimestre, em rodízio
    s.orgs.forEach((o, i) => {
      if (o.fim || i % 3 !== s.turno % 3) return;
      for (const tipo of G.Instituicoes.competencia(o)) {
        const abertos = s.procs.filter(aberto);
        if (abertos.length >= ABERTOS_NO_MUNDO || abertos.filter((p) => p.org === o.id).length >= ABERTOS_POR_ORG) return;
        const T = G.Instituicoes.TIPOS[tipo];
        for (const caso of T.detectar(s, o, membros(o))) if (abrir(s, o, tipo, caso)) break;
      }
    });
    s.procs = s.procs.filter((p) => aberto(p) || s.turno - p.fim < 120);
  }

  const de = (s, orgId) => (s.procs || []).filter((p) => p.org === orgId);
  G.Processos = { iniciar, passo, abrir, apurar, aberto, de };
})(globalThis);
