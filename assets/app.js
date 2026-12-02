// Página do aluno: login, primeiro acesso, estudo, progresso e anotações
(function () {
  const { sb, esc, norm, telefoneLimpo, emailInterno, telefoneFormatado, markdown, mudarFonte, carregarConteudo, lembrar, setLembrar } = BS;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  let C = null, membro = null, uid = null;
  const lidos = new Set(), semanasFeitas = new Set(), citadoPor = {};
  const TIPO_ROTULO = { pessoa: '👤 Pessoa', tema: '🧵 Tema', lugar: '📍 Lugar', estudo: '✝️ Estudo' };

  $('fMenos').onclick = () => mudarFonte(-1);
  $('fMais').onclick = () => mudarFonte(1);
  $('btSair').onclick = async () => {
    if (!confirm('Deseja sair? Para entrar de novo será preciso digitar telefone e senha.')) return;
    await sb.auth.signOut(); location.href = location.pathname;
  };
  const caixaLembrar = () => `<label style="display:flex;gap:10px;align-items:center;font-weight:400;margin:14px 0 4px"><input type="checkbox" id="lembrar" ${lembrar() ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--az)"> Manter-me conectado neste aparelho</label>`;

  // Linha do tempo: [rótulo, título EXATO da página]. Só vira link se a página com esse título existir.
  const LINHA_TEMPO = [
    ['Criação', 'A Criação'], ['A queda', 'Adão e Eva'], ['Dilúvio', 'Noé'], ['Babel', 'A Torre de Babel'],
    ['Abraão', 'Abraão'], ['Isaque', 'Isaque e Rebeca'], ['Jacó', 'Jacó'], ['José', 'José'],
    ['Êxodo', 'Moisés'], ['Conquista', 'Josué'], ['Juízes', 'Juízes'], ['1º rei', 'Saul'], ['Davi', 'Davi'],
    ['Salomão', 'Salomão'], ['Reino dividido', 'O reino dividido'], ['Queda de Israel', 'Samaria'],
    ['Exílio', 'Babilônia'], ['Retorno', 'A volta do exílio'], ['400 anos', 'Malaquias'],
    ['Jesus nasce', '#j-o-nascimento-e-a-infancia-de-jesus'], ['A cruz', '#j-prisao-julgamentos-e-crucificacao'],
    ['Ressurreição', '#j-a-ressurreicao-e-a-ascensao'], ['A Igreja', '#j-pentecostes-e-o-nascimento-da-igreja'],
    ['A volta', '#j-a-volta-de-jesus']
  ];
  // "#slug" = página pelo endereço; senão, pelo título exato (sem acento/maiúscula), nunca por apelido.
  function slugDoTempo(alvo) {
    if (alvo.startsWith('#')) return C.paginas[alvo.slice(1)] ? alvo.slice(1) : null;
    const n = norm(alvo);
    return Object.keys(C.paginas).find(sl => norm(C.paginas[sl].titulo) === n) || null;
  }
  const COMPLEMENTAR = 50; // trilhas com ordem >= 50 ficam em "Para estudar junto"

  // ---------------- início ----------------
  async function init() {
    const convite = new URLSearchParams(location.search).get('convite');
    const { data: { session } } = await sb.auth.getSession();
    if (convite) return telaConvite(convite, session);
    if (!session) return telaLogin();
    entrar(session.user);
  }

  async function entrar(user) {
    uid = user.id;
    const { data: m, error } = await sb.from('membros').select('id,igreja_id,nome,papel').eq('user_id', uid).maybeSingle();
    $('btSair').classList.remove('oculto');
    if (error || !m) {
      app.innerHTML = `<div class="auth"><div class="card"><h2>Conta sem cadastro</h2><p>Esta conta não está ligada a um cadastro ativo. Fale com o responsável pelo estudo.</p></div></div>`;
      return;
    }
    membro = m;
    if (m.papel === 'admin') $('btAdmin').classList.remove('oculto');
    $('btConta').classList.remove('oculto');
    try { C = await carregarConteudo(); } catch (e) { app.innerHTML = `<p class="erro">${esc(e.message)}</p>`; return; }
    for (const [sl, p] of Object.entries(C.paginas)) {
      for (const mm of p.md.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)) {
        const alvo = C.alias[norm(mm[1])];
        if (alvo && alvo !== sl) (citadoPor[alvo] ||= new Set()).add(sl);
      }
    }
    sb.rpc('registrar_acesso').then(() => {});
    const { data: prog } = await sb.from('progresso').select('tipo,item');
    (prog || []).forEach(r => (r.tipo === 'topico' ? lidos : semanasFeitas).add(r.item));
    window.addEventListener('hashchange', rota);
    rota();
  }

  // ---------------- login ----------------
  function telaLogin(msg) {
    app.innerHTML = `<div class="auth"><div class="card">
      <h1>Entrar</h1><p class="mut">Use o telefone cadastrado e a senha que você criou.</p>
      <form id="fLogin">
        <label for="lTel">Telefone com DDD</label><input id="lTel" inputmode="tel" autocomplete="username" placeholder="(21) 99999-9999" required>
        <label for="lSenha">Senha</label><input id="lSenha" type="password" autocomplete="current-password" required>
        ${caixaLembrar()}
        <p class="erro" id="lErro">${esc(msg || '')}</p>
        <button class="btn pri" style="width:100%">Entrar</button>
      </form>
      <p class="mut">Primeiro acesso? Use o link que você recebeu pelo WhatsApp.<br>Esqueceu a senha? Fale com o responsável pelo estudo.</p>
    </div></div>`;
    $('fLogin').onsubmit = async e => {
      e.preventDefault();
      const tel = telefoneLimpo($('lTel').value);
      if (!tel) { $('lErro').textContent = 'Telefone inválido. Use DDD + número.'; return; }
      const bt = e.target.querySelector('button'); bt.disabled = true;
      setLembrar($('lembrar').checked);
      const { data, error } = await sb.auth.signInWithPassword({ email: emailInterno(tel), password: $('lSenha').value });
      bt.disabled = false;
      if (error) { $('lErro').textContent = 'Telefone ou senha incorretos.'; return; }
      entrar(data.user);
    };
  }

  // ---------------- primeiro acesso ----------------
  async function telaConvite(token, session) {
    if (session) await sb.auth.signOut();
    const { data, error } = await sb.rpc('convite_info', { p_token: token });
    const info = data && data[0];
    const limparUrl = () => history.replaceState(null, '', location.pathname + '#inicio');
    if (error || !info) {
      limparUrl();
      return telaLogin('Este link de convite é inválido ou já foi usado. Se você já criou sua senha, entre abaixo.');
    }
    app.innerHTML = `<div class="auth"><div class="card">
      <h1>Bem-vindo(a)!</h1><p>Confirme seu nome e crie uma senha para acessar o estudo.</p>
      <form id="fConv">
        <label for="cNome">Seu nome</label><input id="cNome" value="${esc(info.nome)}" required maxlength="120">
        <label>Telefone</label><input value="${esc(telefoneFormatado(info.telefone))}" disabled>
        <label for="cSenha">Crie uma senha (mínimo 6 caracteres)</label><input id="cSenha" type="password" autocomplete="new-password" minlength="6" required>
        <label for="cSenha2">Repita a senha</label><input id="cSenha2" type="password" autocomplete="new-password" minlength="6" required>
        ${caixaLembrar()}
        <p class="erro" id="cErro"></p>
        <button class="btn pri" style="width:100%">Criar meu acesso</button>
      </form>
      <p class="mut">Guarde sua senha. Para entrar depois, use seu telefone e esta senha.</p>
    </div></div>`;
    $('fConv').onsubmit = async e => {
      e.preventDefault();
      const erro = t => { $('cErro').textContent = t; bt.disabled = false; };
      const bt = e.target.querySelector('button');
      const senha = $('cSenha').value;
      if (senha.length < 6) return erro('A senha precisa ter pelo menos 6 caracteres.');
      if (senha !== $('cSenha2').value) return erro('As senhas não são iguais.');
      bt.disabled = true;
      setLembrar($('lembrar').checked);
      const email = emailInterno(info.telefone);
      let { data: su, error: e1 } = await sb.auth.signUp({ email, password: senha });
      if (e1 && /registered|exists/i.test(e1.message)) {
        ({ data: su, error: e1 } = await sb.auth.signInWithPassword({ email, password: senha }));
        if (e1) return erro('Já existe uma conta para este telefone. Volte para a tela de entrar.');
      } else if (e1) return erro('Não foi possível criar o acesso: ' + e1.message);
      if (!su.session) return erro('Não foi possível concluir. Avise o responsável: a confirmação de e-mail precisa estar desligada no Supabase.');
      const { error: e2 } = await sb.rpc('aceitar_convite', { p_token: token, p_nome: $('cNome').value });
      if (e2) return erro('Não foi possível ativar o convite: ' + e2.message);
      limparUrl();
      entrar(su.user);
    };
  }

  // ---------------- rotas ----------------
  function rota() {
    const h = decodeURIComponent(location.hash.slice(1)) || 'inicio';
    if (h.startsWith('t-')) trilha(h.slice(2));
    else if (h.startsWith('p-')) pagina(h.slice(2));
    else if (h === 'plano') plano();
    else if (h === 'explorar') explorar();
    else if (h === 'conta') conta();
    else inicio();
    window.scrollTo(0, 0);
  }

  const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
  const barra = (a, b, cls = '') => `<div class="barra ${cls}"><i style="width:${pct(a, b)}%"></i></div>`;

  async function marcar(tipo, item, feito) {
    const set = tipo === 'topico' ? lidos : semanasFeitas;
    feito ? set.add(item) : set.delete(item);
    const { error } = feito
      ? await sb.from('progresso').upsert({ user_id: uid, igreja_id: membro.igreja_id, tipo, item, atualizado_em: new Date().toISOString() })
      : await sb.from('progresso').delete().match({ user_id: uid, tipo, item });
    if (error) { feito ? set.delete(item) : set.add(item); alert('Não foi possível salvar. Verifique sua internet.'); return false; }
    return true;
  }

  function autosave(el, chave, estado) {
    let t = null;
    el.addEventListener('input', () => {
      estado.textContent = 'Digitando…';
      clearTimeout(t);
      t = setTimeout(async () => {
        estado.textContent = 'Salvando…';
        const { error } = await sb.from('anotacoes').upsert({ user_id: uid, chave, texto: el.value, atualizado_em: new Date().toISOString() });
        estado.textContent = error ? '⚠️ Não foi possível salvar. Verifique sua internet.' : 'Salvo ✓';
      }, 1200);
    });
  }

  // ---------------- telas ----------------
  function inicio() {
    const total = Object.keys(C.paginas).length;
    const nome = esc((membro.nome || '').split(' ')[0]);
    let ultima = null; try { ultima = localStorage.getItem('bs-ultima'); } catch (e) {}
    const up = ultima && C.paginas[ultima];
    const nSem = C.plano.semanas.length, feitas = C.plano.semanas.filter(s => semanasFeitas.has('jesus:' + s.n)).length;
    app.innerHTML = `
      <section class="saud"><h1>Olá, ${nome}!</h1>
        <p class="mut">Você já leu ${lidos.size} de ${total} páginas.</p>${barra(lidos.size, total, 'ouro')}
        ${up ? `<p style="margin:12px 0 0"><a class="btn pri" href="#p-${ultima}">Continuar: ${esc(up.titulo)} →</a></p>` : ''}
      </section>
      <h2>Linha do tempo da Bíblia</h2>
      <p class="mut">A história em ordem, do começo ao fim. Toque num ponto para abrir.</p>
      <div class="tempo">${LINHA_TEMPO.map(([t, alvo], i) => { const s = slugDoTempo(alvo);
        return (i ? '<b class="seta" aria-hidden="true">→</b>' : '') + (s ? `<a href="#p-${s}"><em>${i + 1}</em>${esc(t)}</a>` : `<span><em>${i + 1}</em>${esc(t)}<small>em breve</small></span>`); }).join('')}</div>
      <h2>Estudos: siga o caminho</h2>
      <p class="mut">Para aprender em ordem, comece pelo Passo 1. Você pode abrir qualquer estudo quando quiser.</p>
      ${(() => {
        const cart = (t, passo, prox) => {
          const n = t.paginas.filter(s => lidos.has(s)).length;
          return `<a class="card trilha${prox ? ' prox' : ''}" style="text-decoration:none;color:inherit" href="#t-${t.id}">${passo ? `<span class="passo">Passo ${passo}</span>` : ''}${prox ? '<span class="proxtag">👉 Seu próximo passo</span>' : ''}<h3>${esc(t.titulo)}</h3><p>${esc(t.descricao)}</p>${barra(n, t.paginas.length)}<p class="mut" style="margin:6px 0 0">${n} de ${t.paginas.length} lidas</p></a>`;
        };
        const cam = C.trilhas.filter(t => !(t.ordem >= COMPLEMENTAR)), comp = C.trilhas.filter(t => t.ordem >= COMPLEMENTAR);
        const iProx = cam.findIndex(t => t.paginas.length && t.paginas.some(s => !lidos.has(s)));
        return `<div class="grade">${cam.map((t, i) => cart(t, i + 1, i === iProx)).join('')}</div>` +
          (comp.length ? `<h2>📚 Para estudar junto</h2><p class="mut">Estes estudos atravessam toda a Bíblia. Leia junto com o caminho, quando quiser.</p><div class="grade">${comp.map(t => cart(t, 0, false)).join('')}` : '<div class="grade">');
      })()}
        <a class="card trilha" style="text-decoration:none;color:inherit;border-left-color:var(--ouro)" href="#plano"><h3>📅 ${esc(C.plano.titulo)}</h3><p>Uma leitura por semana, com espaço para anotar o que Deus falar com você.</p>${barra(feitas, nSem, 'ouro')}<p class="mut" style="margin:6px 0 0">${feitas} de ${nSem} semanas</p></a>
        <a class="card trilha" style="text-decoration:none;color:inherit;border-left-color:#9aa8b6" href="#explorar"><h3>🔎 Explorar</h3><p>Pessoas, temas e lugares da Bíblia, todos ligados entre si. Busque por qualquer assunto.</p></a>
      </div>`;
  }

  function trilha(id) {
    const t = C.trilhas.find(x => x.id === id);
    if (!t) return inicio();
    const n = t.paginas.filter(s => lidos.has(s)).length;
    app.innerHTML = `<p><a href="#inicio">← Início</a></p><h1>${esc(t.titulo)}</h1><p class="mut">${esc(t.descricao)}</p>
      ${barra(n, t.paginas.length)}<p class="mut">${n} de ${t.paginas.length} lidas</p>
      ${(() => {
        let html = '', sec = null;
        t.paginas.forEach((s, i) => {
          const p = C.paginas[s], l = lidos.has(s);
          if ((p.secao || '') !== sec) { if (sec !== null) html += '</div>'; sec = p.secao || ''; html += (sec ? `<h2>${esc(sec)}</h2>` : '') + '<div class="lista">'; }
          html += `<a class="item ${l ? 'lido' : ''}" href="#p-${s}"><span class="dot">${l ? '✓' : i + 1}</span><span>${p.tipo === 'estudo' ? '' : `<span class="tag">${TIPO_ROTULO[p.tipo]}</span>`}${esc(p.titulo)}${p.publicado === false ? ' <span class="pill pend">rascunho</span>' : ''}</span></a>`;
        });
        return html + (sec !== null ? '</div>' : '');
      })()}`;
  }

  async function pagina(sl) {
    const p = C.paginas[sl];
    if (!p) { app.innerHTML = '<p>Página não encontrada.</p><p><a href="#inicio">Voltar ao início</a></p>'; return; }
    try { localStorage.setItem('bs-ultima', sl); } catch (e) {}
    const t = C.trilhas.find(x => x.paginas.includes(sl));
    const i = t.paginas.indexOf(sl), ant = t.paginas[i - 1], prox = t.paginas[i + 1];
    const cit = [...(citadoPor[sl] || [])];
    const lido = lidos.has(sl);
    app.innerHTML = `
      <p><a href="#t-${t.id}">← ${esc(t.titulo)}</a> · <span class="mut">${i + 1} de ${t.paginas.length}</span></p>
      <span class="tag">${TIPO_ROTULO[p.tipo]}</span>${p.secao ? `<span class="mut">${esc(p.secao)}</span>` : ''}
      <h1>${esc(p.titulo)}</h1>${p.subtitulo ? `<p class="sub">${esc(p.subtitulo)}</p>` : ''}
      <article class="conteudo">${markdown(p.md, C.alias)}</article>
      <section class="nota"><h3>📝 O que Deus falou comigo</h3>
        <textarea id="nota" placeholder="Escreva aqui o que você aprendeu ou sentiu. Só você vê estas anotações."></textarea>
        <div class="estado" id="notaEstado"></div></section>
      ${cit.length ? `<section class="citado"><h3>🔗 Esta página aparece em</h3>${cit.map(s => `<a class="btn peq" href="#p-${s}">${esc(C.paginas[s].titulo)}</a>`).join('')}</section>` : ''}
      <div class="acoes">
        ${ant ? `<a class="btn" href="#p-${ant}">← Anterior</a>` : '<span></span>'}
        <button class="btn ${lido ? 'ok' : 'pri'}" id="btLido">${lido ? '✓ Lido' : 'Marcar como lido'}</button>
        ${prox ? `<a class="btn" href="#p-${prox}">Próximo →</a>` : '<span></span>'}
      </div>`;
    $('btLido').onclick = async () => {
      const novo = !lidos.has(sl);
      if (await marcar('topico', sl, novo)) { const b = $('btLido'); b.className = 'btn ' + (novo ? 'ok' : 'pri'); b.textContent = novo ? '✓ Lido' : 'Marcar como lido'; }
    };
    const nota = $('nota'), est = $('notaEstado');
    nota.disabled = true; est.textContent = 'Carregando…';
    const { data } = await sb.from('anotacoes').select('texto').eq('chave', 'pagina:' + sl).maybeSingle();
    if (location.hash !== '#p-' + sl) return;
    nota.value = data ? data.texto : ''; nota.disabled = false; est.textContent = '';
    autosave(nota, 'pagina:' + sl, est);
  }

  async function plano() {
    const P = C.plano;
    app.innerHTML = `<p><a href="#inicio">← Início</a></p><h1>📅 ${esc(P.titulo)}</h1>
      <p class="mut">Marque cada semana ao concluir. Use o espaço de anotações para registrar o que Deus for falando.</p>
      <div id="semanas">${P.semanas.map(s => {
        const f = semanasFeitas.has('jesus:' + s.n);
        return `<div class="semana ${f ? 'feita' : ''}" id="sem${s.n}"><header>
          <input type="checkbox" data-n="${s.n}" ${f ? 'checked' : ''} aria-label="Semana ${s.n} concluída">
          <div><h3>Semana ${s.n}: ${esc(s.titulo)}</h3><p class="mut" style="margin:4px 0 0">📖 ${esc(s.leitura)}</p></div></header>
          <ul>${s.perguntas.map(q => `<li>${esc(q)}</li>`).join('')}</ul>
          <details><summary>📝 Minhas anotações da semana</summary>
            <textarea data-chave="semana:${s.n}" placeholder="O que Deus falou comigo nesta semana…"></textarea><div class="estado"></div></details>
        </div>`;
      }).join('')}</div>
      <div class="conteudo">${markdown(P.rodape, C.alias)}</div>`;
    app.querySelectorAll('.semana input[type=checkbox]').forEach(cb => cb.onchange = async () => {
      const ok = await marcar('semana', 'jesus:' + cb.dataset.n, cb.checked);
      if (!ok) cb.checked = !cb.checked;
      $('sem' + cb.dataset.n).classList.toggle('feita', cb.checked);
    });
    const { data } = await sb.from('anotacoes').select('chave,texto').like('chave', 'semana:%');
    const mapa = Object.fromEntries((data || []).map(r => [r.chave, r.texto]));
    app.querySelectorAll('textarea[data-chave]').forEach(ta => {
      ta.value = mapa[ta.dataset.chave] || '';
      if (ta.value) ta.closest('details').open = true;
      autosave(ta, ta.dataset.chave, ta.nextElementSibling);
    });
  }

  function conta() {
    app.innerHTML = `<p><a href="#inicio">← Início</a></p><h1>Minha conta</h1>
      <div class="card"><p><b>${esc(membro.nome)}</b></p>
        <label style="display:flex;gap:10px;align-items:center;font-weight:400"><input type="checkbox" id="cLembrar" ${lembrar() ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--az)"> Manter-me conectado neste aparelho</label>
        <p class="mut">Desmarque se este aparelho for usado por outras pessoas: o acesso termina ao fechar o navegador.</p>
        <p style="margin:14px 0 4px"><b>Tamanho da letra</b></p><div class="linha-acoes"><button class="btn" id="cfMenos">A− Diminuir</button><button class="btn" id="cfMais">A+ Aumentar</button></div></div>
      <div class="card" style="margin-top:14px"><h2 style="margin-top:0">Trocar senha</h2>
        <form id="fSenha"><label for="s1">Nova senha (mínimo 6 caracteres)</label><input id="s1" type="password" minlength="6" autocomplete="new-password" required>
        <label for="s2">Repita a nova senha</label><input id="s2" type="password" minlength="6" autocomplete="new-password" required>
        <p class="erro" id="sErro"></p><p class="okmsg" id="sOk"></p><button class="btn pri">Salvar nova senha</button></form></div>`;
    $('cfMenos').onclick = () => mudarFonte(-1); $('cfMais').onclick = () => mudarFonte(1);
    $('cLembrar').onchange = async e => {
      setLembrar(e.target.checked);
      const { data: { session } } = await sb.auth.getSession();
      if (session) await sb.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    };
    $('fSenha').onsubmit = async e => {
      e.preventDefault(); $('sErro').textContent = ''; $('sOk').textContent = '';
      if ($('s1').value.length < 6) return ($('sErro').textContent = 'A senha precisa ter pelo menos 6 caracteres.');
      if ($('s1').value !== $('s2').value) return ($('sErro').textContent = 'As senhas não são iguais.');
      const { error } = await sb.auth.updateUser({ password: $('s1').value });
      if (error) return ($('sErro').textContent = 'Não foi possível trocar a senha: ' + error.message);
      e.target.reset(); $('sOk').textContent = 'Senha alterada ✓';
    };
  }

  let indiceBusca = null;
  function explorar() {
    indiceBusca ||= Object.entries(C.paginas).map(([s, p]) => [s, p, norm(p.titulo + ' ' + p.md)]);
    const grupos = [['pessoa', '👤 Pessoas'], ['tema', '🧵 Temas'], ['lugar', '📍 Lugares'], ['estudo', '✝️ Estudos sobre Jesus']];
    app.innerHTML = `<p><a href="#inicio">← Início</a></p><h1>🔎 Explorar</h1>
      <div class="busca"><input id="q" type="search" placeholder="Busque: graça, Abraão, cordeiro, Egito…" autocomplete="off"></div>
      <div id="res"></div>`;
    const render = () => {
      const q = norm($('q').value);
      const lista = indiceBusca.filter(([, , txt]) => !q || q.split(' ').every(w => txt.includes(w)));
      $('res').innerHTML = grupos.map(([tipo, rot]) => {
        const its = lista.filter(([, p]) => p.tipo === tipo).sort((a, b) => a[1].titulo.localeCompare(b[1].titulo, 'pt'));
        return its.length ? `<h2>${rot} <span class="mut">(${its.length})</span></h2><div class="lista">${its.map(([s, p]) =>
          `<a class="item ${lidos.has(s) ? 'lido' : ''}" href="#p-${s}"><span class="dot">${lidos.has(s) ? '✓' : '•'}</span><span>${esc(p.titulo)}</span></a>`).join('')}</div>` : '';
      }).join('') || '<p class="mut">Nada encontrado.</p>';
    };
    $('q').addEventListener('input', render);
    render();
  }

  init();
})();
