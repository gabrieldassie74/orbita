// Projetos · iniciativas que dependem da situação dos outros: quem pode ser convidado, o efeito durante a execução e o que fica depois.
(function (G) {
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const W = () => G.Mundo, IDS = G.Dados.IDS;
  const T = G.Inic.T;
  Object.assign(G.Inic.AREAS, { ambiente: 'Ambiente e recursos compartilhados' });
  Object.assign(T, {
    reconstrucao: ['Reconstrução de um país atingido', 'cooperacao', 'seguranca', 5, 0.2, 2, { infl: 8, rel: 12, prest: 3 }, { pib: 100 }],
    fornecimento: ['Contrato longo de alimentos, energia e minerais', 'integracao', 'autonomia', 2, 0.02, 2, { rel: 6 }],
    protecao_investimentos: ['Acordo de proteção de investimentos', 'financas', 'crescimento', 1, 0.005, 2, { rel: 4, pot: 0.04 }],
    industrializar_aliado: ['Industrialização de um parceiro', 'cooperacao', 'crescimento', 8, 0.15, 2, { infl: 7, rel: 10 }, { pib: 300, tec: 45 }],
    cupula_permanente: ['Cúpula permanente de líderes', 'diplomacia', 'seguranca', 2, 0.005, 3, { prest: 2, rel: 3 }],
    mediacao_terceiros: ['Mediação entre dois países em disputa', 'diplomacia', 'seguranca', 2, 0.005, 3, { prest: 5 }, { estab: 45 }],
    parceria_estrategica: ['Parceria estratégica', 'diplomacia', 'autonomia', 2, 0.02, 2, { rel: 15, tec: 1, pot: 0.05 }, { rel: 20 }],
    conferencia_ordem: ['Conferência de reorganização internacional', 'diplomacia', 'seguranca', 2, 0.02, 3, { prest: 5, infl: 4 }, { pib: 500 }],
    reforma_instituicoes: ['Campanha por reforma das instituições', 'diplomacia', 'autonomia', 3, 0.01, 3, { prest: 3, rel: 3 }],
    bolsas: ['Bolsas para estudantes estrangeiros', 'cooperacao', 'ciencia', 6, 0.04, 2, { infl: 6, rel: 8, prest: 3, qualif: 2 }, { pib: 100 }],
    transferencia_tec: ['Transferência de tecnologia a um parceiro', 'cooperacao', 'ciencia', 5, 0.05, 2, { rel: 10, infl: 4 }, { tec: 55 }],
    competicao_cientifica: ['Desafio científico internacional', 'saber', 'ciencia', 4, 0.02, 2, { tec: 2.5, prest: 4, rel: 3 }, { tec: 40 }],
    mobilidade: ['Mobilidade profissional e reconhecimento de diplomas', 'integracao', 'crescimento', 3, 0.01, 2, { qualif: 2, pot: 0.08, rel: 7 }],
    linguas: ['Ensino de idiomas e institutos culturais', 'cooperacao', 'autonomia', 8, 0.02, 2, { infl: 5, prest: 4, rel: 5 }, { pib: 100 }],
    recursos_compartilhados: ['Consórcio de recursos transfronteiriços', 'ambiente', 'crescimento', 8, 0.1, 2, { pot: 0.12, rel: 8, energia: -4 }],
    adaptacao_climatica: ['Fundo de adaptação climática', 'ambiente', 'estabilidade', 8, 0.1, 3, { rel: 5, prest: 4 }],
    rios: ['Gestão compartilhada de rios', 'ambiente', 'estabilidade', 5, 0.05, 2, { rel: 14, estab: 2, saude: 2 }]
  });

  const nivel = (s, i, q) => (s.paises[i] ? { tec: s.paises[i].tec, ind: s.paises[i].industria, estab: s.paises[i].estabilidade }[q] : s.nac[i][q]);
  const rel = (s, a, b) => W().rel(s, a, b);
  const atingido = (s, i) => (s.paises[i] ? s.crises.some((c) => c.pais === i) || s.guerras.some((g) => g.a === i || g.b === i) : s.nac[i].crise > s.turno || s.nac[i].desastre > s.turno || s.nac[i].estab < 32);
  const com = (s, lider, f) => W().ISOS.filter((i) => i !== lider && rel(s, lider, i) > -10 && f(i)).sort((a, b) => rel(s, lider, b) - rel(s, lider, a)).slice(0, 3);
  const crisesClima = (s, i, m) => { for (const c of s.crises) if (c.pais === i && (c.tipo === 'seca' || c.tipo === 'enchente')) c.meses -= m; const n = s.nac[i]; if (n && n.desastre > s.turno) n.desastre -= m; };

  // parceiros(s, lider): quem faz sentido convidar; o primeiro é o beneficiário quando há um.
  const REGRAS = {
    reconstrucao: { recebe: true, parceiros: (s, l) => com(s, l, (i) => atingido(s, i)),
      mensal: (s, x) => { for (const i of x.partes.slice(1)) { const n = s.nac[i]; if (n) { n.estab = lim(n.estab + 0.2, 5, 92); if (n.crise > s.turno) n.crise -= 1; G.Desenvolvimento.impulso(n, 1.0008); } else s.paises[i].estabilidade += 0.1; crisesClima(s, i, s.turno % 2); } } },
    industrializar_aliado: { recebe: true, parceiros: (s, l) => com(s, l, (i) => nivel(s, i, 'ind') < 28 && nivel(s, i, 'tec') < 55 && rel(s, l, i) > 10),
      mensal: (s, x) => { for (const i of x.partes.slice(1)) { if (s.nac[i]) { s.nac[i].ind = lim(s.nac[i].ind + 0.06, 1, 60); G.Desenvolvimento.impulso(s.nac[i], 1.0006); } else s.paises[i].industria = lim(s.paises[i].industria + 0.03, 5, 55); } } },
    transferencia_tec: { recebe: true, parceiros: (s, l) => com(s, l, (i) => nivel(s, i, 'tec') < nivel(s, l, 'tec') - 15),
      mensal: (s, x) => { for (const i of x.partes.slice(1)) { const alvo = s.nac[i] || s.paises[i]; alvo.tec = lim(alvo.tec + Math.max(0, nivel(s, x.lider, 'tec') - alvo.tec) * 0.003, 0, 100); } } },
    bolsas: { recebe: true, parceiros: (s, l) => com(s, l, (i) => nivel(s, i, 'tec') < nivel(s, l, 'tec')) },
    mediacao_terceiros: {
      parceiros: (s, l) => { const v = W().ATORES.concat(W().BASE[l].viz || []).filter((i, k, a) => i !== l && W().BASE[i] && a.indexOf(i) === k && rel(s, l, i) > -10);
        for (const a of v) for (const b of v) if (a < b && rel(s, a, b) < -25) return [a, b]; return []; },
      mensal: (s, x) => { const [, a, b] = x.partes; if (!b) return; if (rel(s, a, b) < 5) W().mudaRel(s, a, b, 1); const g = IDS.includes(a) && IDS.includes(b) && G.Politica.guerraEntre(s, a, b); if (g) g.mediacao = true; } },
    rios: { parceiros: (s, l) => (W().BASE[l].viz || []).filter((i) => W().BASE[i] && rel(s, l, i) > -30).slice(0, 4), mensal: (s, x) => { if (s.turno % 2) for (const i of x.partes) crisesClima(s, i, 1); } },
    recursos_compartilhados: { parceiros: (s, l) => (W().BASE[l].viz || []).filter((i) => W().BASE[i] && rel(s, l, i) > 0).slice(0, 4) },
    adaptacao_climatica: { parceiros: (s, l) => com(s, l, (i) => s.nac[i]?.desastre > s.turno || s.crises.some((c) => c.pais === i && (c.tipo === 'seca' || c.tipo === 'enchente'))).concat(com(s, l, (i) => W().ATORES.includes(i))),
      mensal: (s, x) => { if (s.turno % 2) for (const i of x.partes) crisesClima(s, i, 1); } },
    // acordos que continuam valendo depois de assinados e podem ser descumpridos
    fornecimento: { vigora: 180, comercio: true, mensal: null,
      enquanto: (s, x) => { for (const i of x.partes) if (s.paises[i]?.energiaImp > 0) s.paises[i].energiaImp -= 0.03; },
      quebra: (s, a, b) => s.embargos[a + '>' + b] || (IDS.includes(a) && IDS.includes(b) && G.Politica.guerraEntre(s, a, b)) },
    protecao_investimentos: { vigora: 180, comercio: true, quebra: (s, a, b) => s.embargos[a + '>' + b] || s.sancoes[a + '>' + b] || s.tarifas[a + '>' + b] > 0 },
    mobilidade: { vigora: 180, enquanto: (s, x) => { for (const i of x.partes) if (s.paises[i]) s.paises[i].soc.qualif = lim(s.paises[i].soc.qualif + 0.01, 0, 100); } },
    parceria_estrategica: { vigora: 180, comercio: true, quebra: (s, a, b) => s.embargos[a + '>' + b] || s.sancoes[a + '>' + b] },
    cupula_permanente: { vigora: 240, enquanto: (s, x) => { if (s.turno % 12 === 0) for (const a of x.partes) for (const b of x.partes) if (a < b) W().mudaRel(s, a, b, rel(s, a, b) < 0 ? 4 : 1); } },
    conferencia_ordem: {
      concluir: (s, x) => {
        for (const o of G.Org.de(s, x.lider)) o.efet = Math.min(95, o.efet + 6);
        const tema = s.guerras.length ? 'defesa' : s.crises.some((c) => c.tipo === 'recessao' || c.tipo === 'financeira') ? 'economia' : 'ambiente';
        G.Org.proporTratado(s, x.lider, tema, { convidados: x.partes.slice(1) });
      } },
    reforma_instituicoes: {
      concluir: (s, x) => {
        const o = G.Org.de(s, x.lider).filter((y) => G.Org.papel(y) !== 'ONU' && !y.tecnica && x.partes.filter((i) => y.membros.includes(i)).length >= 2).sort((a, b) => a.efet - b.efet)[0];
        if (!o) return;
        o.efet = Math.min(95, o.efet + 15);
        if (o.regra === 'consenso' && o.membros.length > 5) o.regra = 'qualificada';
        o.hist.push([s.turno, `reforma obtida por ${W().nome(x.lider)}`]);
        G.Motor.kit.registrar(s, 'acordo', `${o.nome} é reformada após campanha de ${W().nome(x.lider)}.`, IDS.includes(x.lider) ? x.lider : null);
      } }
  };

  // Acordos em vigor: efeito contínuo e descumprimento, sempre a partir de algo que um país de fato fez.
  function vigentes(s) {
    for (const x of s.inic) {
      if (!x.vigente) continue;
      const r = REGRAS[x.k];
      if (s.turno >= x.vigente) { delete x.vigente; continue; }
      r.enquanto?.(s, x);
      if (!r.quebra) continue;
      for (const a of x.partes) for (const b of x.partes) if (x.vigente && a !== b && r.quebra(s, a, b)) {
        delete x.vigente; x.quebrado = a;
        for (const i of x.partes) if (i !== a) W().mudaRel(s, a, i, -8);
        if (s.paises[a]) s.paises[a].prestigio -= 3;
        G.Motor.kit.registrar(s, 'projeto', `${W().nome(a)} descumpre ${x.nome}.`, IDS.includes(a) ? a : null);
      }
    }
  }
  const parceirosComerciais = (s, iso) => (s.inic || []).filter((x) => x.vigente && REGRAS[x.k].comercio && x.partes.includes(iso)).flatMap((x) => x.partes.filter((i) => i !== iso));

  // quem pode ser o parceiro quando o próprio governo escolhe: tem de se enquadrar na situação
  const vizinho = (s, l, i) => (W().BASE[l].viz || []).includes(i);
  const SERVE = { reconstrucao: (s, l, i) => atingido(s, i), industrializar_aliado: (s, l, i) => nivel(s, i, 'ind') < 28 && nivel(s, i, 'tec') < 55,
    transferencia_tec: (s, l, i) => nivel(s, i, 'tec') < nivel(s, l, 'tec') - 15, bolsas: (s, l, i) => nivel(s, i, 'tec') < nivel(s, l, 'tec'), rios: vizinho, recursos_compartilhados: vizinho };
  for (const [k, serve] of Object.entries(SERVE)) REGRAS[k].serve = serve;
  Object.assign(G.Inic, { REGRAS, vigentesMes: vigentes, parceirosComerciais });
})(globalThis);
