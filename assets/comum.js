// Funções compartilhadas entre a página do aluno e o painel do administrador
(function () {
  const C = window.BS_CONFIG;
  const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // Telefone: aceita (21) 99999-9999, 21999999999 ou 5521999999999 → 5521999999999
  function telefoneLimpo(t) {
    let d = String(t || '').replace(/\D/g, '');
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return /^55\d{10,11}$/.test(d) ? d : null;
  }
  const emailInterno = tel => 'tel' + tel + '@' + C.EMAIL_DOMINIO;
  function telefoneFormatado(d) {
    const m = String(d).match(/^55(\d{2})(\d{4,5})(\d{4})$/);
    return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d;
  }

  // ---------- Markdown → HTML (subconjunto usado no conteúdo) ----------
  function inline(s, alias) {
    let h = esc(s);
    h = h.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, alvo, rot) => {
      const sl = alias && alias[norm(alvo)];
      const txt = rot || alvo;
      return sl ? `<a class="lk" href="#p-${sl}">${txt}</a>` : `<span class="lk-off" title="Página em breve">${txt}</span>`;
    });
    h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<i>$2</i>');
    return h;
  }

  function markdown(md, alias) {
    const L = md.replace(/\r/g, '').split('\n');
    let h = '', i = 0;
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = l.match(/^(#{1,4}) (.*)$/))) {
        const n = Math.min(4, m[1].length + 1);
        h += `<h${n}>${inline(m[2], alias)}</h${n}>`; i++; continue;
      }
      if (/^-{3,}\s*$/.test(l)) { h += '<hr>'; i++; continue; }
      if (l.startsWith('>')) {
        let q = [];
        while (i < L.length && L[i].startsWith('>')) { q.push(L[i].replace(/^>\s?/, '')); i++; }
        h += `<blockquote>${inline(q.join(' '), alias)}</blockquote>`; continue;
      }
      if (l.startsWith('|')) {
        const rows = [];
        while (i < L.length && L[i].startsWith('|')) {
          if (!/^\|\s*:?-{2,}/.test(L[i])) rows.push(L[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
          i++;
        }
        h += '<div class="scroll"><table><thead><tr>' + rows[0].map(c => `<th>${inline(c, alias)}</th>`).join('') +
          '</tr></thead><tbody>' + rows.slice(1).map(r => '<tr>' + r.map(c => `<td>${inline(c, alias)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s/.test(l)) {
        // listas com aninhamento por indentação
        const pilha = []; // {tipo, ind}
        let out = '';
        while (i < L.length && /^\s*([-*]|\d+\.)\s/.test(L[i])) {
          const mm = L[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
          const ind = mm[1].length, tipo = /\d/.test(mm[2]) ? 'ol' : 'ul';
          while (pilha.length && ind < pilha[pilha.length - 1].ind) { out += `</li></${pilha.pop().tipo}>`; }
          if (!pilha.length || ind > pilha[pilha.length - 1].ind) { out += `<${tipo}>`; pilha.push({ tipo, ind }); }
          else out += '</li>';
          out += '<li>' + inline(mm[3], alias);
          i++;
        }
        while (pilha.length) out += `</li></${pilha.pop().tipo}>`;
        h += out; continue;
      }
      let p = l; i++;
      while (i < L.length && L[i].trim() && !/^(#|\||>|\s*([-*]|\d+\.)\s|-{3,})/.test(L[i])) { p += ' ' + L[i]; i++; }
      h += `<p>${inline(p, alias)}</p>`;
    }
    return h;
  }

  const hoje = () => new Date();
  function diasDesde(iso) { if (!iso) return null; return Math.floor((hoje() - new Date(iso)) / 864e5); }
  function quando(iso) {
    const d = diasDesde(iso); if (d === null) return 'nunca';
    if (d === 0) return 'hoje'; if (d === 1) return 'ontem'; return `há ${d} dias`;
  }

  // tamanho da fonte
  function aplicarFonte() {
    let f = 17; try { f = +localStorage.getItem('bs-fonte') || 17; } catch (e) {}
    document.documentElement.style.setProperty('--fs', f + 'px');
  }
  function mudarFonte(delta) {
    let f = 17; try { f = +localStorage.getItem('bs-fonte') || 17; } catch (e) {}
    f = Math.max(15, Math.min(24, f + delta));
    try { localStorage.setItem('bs-fonte', f); } catch (e) {}
    aplicarFonte();
  }
  aplicarFonte();

  async function carregarConteudo() {
    const r = await fetch('assets/conteudo.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('Não foi possível carregar o conteúdo');
    return r.json();
  }

  window.BS = { sb, esc, norm, telefoneLimpo, emailInterno, telefoneFormatado, markdown, diasDesde, quando, mudarFonte, carregarConteudo };
})();
