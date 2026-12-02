// Leitor bíblico: transforma referências ("João 3:16", "Gênesis 22:7-8; 23:1") em links
// e abre o capítulo numa janela, com os versículos destacados.
// Texto: Bíblia Livre (BLIVRE) — CC BY 3.0 Brasil. Arquivos em assets/biblia/<COD>.json (funcionam offline).
(function () {
  const LIVROS = [["GEN","Gênesis",50],["EXO","Êxodo",40],["LEV","Levítico",27],["NUM","Números",36],["DEU","Deuteronômio",34],["JOS","Josué",24],["JDG","Juízes",21],["RUT","Rute",4],["1SA","1 Samuel",31],["2SA","2 Samuel",24],["1KI","1 Reis",22],["2KI","2 Reis",25],["1CH","1 Crônicas",29],["2CH","2 Crônicas",36],["EZR","Esdras",10],["NEH","Neemias",13],["EST","Ester",10],["JOB","Jó",42],["PSA","Salmos",150],["PRO","Provérbios",31],["ECC","Eclesiastes",12],["SNG","Cantares",8],["ISA","Isaías",66],["JER","Jeremias",52],["LAM","Lamentações",5],["EZK","Ezequiel",48],["DAN","Daniel",12],["HOS","Oseias",14],["JOL","Joel",3],["AMO","Amós",9],["OBA","Obadias",1],["JON","Jonas",4],["MIC","Miqueias",7],["NAM","Naum",3],["HAB","Habacuque",3],["ZEP","Sofonias",3],["HAG","Ageu",2],["ZEC","Zacarias",14],["MAL","Malaquias",4],["MAT","Mateus",28],["MRK","Marcos",16],["LUK","Lucas",24],["JHN","João",21],["ACT","Atos",28],["ROM","Romanos",16],["1CO","1 Coríntios",16],["2CO","2 Coríntios",13],["GAL","Gálatas",6],["EPH","Efésios",6],["PHP","Filipenses",4],["COL","Colossenses",4],["1TH","1 Tessalonicenses",5],["2TH","2 Tessalonicenses",3],["1TI","1 Timóteo",6],["2TI","2 Timóteo",4],["TIT","Tito",3],["PHM","Filemom",1],["HEB","Hebreus",13],["JAS","Tiago",5],["1PE","1 Pedro",5],["2PE","2 Pedro",3],["1JN","1 João",5],["2JN","2 João",1],["3JN","3 João",1],["JUD","Judas",1],["REV","Apocalipse",22]];
  const INFO = {}; LIVROS.forEach(([c, n, k], i) => INFO[c] = { n, k, i });
  const NOMES = {}; LIVROS.forEach(([c, n]) => NOMES[n] = c);
  Object.assign(NOMES, { 'Salmo': 'PSA', 'Cântico dos Cânticos': 'SNG', 'Cânticos': 'SNG', 'Atos dos Apóstolos': 'ACT' });
  const nomesRe = Object.keys(NOMES).sort((a, b) => b.length - a.length).map(n => n.replace(/ /g, '\\s')).join('|');
  // livro + capítulo[:versículo[-versículo]] [–capítulo] + continuações "; 20:2"
  const RE = new RegExp(`(^|[^A-Za-zÀ-ÿ0-9])(${nomesRe})\\s(\\d{1,3})(?::(\\d{1,3})(?:[-–](\\d{1,3})(?::\\d{1,3})?)?)?(?:[-–](\\d{1,3})(?!:))?((?:\\s?[;,]\\s?\\d{1,3}:\\d{1,3}(?:[-–]\\d{1,3})?)*)`, 'g');
  const ONLINE = 'https://www.bible.com/pt/bible/212/'; // Almeida Revista e Corrigida (ARC) na Bible.com
  const CREDITO = 'Texto bíblico: Bíblia Livre (BLIVRE), © Diego Santos, Mario Sérgio e Marco Teles — licença Creative Commons Atribuição 3.0 Brasil.';

  const a = (cod, c, v1, v2, txt) => {
    const i = INFO[cod]; if (!i || c < 1 || c > i.k) return txt;
    if (v2 && v1 && (v2 < v1 || /[-–]\d{1,3}:\d/.test(txt))) v2 = 0; // "21:23–22:14": abre no 21:23 (o trecho continua no capítulo seguinte)
    return `<a class="ref" role="button" tabindex="0" data-r="${cod}.${c}.${v1 || ''}.${v2 || v1 || ''}">${txt}</a>`;
  };
  // Referência sem o nome do livro, como "(2:12)" ou "; 3:4": usa o livro citado antes na mesma linha
  // ou, se não houver, o único livro citado no subtítulo da seção. Se houver dúvida, não vira link.
  const RE2 = new RegExp(RE.source + '|(\\(|;\\s|,\\s)(\\d{1,3}):(\\d{1,3})(?:[-–](\\d{1,3})(?::\\d{1,3})?)?(?!\\d)', 'g');
  let secao = null;
  function cabecalho(t) {
    const cods = new Set(); String(t).replace(RE, (m, pre, nome) => { cods.add(NOMES[nome.replace(/\s/g, ' ')]); return m; });
    secao = cods.size === 1 ? [...cods][0] : null;
  }
  function linkarTexto(h) {
    let ultimo = null;
    return h.replace(RE2, (m, pre, nome, c, v1, v2, _cf, cont, bp, bc, bv1, bv2) => {
      if (bp !== undefined) {
        const cod = ultimo || secao;
        return cod ? bp + a(cod, +bc, +bv1, bv2 && +bv2, m.slice(bp.length)) : m;
      }
      const cod = NOMES[nome.replace(/\s/g, ' ')];
      ultimo = cod;
      const corpo = m.slice(pre.length, m.length - (cont || '').length);
      let out = pre + a(cod, +c, v1 && +v1, v2 && +v2, corpo);
      if (cont) out += cont.replace(/(\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?/g, (mm, cc, a1, a2) => a(cod, +cc, +a1, a2 && +a2, mm));
      return out;
    });
  }
  // Não mexe dentro de [[links]]
  const linkar = h => h.split(/(\[\[[^\]]*\]\])/).map((p, i) => i % 2 ? p : linkarTexto(p)).join('');

  const cache = {};
  function livro(cod) {
    if (!cache[cod]) cache[cod] = fetch(`assets/biblia/${cod}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete cache[cod]; throw e; });
    return cache[cod];
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const verso = t => esc(t).replace(/\{([^}]*)\}/g, '<i class="add">$1</i>');

  let modal = null, vez = 0;
  function fechar() { if (modal) { modal.remove(); modal = null; document.removeEventListener('keydown', tecla); } }
  function tecla(e) { if (e.key === 'Escape') fechar(); }

  async function abrir(cod, c, v1, v2) {
    fechar();
    const inf = INFO[cod], minha = ++vez;
    try { localStorage.setItem('bs-cap', cod + '.' + c); } catch (e) {}
    const painel = window.BS_BIBLIA.painel, emPainel = painel && document.body.contains(painel) && matchMedia('(min-width:1100px)').matches;
    const card = document.createElement('div');
    card.className = 'card leitor' + (emPainel ? ' no-painel' : '');
    card.innerHTML = `<div class="leitor-topo"><button class="btn peq" data-nav="-1" aria-label="Capítulo anterior">◀</button><h3>${esc(inf.n)} ${c}</h3><button class="btn peq" data-nav="1" aria-label="Próximo capítulo">▶</button>${emPainel ? '' : '<button class="btn peq" data-fechar aria-label="Fechar">✕</button>'}</div><div class="leitor-texto"><p class="mut">Carregando…</p></div><div class="leitor-rodape"><button type="button" class="btn" id="capLido"></button><a class="btn" target="_blank" rel="noopener" href="${ONLINE}${cod}.${c}${v1 ? '.' + v1 + (v2 && v2 !== v1 ? '-' + v2 : '') : ''}.ARC">Outra versão</a></div>`;
    if (emPainel) { painel.innerHTML = ''; painel.appendChild(card); document.dispatchEvent(new CustomEvent('bs-abriu', { detail: { cod, c } })); }
    else {
      modal = document.createElement('div'); modal.className = 'modal biblia-modal'; modal.appendChild(card);
      document.body.appendChild(modal); document.addEventListener('keydown', tecla);
      modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-fechar]')) fechar(); });
    }
    const bLido = card.querySelector('#capLido'), chave = cod + '.' + c;
    const pintar = () => { const l = estaLido(chave); bLido.className = 'btn ' + (l ? 'ok' : 'pri'); bLido.textContent = l ? '✓ Capítulo lido' : 'Marcar capítulo como lido'; };
    if (!window.BS_BIBLIA.estaLido) bLido.remove(); else { pintar(); bLido.onclick = () => { document.dispatchEvent(new CustomEvent('bs-cap', { detail: { chave, lido: !estaLido(chave), depois: pintar } })); }; }
    card.addEventListener('click', e => {
      const n = e.target.closest('[data-nav]');
      if (n) { const d = +n.dataset.nav, nc = c + d; if (nc >= 1 && nc <= inf.k) abrir(cod, nc); else { const o = LIVROS[inf.i + d]; if (o) abrir(o[0], d > 0 ? 1 : o[2]); } }
    });
    const caixa = card.querySelector('.leitor-texto');
    try {
      const L = await livro(cod);
      if (minha !== vez) return;
      const vs = L.c[c - 1] || [];
      const tit = L.t && L.t[c] ? `<p class="mut"><i>${esc(L.t[c])}</i></p>` : '';
      caixa.innerHTML = tit + vs.map((t, i) => { const n = i + 1, on = v1 && n >= v1 && n <= (v2 || v1); return `<p class="vs${on ? ' on' : ''}" id="vs-${n}"><sup>${n}</sup> ${t ? verso(t) : `<span class="mut">Este versículo não está disponível nesta versão. <a target="_blank" rel="noopener" href="${ONLINE}${cod}.${c}.${n}.ARC">Ler online</a></span>`}</p>`; }).join('') + `<div class="leitor-fim"><p class="mut">📖 Abra também a sua Bíblia e leia o capítulo completo.</p><p class="credito">${CREDITO}</p></div>`;
      if (v1) { const el = caixa.querySelector('#vs-' + v1); if (el) el.scrollIntoView({ block: 'center' }); } else caixa.scrollTop = 0;
    } catch (e) {
      if (minha === vez) caixa.innerHTML = '<p class="mut">Não foi possível abrir este texto agora. Verifique a internet e tente de novo (depois de aberto uma vez, ele fica disponível offline).</p>';
    }
  }

  document.addEventListener('click', e => {
    const r = e.target.closest && e.target.closest('a.ref');
    if (!r) return;
    e.preventDefault();
    const [cod, c, v1, v2] = r.dataset.r.split('.');
    abrir(cod, +c, v1 ? +v1 : 0, v2 ? +v2 : 0);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('a.ref')) e.target.click(); });

  // Guarda os livros já abertos para leitura offline
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  const estaLido = k => !!(window.BS_BIBLIA.estaLido && window.BS_BIBLIA.estaLido(k));
  // "João 3; Salmos 1-10; Rute" → ['JHN.3', 'PSA.1', ..., 'RUT.1'...]
  function capitulos(texto) {
    const out = [], erros = [];
    String(texto || '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean).forEach(parte => {
      const m = parte.match(new RegExp(`^(${nomesRe})(?:\\s+(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?)?$`, 'i'));
      const nome = m && Object.keys(NOMES).find(n => n.toLowerCase() === m[1].replace(/\s+/g, ' ').toLowerCase());
      if (!nome) { erros.push(parte); return; }
      const cod = NOMES[nome], k = INFO[cod].k, a = m[2] ? +m[2] : 1, b = m[3] ? +m[3] : (m[2] ? a : k);
      if (a < 1 || b > k || a > b) { erros.push(parte); return; }
      for (let c = a; c <= b; c++) out.push(cod + '.' + c);
    });
    return { caps: out, erros };
  }
  const nomeCap = k => { const [c, n] = k.split('.'); return (INFO[c] ? INFO[c].n : c) + ' ' + n; };
  window.BS_BIBLIA = { linkar, abrir, LIVROS, INFO, capitulos, nomeCap, inicio: () => { secao = null; }, cabecalho };
})();
