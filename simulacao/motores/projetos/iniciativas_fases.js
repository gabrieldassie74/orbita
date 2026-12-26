// Projetos · continuidade: etapas avaliadas pelas condições reais, resultados graduais, medição e fracasso.
(function (G) {
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const W = () => G.Mundo, IDS = G.Dados.IDS;

  // o financiamento é uma etapa antes destas; aqui ficam as etapas de execução de cada categoria
  const FASES = ['Preparação', 'Implantação', 'Operação'];
  const DA_AREA = { governo: ['Desenho', 'Aprovação legal', 'Implantação'], sociedade: ['Desenho do programa', 'Atendimento inicial', 'Cobertura ampla'], financas: ['Regras e marco legal', 'Instituições', 'Mercado em funcionamento'],
    obras: ['Estudos e licenças', 'Obras civis', 'Equipamentos e trechos', 'Entrada em operação'], recursos: ['Estudos', 'Infraestrutura', 'Operação'], saber: ['Instituições e equipes', 'Pesquisa e formação', 'Aplicação'],
    empresas: ['Sócios e plano', 'Fábricas e rede', 'Produção'], diplomacia: ['Preparação da agenda', 'Encontros e acordos', 'Implementação'], integracao: ['Harmonização de regras', 'Abertura gradual', 'Funcionamento pleno'],
    cooperacao: ['Instituições parceiras', 'Ações no destino', 'Consolidação'], ambiente: ['Diagnóstico', 'Obras e proteção', 'Monitoramento'] };
  const PROPRIAS = {
    adaptacao_climatica: ['Contribuições', 'Escolha dos projetos', 'Desembolso', 'Avaliação'], fundo_desenvolvimento: ['Contribuições', 'Escolha dos projetos', 'Desembolso', 'Avaliação'],
    industrializar_aliado: ['Financiamento', 'Formação profissional', 'Capacidade produtiva', 'Transferência de conhecimento', 'Produção em escala'],
    reconstrucao: ['Financiamento', 'Emergência e moradia', 'Infraestrutura', 'Retomada da economia'],
    transferencia_tec: ['Acordo de licenças', 'Formação de equipes', 'Transferência de processos', 'Produção local'],
    bolsas: ['Instituições participantes', 'Seleção de estudantes', 'Formação no exterior', 'Retorno dos profissionais']
  };
  const fases = (k) => PROPRIAS[k] || DA_AREA[G.Inic.T[k]?.[1]] || FASES;
  const recebe = (x) => (x.k === 'emprestimo' || G.Inic.REGRAS?.[x.k]?.recebe) && x.partes[1];
  const alvoDe = (x) => (recebe(x) ? x.partes[1] : x.lider);

  // O que dá para medir de um país, seja dos cinco ou não.
  function medir(s, iso) {
    const p = s.paises[iso], n = s.nac[iso];
    return p ? { pib: p.pib, industria: p.industria, tecnologia: p.tec, estabilidade: p.estabilidade, qualificacao: p.soc.qualif, pobreza: p.soc.pobreza }
      : { pib: n.pib, industria: n.ind, tecnologia: n.tec, estabilidade: n.estab };
  }
  // Soma no registro da iniciativa apenas o que a própria ação dela mudou.
  function contar(s, x, fn) {
    const iso = alvoDe(x), a = medir(s, iso);
    fn();
    const b = medir(s, iso);
    x.ganhos ||= {};
    for (const k of Object.keys(b)) if (Math.abs(b[k] - a[k]) > 1e-9) x.ganhos[k] = (x.ganhos[k] || 0) + b[k] - a[k];
  }

  // Desempenho da etapa (0 a 1): condições dos participantes, sem sorte grande.
  function desempenho(s, x) {
    let v = 0.6;
    for (const i of x.partes) {
      const c = W().cap(s, i), peso = 1 / x.partes.length;
      v += ((c.estab - 55) / 180 - (c.crise ? 0.2 : 0) - (c.dividaAlta ? 0.25 : 0) - (s.guerras.some((g) => g.a === i || g.b === i) ? 0.3 : 0)) * peso * 2;
      if (i !== x.lider && W().rel(s, x.lider, i) < 0) v -= 0.2;
    }
    if (recebe(x)) v -= Math.max(0, 35 - W().cap(s, x.partes[1]).tec) / 150; // quem recebe precisa conseguir absorver
    const area = G.Inic.T[x.k][1], melhor = Math.max(...x.partes.map((i) => W().cap(s, i).tec));
    if (area === 'saber' || x.k === 'transferencia_tec') v -= Math.max(0, 45 - melhor) / 80; // sem tecnologia própria, depende de um parceiro que a tenha
    v -= Math.max(0, 1 - (x.coberto ?? 1)) * 0.5; // verba curta
    return lim(v + (G.Motor.kit.aleatorio(s) - 0.5) * 0.5, 0, 1);
  }

  // Industrialização: cada etapa constrói uma coisa, e a seguinte depende dela.
  function industrializar(s, x, fase, q) {
    for (const i of x.partes.slice(1)) {
      const p = s.paises[i], n = s.nac[i], mais = (campo, campoN, v, max) => { if (p) p[campo] = lim(p[campo] + v, 0, max); else n[campoN] = lim(n[campoN] + v, 0, max); };
      if (fase === 0) { if (p) p.divida += p.pib * 0.01; else n.divida = lim((n.divida || 50) + 3, 0, 250); } // o financiamento é em parte empréstimo
      if (fase === 1) { if (p) p.soc.qualif = lim(p.soc.qualif + 4 * q, 0, 100); else n.sup = lim(n.sup + 4 * q, 0, 100); }
      if (fase === 2) mais('industria', 'ind', 4 * q, 55);
      if (fase === 3) mais('tec', 'tec', 5 * q, 100);
      if (fase === 4) { if (p) p.potencial += 0.2 * q; else { G.Desenvolvimento.impulso(n, 1 + 0.04 * q); n.apr.ganho = Math.min(1.5, (n.apr.ganho || 0) + 0.2 * q); } }
    }
  }

  // Fundos escolhem quem recebe pela necessidade e registram o que financiaram.
  function distribuir(s, x) {
    const risco = (i) => { const n = s.nac[i]; return (x.k === 'adaptacao_climatica' && (n.desastre > s.turno || s.crises.some((c) => c.pais === i && (c.tipo === 'seca' || c.tipo === 'enchente'))) ? 1000 : 0) - n.pib * 1000 / n.pop / 1000 + (n.crise > s.turno ? 20 : 0); };
    x.projetos = Object.keys(s.nac).sort((a, b) => risco(b) - risco(a)).slice(0, 3);
    for (const i of x.projetos) { const n = s.nac[i]; n.estab = lim(n.estab + 5, 5, 92); G.Desenvolvimento.impulso(n, 1.015); if (n.desastre > s.turno) n.desastre -= 6; }
    (x.diario ||= []).push([s.turno, `verba destinada a ${x.projetos.map((i) => W().nome(i)).join(', ')}`]);
  }

  // Avalia as etapas que o progresso já alcançou. Devolve false se a iniciativa fracassou.
  function avancar(s, x, aplicar, anotar) {
    const F = fases(x.k);
    x.fase ??= Math.floor(Math.max(0, x.f - 1 / x.meses) * F.length);
    while (x.fase < F.length && x.f >= (x.fase + 1) / F.length - 1e-9) {
      const q = desempenho(s, x);
      if (q < 0.45) {
        x.falhas = (x.falhas || 0) + 1;
        (x.diario ||= []).push([s.turno, `${F[x.fase]}: não atingiu as metas`]);
        if (x.falhas >= 2) return false;
        x.f = x.fase / F.length; // a etapa é refeita
        anotar(`${x.nome}: a etapa "${F[x.fase]}" falha e será refeita.`);
        return true;
      }
      contar(s, x, () => aplicar(s, x, q / 0.72 / F.length));
      if (x.k === 'industrializar_aliado') contar(s, x, () => industrializar(s, x, x.fase, Math.min(1, q)));
      (x.diario ||= []).push([s.turno, `${F[x.fase]}: concluída (${Math.round(q * 100)} de 100)`]);
      x.qualidade = Math.round(((x.qualidade || 0) * x.fase + q * 100) / (x.fase + 1));
      if (x.fase === 2 && (x.k === 'adaptacao_climatica' || x.k === 'fundo_desenvolvimento')) distribuir(s, x);
      x.fase++;
    }
    return true;
  }
  // ---------- financiamento ----------
  const anota = (s, x, texto) => { (x.diario ||= []).push([s.turno, texto]); if (x.diario.length > 8) x.diario.shift(); };
  // quanto da sua cota o país consegue pagar agora
  function folego(s, i) {
    const c = W().cap(s, i), p = s.paises[i], n = s.nac[i], pc = c.pib * 1000 / (p?.pop ?? n.pop);
    if (c.crise) return 0.3;
    if (c.dividaAlta || (n && n.divida > 100)) return 0.4;
    return !p && pc < 5000 ? 0.6 : 1;
  }
  function cobertura(s, x) {
    let pagam = 0, total = 0;
    for (const i of x.partes) { const cota = x.cotas[i] ?? 1; total += cota; pagam += cota * folego(s, i); }
    return Math.min(1, pagam / total + (x.investidor ? 0.5 : 0));
  }
  // Falta dinheiro: procura um investidor com boa relação; ele ganha influência, quem lidera assume dívida.
  function buscarInvestidor(s, x) {
    const rico = W().ATORES.filter((i) => !x.partes.includes(i) && !(s.ia && IDS.includes(i)) && W().rel(s, x.lider, i) > 20 && folego(s, i) === 1).sort((a, b) => W().cap(s, b).pib - W().cap(s, a).pib)[0];
    if (!rico || x.investidor) return false;
    x.investidor = rico;
    const p = s.paises[x.lider], n = s.nac[x.lider];
    if (p) p.divida += p.pib * 0.01; else n.divida = lim((n.divida || 50) + 4, 0, 250);
    if (s.paises[rico]) s.paises[rico].gastos.push({ c: G.Inic.T[x.k][4], m: 12 });
    W().mudaRel(s, x.lider, rico, 5);
    G.Motor.ganhar(s, rico, W().BASE[x.lider].sub, 3);
    anota(s, x, `${W().nome(rico)} entra como investidor`);
    return true;
  }
  function financiar(s, x) {
    const c = cobertura(s, x);
    x.captado = Math.min(1, (x.captado || 0) + c * 0.34);
    for (const i of x.partes) if (s.paises[i]) s.paises[i].gastos.push({ c: G.Inic.T[x.k][4] * (x.cotas[i] ?? 1) * 0.5, m: 1 });
    const espera = s.turno - x.aprovada;
    if (c < 0.75 && espera >= 8) buscarInvestidor(s, x);
    if (x.captado >= 1 && c >= 0.75) { x.status = 'execucao'; x.ini = s.turno; anota(s, x, 'financiamento fechado'); return true; }
    if (espera >= 24) return false;
    return true;
  }

  // ---------- política e cooperação ----------
  const governo = (s, i) => (s.paises[i] ? `${s.paises[i].governante}:${s.paises[i].pol.governo}` : `${s.nac[i].trocas}`);
  // Governo novo revê compromissos: pode confirmar ou sair.
  function revisarGovernos(s, x, sair) {
    x.gov ||= Object.fromEntries(x.partes.map((i) => [i, governo(s, i)]));
    for (const i of [...x.partes]) {
      const g = governo(s, i);
      if (x.gov[i] === undefined || x.gov[i] === g) { x.gov[i] = g; continue; }
      x.gov[i] = g;
      if (x.partes.length < 2 || (s.ia && IDS.includes(i))) { anota(s, x, `novo governo em ${W().nome(i)}`); continue; } // com IA, o governo decide se abandona
      const distante = i !== x.lider && W().rel(s, i, x.lider) < 15, fechado = s.nac[i]?.linha === 'nacionalista';
      if ((distante || fechado) && G.Motor.kit.aleatorio(s) < 0.5) { anota(s, x, `o novo governo de ${W().nome(i)} revê o compromisso e sai`); sair(s, x, i, 'o novo governo reviu o compromisso'); if (x.status !== 'execucao') return; }
      else anota(s, x, `o novo governo de ${W().nome(i)} confirma o compromisso`);
    }
  }
  // Um participante em dificuldade atrasa o projeto inteiro. Devolve a velocidade do mês (0 a 1).
  function ritmo(s, x) {
    x.coberto = cobertura(s, x);
    const lento = x.partes.find((i) => { const c = W().cap(s, i); return c.estab < 32 || c.crise; });
    if (lento && x.atrasando !== lento) anota(s, x, `${W().nome(lento)} atrasa o projeto`);
    x.atrasando = lento || null;
    return (lento ? 0.5 : 1) * x.coberto;
  }

  // ---------- cadeias: uma conclusão abre caminho para outras ----------
  const SEQUENCIA = {
    corredor: ['zonas_especiais', 'mercado_comum', 'atrair_capital'], portos: ['corredor', 'zonas_especiais'], canal: ['portos', 'centro_financeiro'], rede_energia: ['consorcio', 'corredor'],
    zonas_especiais: ['atrair_capital', 'consorcio'], atrair_capital: ['multinacionais', 'universidades'], mercado_comum: ['mobilidade', 'moeda_comum', 'protecao_investimentos'], moeda_comum: ['uniao_politica'],
    universidades: ['lider_tecnologica', 'bolsas'], bolsas: ['universidade_internacional', 'transferencia_tec'], universidade_internacional: ['consorcio_tecnologico'], consorcio_tecnologico: ['lider_tecnologica', 'competicao_cientifica'],
    industrializar_aliado: ['protecao_investimentos', 'fornecimento', 'corredor'], transferencia_tec: ['consorcio'], reconstrucao: ['emprestimo', 'parceria_estrategica'], fronteiras: ['rios', 'corredor'],
    rios: ['recursos_compartilhados', 'seguranca_alimentar'], cupula_permanente: ['parceria_estrategica', 'mercado_comum'], parceria_estrategica: ['consorcio_tecnologico', 'fornecimento'], mobilidade: ['universidade_internacional']
  };
  const LIMITE = 4;
  function abrirCaminho(s, x) {
    if ((x.nivel || 0) >= LIMITE) return;
    for (const k of SEQUENCIA[x.k] || []) s.oportunidades.push({ iso: x.lider, k, origem: x.id, origemNome: x.nome, nivel: (x.nivel || 0) + 1, convidados: x.partes.filter((i) => i !== x.lider), ate: s.turno + 48 });
    if (s.oportunidades.length > 120) s.oportunidades.splice(0, s.oportunidades.length - 120);
  }
  function seguir(s) {
    s.oportunidades = s.oportunidades.filter((o) => o.ate > s.turno);
    for (const o of [...s.oportunidades]) {
      if ((s.ia && IDS.includes(o.iso)) || G.Motor.kit.aleatorio(s) >= 0.04) continue;
      if (G.Inic.propor(s, o.iso, o.k, { convidados: o.convidados })) G.Inic.propor(s, o.iso, o.k, {});
    }
  }
  // Organizações de integração também apresentam projetos aos seus membros.
  function daOrganizacao(s) {
    if (s.turno % 6 !== 3) return;
    const orgs = G.Org.ativas(s).filter((o) => o.tipo === 'economico' && o.membros.length < 60);
    const o = orgs[Math.floor(s.turno / 6) % orgs.length];
    if (!o) return;
    const k = ['corredor', 'rede_energia', 'mobilidade', 'universidade_internacional', 'portos'][Math.floor(s.turno / 30) % 5];
    const lider = o.membros.filter((i) => !(s.ia && IDS.includes(i))).sort((a, b) => W().cap(s, b).pib - W().cap(s, a).pib).find((i) => !G.Inic.falta(s, i, k));
    if (lider && !G.Inic.propor(s, lider, k, { convidados: o.membros.filter((i) => i !== lider).slice(0, 12) })) s.inic.at(-1).org = o.nome;
  }

  // durações coerentes: encontro leva meses, transformação industrial leva décadas
  for (const [k, anos] of [['cupula_permanente', 1], ['conferencia_ordem', 1], ['protecao_investimentos', 1], ['industrializar_aliado', 20], ['lider_tecnologica', 15]]) G.Inic.T[k][3] = anos;
  Object.assign(G.Inic, { financiar, cobertura, buscarInvestidor, revisarGovernos, ritmo, abrirCaminho, seguir, daOrganizacao, SEQUENCIA });

  // a industrialização não tem mais o ganho contínuo genérico: cada etapa entrega o seu
  delete G.Inic.REGRAS.industrializar_aliado.mensal;
  G.Inic.T.industrializar_aliado[6] = { infl: 7, rel: 10 };
  Object.assign(G.Inic, { fases, avancarFases: avancar, contar, medir, alvoDe });
})(globalThis);
