// Informação como recurso: o que cada governo sabe (estimativas) e como a imprensa conta o que aconteceu.
(function (G) {
  const D = G.Dados, W = G.Mundo, IDS = D.IDS;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const quando = (t) => { const d = G.Motor.data(t); return `${MESES[d.mes - 1]}/${d.ano}`; };

  // Capacidade de inteligência (0,1 a 0,9): tecnologia e tamanho da economia.
  const capacidade = (s, i) => { const c = W.cap(s, i); return Math.round(lim(c.tec / 160 + Math.log10(c.pib + 10) / 12, 0.1, 0.9) * 100) / 100; };
  const espionou = (s, quem, sobre) => s.segredos.some((x) => x.autor === quem && x.vitima === sobre && x.tipo === 'espionagem' && x.deuCerto && s.turno - x.t <= 6);
  // O número que `quem` acredita que `sobre` tem. Muda uma vez por ano (informação envelhece); espionagem recente corrige.
  function estimar(s, quem, sobre, valor, chave, erroMax = 0.35) {
    if (quem === sobre || espionou(s, quem, sobre)) return valor;
    const ruido = (hash(quem + sobre + chave + Math.floor(s.turno / 12)) % 201) / 100 - 1;
    const aliado = IDS.includes(sobre) && IDS.includes(quem) && G.Motor.aliados(s, quem).includes(sobre) ? 0.4 : 1;
    return Math.round(valor * (1 + ruido * erroMax * (1 - capacidade(s, quem)) * aliado) * 10) / 10;
  }

  // ---------- imprensa: linhas editoriais, acompanhamento e repercussão ----------
  const VEICULOS = [
    { nome: 'Sahel & Savana', onde: 'africa', olhar: 'o que muda para o desenvolvimento africano', cred: 0.7 },
    { nome: 'Correio das Américas', onde: 'america', olhar: 'o efeito sobre o continente e sua autonomia', cred: 0.7 },
    { nome: 'Gazeta Continental', onde: 'europa', olhar: 'o que isso diz sobre regras, direitos e segurança', cred: 0.8 },
    { nome: 'Observador do Oriente', onde: 'asia', olhar: 'o peso na balança de poder asiática', cred: 0.65 },
    { nome: 'Pacific Ledger', onde: 'oceania', olhar: 'os riscos para rotas, clima e ilhas', cred: 0.75 }
  ];
  const ASSUNTO = { guerra: 'guerra', crise: 'crise', acordo: 'diplomacia', nuclear: 'questão nuclear', politica: 'política', espaco: 'exploração espacial' };
  const PESO = { guerra: 9, nuclear: 8, crise: 6, politica: 5, acordo: 4, espaco: 5 };
  function cobrir(s) {
    s.series ||= {};
    const citados = (t) => W.ATORES.filter((i) => t.includes(W.nome(i))).slice(0, 2);
    const novos = s.eventos.filter((e) => e.t >= s.turno - 1 && !e.cob && PESO[e.tipo]);
    for (const e of novos) e.cob = 1;
    const e = novos.sort((a, b) => PESO[b.tipo] - PESO[a.tipo])[0];
    if (!e) return;
    const quem = citados(e.texto), org = (s.orgs || []).find((o) => e.texto.includes(o.nome));
    const chave = e.tipo + ':' + (org ? org.id : quem.slice().sort().join('+') || e.pais || 'mundo');
    const serie = s.series[chave], regiao = quem[0] ? W.regiaoDe(W.BASE[quem[0]].sub) : 'europa';
    // o veículo é de outra região, para o olhar ser diferente do de quem vive o fato
    const v = VEICULOS[(VEICULOS.findIndex((x) => x.onde === regiao) + 1 + Math.floor(s.turno / 3) % 4) % 5];
    const perto = quem.some((i) => W.regiaoDe(W.BASE[i].sub) === v.onde);
    const rel = quem.length === 2 ? W.rel(s, quem[0], quem[1]) : 0;
    const tom = e.tipo === 'acordo' ? (rel < 0 ? 'com desconfiança' : perto ? 'como oportunidade' : 'com cautela') : perto ? 'com preocupação' : 'à distância';
    const alvo = org ? org.nome : quem.map(W.nome).join(' e ') || 'o mundo';
    const titulo = serie ? `${alvo}: ${ASSUNTO[e.tipo]}, novo capítulo (${serie.n + 1}º)` : `${alvo}: ${ASSUNTO[e.tipo]} vista ${tom}`;
    const texto = `${e.texto}${serie ? `\nAntes, em ${quando(serie.t)}: ${serie.ultimo}` : ''}\nLeitura do veículo: acompanha ${tom} ${v.olhar}. É uma interpretação, não um fato novo.`;
    s.series[chave] = { n: (serie?.n || 0) + 1, t: s.turno, ultimo: e.texto.slice(0, 200) };
    if (!s.noticias.some((n) => n.titulo === titulo)) s.noticias.push({ t: s.turno, veiculo: v.nome, tipo: 'analise', editoria: 'Acompanhamento', titulo, texto, pais: IDS.includes(e.pais) ? e.pais : null });
    // cobertura negativa de alcance mundial abala a confiança entre protagonistas citados
    const cinco = quem.filter((i) => IDS.includes(i));
    if (cinco.length === 2 && e.tipo !== 'acordo') G.Politica.anotar(s, cinco[0], cinco[1], 'repercussão negativa na imprensa', -1);
    const chaves = Object.keys(s.series);
    if (chaves.length > 60) delete s.series[chaves.sort((a, b) => s.series[a].t - s.series[b].t)[0]];
    if (s.noticias.length > 140) s.noticias.splice(0, s.noticias.length - 140);
  }
  const original = G.Imprensa.passo;
  G.Imprensa.passo = (s) => { original(s); cobrir(s); };

  G.Informacao = { capacidade, estimar };
})(globalThis);
