// Validação dirigida (6,2 milhões, gravações em sequência, limpeza), derivada de bateria.js.
// Bateria de testes do salvamento contra o banco real desta cópia. Roda o tela/app.js sem alterá-lo,
// com página e armazenamento do aparelho de mentira; só o banco é o de verdade.
(async function () {
  const $ = (id) => document.getElementById(id);
  const dizer = (t) => { $('log').textContent += t + '\n'; };
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
  const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user');
  if (!db || !user) { dizer('Banco indisponível nesta visualização.'); return; }
  const uid = await user.id();
  const CHAVE = 'cinco-potencias', PARTE = 60000;
  const relatorio = { inicio: new Date().toISOString(), aparelho: navigator.userAgent.slice(0, 160), resultados: [], operacoes: null };
  const tot = { leituras: 0, escritas: 0, exclusoes: 0, erros: {} };
  let emVoo = 0, ultima = 0;
  async function op(tipo, fazer) {
    emVoo++; const t = performance.now();
    try { const r = await fazer(); tot[tipo]++; return r; }
    catch (e) { const c = e?.code || e?.message || String(e); tot.erros[c] = (tot.erros[c] || 0) + 1; throw e; }
    finally { emVoo--; ultima = performance.now(); }
  }
  const parado = async (ms = 2500) => { ultima = performance.now(); while (emVoo || performance.now() - ultima < ms) await dormir(100); };

  const base = (caso) => `data/users/${uid}/t/${caso}`;
  const real = (caso, nome) => db.doc(`${base(caso)}/${nome}`);
  const usados = new Set();
  const ler = (caso, nome) => op('leituras', () => real(caso, nome).get());
  const gravar = (caso, nome, v) => { usados.add(base(caso) + '/' + nome); return op('escritas', () => real(caso, nome).set(v)); };

  // Uma "abertura do jogo". falhar(tipo, nome, n) devolve true para interromper aquela operação.
  async function abrir(caso, { App = window.AppNovo, local = new Map(), falhar = null } = {}) {
    const ouvintes = {}, els = {}, s = { escritas: 0, indices: [], nEscritas: 0, ms: {} };
    const el = () => ({ innerHTML: '', textContent: '', value: '', dataset: {}, scrollLeft: 0, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null });
    const banco = { collection: () => ({ doc: (nome) => ({
      async set(v) { s.nEscritas++; if (falhar?.('set', nome, s.nEscritas)) throw new Error('interrompido pelo teste'); s.abertas = (s.abertas || 0) + 1; s.maximo = Math.max(s.maximo || 0, s.abertas); try { await gravar(caso, nome, v); } finally { s.abertas--; } s.escritas++; if (nome === 'indice') s.indices.push(v); s.fimEscrita = performance.now(); },
      async get() { if (falhar?.('get', nome, 0)) throw new Error('rede (teste)'); const r = await ler(caso, nome); s.fimLeitura = performance.now(); return r; }
    }) }) };
    const doc = { getElementById: (id) => (els[id] ||= el()), addEventListener: (t, f) => (ouvintes[t] = f), body: el(), querySelectorAll: () => [], querySelector: () => null };
    const armazem = { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, v) };
    const win = { Org: window.Org, claude: { use: async (n) => (n === 'db' ? banco : n === 'user' ? { id: async () => uid } : null) } };
    const t0 = performance.now();
    App(win, doc, armazem, () => {});
    if (!window.semEsperar) await parado();
    if (window.semEsperar) s.ms.abrir = 0; s.ms.abrir = Math.round((s.fimLeitura || t0) - t0);
    s.local = local;
    s.salvo = () => JSON.parse(local.get(CHAVE));
    s.status = () => els.status?.textContent || '';
    s.clicar = () => ouvintes.click({ target: { closest: (sel) => (sel === 'button' ? { id: 'avancar', dataset: {} } : null) } });
    s.avancar = async () => {
      const a = performance.now();
      await s.clicar();
      await parado();
      s.ms.salvar = Math.round((s.fimEscrita || a) - a);
      return s;
    };
    return s;
  }
  const textoNuvem = async (caso, meta) => { let t = ''; for (let i = 0; i < meta.partes; i++) t += (await ler(caso, `p${meta.versao}-${i}`)).data().t; return t; };
  const indice = async (caso) => (await ler(caso, 'indice')).data();
  const turnoAberto = async (caso) => { const a = await abrir(caso); await a.avancar(); return a.salvo().jogo.estado.turno - 1; };
  const confere = (cond, msg) => { if (!cond) throw new Error(msg); };

  async function publicar() {
    relatorio.operacoes = tot;
    try { await db.doc('relatorios/dirigido').set(JSON.parse(JSON.stringify(relatorio))); } catch (e) { dizer('Relatório não gravado: ' + (e.code || e.message)); }
  }
  async function teste(nome, fazer) {
    dizer('… ' + nome); const t = performance.now(); const r = { nome };
    try { r.dados = (await fazer()) || null; r.ok = true; }
    catch (e) { r.ok = false; r.erro = String(e.code ? e.code + ': ' : '') + e.message; }
    r.segundos = Math.round((performance.now() - t) / 100) / 10;
    relatorio.resultados.push(r);
    dizer((r.ok ? '✔ ' : '✖ ') + nome + ` (${r.segundos} s)` + (r.erro ? ' — ' + r.erro : ''));
    await publicar();
  }
  async function limpar() {
    let falhas = 0;
    for (const p of [...usados]) {
      for (let k = 0; ; k++) {
        try { await op('exclusoes', () => db.doc(p).delete()); usados.delete(p); break; }
        catch (e) { if (k >= 4) { falhas++; break; } await dormir(2000 * (k + 1)); }
      }
    }
    return falhas;
  }

  // ---------- interrupções do navegador ----------
  // Página escondida ou relógio parado por mais de 5 s: o Android suspendeu. Não é falha do código.
  const interrupcoes = []; let batida = Date.now();
  const hora = () => new Date().toISOString().slice(11, 19);
  setInterval(() => { const g = Date.now() - batida; batida = Date.now(); if (g > 5000) interrupcoes.push({ tipo: 'pausa', segundos: Math.round(g / 1000), fim: hora() }); }, 1000);
  let trava = null;
  const manterAcesa = async () => { try { trava = await navigator.wakeLock.request('screen'); relatorio.telaAcesa = 'concedido'; } catch (e) { relatorio.telaAcesa = 'não concedido'; } };
  document.addEventListener('visibilitychange', () => { interrupcoes.push({ tipo: document.hidden ? 'saiu da tela' : 'voltou', hora: hora() }); if (!document.hidden) manterAcesa(); });

  // ---------- testes ----------
  const TOTAL = window.SO ? 2 : 4; // window.SO: expressão que escolhe as etapas a rodar
  async function etapa(nome, fazer) {
    if (window.SO && !window.SO.test(nome)) return;
    const antes = interrupcoes.length, erros = { ...tot.erros };
    await teste(nome, fazer);
    const r = relatorio.resultados.at(-1);
    r.interrupcoes = interrupcoes.slice(antes);
    r.errosDoBanco = Object.fromEntries(Object.entries(tot.erros).map(([k, v]) => [k, v - (erros[k] || 0)]).filter(([, v]) => v));
    if (r.interrupcoes.length) dizer(`   (o navegador interrompeu ${r.interrupcoes.length} vez(es) neste teste)`);
    await publicar();
  }
  const partida = (alvo) => {
    const j = window.Jogo.novaPartida(2027), linha = [j.estado.turno, 'acao', null, 'Registro de enchimento para teste de tamanho: ação "diplomática" número 0000'];
    const n = (alvo - JSON.stringify(j).length) / (JSON.stringify(linha).length + 1);
    for (let i = 0; i < n; i++) j.estado.cronica.push([...linha]);
    return new Map([[CHAVE, JSON.stringify({ jogo: j, cfg: {}, quando: 1 })]]);
  };
  const turno = (s) => s.salvo()?.jogo.estado.turno;
  const CASOS = ['tam', 'cons', 'jogo', 'int', 'cor22', 'cor13', 'rede', 'velho', 'g25', 'g35', 'g62', 'ritmo', 'd62', 'seq'];

  async function rodar() {
    await etapa('cópia interrompida de ontem ou de hoje (6,2 milhões) continua abrindo', async () => {
      const m = await indice('g62');
      if (!m) return { observacao: 'não há mais cópia interrompida no banco' };
      const a = await abrir('g62');
      const d = { abrirMs: a.ms.abrir, turno: turno(a), gravou: a.nEscritas, aviso: a.status() };
      confere(d.turno !== undefined && !d.gravou, JSON.stringify(d));
      return d;
    });
    await etapa('6,2 milhões: gravar e abrir', async () => {
      const a = await abrir('d62', { local: partida(6.2e6) }); await a.avancar();
      const m = await indice('d62');
      const d = { salvarDuasVezesMs: a.ms.salvar, partes: m?.partes, caracteres: m?.tamanho, gravacoesAoMesmoTempo: a.maximo, aviso: a.status() };
      const b = await abrir('d62'); d.abrirMs = b.ms.abrir; d.turnoAoReabrir = turno(b); d.gravouAoReabrir = b.nEscritas; d.avisoAoReabrir = b.status();
      confere(!d.aviso && !d.avisoAoReabrir && d.partes >= 100 && d.turnoAoReabrir === turno(a) && !d.gravouAoReabrir, JSON.stringify(d));
      return d;
    });
    await etapa('gravações em sequência, sem esperar a conta', async () => {
      window.semEsperar = true;
      const a = await abrir('seq'); await a.clicar(); // avança enquanto a conta ainda está sendo conferida
      window.semEsperar = false; await parado();
      const velho = new Map(a.local), turnoVelho = turno(a);
      for (let i = 0; i < 8; i++) { await a.clicar(); await dormir([0, 300, 1500, 0, 4000, 0, 700, 0][i]); }
      await parado(4000);
      const final = turno(a), ordem = a.indices.map((x) => x.quando), m = a.indices.at(-1);
      const daConta = JSON.parse(await textoNuvem('seq', m)).jogo.estado.turno;
      const d = { turnoNoAparelho: final, turnoNaConta: daConta, avancos: 9, gravacoesNaConta: ordem.length, gravacoesAoMesmoTempo: a.maximo,
        ordemCrescente: ordem.every((q, i) => !i || q > ordem[i - 1]), conjuntos: a.indices.map((x) => x.versao).join(''), aviso: a.status() };
      confere(final - turnoVelho === 8 && daConta === final && d.gravacoesAoMesmoTempo === 1 && d.ordemCrescente && !d.aviso, JSON.stringify(d));
      // um aparelho parado num turno antigo abre depois: não pode passar por cima
      const v = await abrir('seq', { local: velho });
      d.aparelhoAtrasado = { tinhaTurno: turnoVelho, abriuNoTurno: turno(v), gravouAoAbrir: v.nEscritas };
      await v.avancar();
      d.aparelhoAtrasado.turnoNaContaDepoisDeAvancar = JSON.parse(await textoNuvem('seq', await indice('seq'))).jogo.estado.turno;
      confere(d.aparelhoAtrasado.abriuNoTurno === final && !d.aparelhoAtrasado.gravouAoAbrir && d.aparelhoAtrasado.turnoNaContaDepoisDeAvancar === final + 1, JSON.stringify(d));
      return d;
    });
    await etapa('limpeza dos documentos de teste', async () => {
      let apagados = 0;
      for (const c of CASOS) {
        for (let volta = 0; volta < 60; volta++) {
          const q = await op('leituras', () => db.collection(base(c)).limit(20).get());
          if (!q.docs.length) break;
          for (const doc of q.docs) { await op('exclusoes', () => db.doc(`${base(c)}/${doc.id}`).delete()); apagados++; }
          $('andamento').textContent = `apagados: ${apagados}`;
        }
      }
      let sobras = 0;
      for (const c of CASOS) sobras += (await op('leituras', () => db.collection(base(c)).limit(20).get())).docs.length;
      confere(!sobras, `sobraram ao menos ${sobras}`);
      return { apagados, sobras };
    });
    relatorio.fim = new Date().toISOString();
    await publicar();
    const ok = relatorio.resultados.filter((x) => x.ok).length;
    dizer(`\nTerminado: ${ok} de ${TOTAL}. Pode avisar o Claude.`);
  }
  $('rodar').disabled = false;
  $('rodar').addEventListener('click', async () => {
    $('rodar').disabled = true; $('log').textContent = '';
    await manterAcesa();
    await rodar();
  });
})();
