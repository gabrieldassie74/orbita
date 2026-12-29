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
      async set(v) { s.nEscritas++; if (falhar?.('set', nome, s.nEscritas)) throw new Error('interrompido pelo teste'); await gravar(caso, nome, v); s.escritas++; if (nome === 'indice') s.indices.push(v); s.fimEscrita = performance.now(); },
      async get() { if (falhar?.('get', nome, 0)) throw new Error('rede (teste)'); const r = await ler(caso, nome); s.fimLeitura = performance.now(); return r; }
    }) }) };
    const doc = { getElementById: (id) => (els[id] ||= el()), addEventListener: (t, f) => (ouvintes[t] = f), body: el(), querySelectorAll: () => [], querySelector: () => null };
    const armazem = { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, v) };
    const win = { Org: window.Org, claude: { use: async (n) => (n === 'db' ? banco : n === 'user' ? { id: async () => uid } : null) } };
    const t0 = performance.now();
    App(win, doc, armazem, () => {});
    await parado();
    s.ms.abrir = Math.round((s.fimLeitura || t0) - t0);
    s.local = local;
    s.salvo = () => JSON.parse(local.get(CHAVE));
    s.status = () => els.status?.textContent || '';
    s.avancar = async () => {
      const a = performance.now();
      await ouvintes.click({ target: { closest: (sel) => (sel === 'button' ? { id: 'avancar', dataset: {} } : null) } });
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
    try { await db.doc('relatorios/ultimo').set(JSON.parse(JSON.stringify(relatorio))); } catch (e) { dizer('Relatório não gravado: ' + (e.code || e.message)); }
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

  // ---------- testes ----------
  const duasCopias = async (caso) => { // anterior: turno 1; atual: turno 2
    const a = await abrir(caso); await a.avancar();
    const p = (await indice(caso)).partes;
    const b = await abrir(caso, { local: a.local, falhar: (t, n, k) => t === 'set' && k >= p + 2 }); await b.avancar();
    return b;
  };

  async function rodar() {
    await teste('tamanho de documento', async () => {
      const casos = { 'ascii 60 mil': 'a'.repeat(PARTE), 'pior caso 60 mil (acentos e aspas)': '"€'.repeat(PARTE / 2), 'ascii 250 mil': 'a'.repeat(250000), 'ascii 270 mil': 'a'.repeat(270000) };
      const r = {};
      for (const [n, t] of Object.entries(casos)) {
        try { await gravar('tam', 'd', { t }); r[n] = (await ler('tam', 'd')).data().t === t ? 'gravou e leu igual' : 'leu DIFERENTE'; }
        catch (e) { r[n] = 'recusado: ' + (e.code || e.message); }
      }
      confere(r['pior caso 60 mil (acentos e aspas)'] === 'gravou e leu igual', JSON.stringify(r));
      return r;
    });
    await teste('leitura logo após gravar (40 vezes)', async () => {
      let diferentes = 0, doCache = 0; const ms = [];
      for (let i = 0; i < 40; i++) {
        const t = performance.now(); await gravar('cons', 'd', { i, t: 'x'.repeat(PARTE) });
        const d = await ler('cons', 'd'); ms.push(performance.now() - t);
        if (d.data()?.i !== i) diferentes++; if (d.metadata?.fromCache) doCache++;
      }
      ms.sort((a, b) => a - b);
      confere(!diferentes, `${diferentes} leituras antigas`);
      return { diferentes, doCache, msParGravarLer: { mediana: Math.round(ms[20]), p95: Math.round(ms[37]), maximo: Math.round(ms[39]) } };
    });
    await teste('gravar, ler e alternar', async () => {
      const a = await abrir('jogo'); for (let i = 0; i < 3; i++) await a.avancar();
      confere(a.indices.length === 6 && a.indices.every((x, i) => x.versao === i % 2), 'alternância: ' + a.indices.map((x) => x.versao));
      confere(await turnoAberto('jogo') === 3, 'reabrir não trouxe o turno 3');
      return { conjuntos: a.indices.map((x) => x.versao).join(''), partes: a.indices.at(-1).partes, caracteres: a.indices.at(-1).tamanho, avisos: a.status() };
    });
    await teste('interrupção na primeira parte, na última e no índice', async () => {
      const r = [];
      const a = await duasCopias('int');
      const ind = await indice('int'), completa = await textoNuvem('int', ind);
      for (const k of [1, ind.partes, ind.partes + 1]) {
        const b = await abrir('int', { local: new Map(a.local), falhar: (t, n, c) => t === 'set' && c >= k }); await b.avancar();
        confere(await textoNuvem('int', await indice('int')) === completa, `falha na escrita ${k}: a cópia mudou`);
        r.push(k);
      }
      confere(await turnoAberto('int') === 2, 'recuperação');
      return { escritasInterrompidas: r };
    });
    for (const [nome, estragar] of Object.entries({
      'um caractere trocado': async (c, m) => { const t = (await ler(c, `p${m.versao}-0`)).data().t; await gravar(c, `p${m.versao}-0`, { t: t.slice(0, 100) + (t[100] === 'x' ? 'y' : 'x') + t.slice(101) }); },
      'parte apagada': async (c, m) => { await op('exclusoes', () => real(c, `p${m.versao}-1`).delete()); }
    })) await teste('recuperação da anterior: ' + nome, async () => {
      const caso = 'cor' + nome.length; await duasCopias(caso);
      await estragar(caso, await indice(caso));
      const t = await turnoAberto(caso); confere(t === 1, 'abriu no turno ' + t);
    });
    await teste('falha de leitura ao abrir não grava nada', async () => {
      await duasCopias('rede');
      const b = await abrir('rede', { falhar: (t) => t === 'get' }); await b.avancar();
      confere(b.nEscritas === 0, `gravou ${b.nEscritas} vezes`);
    });
    await teste('salvamento antigo aberto pelo novo, e o contrário', async () => {
      const v = await abrir('velho', { App: window.AppAntigo }); await v.avancar(); await v.avancar();
      confere((await indice('velho')).soma === undefined, 'o índice antigo tinha soma');
      const n = await abrir('velho'); await n.avancar();
      confere(n.salvo().jogo.estado.turno === 3, 'novo abriu errado: ' + n.salvo().jogo.estado.turno);
      const volta = await abrir('velho', { App: window.AppAntigo }); await volta.avancar();
      confere(volta.salvo().jogo.estado.turno === 4, 'antigo abriu errado');
    });
    for (const alvo of [2.5e6, 3.5e6, 6.2e6]) {
      await teste(`desempenho com partida de ${alvo / 1e6} milhões de caracteres`, async () => {
        const caso = 'g' + alvo / 1e5;
        const j = window.Jogo.novaPartida(2027), t = j.estado.turno;
        const linha = [t, 'acao', null, 'Registro de enchimento para teste de tamanho: ação "diplomática" número 0000'];
        const falta = alvo - JSON.stringify(j).length;
        for (let i = 0; i < falta / (JSON.stringify(linha).length + 1); i++) j.estado.cronica.push([...linha]);
        const local = new Map([[CHAVE, JSON.stringify({ jogo: j, cfg: {}, quando: 1 })]]);
        const antes = { ...tot };
        const a = await abrir(caso, { local }); await a.avancar();
        const d = { salvarDuasVezesMs: a.ms.salvar, escritas: tot.escritas - antes.escritas, leituras: tot.leituras - antes.leituras, aviso: a.status() };
        const m = await indice(caso); d.partes = m?.partes; d.caracteres = m?.tamanho;
        const b = await abrir(caso); d.abrirMs = b.ms.abrir; await b.avancar(); d.turnoRecuperado = b.salvo().jogo.estado.turno - 1; d.avisoReabrir = b.status();
        const falhas = await limpar(); if (falhas) d.naoApagados = falhas;
        confere(!d.aviso && d.turnoRecuperado === 1, JSON.stringify(d));
        return d;
      });
    }
    await teste('limite de ritmo: 200 gravações seguidas e 100 ao mesmo tempo', async () => {
      const r = {};
      let t = performance.now(), i = 0;
      try { for (; i < 200; i++) await gravar('ritmo', 'd' + i, { i }); } catch (e) { r.erroEmSequencia = e.code || e.message; }
      r.emSequencia = { feitas: i, segundos: Math.round((performance.now() - t) / 100) / 10 };
      await dormir(5000); t = performance.now();
      const x = await Promise.allSettled(Array.from({ length: 100 }, (_, k) => gravar('ritmo', 'p' + k, { k })));
      const erros = x.filter((y) => y.status === 'rejected');
      r.aoMesmoTempo = { aceitas: 100 - erros.length, segundos: Math.round((performance.now() - t) / 100) / 10, erros: [...new Set(erros.map((y) => y.reason.code || y.reason.message))] };
      return r;
    });
    await teste('limpeza', async () => { const falhas = await limpar(); confere(!falhas, falhas + ' documentos não apagados'); });
    relatorio.fim = new Date().toISOString();
    await publicar();
    const ok = relatorio.resultados.filter((x) => x.ok).length;
    dizer(`\nTerminado: ${ok} de ${relatorio.resultados.length}. Pode avisar o Claude.`);
  }
  $('rodar').disabled = false;
  $('rodar').addEventListener('click', async () => {
    $('rodar').disabled = true; $('log').textContent = '';
    try { await navigator.wakeLock?.request('screen'); } catch (e) {}
    await rodar();
  });
})();
