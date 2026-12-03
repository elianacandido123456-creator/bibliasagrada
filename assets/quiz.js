// Quiz "Onde a Bíblia diz isto?": escolhe frases bíblicas citadas no PRÓPRIO estudo e confere cada uma
// contra o texto da Bíblia Livre. Só entra frase que:
//  - está numa seção principal numerada do estudo ("## 1. ...", "## 2. ..."), nunca em Lições, Reflexão, Continue navegando etc.;
//  - é citação inteira (sem reticências no meio), com 6 a 30 palavras;
//  - tem referência com versículo;
//  - bate com o versículo indicado (a maioria das palavras importantes aparece no texto bíblico).
// Usado no app (navegador) e no script de conferência (node).
(function (raiz) {
  const PARADA = new Set('para pois como mais mas porque quando onde então assim pelo pela pelos pelas sobre entre esse essa este esta isso isto aquele aquela seus suas meus minhas teus tuas nosso nossa vosso vossa eles elas dele dela deles delas todo toda todos todas tudo nada será serão seja sejam havia tinha disse diz'.split(' '));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const chave = w => w.slice(0, 5); // tolera pequenas diferenças entre traduções (amou/amaste, criou/criados...)
  const palavras = t => norm(t).split(' ').filter(w => w.length >= 4 && !PARADA.has(w));

  // Candidatas (sem olhar a Bíblia ainda). B = BS_BIBLIA (linkar, cabecalho, inicio).
  function candidatas(md, B) {
    const out = [], vistos = new Set(); let cab = '', principal = false;
    for (const ln of String(md).split('\n')) {
      if (/^#{1,3}\s/.test(ln)) { cab = ln; principal = /^#{2,3}\s+\d+[.)]/.test(ln); continue; }
      if (!principal) continue;
      B.cabecalho(cab);
      for (const m of ln.matchAll(/"([^"\n]{20,240})"([^"\n]{0,30}?)\(([^()]{3,60})\)/g)) {
        const q = m[1].replace(/[{}*_]/g, '').trim();
        if (/\.\.\.|…/.test(q)) continue;
        const n = q.split(/\s+/).length; if (n < 6 || n > 30) continue;
        const r = /data-r="([^."]+)\.(\d+)\.(\d+)\.(\d*)"/.exec(B.linkar('(' + m[3] + ')'));
        if (!r) continue;
        const o = { q, cod: r[1], c: +r[2], v1: +r[3], v2: +r[4] || +r[3] };
        const k = o.cod + '.' + o.c + '.' + o.v1; if (vistos.has(k)) continue; vistos.add(k); out.push(o);
      }
    }
    B.inicio();
    return out;
  }
  // Confere com o texto bíblico: cap = array de versículos do capítulo.
  function confere(o, cap) {
    if (!cap || !cap[o.v1 - 1]) return false;
    const txt = new Set(palavras(cap.slice(o.v1 - 1, o.v2).join(' ')).map(chave));
    const ws = palavras(o.q); if (ws.length < 3) return false;
    const achou = ws.filter(w => txt.has(chave(w))).length;
    return achou / ws.length >= 0.7;
  }
  raiz.BS_QUIZ = { candidatas, confere };
})(typeof window !== 'undefined' ? window : globalThis);
