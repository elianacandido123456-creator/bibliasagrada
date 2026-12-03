// Página do aluno: login, primeiro acesso, estudo, progresso e anotações
(function () {
  const diasLeitura = new Set(), capsLidos = new Set(), marcas = new Map(), notasV = new Map();
  let meuPlano = null, planosIgreja = [];
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  // Fila offline: o que não conseguiu ir para o servidor fica guardado e vai quando a internet voltar
  const enfileirar = op => { const f = LS.get('bs-fila', []); f.push(op); LS.set('bs-fila', f.slice(-500)); avisoFila(); };
  // Faixa discreta: mostra quantas alterações ainda não foram para a nuvem
  function avisoFila() {
    const n = LS.get('bs-fila', []).length; let el = document.getElementById('avisoFila');
    if (!n) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'avisoFila'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = `⏳ ${n} ${n === 1 ? 'alteração aguardando' : 'alterações aguardando'} internet` + (navigator.onLine ? ' · tentando enviar…' : '');
  }
  window.addEventListener('offline', avisoFila);
  setInterval(() => { if (navigator.onLine && LS.get('bs-fila', []).length) enviarFila(); }, 60000);
  async function enviarFila() {
    if (!navigator.onLine || !uid || !membro) return;
    const f = LS.get('bs-fila', []); if (!f.length) return;
    const resto = [];
    for (const op of f) {
      let r = null;
      try {
        if (op.k === 'prog') r = op.feito ? await sb.from('progresso').upsert({ user_id: uid, igreja_id: membro.igreja_id, tipo: op.tipo, item: op.item, atualizado_em: op.em })
          : await sb.from('progresso').delete().match({ user_id: uid, tipo: op.tipo, item: op.item });
        else if (op.k === 'nota') r = await sb.from('anotacoes').upsert({ user_id: uid, chave: op.chave, texto: op.texto, atualizado_em: op.em });
        else if (op.k === 'marc') r = temMarca(op) ? await sb.from('marcacoes').upsert(linhaMarca(op.ref, op, op.em))
          : await sb.from('marcacoes').delete().match({ user_id: uid, ref: op.ref });
        else if (op.k === 'plano') r = op.parar ? await sb.from('planos_usuario').delete().eq('user_id', uid)
          : await sb.from('planos_usuario').upsert({ user_id: uid, igreja_id: membro.igreja_id, plano: op.plano, dias: op.dias, inicio: op.inicio, atualizado_em: op.em });
      } catch (e) { r = { error: e }; }
      if (r && r.error) resto.push(op);
    }
    LS.set('bs-fila', resto); avisoFila();
  }
  window.addEventListener('online', () => enviarFila());
  const salvarProgLocal = () => LS.set('bs-prog', [...[...lidos].map(i => ['topico', i]), ...[...capsLidos].map(i => ['cap', i]), ...[...semanasFeitas].map(i => ['semana', i])]);
  const diaLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function marcarDia() {
    const h = diaLocal(new Date()); diasLeitura.add(h);
    try { const a = JSON.parse(localStorage.getItem('bs-dias') || '[]'); if (!a.includes(h)) { a.push(h); localStorage.setItem('bs-dias', JSON.stringify(a.slice(-60))); } } catch (e) {}
  }
  function diasDaSemana() { // domingo a sábado
    const hoje = new Date(), ini = new Date(hoje); ini.setDate(hoje.getDate() - hoje.getDay());
    let n = 0; for (let i = 0; i < 7; i++) { const d = new Date(ini); d.setDate(ini.getDate() + i); if (diasLeitura.has(diaLocal(d))) n++; }
    return n;
  }
  const IC = {
    seta: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    volta: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    ok: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    chama: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#F2C46B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z"/></svg>',
    cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    lupa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    lapis: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'
  };
  const { sb, esc, norm, telefoneLimpo, emailInterno, telefoneFormatado, markdown, mudarFonte, carregarConteudo, lembrar, setLembrar } = BS;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  let C = null, membro = null, uid = null;
  const lidos = new Set(), semanasFeitas = new Set(), citadoPor = {};
  const TIPO_ROTULO = { pessoa: '👤 Pessoa', tema: '🧵 Tema', lugar: '📍 Lugar', estudo: '✝️ Estudo', pergunta: '❓ Pergunta' };
  const perguntasCap = {}, capsPergunta = {}, capsPagCache = {};
  // Nomes de pessoas e lugares que viram link no texto da Bíblia. Só liga o nome ao estudo quando o estudo
  // cita aquele capítulo e o livro é um dos principais do estudo (evita ligar "José" de Gênesis em Mateus 1).
  let nomesIdx = null;
  function construirNomes() {
    nomesIdx = {}; const B = window.BS_BIBLIA; if (!B || !C) return nomesIdx;
    for (const [sl, p] of Object.entries(C.paginas)) {
      if (p.tipo !== 'pessoa' && p.tipo !== 'lugar') continue;
      const caps = new Set(), porLivro = {};
      B.inicio();
      p.md.split('\n').forEach(l => { if (/^#{1,3} /.test(l)) B.cabecalho(l);
        for (const m of B.linkar(l).matchAll(/data-r="([^.]+)\.(\d+)\./g)) { caps.add(m[1] + '.' + m[2]); porLivro[m[1]] = (porLivro[m[1]] || 0) + 1; } });
      const topo = Math.max(0, ...Object.values(porLivro));
      const principais = new Set(Object.keys(porLivro).filter(b => porLivro[b] >= 2 && porLivro[b] >= topo * 0.3));
      const formas = p.titulo.split(':')[0].replace(/^(O|A|Os|As)\s+/, '').split(/,\s*|\s+e\s+/).map(x => x.trim()).filter(x => x.length > 2 && /^[A-ZÀ-Ú]/.test(x));
      if (!formas.length) continue;
      const frase = ((p.md.match(/\*\*Em uma frase:\*\*\s*(.*)/) || [])[1] || '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a).replace(/\*\*/g, '');
      caps.forEach(k => { if (principais.has(k.split('.')[0])) (nomesIdx[k] ||= []).push({ sl, titulo: p.titulo, formas, frase }); });
    }
    // um nome que aponta para dois estudos no mesmo capítulo fica sem link
    Object.values(nomesIdx).forEach(lst => { const cont = {}; lst.forEach(x => x.formas.forEach(f => cont[f] = (cont[f] || 0) + 1)); lst.forEach(x => { x.formas = x.formas.filter(f => cont[f] === 1); }); });
    return nomesIdx;
  } // 'JHN.3' → [slugs de perguntas cuja passagem principal está nesse capítulo]

  $('fMenos').onclick = () => mudarFonte(-1);
  $('fMais').onclick = () => mudarFonte(1);
  $('btSair').onclick = async () => {
    if (!confirm('Deseja sair? Para entrar de novo será preciso digitar telefone e senha.')) return;
    await sb.auth.signOut(); location.href = location.pathname;
  };
  const caixaLembrar = () => `<label style="display:flex;gap:10px;align-items:center;font-weight:400;margin:14px 0 4px"><input type="checkbox" id="lembrar" ${lembrar() ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--az)"> Manter-me conectado neste aparelho</label>`;

  // Linha do tempo: [rótulo, título EXATO da página]. Só vira link se a página com esse título existir.
  // Linha do tempo agrupada em eras (ordem dos fatos). [rótulo, alvo, promessa?]
  const ERAS = [
    ['Criação e queda', [['Criação', 'A Criação'], ['A queda', 'Adão e Eva'], ['Dilúvio', 'Noé'], ['Babel', 'A Torre de Babel']]],
    ['Patriarcas', [['Abraão', 'Abraão'], ['Isaque', 'Isaque e Rebeca'], ['Jacó', 'Jacó'], ['José', 'José']]],
    ['Êxodo e Lei', [['Êxodo', 'Moisés']]],
    ['Conquista e Juízes', [['Conquista', 'Josué'], ['Juízes', 'Juízes']]],
    ['Reino unido', [['1º rei', 'Saul'], ['Davi', 'Davi'], ['Salomão', 'Salomão']]],
    ['Reino dividido', [['Reino dividido', 'O reino dividido'], ['Queda de Israel', 'Samaria']]],
    ['Exílio', [['Exílio', 'Babilônia']]],
    ['Retorno', [['Retorno', 'A volta do exílio'], ['Malaquias', 'Malaquias']]],
    ['Entre os Testamentos', [['400 anos', 'Os 400 anos entre Malaquias e Mateus']]],
    ['Jesus', [['Jesus nasce', '#j-o-nascimento-e-a-infancia-de-jesus'], ['A cruz', '#j-prisao-julgamentos-e-crucificacao'], ['Ressurreição', '#j-a-ressurreicao-e-a-ascensao']]],
    ['Igreja', [['A Igreja', '#j-pentecostes-e-o-nascimento-da-igreja'], ['Estêvão', 'Estêvão'], ['Paulo', 'Paulo'], ['Aos gentios', 'Cornélio'], ['Roma', 'Roma']]],
    ['Promessas futuras', [['A volta', '#j-a-volta-de-jesus', 1], ['Tudo novo', 'O Novo Céu e a Nova Terra', 1]]]
  ];
  const LINHA_TEMPO = ERAS.flatMap(([, its]) => its);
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
    if (!session) {
      const c = LS.get('bs-membro', null);
      if (c && !navigator.onLine) return entrar({ id: c.user_id });
      return telaLogin();
    }
    entrar(session.user);
  }

  async function entrar(user) {
    uid = user.id;
    let { data: m, error } = await sb.from('membros').select('id,igreja_id,nome,papel').eq('user_id', uid).maybeSingle();
    if (error) { const c = LS.get('bs-membro', null); if (c && c.user_id === uid) m = c; }
    else if (m) LS.set('bs-membro', { ...m, user_id: uid });
    $('btSair').classList.remove('oculto');
    if (!m) {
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
      if (p.tipo === 'pergunta' && window.BS_BIBLIA) {
        const linha = (p.md.match(/\*\*Passagem principal:\*\*(.*)/) || [])[1] || '';
        for (const m of BS_BIBLIA.linkar(linha).matchAll(/data-r="([^.]+)\.(\d+)\./g)) { (capsPergunta[sl] ||= new Set()).add(m[1] + '.' + m[2]); (perguntasCap[m[1] + '.' + m[2]] ||= []).includes(sl) || perguntasCap[m[1] + '.' + m[2]].push(sl); }
      }
    }
    sb.rpc('registrar_acesso').then(() => {}, () => {});
    const conj = t => t === 'topico' ? lidos : t === 'cap' ? capsLidos : semanasFeitas;
    const { data: prog, error: eProg } = await sb.from('progresso').select('tipo,item,atualizado_em');
    if (eProg) LS.get('bs-prog', []).forEach(([t, i]) => conj(t).add(i));
    else { (prog || []).forEach(r => { conj(r.tipo).add(r.item); if (r.atualizado_em) diasLeitura.add(diaLocal(new Date(r.atualizado_em))); }); salvarProgLocal(); }
    LS.get('bs-fila', []).filter(o => o.k === 'prog').forEach(o => o.feito ? conj(o.tipo).add(o.item) : conj(o.tipo).delete(o.item));
    const [rPlano, rPlanos] = await Promise.all([
      sb.from('planos_usuario').select('plano,dias,inicio').eq('user_id', uid).maybeSingle(),
      sb.from('planos').select('id,titulo,descricao,itens,dias').eq('publicado', true).order('criado_em')
    ]);
    if (rPlano.error) meuPlano = LS.get('bs-meu-plano', null); else { meuPlano = rPlano.data || null; LS.set('bs-meu-plano', meuPlano); }
    if (rPlanos.error) planosIgreja = LS.get('bs-planos', []); else { planosIgreja = rPlanos.data || []; LS.set('bs-planos', planosIgreja); }
    const [rMarc, rNotasV] = await Promise.all([
      sb.from('marcacoes').select('*'),
      sb.from('anotacoes').select('chave,texto').like('chave', 'verso:%')
    ]);
    if (rMarc.error) LS.get('bs-marc', []).forEach(m => marcas.set(m.ref, m)); else { (rMarc.data || []).forEach(m => marcas.set(m.ref, m)); LS.set('bs-marc', [...marcas.values()]); }
    if (rNotasV.error) LS.get('bs-notasv', []).forEach(([k, t]) => notasV.set(k, t)); else { (rNotasV.data || []).forEach(n => n.texto && notasV.set(n.chave, n.texto)); LS.set('bs-notasv', [...notasV]); }
    LS.get('bs-fila', []).forEach(o => { if (o.k === 'marc') { if (temMarca(o)) marcas.set(o.ref, { ref: o.ref, favorito: !!o.favorito, cor: o.cor || null, etiqueta: o.etiqueta || null, atualizado_em: o.em }); else marcas.delete(o.ref); }
      if (o.k === 'nota' && o.chave.startsWith('verso:')) { if (o.texto) notasV.set(o.chave, o.texto); else notasV.delete(o.chave); } });
    const filaPlano = LS.get('bs-fila', []).filter(o => o.k === 'plano').pop();
    if (filaPlano) meuPlano = filaPlano.parar ? null : { plano: filaPlano.plano, dias: filaPlano.dias, inicio: filaPlano.inicio };
    avisoFila(); enviarFila();
    if (window.BS_BIBLIA) {
      BS_BIBLIA.estaLido = k => capsLidos.has(k);
      BS_BIBLIA.marca = ref => marcas.get(ref) || null;
      BS_BIBLIA.getNota = k => notasV.get(k) || '';
      BS_BIBLIA.aoMarcar = (refs, patch) => Promise.all(refs.map(r => salvarMarca(r, patch)));
      BS_BIBLIA.salvarNota = salvarNotaVerso;
      BS_BIBLIA.nomesDoCap = k => (nomesIdx || construirNomes())[k] || [];
      BS_BIBLIA.perguntasDoCap = k => (perguntasCap[k] || []).map(sl => ({ sl, titulo: C.paginas[sl].titulo }));
      document.addEventListener('bs-cap', async e => { await marcar('cap', e.detail.chave, e.detail.lido); e.detail.depois(); const h = location.hash; if (h === '#biblia' && refrescarBiblia) refrescarBiblia(); else if (h === '#plano' || h === '#biblia') rota(); });
    }
    try { (JSON.parse(localStorage.getItem('bs-dias') || '[]')).forEach(d => diasLeitura.add(d)); } catch (e) {}
    $('navBaixo').classList.remove('oculto'); $('menuTopo').classList.remove('oculto');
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
  // Busca simples numa lista já desenhada: esconde itens sem o texto e os títulos que ficarem vazios
  function filtroLista(input, raiz, itens, titulos) {
    const q = semAcento(input.value).trim();
    raiz.querySelectorAll(itens).forEach(el => { el.hidden = !!q && !semAcento(el.textContent).includes(q); });
    if (titulos) raiz.querySelectorAll(titulos).forEach(h => { let n = h.nextElementSibling; while (n && !n.matches(titulos) && !n.querySelector(itens) && !n.matches(itens)) n = n.nextElementSibling; h.hidden = !!q && !(n && (n.matches(itens) ? !n.hidden : n.querySelector(itens + ':not([hidden])'))); });
    let vazio = raiz.querySelector('.busca-vazia'); const nada = q && !raiz.querySelector(itens + ':not([hidden])');
    if (nada && !vazio) { vazio = document.createElement('p'); vazio.className = 'mut busca-vazia'; vazio.textContent = 'Nada encontrado.'; raiz.appendChild(vazio); } else if (!nada && vazio) vazio.remove();
  }
  // Pergunta do dia: uma das perguntas publicadas, a mesma o dia inteiro, mudando a cada dia
  const VERSOS_DIA = ['JHN.3.16', 'PSA.23.1', 'GEN.1.1', 'ISA.41.10', 'PRO.3.5-6', 'MAT.11.28', 'PSA.46.1', 'JOS.1.9', 'ROM.5.8', '2CO.5.17', 'GAL.2.20', 'EPH.2.8', 'HEB.11.1', '1JN.4.8',
    'PSA.119.105', 'ISA.40.31', 'MAT.6.33', 'JHN.14.6', 'LAM.3.22-23', 'PSA.37.5', 'ROM.12.2', '1CO.13.4', 'PHP.4.6-7', 'PSA.121.1-2', 'MAT.5.14', 'JHN.8.32', 'ROM.15.13', '2TI.1.7',
    'PSA.27.1', 'ISA.26.3', 'MIC.6.8', 'JHN.15.5', 'COL.3.23', 'HEB.13.8', 'PSA.139.14', '1PE.5.7', 'NUM.6.24-26', 'DEU.31.8', 'ZEP.3.17', 'JHN.11.25', 'MAT.28.20', 'ROM.8.28', 'JER.29.11', 'PHP.4.13', 'REV.21.4'];
  function versoDoDia() {
    const d = new Date(), dia = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    const r = VERSOS_DIA[(dia * 11) % VERSOS_DIA.length], [cod, c, vs] = r.split('.'), [v1, v2 = v1] = vs.split('-').map(Number);
    const ref = BS_BIBLIA.nomeCap(cod + '.' + c) + ':' + v1 + (v2 > v1 ? '-' + v2 : '');
    setTimeout(() => BS_BIBLIA.versos(cod, +c).then(cap => { const el = $('vdTxt'); if (!el) return; const t = cap.slice(v1 - 1, v2).join(' ').replace(/[{}]/g, '');
      el.textContent = '“' + t + '”'; $('vdImg').onclick = () => BS_IMAGEM(t, ref); $('vdImg').disabled = false; }).catch(() => { const el = $('vdTxt'); if (el) el.textContent = 'Abra o versículo para ler.'; }), 0);
    return `<div class="b-vd"><div class="secao-t"><h2>📖 Versículo do dia</h2></div><div class="vd-card"><p id="vdTxt" class="vd-t">…</p><b class="vd-r">${esc(ref)}</b>
      <div class="linha-acoes"><button class="btn peq" data-cap-v="${cod}.${c}.${v1}.${v2}">Ler no capítulo</button><button class="btn peq" id="vdImg" disabled>🖼️ Compartilhar imagem</button></div></div></div>`;
  }
  function perguntaDoDia() {
    const ps = Object.keys(C.paginas).filter(sl => C.paginas[sl].tipo === 'pergunta').sort(); if (!ps.length) return '';
    const d = new Date(), dia = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    const sl = ps[(dia * 7) % ps.length], p = C.paginas[sl];
    let curta = ((p.md.match(/\*\*Resposta curta:\*\*\s*(.*)/) || [])[1] || '').replace(/\*\*/g, '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a);
    curta = curta.charAt(0).toUpperCase() + curta.slice(1);
    if (curta.length > 230) curta = curta.slice(0, curta.lastIndexOf(' ', 225)) + '…';
    return `<div class="b-perg"><div class="secao-t"><h2>❓ Pergunta do dia</h2></div>
      <a class="perg-dia" href="#p-${sl}"><b>${esc(p.titulo)}</b>${curta ? `<span>${esc(curta)}</span>` : ''}<small>Ler a resposta completa ${IC.seta}</small></a></div>`;
  }
  // Abreviações na busca: "Rm 8:28", "sl 23", "1Co 13" → nome completo do livro
  const ABREV = { gn: 'Gênesis', ex: 'Êxodo', 'êx': 'Êxodo', lv: 'Levítico', nm: 'Números', dt: 'Deuteronômio', js: 'Josué', jz: 'Juízes', rt: 'Rute',
    '1sm': '1 Samuel', '2sm': '2 Samuel', '1rs': '1 Reis', '2rs': '2 Reis', '1cr': '1 Crônicas', '2cr': '2 Crônicas', ed: 'Esdras', esd: 'Esdras', ne: 'Neemias', et: 'Ester',
    'jó': 'Jó', job: 'Jó', sl: 'Salmos', pv: 'Provérbios', ec: 'Eclesiastes', ct: 'Cantares', is: 'Isaías', jr: 'Jeremias', lm: 'Lamentações', ez: 'Ezequiel', dn: 'Daniel',
    os: 'Oseias', jl: 'Joel', am: 'Amós', ob: 'Obadias', jn: 'Jonas', mq: 'Miqueias', na: 'Naum', hc: 'Habacuque', sf: 'Sofonias', ag: 'Ageu', zc: 'Zacarias', ml: 'Malaquias',
    mt: 'Mateus', mc: 'Marcos', lc: 'Lucas', jo: 'João', at: 'Atos', rm: 'Romanos', '1co': '1 Coríntios', '2co': '2 Coríntios', gl: 'Gálatas', ef: 'Efésios', fp: 'Filipenses',
    cl: 'Colossenses', '1ts': '1 Tessalonicenses', '2ts': '2 Tessalonicenses', '1tm': '1 Timóteo', '2tm': '2 Timóteo', tt: 'Tito', fm: 'Filemom', hb: 'Hebreus', tg: 'Tiago',
    '1pe': '1 Pedro', '2pe': '2 Pedro', '1jo': '1 João', '2jo': '2 João', '3jo': '3 João', jd: 'Judas', ap: 'Apocalipse' };
  function expandirAbrev(q) {
    const m = String(q).trim().match(/^([123]?)\s*([A-Za-zÀ-ú]{1,4})\.?\s*(\d.*)$/); if (!m) return q;
    const k = (m[1] + m[2]).toLowerCase(), nome = ABREV[k] || ABREV[semAcento(k)];
    return nome ? nome + ' ' + m[3].replace(/\s+/g, '') : q;
  }
  let rotaAnterior = '';
  function rota() {
    const h = decodeURIComponent(location.hash.slice(1)) || 'inicio';
    if (h === 'biblia' && rotaAnterior !== 'biblia') { livroAberto = null; capAtual = null; buscaBib = ''; resBusca = null; vezBusca++; }
    rotaAnterior = h;
    if (h.startsWith('t-')) trilha(h.slice(2));
    else if (h.startsWith('p-')) pagina(h.slice(2));
    else if (h === 'plano') planos();
    else if (h === 'biblia') bibliaTela();
    else if (h === 'livros') { location.replace('#biblia'); return; }
    else if (h === 'favoritos') favoritosTela();
    else if (h === 'revisar') revisarTela();
    else if (h === 'arvore') arvoreTela();
    else if (h === 'diario') diarioTela();
    else if (h === 'explorar') explorar();
    else if (h === 'conta') conta();
    else inicio();
    const r = h.startsWith('t-') || h.startsWith('p-') ? 'inicio' : h;
    document.querySelectorAll('#navBaixo [data-r],#menuTopo [data-r]').forEach(a => a.classList.toggle('ativo', a.dataset.r === r));
    app.dataset.tela = h.startsWith('t-') ? 'trilha' : h.startsWith('p-') ? 'pagina' : ['plano', 'biblia', 'explorar', 'conta', 'favoritos'].includes(h) ? h : 'inicio';
    window.scrollTo(0, 0);
  }

  const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
  const barra = (a, b, cls = '') => `<div class="barra ${cls}"><i style="width:${pct(a, b)}%"></i></div>`;

  async function marcar(tipo, item, feito) {
    const set = tipo === 'topico' ? lidos : tipo === 'cap' ? capsLidos : semanasFeitas;
    feito ? set.add(item) : set.delete(item);
    if (feito) marcarDia();
    salvarProgLocal();
    const em = new Date().toISOString();
    let r;
    try {
      r = feito ? await sb.from('progresso').upsert({ user_id: uid, igreja_id: membro.igreja_id, tipo, item, atualizado_em: em })
        : await sb.from('progresso').delete().match({ user_id: uid, tipo, item });
    } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'prog', tipo, item, feito, em });
    return true;
  }

  const temMarca = m => !!(m.favorito || m.cor || m.etiqueta);
  const linhaMarca = (ref, m, em) => { const l = { user_id: uid, ref, favorito: !!m.favorito, cor: m.cor || null, atualizado_em: em }; if (m.etiqueta) l.etiqueta = m.etiqueta; return l; };
  // Favoritos e cores: o que não for para a nuvem agora vai pela fila
  async function salvarMarca(ref, patch) {
    const atual = marcas.get(ref) || { ref, favorito: false, cor: null };
    const novo = { ...atual, ...patch, ref, atualizado_em: new Date().toISOString() };
    if (temMarca(novo)) marcas.set(ref, novo); else marcas.delete(ref);
    LS.set('bs-marc', [...marcas.values()]);
    let r;
    try {
      r = temMarca(novo) ? await sb.from('marcacoes').upsert(linhaMarca(ref, novo, novo.atualizado_em))
        : await sb.from('marcacoes').delete().match({ user_id: uid, ref });
    } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'marc', ref, favorito: !!novo.favorito, cor: novo.cor || null, etiqueta: novo.etiqueta || null, em: novo.atualizado_em });
  }
  async function salvarNotaVerso(chave, texto) {
    if (texto) notasV.set(chave, texto); else notasV.delete(chave);
    LS.set('bs-notasv', [...notasV]);
    const em = new Date().toISOString();
    let r;
    try { r = texto ? await sb.from('anotacoes').upsert({ user_id: uid, chave, texto, atualizado_em: em }) : await sb.from('anotacoes').delete().match({ user_id: uid, chave }); } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'nota', chave, texto, em });
  }

  function autosave(el, chave, estado) {
    let t = null;
    el.addEventListener('input', () => {
      estado.textContent = 'Digitando…';
      clearTimeout(t);
      t = setTimeout(async () => {
        estado.textContent = 'Salvando…';
        const em = new Date().toISOString();
        LS.set('bs-nota:' + chave, el.value);
        let r; try { r = await sb.from('anotacoes').upsert({ user_id: uid, chave, texto: el.value, atualizado_em: em }); } catch (e) { r = { error: e }; }
        if (r.error) { enfileirar({ k: 'nota', chave, texto: el.value, em }); estado.textContent = 'Salvo no aparelho ✓ (vai para a nuvem quando a internet voltar)'; }
        else estado.textContent = 'Salvo ✓';
      }, 1200);
    });
  }


  // ---------------- telas ----------------
  function inicio() {
    const primeiro = esc((membro.nome || '').split(' ')[0]);
    const agora = new Date(), hora = agora.getHours();
    const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    const dataTxt = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    let ultima = null; try { ultima = localStorage.getItem('bs-ultima'); } catch (e) {}
    const up = ultima && C.paginas[ultima], tUp = up && C.trilhas.find(x => x.paginas.includes(ultima));
    const nDias = Math.min(diasDaSemana(), 4);
    const st = estadoPlano();
    const cam = C.trilhas.filter(t => !(t.ordem >= COMPLEMENTAR)), comp = C.trilhas.filter(t => t.ordem >= COMPLEMENTAR);
    const iProx = cam.findIndex(t => t.paginas.length && t.paginas.some(s => !lidos.has(s)));
    const tempoAtual = (() => { // ponto da linha do tempo mais adiantado já lido
      let k = -1; LINHA_TEMPO.forEach(([, alvo], i) => { const s = slugDoTempo(alvo); if (s && lidos.has(s)) k = i; }); return k;
    })();
    app.innerHTML = `<div class="ini"><div class="b-sem">
      <section class="ola"><div><p>${esc(dataTxt.charAt(0).toUpperCase() + dataTxt.slice(1))}</p><h1>${saud}, ${primeiro}</h1></div>
        <a class="avatar" href="#conta" aria-label="Minha conta">${esc(primeiro.charAt(0) || '?')}</a></section>
      <section class="semanal">
        <div class="topo2"><div><p class="rot">SUA SEMANA COM A PALAVRA</p><p class="num">${nDias} de 4 dias</p></div>${IC.chama}</div>
        <div class="dias">${[0, 1, 2, 3].map(i => `<i class="${i < nDias ? 'on' : ''}"></i>`).join('')}</div>
        <p class="dica">${nDias >= 4 ? 'Meta da semana alcançada! Continue firme.' : 'Estudar a Palavra pelo menos 4 dias por semana faz diferença.'}</p>
        ${up ? `<a class="continuar" href="#p-${ultima}"><span><small>Continuar de onde parou</small><b>${esc(up.titulo)}${tUp ? ' · ' + esc(tUp.titulo) : ''}</b></span>${IC.seta}</a>`
          : (iProx >= 0 ? `<a class="continuar" href="#t-${cam[iProx].id}"><span><small>Comece por aqui</small><b>${esc(cam[iProx].titulo)}</b></span>${IC.seta}</a>` : '')}
      </section></div>
      <div class="b-lado"><div class="b-plano"><div class="secao-t"><h2>${st ? 'Hoje no seu plano' : 'Plano de leitura'}</h2><a href="#plano">${st ? 'Ver plano' : 'Escolher'}</a></div>
      ${st ? `<div class="caminho" id="hojePlano">${st.pend.length ? st.hoje.slice(0, 3).map(linhaItem).join('') : '<p class="mut">Plano concluído! 🎉 Escolha o próximo.</p>'}</div><p class="mut" style="margin:8px 0 0">${esc(st.pl.titulo)} · dia ${st.dia} de ${st.D}${st.atrasados > st.porDia ? ` · ${st.atrasados} atrasadas` : ''}</p>`
        : `<a class="atalho" href="#plano"><span class="ico">${IC.cal}</span><span><b>Escolha um plano de leitura</b><small>A Bíblia em ordem, a Bíblia inteira, o Novo Testamento e mais</small></span></a>`}</div>
      ${versoDoDia()}
      ${perguntaDoDia()}
      ${comoEstou()}
      <div class="b-mais"><div class="secao-t"><h2>Mais</h2></div>
      <div class="atalhos">
        <a class="atalho" href="#biblia"><span class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/></svg></span><span><b>Bíblia</b><small>Os 66 livros: leia e conheça cada um</small></span></a>
        <a class="atalho" href="#favoritos"><span class="ico">⭐</span><span><b>Meus favoritos</b><small>${[...marcas.values()].filter(m => m.favorito).length} favoritos · ${notasV.size} notas</small></span></a>
        <a class="atalho" href="#diario"><span class="ico">📓</span><span><b>Meu diário</b><small>Anotações do culto e pedidos de oração</small></span></a>
        <a class="atalho" href="#arvore"><span class="ico">🌳</span><span><b>Árvore de personagens</b><small>De Adão a Jesus: quem é filho de quem</small></span></a>
        <a class="atalho" href="#revisar"><span class="ico">🧠</span><span><b>Revisar</b><small>Quiz e cartões: onde a Bíblia diz isto?</small></span></a>
        <a class="atalho" href="#explorar"><span class="ico">${IC.lupa}</span><span><b>Explorar</b><small>Pessoas, temas e lugares ligados entre si</small></span></a>
      </div></div></div>
      <div class="b-tempo"><div class="secao-t"><h2>Linha do tempo da Bíblia</h2></div>
      <div class="tempo">${(() => { let i = -1; return ERAS.map(([era, its]) => `<div class="era"><p class="era-t">${esc(era)}</p><div class="era-i">${its.map(([t, alvo, prom]) => { i++; const s = slugDoTempo(alvo), pr = prom ? '<small class="prom">promessa</small>' : '';
        return s ? `<a href="#p-${s}" class="${i === tempoAtual ? 'atual' : ''}${prom ? ' promessa' : ''}"><em>${i + 1}</em>${esc(t)}${pr}</a>` : `<span><em>${i + 1}</em>${esc(t)}<small>em breve</small></span>`; }).join('')}</div></div>`).join(''); })()}</div></div>
      <div class="b-cam"><div class="secao-t"><h2>Seu caminho</h2></div>
      <p class="mut" style="margin:-4px 0 12px">Para aprender em ordem, siga os passos. Você pode abrir qualquer estudo quando quiser.</p>
      <div class="caminho" id="caminho">${cam.map((t, i) => {
        const testa = typeof t.ordem === 'number' ? (t.ordem < 10 ? 'Antigo Testamento' : 'Novo Testamento') : '';
        const rotT = testa && (i === 0 || (typeof cam[i - 1].ordem === 'number' && (cam[i - 1].ordem < 10) !== (t.ordem < 10))) ? `<p class="testamento">${testa}</p>` : '';
        const n = t.paginas.filter(s => lidos.has(s)).length, tot = t.paginas.length, feito = tot && n === tot, prox = i === iProx;
        const rot = feito ? `Passo ${i + 1} · Concluído` : prox ? 'Seu próximo passo' : `Passo ${i + 1} · ${tot} ${tot === 1 ? 'página' : 'páginas'}`;
        return rotT + `<a class="passo2${feito ? ' feito' : ''}${prox ? ' prox' : ''}" href="#t-${t.id}"><span class="l"><span class="n">${feito ? IC.ok : i + 1}</span><span class="t"><small>${rot}${t.livros ? ' · ' + esc(t.livros) : ''}</small><b>${esc(t.titulo)}</b>${t.descricao ? `<span class="d">${esc(t.descricao)}</span>` : ''}</span>${!feito && n ? `<span class="q">${n}/${tot}</span>` : ''}</span>${prox && n ? barra(n, tot) : ''}</a>`;
      }).join('')}</div></div>
      ${comp.length ? `<div class="b-comp"><div class="secao-t"><h2>Para estudar junto</h2></div><p class="mut" style="margin:-4px 0 12px">Estes estudos atravessam toda a Bíblia. Leia junto com o caminho.</p>
        <div class="grade">${comp.map(t => { const n = t.paginas.filter(s => lidos.has(s)).length;
          return `<a class="card trilha" style="text-decoration:none;color:inherit" href="#t-${t.id}">${t.livros ? `<small class="livrostxt">${esc(t.livros)}</small>` : ''}<h3>${esc(t.titulo)}</h3><p>${esc(t.descricao)}</p>${barra(n, t.paginas.length)}<p class="mut" style="margin:6px 0 0">${n} de ${t.paginas.length} lidas</p></a>`; }).join('')}</div></div>` : ''}
</div>`;
    ligarCaps(app); ligarSentir(app);
    app.querySelectorAll('[data-cap-v]').forEach(b => b.onclick = () => { const [cd, c, a, z] = b.dataset.capV.split('.'); BS_BIBLIA.abrir(cd, +c, +a, +z); });
  }


  function trilha(id) {
    const t = C.trilhas.find(x => x.id === id);
    if (!t) return inicio();
    const n = t.paginas.filter(s => lidos.has(s)).length;
    app.innerHTML = `<p><a href="#inicio">← Início</a></p>${t.livros ? `<p class="livrostxt">${esc(t.livros)}</p>` : ''}<h1>${esc(t.titulo)}</h1><p class="mut">${esc(t.descricao)}</p>
      ${barra(n, t.paginas.length)}<p class="mut">${n} de ${t.paginas.length} lidas</p>
      ${t.paginas.length > 8 ? '<div class="busca"><input id="qTri" type="search" placeholder="Buscar nesta trilha" autocomplete="off"></div>' : ''}<div id="triLista">${(() => {
        let html = '', sec = null;
        t.paginas.forEach((s, i) => {
          const p = C.paginas[s], l = lidos.has(s);
          if ((p.secao || '') !== sec) { if (sec !== null) html += '</div>'; sec = p.secao || ''; html += (sec ? `<h2>${esc(sec)}</h2>` : '') + '<div class="lista">'; }
          html += `<a class="item ${l ? 'lido' : ''}" href="#p-${s}"><span class="dot">${l ? '✓' : i + 1}</span><span>${p.tipo === 'estudo' ? '' : `<span class="tag">${TIPO_ROTULO[p.tipo]}</span>`}${esc(p.titulo)}${p.publicado === false ? ' <span class="pill pend">rascunho</span>' : ''}</span></a>`;
        });
        return html + (sec !== null ? '</div>' : '');
      })()}</div>`;
    if ($('qTri')) $('qTri').oninput = () => filtroLista($('qTri'), $('triLista'), 'a.item', 'h2');
  }

  // Dá forma às partes do estudo: "Em uma frase", "Ligações rápidas", "Onde Jesus aparece" e "Oração"
  function arrumarConteudo(art) {
    if (!art) return;
    art.querySelectorAll('p').forEach(p => {
      const b = p.querySelector('b'); if (!b || p.firstElementChild !== b) return;
      const t = norm(b.textContent);
      if (t.startsWith('em uma frase')) p.classList.add('frase');
      if (t.startsWith('ligacoes rapidas') && p.nextElementSibling && p.nextElementSibling.tagName === 'UL') p.nextElementSibling.classList.add('ligacoes');
    });
    const embrulhar = (teste, cls) => art.querySelectorAll('h2,h3').forEach(h => {
      if (!teste(norm(h.textContent))) return;
      const box = document.createElement('div'); box.className = cls;
      h.before(box); let n = h;
      while (n && !(n !== h && /^(H2|H3|HR)$/.test(n.tagName))) { const prox = n.nextElementSibling; box.appendChild(n); n = prox; }
    });
    embrulhar(t => t.includes('onde jesus aparece'), 'jesus');
    embrulhar(t => t.includes('oracao'), 'oracao');
  }

  // ---------------- quiz: "Onde a Bíblia diz isto?" (frases do próprio estudo, conferidas na Bíblia — assets/quiz.js) ----------------
  const candCache = {};
  const candidatasDe = sl => candCache[sl] ||= BS_QUIZ.candidatas(C.paginas[sl].md, BS_BIBLIA);
  const refTxt = o => BS_BIBLIA.nomeCap(o.cod + '.' + o.c) + ':' + o.v1 + (o.v2 > o.v1 ? '-' + o.v2 : '');
  const capDe = async o => (await BS_BIBLIA.carregar(o.cod)).c[o.c - 1];
  const validas = async lista => (await Promise.all(lista.map(async o => { try { return BS_QUIZ.confere(o, await capDe(o)) ? o : null; } catch (e) { return null; } }))).filter(Boolean);
  let poolQuiz = null;
  const rnd = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const embaralhar = (arr, r) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  async function montarPergunta(o, r) {
    poolQuiz ||= Object.keys(C.paginas).filter(sl => C.paginas[sl].tipo !== 'pergunta').flatMap(candidatasDe);
    const capOk = x => x.cod + '.' + x.c, usados = new Set([capOk(o)]), dist = [];
    const mesmo = embaralhar(poolQuiz.filter(x => x.cod === o.cod && !usados.has(capOk(x))), r).slice(0, 2);
    for (const x of [...mesmo, ...embaralhar(poolQuiz.filter(x => x.cod !== o.cod), r)]) {
      if (dist.length >= 3) break; if (usados.has(capOk(x))) continue;
      let cap; try { cap = await capDe(x); } catch (e) { continue; }
      if (BS_QUIZ.confere({ ...o, cod: x.cod, c: x.c, v1: x.v1, v2: x.v2 }, cap)) continue; // a opção errada não pode conter a frase
      usados.add(capOk(x)); dist.push(x);
    }
    if (dist.length < 3) return null;
    const ops = embaralhar([o, ...dist], r);
    return { o, ops, certo: ops.indexOf(o) };
  }
  const htmlPergunta = (q, i) => `<div class="qz" data-certo="${q.certo}"><p class="qz-p"><small>Pergunta ${i + 1}</small>Onde a Bíblia diz: <q>${esc(q.o.q)}</q>?</p>
    <div class="qz-op">${q.ops.map((x, k) => `<button type="button" data-k="${k}" data-r="${x.cod}.${x.c}.${x.v1}.${x.v2}">${esc(refTxt(x))}</button>`).join('')}</div><p class="qz-fb" aria-live="polite"></p></div>`;
  function ligarQuiz(raiz, aoResponder) {
    raiz.querySelectorAll('.qz').forEach(qz => qz.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      if (qz.dataset.feito) return; qz.dataset.feito = 1;
      const certo = +qz.dataset.certo, ok = +b.dataset.k === certo, bc = qz.querySelector(`[data-k="${certo}"]`);
      b.classList.add(ok ? 'certo' : 'errado'); bc.classList.add('certo');
      const fb = qz.querySelector('.qz-fb');
      fb.innerHTML = (ok ? '✓ Isso mesmo! ' : `A resposta é <b>${esc(bc.textContent)}</b>. `) + `<button type="button" class="qz-abrir">Ler o versículo</button>`;
      const [cod, c, v1, v2] = bc.dataset.r.split('.');
      fb.querySelector('.qz-abrir').onclick = () => BS_BIBLIA.abrir(cod, +c, +v1, +v2);
      if (aoResponder) aoResponder(ok);
    }));
  }
  const quizDaPagina = sl => C.paginas[sl].tipo === 'pergunta' || !window.BS_QUIZ ? '' : '<section class="quiz oculto" id="quizPag"></section>';
  async function montarQuizPagina(sl) {
    const box = $('quizPag'); if (!box) return;
    let h = 0; for (const ch of sl) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
    const r = rnd(h || 1), boas = embaralhar(await validas(candidatasDe(sl)), r);
    const qs = []; for (const o of boas) { if (qs.length >= 3) break; const q = await montarPergunta(o, r); if (q) qs.push(q); }
    if (location.hash !== '#p-' + sl || qs.length < 2) { box.remove(); return; }
    box.innerHTML = `<h3>🧠 Teste o que aprendeu</h3><p class="mut" style="margin:-4px 0 10px">Frases deste estudo. Onde estão na Bíblia?</p>${qs.map(htmlPergunta).join('')}`;
    box.classList.remove('oculto'); ligarQuiz(box);
  }
  async function revisarTela() {
    const base = Object.keys(C.paginas).filter(sl => lidos.has(sl) && C.paginas[sl].tipo !== 'pergunta');
    const fonte = base.length >= 3 ? base : Object.keys(C.paginas).filter(sl => C.paginas[sl].tipo !== 'pergunta');
    const r = rnd(Date.now() % 2147483647 || 1);
    app.innerHTML = '<p class="mut">Preparando a revisão…</p>';
    const qs = [];
    for (const o of embaralhar(fonte.flatMap(candidatasDe), r)) {
      if (qs.length >= 10) break;
      if (!(await validas([o])).length) continue;
      const q = await montarPergunta(o, r); if (q) qs.push(q);
    }
    if (location.hash !== '#revisar') return;
    let modo = 'quiz', pos = 0, acertos = 0;
    const topo = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Revisar</span><span style="width:44px"></span></div>
      <section class="semanal"><p class="rot">REVISAR</p><p class="num">Onde a Bíblia diz isto?</p><p class="dica">${base.length >= 3 ? 'Frases dos estudos que você já leu.' : 'Leia alguns estudos e a revisão passa a usar o que você leu. Por enquanto, frases de todos os estudos.'}</p></section>
      <div class="abas" role="tablist"><button type="button" class="aba" data-modo="quiz">🧠 Quiz</button><button type="button" class="aba" data-modo="cartoes">🃏 Cartões</button></div><div id="rvCorpo"></div>`;
    app.innerHTML = topo;
    const corpo = $('rvCorpo');
    const desenhar = () => {
      app.querySelectorAll('[data-modo]').forEach(b => b.classList.toggle('on', b.dataset.modo === modo));
      if (!qs.length) { corpo.innerHTML = '<p class="mut">Ainda não há frases para revisar.</p>'; return; }
      if (pos >= qs.length) { corpo.innerHTML = `<div class="card" style="text-align:center"><p class="num" style="font-size:22px;margin:0">${modo === 'quiz' ? `${acertos} de ${qs.length} 🎉` : 'Fim dos cartões 🎉'}</p><p class="mut">Cada vez que você revisa, as frases mudam.</p><button class="btn pri" id="rvDe">Revisar de novo</button></div>`; $('rvDe').onclick = revisarTela; return; }
      const q = qs[pos];
      if (modo === 'quiz') {
        corpo.innerHTML = `<p class="mut">${pos + 1} de ${qs.length}</p>${htmlPergunta(q, pos)}<button class="btn pri oculto" id="rvProx" style="margin-top:10px">Próxima</button>`;
        ligarQuiz(corpo, ok => { if (ok) acertos++; $('rvProx').classList.remove('oculto'); });
      } else {
        corpo.innerHTML = `<p class="mut">${pos + 1} de ${qs.length}</p><div class="cartao" id="rvCart"><q>${esc(q.o.q)}</q><p class="cartao-r oculto"><b>${esc(refTxt(q.o))}</b> <button type="button" class="qz-abrir">Ler</button></p><small class="mut">Toque para ver onde está</small></div><button class="btn pri" id="rvProx" style="margin-top:10px">Próximo</button>`;
        $('rvCart').onclick = e => { if (e.target.closest('.qz-abrir')) return BS_BIBLIA.abrir(q.o.cod, q.o.c, q.o.v1, q.o.v2); $('rvCart').querySelector('.cartao-r').classList.remove('oculto'); $('rvCart').querySelector('small').classList.add('oculto'); };
      }
      $('rvProx').onclick = () => { pos++; desenhar(); window.scrollTo(0, 0); };
    };
    app.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { modo = b.dataset.modo; pos = 0; acertos = 0; desenhar(); });
    desenhar();
  }

  // ---------------- árvore de personagens (genealogias da própria Bíblia) ----------------
  // [nome, referência, página a ligar (título/apelido) ou null, observação]
  const ARVORE = [
    ['De Adão a Noé', 'Gênesis 4–5', [
      ['Adão', 'Gênesis 5:3', 'Adão e Eva', 'com Eva'], ['Sete', 'Gênesis 4:25', null, 'irmãos: Caim e Abel'], ['Enos', 'Gênesis 5:6'], ['Cainã', 'Gênesis 5:9'], ['Maalalel', 'Gênesis 5:12'],
      ['Jarede', 'Gênesis 5:15'], ['Enoque', 'Gênesis 5:18', null, '"Caminhou, pois, Enoque com Deus" (Gênesis 5:24)'], ['Matusalém', 'Gênesis 5:21'], ['Lameque', 'Gênesis 5:25'],
      ['Noé', 'Gênesis 5:28-29', 'Noé', 'filhos: Sem, Cam e Jafé (Gênesis 6:10)']]],
    ['De Noé a Abraão', 'Gênesis 11:10-27', [
      ['Sem', 'Gênesis 11:10'], ['Arfaxade', 'Gênesis 11:10'], ['Salá', 'Gênesis 11:12'], ['Héber', 'Gênesis 11:14'], ['Pelegue', 'Gênesis 11:16'], ['Reú', 'Gênesis 11:18'],
      ['Serugue', 'Gênesis 11:20'], ['Naor', 'Gênesis 11:22'], ['Terá', 'Gênesis 11:24'], ['Abrão (Abraão)', 'Gênesis 11:26', 'Abraão', 'irmãos: Naor e Harã; Ló era filho de Harã (Gênesis 11:27)']]],
    ['Os patriarcas', 'Gênesis 16–41', [
      ['Abraão', 'Gênesis 21:3', 'Abraão', 'com Sara; com Agar teve Ismael (Gênesis 16:15)'], ['Isaque', 'Gênesis 21:3', 'Isaque e Rebeca', 'com Rebeca'],
      ['Jacó (Israel)', 'Gênesis 25:26', 'Jacó', 'irmão gêmeo: Esaú'], ['TRIBOS']]],
    ['De Levi a Moisés', 'Êxodo 6:16-20', [
      ['Levi', 'Êxodo 6:16'], ['Coate', 'Êxodo 6:16'], ['Anrão', 'Êxodo 6:18', null, 'com Joquebede (Números 26:59)'], ['Moisés e Arão', 'Êxodo 6:20', 'Moisés', 'irmã: Miriã (Números 26:59)']]],
    ['De Judá a Davi', 'Gênesis 38; Rute 4:18-22', [
      ['Judá', 'Gênesis 38:29', null, 'com Tamar'], ['Perez', 'Rute 4:18'], ['Hezrom', 'Rute 4:19'], ['Rão', 'Rute 4:19'], ['Aminadabe', 'Rute 4:20'], ['Naassom', 'Rute 4:20'],
      ['Salmom', 'Rute 4:21', null, 'com Raabe (Mateus 1:5)'], ['Boaz', 'Rute 4:21', 'Rute', 'com Rute (Rute 4:13)'], ['Obede', 'Rute 4:22'], ['Jessé', 'Rute 4:22'], ['Davi', 'Rute 4:22', 'Davi']]],
    ['De Davi a Jesus', 'Mateus 1; Lucas 3', [
      ['Davi', 'Mateus 1:6', 'Davi', 'com Bate-Seba (2 Samuel 12:24)'], ['Salomão', 'Mateus 1:6', 'Salomão'], ['Os reis de Judá', 'Mateus 1:7-11', 'O reino dividido', 'de Roboão até Jeconias; depois veio o exílio'],
      ['Salatiel e Zorobabel', 'Mateus 1:12', 'A volta do exílio', 'depois do exílio'], ['José, o marido de Maria', 'Mateus 1:16'], ['Jesus, chamado o Cristo', 'Mateus 1:16', 'Jesus']]]
  ];
  const TRIBOS = [['Lia', 'Gênesis 35:23', ['Rúben', 'Simeão', 'Levi', 'Judá', 'Issacar', 'Zebulom'], 'e a filha Diná (Gênesis 30:21)'], ['Raquel', 'Gênesis 35:24', ['José', 'Benjamim'], 'filhos de José: Manassés e Efraim (Gênesis 41:51-52)'],
    ['Bila, serva de Raquel', 'Gênesis 35:25', ['Dã', 'Naftali']], ['Zilpa, serva de Lia', 'Gênesis 35:26', ['Gade', 'Aser']]];
  function arvoreTela() {
    const lk = (nome, alvo) => { const it = alvo && itemJornada(alvo); return it && it.t === 'p' ? `<a href="#p-${it.v}">${esc(nome)}</a>` : `<span>${esc(nome)}</span>`; };
    const L = t => BS_BIBLIA.linkar(esc(t));
    app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Árvore de personagens</span><span style="width:44px"></span></div>
      <h1>Árvore de personagens</h1><p class="mut">As famílias da Bíblia, de Adão até Jesus, como a própria Bíblia registra. Toque num nome para abrir o estudo e numa referência para ler o texto.</p>
      ${ARVORE.map(([tit, ref, its]) => `<section class="arv"><h2>${esc(tit)}</h2><p class="mut arv-ref">${L(ref)}</p><ol class="arv-l">${its.map(([n, r, alvo, obs]) => n === 'TRIBOS'
        ? `<li class="arv-trib"><b class="arv-n">Os 12 filhos de Jacó: as tribos de Israel</b><div class="arv-g">${TRIBOS.map(([m, rr, fs, ob]) => `<div><small>${esc(m)} · ${L(rr)}</small><p>${fs.map(f => f === 'José' ? lk(f, 'José') : f === 'Judá' || f === 'Levi' ? `<b>${esc(f)}</b>` : esc(f)).join(', ')}</p>${ob ? `<small>${L(ob)}</small>` : ''}</div>`).join('')}</div>
          <small class="arv-obs">Judá e Levi continuam nas famílias abaixo. 🔗 ${lk('As doze tribos de Israel', 'As Doze Tribos de Israel')}</small></li>`
        : `<li><span class="arv-n">${lk(n, alvo)}</span><small>${L(r)}</small>${obs ? `<small class="arv-obs">${L(obs)}</small>` : ''}</li>`).join('')}</ol></section>`).join('')}
      <div class="card arv-nota">⚖️ <b>Ponto em que as interpretações divergem:</b> Mateus 1 traça a família de Jesus por Salomão, e ${L('Lucas 3:23-38')} por Natã, outro filho de Davi (${L('Lucas 3:31')}). Muitos entendem que Lucas mostra a família de Maria; outros, que os dois mostram a família de José (uma pela lei, outra natural). Os dois Evangelhos concordam que Jesus é descendente de Davi e de Abraão (${L('Mateus 1:1')}).</div>`;
  }

  // ---------------- meu diário: anotações do culto e diário de oração (privado, tabela anotacoes) ----------------
  let diario = null, abaDiario = 'culto';
  async function carregarDiario() {
    const [a, b] = await Promise.all(['culto:%', 'oracao:%'].map(k => sb.from('anotacoes').select('chave,texto,atualizado_em').like('chave', k)));
    if (a.error || b.error) return LS.get('bs-diario', {});
    const m = {}; [...a.data, ...b.data].forEach(r => { if (r.texto) try { m[r.chave] = JSON.parse(r.texto); } catch (e) {} });
    LS.get('bs-fila', []).forEach(o => { if (o.k === 'nota' && /^(culto|oracao):/.test(o.chave)) { if (o.texto) try { m[o.chave] = JSON.parse(o.texto); } catch (e) {} else delete m[o.chave]; } });
    LS.set('bs-diario', m); return m;
  }
  async function salvarDiario(chave, obj) {
    const texto = obj ? JSON.stringify(obj) : '', em = new Date().toISOString();
    if (obj) diario[chave] = obj; else delete diario[chave];
    LS.set('bs-diario', diario);
    let r; try { r = await sb.from('anotacoes').upsert({ user_id: uid, chave, texto, atualizado_em: em }); } catch (e) { r = { error: e }; }
    if (r.error) enfileirar({ k: 'nota', chave, texto, em });
  }
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const dataCurta = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  async function diarioTela(editar) {
    if (!diario) { app.innerHTML = '<p class="mut">Carregando…</p>'; diario = await carregarDiario(); if (location.hash !== '#diario') return; }
    const itens = pre => Object.entries(diario).filter(([k]) => k.startsWith(pre)).sort((x, y) => (y[1].data || '').localeCompare(x[1].data || '') || y[0].localeCompare(x[0]));
    const cultos = itens('culto:'), oracoes = itens('oracao:'), resp = oracoes.filter(([, o]) => o.respondida);
    const L = t => BS_BIBLIA.linkar(esc(t || ''));
    let corpo = '';
    if (abaDiario === 'culto') {
      const e = editar && editar.startsWith('culto:') ? (diario[editar] || {}) : null;
      corpo = e ? `<form class="card dia-form" id="fCulto">
          <label>Data</label><input type="date" id="cData" value="${esc(e.data || hojeISO())}" required>
          <label>Tema ou título da mensagem</label><input id="cTema" maxlength="150" value="${esc(e.tema || '')}" placeholder="Ex.: O bom pastor">
          <label>Quem pregou</label><input id="cPreg" maxlength="100" value="${esc(e.preg || '')}">
          <label>Passagens lidas</label><input id="cRefs" maxlength="300" value="${esc(e.refs || '')}" placeholder="Ex.: João 10:11-18; Salmos 23">
          <label>Anotações</label><textarea id="cTxt" rows="7" maxlength="12000">${esc(e.txt || '')}</textarea>
          <label>O que vou praticar</label><textarea id="cPrat" rows="3" maxlength="2000">${esc(e.prat || '')}</textarea>
          <div class="linha-acoes"><button class="btn pri">Salvar</button><button type="button" class="btn" id="cCanc">Cancelar</button>${diario[editar] ? '<button type="button" class="btn" id="cDel">Excluir</button>' : ''}</div></form>`
        : `<button class="btn pri" id="cNovo">+ Anotar um culto</button>
          ${cultos.length ? `<div class="dia-lista">${cultos.map(([k, o]) => `<div class="card dia-item"><small>${esc(dataCurta(o.data))}${o.preg ? ' · ' + esc(o.preg) : ''}</small><b>${esc(o.tema || 'Culto')}</b>${o.refs ? `<p class="dia-refs">${L(o.refs)}</p>` : ''}${o.txt ? `<p class="dia-txt">${esc(o.txt.length > 220 ? o.txt.slice(0, 220) + '…' : o.txt)}</p>` : ''}${o.prat ? `<p class="dia-prat">✅ ${esc(o.prat)}</p>` : ''}<button class="btn peq" data-ed="${esc(k)}">Abrir</button></div>`).join('')}</div>`
            : '<p class="mut">Leve o celular para o culto e anote a mensagem, as passagens e o que você vai praticar. Só você vê.</p>'}`;
    } else {
      const e = editar && editar.startsWith('oracao:') ? (diario[editar] || {}) : null;
      corpo = e ? `<form class="card dia-form" id="fOra">
          <label>Pedido</label><textarea id="oTxt" rows="4" maxlength="3000" required>${esc(e.txt || '')}</textarea>
          <label>Por quem (opcional)</label><input id="oPor" maxlength="100" value="${esc(e.por || '')}">
          ${e.respondida ? `<label>Como Deus respondeu</label><textarea id="oResp" rows="3" maxlength="3000">${esc(e.resp || '')}</textarea>` : ''}
          <div class="linha-acoes"><button class="btn pri">Salvar</button><button type="button" class="btn" id="oCanc">Cancelar</button>${diario[editar] ? '<button type="button" class="btn" id="oDel">Excluir</button>' : ''}</div></form>`
        : `<p class="dia-vers">"Não estejais ansiosos por coisa alguma; mas em tudo, por meio de orações e súplicas com ações de gratidão, sejam os vossos pedidos conhecidos por Deus" (${L('Filipenses 4:6')}).</p>
          <button class="btn pri" id="oNovo">+ Novo pedido de oração</button>
          ${resp.length ? `<p class="dia-cont">🙌 ${resp.length} ${resp.length === 1 ? 'oração respondida' : 'orações respondidas'}</p>` : ''}
          ${oracoes.length ? `<div class="dia-lista">${oracoes.map(([k, o]) => `<div class="card dia-item${o.respondida ? ' resp' : ''}"><small>${esc(dataCurta(o.data))}${o.por ? ' · por ' + esc(o.por) : ''}${o.respondida ? ' · ✓ respondida em ' + esc(dataCurta(o.respEm)) : ''}</small><p class="dia-txt">${esc(o.txt)}</p>${o.resp ? `<p class="dia-prat">🙌 ${esc(o.resp)}</p>` : ''}
              <div class="linha-acoes">${o.respondida ? '' : `<button class="btn peq ok" data-resp="${esc(k)}">✓ Deus respondeu</button>`}<button class="btn peq" data-ed="${esc(k)}">Editar</button></div></div>`).join('')}</div>`
            : '<p class="mut">Anote os seus pedidos e volte aqui para marcar quando Deus responder. Só você vê.</p>'}`;
    }
    app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Meu diário</span><span style="width:44px"></span></div>
      <h1>Meu diário</h1><p class="mut">Privado: nem os líderes veem.</p>
      <div class="abas" role="tablist"><button type="button" class="aba${abaDiario === 'culto' ? ' on' : ''}" data-aba="culto">⛪ Cultos (${cultos.length})</button><button type="button" class="aba${abaDiario === 'oracao' ? ' on' : ''}" data-aba="oracao">🙏 Oração (${oracoes.length})</button></div>${corpo}`;
    app.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { abaDiario = b.dataset.aba; diarioTela(); });
    app.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { diarioTela(b.dataset.ed); window.scrollTo(0, 0); });
    app.querySelectorAll('[data-resp]').forEach(b => b.onclick = async () => { const k = b.dataset.resp; await salvarDiario(k, { ...diario[k], respondida: true, respEm: hojeISO() }); diarioTela(k); window.scrollTo(0, 0); });
    const ir = id => () => { diarioTela(id); window.scrollTo(0, 0); };
    if ($('cNovo')) $('cNovo').onclick = ir('culto:' + novoId());
    if ($('oNovo')) $('oNovo').onclick = ir('oracao:' + novoId());
    ['cCanc', 'oCanc'].forEach(id => { if ($(id)) $(id).onclick = () => diarioTela(); });
    ['cDel', 'oDel'].forEach(id => { if ($(id)) $(id).onclick = async () => { if (confirm('Excluir esta anotação?')) { await salvarDiario(editar, null); diarioTela(); } }; });
    if ($('fCulto')) $('fCulto').onsubmit = async ev => { ev.preventDefault();
      await salvarDiario(editar, { data: $('cData').value, tema: $('cTema').value.trim(), preg: $('cPreg').value.trim(), refs: $('cRefs').value.trim(), txt: $('cTxt').value, prat: $('cPrat').value.trim() }); diarioTela(); };
    if ($('fOra')) $('fOra').onsubmit = async ev => { ev.preventDefault(); const o = diario[editar] || { data: hojeISO() };
      await salvarDiario(editar, { ...o, txt: $('oTxt').value.trim(), por: $('oPor').value.trim(), ...($('oResp') ? { resp: $('oResp').value.trim() } : {}) }); diarioTela(); };
  }

  // "Perguntas sobre este assunto": só entra a pergunta que (1) o próprio estudo cita, ou (2) cuja passagem principal
  // está nos capítulos que o estudo trabalha, ou (3) cujo título fala do assunto do estudo (nome/apelido).
  const PARADA_T = new Set('sobre entre quando porque como onde qual quais quem para pelo pela isso essa esse esta este biblia deus senhor'.split(' '));
  function capsDaPagina(sl) {
    if (capsPagCache[sl]) return capsPagCache[sl];
    const set = new Set(), B = BS_BIBLIA;
    C.paginas[sl].md.split('\n').forEach(l => { if (/^#{1,3}\s/.test(l)) B.cabecalho(l); for (const m of B.linkar(l).matchAll(/data-r="([^.]+)\.(\d+)\./g)) set.add(m[1] + '.' + m[2]); });
    B.inicio(); return (capsPagCache[sl] = set);
  }
  function perguntaDoAssunto(ps, sl) {
    const p = C.paginas[sl], q = C.paginas[ps];
    if ([...p.md.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].some(m => C.alias[norm(m[1])] === ps)) return true;
    const cp = capsPergunta[ps]; if (cp && [...cp].some(k => capsDaPagina(sl).has(k))) return true;
    const tq = ' ' + norm(q.titulo) + ' ';
    return [p.titulo, ...(p.aliases || [])].some(t => norm(t).split(' ').filter(w => w.length >= 5 && !PARADA_T.has(w)).some(w => tq.includes(' ' + w + ' ')));
  }
  async function pagina(sl) {
    const p = C.paginas[sl];
    if (!p) { app.innerHTML = '<p>Página não encontrada.</p><p><a href="#inicio">Voltar ao início</a></p>'; return; }
    try { localStorage.setItem('bs-ultima', sl); } catch (e) {}
    const t = C.trilhas.find(x => x.paginas.includes(sl));
    const i = t.paginas.indexOf(sl), ant = t.paginas[i - 1], prox = t.paginas[i + 1];
    const citT = [...(citadoPor[sl] || [])], perg = citT.filter(s => C.paginas[s].tipo === 'pergunta' && p.tipo !== 'pergunta' && perguntaDoAssunto(s, sl)), cit = citT.filter(s => !perg.includes(s));
    const lido = lidos.has(sl);
    marcarDia();
    let secI = null;
    const indice = t.paginas.map((s, k) => { const q = C.paginas[s], sc = q.secao || '';
      const h = sc !== secI ? `<p class="ind-sec">${esc(sc.replace(/\s*\(.*\)\s*$/, ''))}</p>` : ''; secI = sc;
      return h + `<a href="#p-${s}" class="${s === sl ? 'on' : ''}${lidos.has(s) ? ' lido' : ''}"><i>${lidos.has(s) ? '✓' : s === sl ? '•' : ''}</i>${esc(q.titulo)}</a>`; }).join('');
    const nT = t.paginas.filter(s => lidos.has(s)).length;
    app.innerHTML = `<div class="pag-g"><nav class="pag-ind" aria-label="Páginas da trilha"><div class="card"><a class="ind-tit" href="#t-${t.id}"><small>${t.livros ? esc(t.livros) : 'Trilha'}</small>${esc(t.titulo)}</a>${barra(nT, t.paginas.length)}${indice}</div></nav><div class="pagina">
      <div class="pg-topo"><a class="voltar" href="#t-${t.id}" aria-label="Voltar para ${esc(t.titulo)}">${IC.volta}</a><span class="onde">${esc(t.titulo)} · ${i + 1} de ${t.paginas.length}</span><span style="width:44px"></span></div>
      <div class="pg-prog"><i style="width:${pct(i + 1, t.paginas.length)}%"></i></div>
      <div class="chips"><button type="button" class="chip chip-fav${marcas.get('p:' + sl) ? ' on' : ''}" id="btFav">${marcas.get('p:' + sl) ? '★ Favorito' : '☆ Favoritar'}</button>${window.BS_VOZ && BS_VOZ.ok ? '<button type="button" class="chip" id="btOuvir">🔊 Ouvir</button>' : ''}<span class="chip">${TIPO_ROTULO[p.tipo]}</span>${p.secao ? `<span class="chip cinza">${esc(p.secao)}</span>` : ''}</div>
      <h1>${esc(p.titulo)}</h1>${p.subtitulo ? `<p class="sub">${esc(p.subtitulo)}</p>` : ''}
      <article class="conteudo" id="conteudo">${markdown(p.md, C.alias)}</article>
      ${quizDaPagina(sl)}
      <section class="nota" id="secNota"><h3>📝 O que Deus falou comigo</h3>
        <textarea id="nota" placeholder="Escreva aqui o que você aprendeu ou sentiu. Só você vê estas anotações."></textarea>
        <div class="estado" id="notaEstado"></div></section>
      ${perg.length ? `<section class="citado perguntas-ligadas"><h3>❓ Perguntas sobre este assunto</h3><div class="lista">${perg.map(s => `<a class="item" href="#p-${s}"><span class="dot">?</span><span>${esc(C.paginas[s].titulo)}</span></a>`).join('')}</div></section>` : ''}
      ${cit.length ? `<section class="citado"><h3>🔗 Esta página aparece em</h3>${cit.map(s => `<a class="btn peq" href="#p-${s}">${esc(C.paginas[s].titulo)}</a>`).join('')}</section>` : ''}
      <div class="barra-acao">
        ${ant ? `<a class="btn" href="#p-${ant}" aria-label="Página anterior">${IC.volta}</a>` : ''}
        <a class="btn" href="#secNota" aria-label="Minhas anotações">${IC.lapis}</a>
        <button class="btn ${lido ? 'ok' : 'pri'}" id="btLido">${lido ? '✓ Lida' : 'Marcar como lida'}</button>
        ${prox ? `<a class="btn" href="#p-${prox}" aria-label="Próxima página">${IC.seta}</a>` : ''}
      </div></div><aside class="pag-lig" id="pagLig"></aside></div>`;
    arrumarConteudo($('conteudo'));
    montarQuizPagina(sl);
    if ($('btOuvir')) $('btOuvir').onclick = () => { const b = $('btOuvir'); if (BS_VOZ.ativo) return BS_VOZ.parar();
      const partes = [p.titulo + '.', ...[...$('conteudo').querySelectorAll('h2,h3,p,li,blockquote')].filter(el => !el.closest('.lig-orig') && !el.querySelector('p,li')).map(el => el.innerText)];
      b.textContent = '⏹ Parar'; BS_VOZ.falar(partes, () => { if ($('btOuvir')) $('btOuvir').textContent = '🔊 Ouvir'; }); };
    const lig = app.querySelector('.ligacoes');
    if (lig) { const tit = lig.previousElementSibling; $('pagLig').innerHTML = `<div class="card"><p class="rot-lig">Ligações</p>${lig.outerHTML}</div>`; lig.classList.add('lig-orig'); if (tit) tit.classList.add('lig-orig'); }
    const atual = app.querySelector('.pag-ind a.on'), cx = app.querySelector('.pag-ind .card'); if (atual && cx && atual.offsetTop > cx.clientHeight - 80) cx.scrollTop = atual.offsetTop - cx.clientHeight / 2;
        document.querySelector('.barra-acao a[href="#secNota"]').onclick = e => { e.preventDefault(); $('secNota').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('nota').focus(), 400); };
    $('btFav').onclick = async () => {
      const on = !marcas.get('p:' + sl); await salvarMarca('p:' + sl, { favorito: on });
      const b = $('btFav'); if (b) { b.classList.toggle('on', on); b.textContent = on ? '★ Favorito' : '☆ Favoritar'; }
    };
    $('btLido').onclick = async () => {
      const novo = !lidos.has(sl);
      if (await marcar('topico', sl, novo)) { const b = $('btLido'); b.className = 'btn ' + (novo ? 'ok' : 'pri'); b.textContent = novo ? '✓ Lida' : 'Marcar como lida'; if (novo) marcarDia(); }
    };
    const nota = $('nota'), est = $('notaEstado');
    nota.disabled = true; est.textContent = 'Carregando…';
    const { data, error: eNota } = await sb.from('anotacoes').select('texto').eq('chave', 'pagina:' + sl).maybeSingle();
    if (location.hash !== '#p-' + sl) return;
    nota.value = eNota ? LS.get('bs-nota:pagina:' + sl, '') : (data ? data.texto : ''); nota.disabled = false; est.textContent = '';
    autosave(nota, 'pagina:' + sl, est);
  }

  // ---------------- planos de leitura (gerados a partir do conteúdo) ----------------
  const DIA = 864e5;
  const hojeISO = () => diaLocal(new Date());
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DIA);
  const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return diaLocal(d); };
  const dataBR = iso => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const feitoItem = it => it.t === 'p' ? lidos.has(it.v) : capsLidos.has(it.v);
  const ritmoTxt = d => d % 30 === 0 && d >= 60 ? (d / 30) + ' meses' : d === 30 || d === 31 ? '1 mês' : d === 7 ? '1 semana' : d % 7 === 0 ? (d / 7) + ' semanas' : d + ' dias';

  // Jornadas temáticas: juntam estudos que já existem e capítulos da Bíblia, na ordem do assunto.
  // Item: 'GEN.1' = capítulo; texto = título da página (ou apelido). Itens que não existem são ignorados.
  const JORNADAS = [
    ['conhecendo-o-espirito-santo', 'Conhecendo o Espírito Santo', 'Quem Ele é, a promessa de Jesus, Pentecostes, o fruto e os dons.',
      ['GEN.1', 'Quem é o Espírito Santo, uma força ou uma pessoa?', 'JHN.14', 'JHN.16', 'Como buscar o Espírito Santo', 'ACT.2', 'O Espírito Santo habita em mim?', 'ROM.8', 'GAL.5', 'O fruto do Espírito', '1CO.12', 'Os dons espirituais']],
    ['o-caminho-da-salvacao', 'O caminho da salvação', 'O pecado, a cruz, a graça e a fé: como a Bíblia explica a salvação.',
      ['GEN.3', 'ISA.53', 'JHN.3', 'Por que Ele teve que morrer e se entregar por nós', 'ROM.3', 'ROM.5', 'O que é justificação pela fé?', 'EPH.2', 'A graça imerecida e a segurança da salvação', 'A salvação é pela fé, pelas obras ou pela graça?', 'Quem serão salvos']],
    ['vencendo-o-pecado', 'Vencendo o pecado', 'Tentação, arrependimento, perdão e uma vida nova.',
      ['GEN.3', 'GEN.4', 'O pecado: o que é, o que causa e como Jesus nos liberta', 'PSA.51', 'Qual a diferença entre pecado, culpa, arrependimento e perdão?', 'MAT.4', 'A tentação no deserto', 'ROM.6', 'ROM.7', 'Separação e santificação', '1JN.1']],
    ['aprendendo-a-orar', 'Aprendendo a orar', 'O que Jesus ensinou e como oraram Ana, Davi, Elias, Neemias e Daniel.',
      ['Oração', 'MAT.6', 'Como orar segundo a Bíblia e o que significa o Pai Nosso?', '1SA.1', 'PSA.23', '1KI.18', 'NEH.1', 'DAN.6', 'LUK.11', 'LUK.18', 'JHN.17', 'PHP.4', 'Como funciona o jejum na Bíblia e o que é o Jejum de Daniel?']],
    ['quem-e-jesus', 'Quem é Jesus', 'O que a Bíblia diz que Ele é: o Messias prometido, Deus que se fez homem, o Senhor que volta.',
      ['As promessas do Messias, época por época', 'ISA.9', 'JHN.1', 'Por que Jesus é Deus', 'Para que Ele veio', 'PHP.2', 'COL.1', 'Quem dizem que eu sou? A transfiguração e o caminho para Jerusalém', 'HEB.1', 'REV.1', 'Quem eu sou em Cristo']],
    ['fe-em-tempos-dificeis', 'Fé em tempos difíceis', 'Abraão, José, Jó, Davi, Elias, Habacuque e Paulo: confiar em Deus quando a vida dói.',
      ['Fé em tempos difíceis', 'GEN.22', 'JOB.1', 'JOB.42', 'Por que o justo sofre, como no livro de Jó?', 'PSA.13', '1KI.19', 'HAB.3', 'DAN.3', '2CO.12', 'ROM.8', 'Fé', 'Os Heróis da Fé']],
    ['nunca-li-a-biblia', 'Nunca li a Bíblia', 'Para quem está começando: uma leitura por dia, da Criação à ressurreição de Jesus e à promessa de tudo novo.',
      ['Por onde começar a ler a Bíblia se nunca li?', 'Qual é a mensagem central da Bíblia?', 'GEN.1', 'GEN.3', 'GEN.12', 'EXO.20', 'PSA.23', 'ISA.53', 'LUK.2', 'MAT.5', 'LUK.15', 'LUK.23', 'LUK.24', 'REV.21'], [14]],
    ['herois-da-fe', 'Heróis da fé', 'Hebreus 11 e as histórias por trás de cada nome: Abel, Noé, Abraão, José, Moisés, Raabe, Gideão, Davi e Daniel.',
      ['Os Heróis da Fé', 'HEB.11', 'GEN.4', 'GEN.6', 'GEN.22', 'GEN.50', 'EXO.14', 'JOS.2', 'JDG.7', '1SA.17', 'DAN.6', 'HEB.12'], [12]],
    ['apocalipse-sem-medo', 'Apocalipse sem medo', 'O último livro da Bíblia explicado passo a passo: Jesus vence, e no fim Deus faz tudo novo.',
      ['REV.1', 'As Sete Igrejas', 'REV.4', 'REV.5', 'O Trono e o Cordeiro', 'Os Selos, as Trombetas e as Taças', 'A Vitória do Cordeiro', 'O que é o arrebatamento e como os cristãos entendem o fim dos tempos?', 'Quem é o Anticristo e o que é a marca da besta?', 'A volta de Jesus', 'REV.21', 'REV.22', 'O Novo Céu e a Nova Terra'], [13]]
  ];
  // "Como estou hoje?": versículos para o momento (só o texto bíblico) + jornada ligada.
  const SENTIR = [
    ['😟', 'Ansioso', ['PHP.4.6-7', '1PE.5.7', 'MAT.6.34'], 'aprendendo-a-orar'],
    ['😢', 'Triste', ['PSA.34.18', 'MAT.5.4', 'PSA.30.5'], 'fe-em-tempos-dificeis'],
    ['😨', 'Com medo', ['ISA.41.10', 'PSA.23.4', 'JOS.1.9'], 'fe-em-tempos-dificeis'],
    ['😩', 'Cansado', ['MAT.11.28-29', 'ISA.40.29', 'ISA.40.31'], 'fe-em-tempos-dificeis'],
    ['😔', 'Culpado', ['1JN.1.9', 'PSA.32.5', 'ROM.8.1'], 'vencendo-o-pecado'],
    ['🫥', 'Sozinho', ['HEB.13.5', 'PSA.27.10', 'MAT.28.20'], 'quem-e-jesus'],
    ['😠', 'Com raiva', ['EPH.4.26', 'JAS.1.19-20', 'PRO.15.1'], 'vencendo-o-pecado'],
    ['🧭', 'Sem direção', ['PRO.3.5-6', 'PSA.119.105', 'JAS.1.5'], 'aprendendo-a-orar'],
    ['⚔️', 'Tentado', ['1CO.10.13', 'HEB.4.15-16', 'MAT.26.41'], 'vencendo-o-pecado'],
    ['🙌', 'Grato', ['PSA.103.1-2', '1TH.5.18', 'PSA.136.1'], null]
  ];
  function comoEstou() {
    return `<div class="b-sentir"><div class="secao-t"><h2>💬 Como estou hoje?</h2></div>
      <div class="sent-chips">${SENTIR.map(([e, r], i) => `<button type="button" class="sent-chip" data-sent="${i}">${e} ${esc(r)}</button>`).join('')}</div>
      <div id="sentRes" aria-live="polite"></div></div>`;
  }
  function ligarSentir(raiz) {
    raiz.querySelectorAll('[data-sent]').forEach(b => b.onclick = async () => {
      const ja = b.classList.contains('on');
      raiz.querySelectorAll('.sent-chip').forEach(x => x.classList.remove('on'));
      const res = $('sentRes'); if (ja) { res.innerHTML = ''; return; }
      b.classList.add('on');
      const [, rot, refs, jor] = SENTIR[+b.dataset.sent], B = BS_BIBLIA;
      res.innerHTML = '<p class="mut">Carregando…</p>';
      try {
        const blocos = await Promise.all(refs.map(async r => {
          const [cod, c, vs] = r.split('.'), [v1, v2 = v1] = vs.split('-').map(Number), cap = await B.versos(cod, +c);
          const txt = cap.slice(v1 - 1, v2).join(' ').replace(/\{\([^)]*\)\}:\s*/g, '').replace(/[{}]/g, '');
          return `<blockquote class="sent-v">${esc(txt)}<button type="button" class="sent-ref" data-r="${cod}.${c}.${v1}.${v2}">${esc(B.nomeCap(cod + '.' + c))}:${v1}${v2 > v1 ? '-' + v2 : ''}</button></blockquote>`;
        }));
        const j = jor && catalogo().find(x => x.id === 'jor:' + jor);
        res.innerHTML = `<p class="mut" style="margin:10px 0 6px">A Bíblia para quem está ${esc(rot.toLowerCase())}:</p>${blocos.join('')}`
          + (j ? `<a class="sent-jor" href="#plano">Jornada: <b>${esc(j.titulo)}</b> ${IC.seta}</a>` : '');
        res.querySelectorAll('[data-r]').forEach(x => x.onclick = () => { const [cd, c, a, z] = x.dataset.r.split('.'); B.abrir(cd, +c, +a, +z); });
      } catch (e) { res.innerHTML = '<p class="mut">Não foi possível carregar agora. Tente de novo com internet.</p>'; }
    });
  }
  function itemJornada(x) {
    const B = window.BS_BIBLIA, cap = /^([1-3]?[A-Z]{2,3})\.(\d+)$/.exec(x);
    if (cap) return B.INFO[cap[1]] ? { t: 'c', v: x } : null;
    const n = norm(x), sl = Object.keys(C.paginas).find(k => norm(C.paginas[k].titulo) === n) || C.alias[n];
    return sl && C.paginas[sl] && C.paginas[sl].publicado !== false ? { t: 'p', v: sl } : null;
  }

  function catalogo() {
    const B = window.BS_BIBLIA, pub = s => C.paginas[s] && C.paginas[s].publicado !== false;
    const capsDe = cods => cods.flatMap(c => Array.from({ length: B.INFO[c].k }, (_, i) => ({ t: 'c', v: c + '.' + (i + 1) })));
    const cods = B.LIVROS.map(l => l[0]);
    const cam = C.trilhas.filter(t => !(t.ordem >= COMPLEMENTAR));
    const sal = capsDe(['PSA']), prov = capsDe(['PRO']), sp = [];
    for (let i = 0, j = 0; i < sal.length || j < prov.length;) { for (let k = 0; k < 5 && i < sal.length; k++) sp.push(sal[i++]); if (j < prov.length) sp.push(prov[j++]); }
    const lista = [];
    planosIgreja.forEach(p => lista.push({ id: 'igreja:' + p.id, grupo: 'igreja', titulo: p.titulo, desc: p.descricao,
      itens: (p.itens || []).filter(it => it.t === 'c' ? B.INFO[String(it.v).split('.')[0]] : pub(it.v)), ritmos: [p.dias] }));
    JORNADAS.forEach(([id, titulo, desc, its, ritmos]) => { const itens = its.map(itemJornada).filter((x, i, a) => x && a.findIndex(y => y && y.v === x.v) === i);
      if (itens.length >= 3) lista.push({ id: 'jor:' + id, grupo: 'jornada', titulo, desc, itens, ritmos: ritmos || [7, 14] }); });
    lista.push({ id: 'auto:estudos', grupo: 'estudo', titulo: 'A Bíblia em ordem (estudos)', desc: 'Todas as páginas do caminho, da Criação à Igreja, na ordem da história.',
      itens: cam.flatMap(t => t.paginas).filter(pub).map(v => ({ t: 'p', v })), ritmos: [90, 180, 365] });
    C.trilhas.forEach(t => { const its = t.paginas.filter(pub).map(v => ({ t: 'p', v }));
      if (its.length) lista.push({ id: 'auto:t:' + t.id, grupo: 'trilha', titulo: t.titulo, desc: t.descricao, itens: its, ritmos: [14, 28, 56] }); });
    lista.push({ id: 'auto:biblia', grupo: 'leitura', titulo: 'Ler a Bíblia inteira', desc: 'Os 1.189 capítulos, de Gênesis a Apocalipse, na ordem dos livros.', itens: capsDe(cods), ritmos: [90, 180, 365] });
    lista.push({ id: 'auto:nt', grupo: 'leitura', titulo: 'Novo Testamento', desc: 'Os 260 capítulos, de Mateus a Apocalipse.', itens: capsDe(cods.slice(39)), ritmos: [30, 90, 180] });
    // Ordem cronológica e Paulo: faixas "COD" (livro todo) ou "COD:a-b" (capítulos a até b).
    const faixas = str => str.split(' ').flatMap(f => { const [c, r] = f.split(':'); if (!B.INFO[c]) return [];
      const [a, b] = r ? r.split('-').map(Number) : [1, B.INFO[c].k]; return Array.from({ length: (b || a) - a + 1 }, (_, i) => ({ t: 'c', v: c + '.' + (a + i) })); });
    lista.push({ id: 'auto:crono', grupo: 'leitura', titulo: 'A Bíblia em ordem cronológica', desc: 'Os 1.189 capítulos na ordem em que os fatos aconteceram: Jó junto dos patriarcas, Crônicas junto de Reis, os profetas no tempo dos reis, e as cartas de Paulo dentro de Atos. ⚖️ A posição de alguns livros segue as datas mais aceitas pelos estudiosos (fora da Bíblia) e há quem os coloque em outro ponto.',
      itens: faixas('GEN:1-11 JOB GEN:12-50 EXO LEV NUM DEU PSA:90-90 JOS JDG RUT 1SA 2SA 1CH PSA:1-89 PSA:91-150 1KI:1-11 2CH:1-9 PRO ECC SNG 1KI:12-22 2KI:1-17 2CH:10-28 JON AMO HOS JOL ISA:1-39 MIC 2KI:18-25 2CH:29-36 ISA:40-66 NAM ZEP HAB JER LAM OBA EZK DAN EZR:1-6 HAG ZEC EST EZR:7-10 NEH MAL MRK MAT LUK JHN ACT:1-14 JAS GAL ACT:15-17 1TH 2TH ACT:18-19 1CO 2CO ACT:20-20 ROM ACT:21-28 EPH PHP COL PHM 1TI TIT 1PE 2TI 2PE HEB JUD 1JN 2JN 3JN REV'), ritmos: [180, 365] });
    lista.push({ id: 'auto:paulo', grupo: 'leitura', titulo: 'Paulo e as cartas em ordem', desc: 'A vida de Paulo em Atos, com cada carta lida no momento em que foi escrita. ⚖️ A data de Gálatas e a ordem das últimas cartas têm mais de uma opinião entre os estudiosos (fora da Bíblia).',
      itens: [...(itemJornada('Paulo') ? [itemJornada('Paulo')] : []), ...faixas('ACT:7-9 ACT:11-14 GAL ACT:15-17 1TH 2TH ACT:18-19 1CO 2CO ACT:20-20 ROM ACT:21-28 EPH PHP COL PHM 1TI TIT 2TI')], ritmos: [30, 60, 90] });
    lista.push({ id: 'auto:sp', grupo: 'leitura', titulo: 'Salmos e Provérbios', desc: 'Cinco salmos e um provérbio, alternados, para orar e viver com sabedoria.', itens: sp, ritmos: [31, 181] });
    return lista;
  }
  function estadoPlano() {
    if (!meuPlano) return null;
    const pl = catalogo().find(x => x.id === meuPlano.plano);
    if (!pl || !pl.itens.length) return null;
    const n = pl.itens.length, D = meuPlano.dias;
    const dia = Math.min(Math.max(diasEntre(meuPlano.inicio, hojeISO()) + 1, 1), D);
    const esperado = Math.ceil(dia * n / D), porDia = Math.max(1, Math.ceil(n / D));
    const feitos = pl.itens.filter(feitoItem).length;
    const pend = pl.itens.map((it, i) => ({ ...it, i })).filter(it => !feitoItem(it));
    const atrasados = pend.filter(it => it.i < Math.ceil((dia - 1) * n / D)).length;
    const hoje = pend.filter(it => it.i < esperado).slice(0, porDia);
    return { pl, n, D, dia, esperado, porDia, feitos, pend, atrasados, hoje: hoje.length ? hoje : pend.slice(0, porDia), fim: somaDias(meuPlano.inicio, D - 1) };
  }
  const nomeItem = it => it.t === 'p' ? (C.paginas[it.v] ? C.paginas[it.v].titulo : it.v) : BS_BIBLIA.nomeCap(it.v);
  const linhaItem = it => {
    const f = feitoItem(it);
    return it.t === 'p'
      ? `<a class="passo2${f ? ' feito' : ''}" href="#p-${it.v}"><span class="l"><span class="n">${f ? IC.ok : '•'}</span><span class="t"><small>Estudo</small><b>${esc(nomeItem(it))}</b></span>${IC.seta}</span></a>`
      : `<button type="button" class="passo2${f ? ' feito' : ''}" data-cap="${it.v}" style="width:100%;text-align:left;cursor:pointer;font:inherit"><span class="l"><span class="n">${f ? IC.ok : '•'}</span><span class="t"><small>Leitura bíblica</small><b>${esc(nomeItem(it))}</b></span>${IC.seta}</span></button>`;
  };
  const ligarCaps = el => el.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => { const [c, n] = b.dataset.cap.split('.'); BS_BIBLIA.abrir(c, +n, 0, 0); });

  function escolherPlano(id, dias) {
    const inicio = hojeISO(), em = new Date().toISOString();
    meuPlano = { plano: id, dias, inicio }; LS.set('bs-meu-plano', meuPlano);
    sb.from('planos_usuario').upsert({ user_id: uid, igreja_id: membro.igreja_id, plano: id, dias, inicio, atualizado_em: em })
      .then(r => { if (r.error) enfileirar({ k: 'plano', plano: id, dias, inicio, em }); }, () => enfileirar({ k: 'plano', plano: id, dias, inicio, em }));
  }
  function pararPlano() {
    meuPlano = null; LS.set('bs-meu-plano', null);
    sb.from('planos_usuario').delete().eq('user_id', uid).then(r => { if (r.error) enfileirar({ k: 'plano', parar: true }); }, () => enfileirar({ k: 'plano', parar: true }));
  }

  function planos() {
    const st = estadoPlano(), cat = catalogo();
    const grupo = (g, tit, sub) => { const its = cat.filter(x => x.grupo === g); if (!its.length) return '';
      return `<div class="secao-t"><h2>${tit}</h2></div>${sub ? `<p class="mut" style="margin:-4px 0 12px">${sub}</p>` : ''}<div class="caminho">${its.map(x => `
        <div class="passo2"><span class="t"><b>${esc(x.titulo)}</b><small style="margin-top:2px">${esc(x.desc || '')} · ${x.itens.length} ${x.grupo === 'leitura' ? 'capítulos' : 'leituras'}</small>${x.grupo === 'jornada' ? `<details class="jor-lista"><summary>📖 Ver o que vamos ler</summary><ol>${x.itens.map(it => `<li>${esc(nomeItem(it))}</li>`).join('')}</ol></details>` : ''}</span>
          <span class="linha-acoes">${x.ritmos.map(d => `<button class="btn peq${meuPlano && meuPlano.plano === x.id && meuPlano.dias === d ? ' pri' : ''}" data-plano="${esc(x.id)}" data-dias="${d}">${ritmoTxt(d)} · ${Math.max(1, Math.ceil(x.itens.length / d))}/dia</button>`).join('')}</span></div>`).join('')}</div>`; };
    app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Planos de leitura</span><span style="width:44px"></span></div>
      ${st ? `<section class="semanal">
        <div class="topo2"><div><p class="rot">SEU PLANO</p><p class="num">${esc(st.pl.titulo)}</p></div></div>
        <div class="barra ouro" style="background:#2C3B52"><i style="width:${pct(st.feitos, st.n)}%"></i></div>
        <p class="dica">Dia ${st.dia} de ${st.D} · ${st.feitos} de ${st.n} concluídas · término previsto em ${dataBR(st.fim)}</p>
      </section>
      ${st.atrasados > st.porDia ? `<div class="card" style="margin-bottom:14px;border-color:#F3DFA6;background:#FFF8EA"><b>Você tem ${st.atrasados} leituras atrasadas.</b> Tudo bem! Continue de onde parou, ou recomece o plano a partir de hoje sem perder o que já leu.
        <div class="linha-acoes" style="margin-top:10px"><button class="btn peq" id="plRecomecar">Recomeçar a partir de hoje</button></div></div>` : ''}
      <div class="secao-t"><h2>${st.pend.length ? 'Para hoje' : 'Plano concluído! 🎉'}</h2></div>
      <div class="caminho" id="plHoje">${st.hoje.map(linhaItem).join('')}</div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn peq" id="plParar">Parar este plano</button></div>`
      : `<section class="semanal"><p class="rot">PLANOS DE LEITURA</p><p class="num">Escolha um plano e o seu ritmo</p><p class="dica">O app divide a leitura pelos dias e mostra o que ler a cada dia. Se atrasar, é só continuar.</p></section>`}
      ${grupo('igreja', 'Planos da sua igreja', '')}
      ${grupo('jornada', 'Jornadas por tema', 'Estudos e capítulos escolhidos sobre um assunto, no seu ritmo.')}
      ${grupo('estudo', 'A Bíblia em ordem', 'Os estudos do app, na ordem da história.')}
      ${grupo('leitura', 'Leitura da Bíblia', 'O texto bíblico, capítulo por capítulo. Marque cada capítulo como lido no leitor.')}
      ${grupo('trilha', 'Uma trilha por vez', '')}`;
    ligarCaps(app);
    app.querySelectorAll('[data-plano]').forEach(b => b.onclick = () => {
      if (meuPlano && !confirm('Trocar de plano? O que você já leu continua marcado.')) return;
      escolherPlano(b.dataset.plano, +b.dataset.dias); planos(); window.scrollTo(0, 0);
    });
    if ($('plParar')) $('plParar').onclick = () => { if (confirm('Parar este plano? O que você já leu continua marcado.')) { pararPlano(); planos(); } };
    if ($('plRecomecar')) $('plRecomecar').onclick = () => {
      const inicio = somaDias(hojeISO(), -Math.floor(st.feitos * st.D / st.n)), em = new Date().toISOString();
      meuPlano = { ...meuPlano, inicio }; LS.set('bs-meu-plano', meuPlano);
      sb.from('planos_usuario').upsert({ user_id: uid, igreja_id: membro.igreja_id, plano: meuPlano.plano, dias: meuPlano.dias, inicio, atualizado_em: em })
        .then(r => { if (r.error) enfileirar({ k: 'plano', ...meuPlano, em }); }, () => enfileirar({ k: 'plano', ...meuPlano, em }));
      planos();
    };
  }

  // ---------------- Bíblia: livros e capítulos ----------------
  let livroAberto = null;
  const LARGO = () => matchMedia('(min-width:1100px)').matches;
  function livroInfo(c) {
    const L = window.BS_LIVROS && BS_LIVROS[c]; if (!L) return '';
    const lk = t => BS_BIBLIA.linkar(esc(t)), sl = L.estudo && C.alias[norm(L.estudo)], nome = BS_BIBLIA.INFO[c].n;
    const comece = L.comece.split(';').map((x, i) => { x = x.trim(); return i && /^\d/.test(x) ? BS_BIBLIA.linkar(esc(nome + ' ' + x)).replace('>' + esc(nome) + ' ', '>') : lk(x); }).join('; ');
    return `<div class="livro-info"><p class="li-r">${esc(L.resumo)}</p><dl>
      <dt>Quem escreveu</dt><dd>${lk(L.autor)}</dd>${L.epoca ? `<dt>Quando</dt><dd>${lk(L.epoca)}</dd>` : ''}
      <dt>Versículo-chave</dt><dd>${lk(L.chave)}</dd><dt>Por onde começar</dt><dd>${comece}</dd></dl>
      ${sl ? `<a class="btn peq" href="#p-${sl}">📖 Estudo: ${esc(C.paginas[sl].titulo)}</a>` : ''}</div>`;
  }
  let refrescarBiblia = null, capAtual = null, buscaBib = '', resBusca = null, vezBusca = 0;
  const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function bibliaTela() {
    const B = window.BS_BIBLIA; if (!B) { app.innerHTML = '<p>Leitor indisponível.</p>'; return; }
    let ult = null; try { ult = localStorage.getItem('bs-cap'); } catch (e) {}
    const largo = LARGO(), LG = window.BS_LIVROS;
    const blocoLivros = livros => `<div class="livros">${livros.map(([c, n, k]) => {
      const lid = Array.from({ length: k }, (_, i) => c + '.' + (i + 1)).filter(x => capsLidos.has(x)).length;
      return `<button type="button" class="livro${livroAberto === c ? ' aberto' : ''}${lid === k ? ' completo' : ''}" data-livro="${c}" data-nome="${esc(semAcento(n))}"><b>${esc(n)}</b><small>${lid ? lid + '/' : ''}${k} cap.</small></button>
        ${livroAberto === c ? livroInfo(c) + `<div class="caps">${Array.from({ length: k }, (_, i) => { const ch = c + '.' + (i + 1); return `<button type="button" class="${capsLidos.has(ch) ? 'lido' : ''}${largo && ch === capAtual ? ' atual' : ''}" data-cap="${ch}" aria-label="${esc(n)} ${i + 1}">${i + 1}</button>`; }).join('')}</div>` : ''}`;
    }).join('')}</div>`;
    const bloco = (tit, livros) => `<div class="bloco-test"><div class="secao-t"><h2>${tit}</h2></div>${LG ? [...new Set(livros.map(([c]) => LG[c] && LG[c].g))].map(g => `<div class="grupo"><p class="grupo-livros">${esc(LG.G[g] || '')}</p>${blocoLivros(livros.filter(([c]) => LG[c] && LG[c].g === g))}</div>`).join('') : blocoLivros(livros)}</div>`;
    const continuar = ult ? `<a class="continuar" style="border:1px solid var(--lin);margin:0 0 8px" href="#biblia" id="contLer"><span><small>Continuar lendo</small><b>${esc(B.nomeCap(ult))}</b></span>${IC.seta}</a>` : '';
    const topoLista = `<div class="busca bib-busca"><input id="qBib" type="search" placeholder="Buscar livro, referência (João 3:16) ou palavra" autocomplete="off" value="${esc(buscaBib)}"></div><div id="bibRes"></div>
      <div class="links-bib"><a class="link-livros" href="#favoritos">⭐ Meus favoritos</a></div>`;
    if (!largo) {
      B.painel = null;
      app.innerHTML = `<div class="pg-topo"><a class="voltar" href="#inicio" aria-label="Voltar">${IC.volta}</a><span class="onde">Bíblia · Bíblia Livre</span><span style="width:44px"></span></div>${topoLista}${continuar}<div id="bibLivros"></div>`;
    } else {
      app.innerHTML = `<h1 class="tit-tela">Bíblia</h1><div class="bib-g"><div class="bib-lista" id="bibLista">${topoLista}<div id="bibLivros"></div></div><div class="bib-leitor" id="bibLeitor"></div></div>`;
      B.painel = $('bibLeitor');
      if (capAtual) { const [c, n] = capAtual.split('.'); B.abrir(c, +n, 0, 0); }
      else $('bibLeitor').innerHTML = `<div class="card bib-vazio"><h2>Escolha um livro</h2><p class="mut">Toque num livro à esquerda e depois no capítulo. Você também pode buscar um livro, uma referência (ex.: João 3:16) ou uma palavra.</p>${continuar}</div>`;
    }
    const desenharLista = () => {
      const el = $('bibLivros'); if (!el) return;
      el.innerHTML = bloco('Antigo Testamento', B.LIVROS.slice(0, 39)) + bloco('Novo Testamento', B.LIVROS.slice(39));
      el.querySelectorAll('[data-livro]').forEach(b => b.onclick = () => { livroAberto = livroAberto === b.dataset.livro ? null : b.dataset.livro; desenharLista(); });
      ligarCaps(el); filtrar();
    };
    // filtra os livros pelo nome e mostra atalhos de referência / busca por palavra
    const filtrar = () => {
      const q = semAcento(buscaBib).trim(), el = $('bibLivros'), res = $('bibRes'); if (!el || !res) return;
      const ref = q ? (B.linkar(esc(expandirAbrev(buscaBib))).match(/data-r="([^"]+)"/) || [])[1] : null;
      const soNome = q && !ref;
      el.querySelectorAll('.livro').forEach(b => { b.hidden = soNome && !b.dataset.nome.includes(q); });
      el.querySelectorAll('.grupo').forEach(g => { g.hidden = soNome && !g.querySelector('.livro:not([hidden])'); });
      el.querySelectorAll('.bloco-test').forEach(g => { g.hidden = soNome && !g.querySelector('.livro:not([hidden])'); });
      const nada = soNome && !el.querySelector('.livro:not([hidden])');
      let h = '';
      if (ref) { const [cod, c, v1, v2] = ref.split('.'); h += `<button type="button" class="res-acao" data-abrir="${ref}">📖 Abrir ${esc(B.nomeCap(cod + '.' + c))}${+v1 ? ':' + v1 + (+v2 && v2 !== v1 ? '-' + v2 : '') : ''}</button>`; }
      if (q.length >= 3 && !ref) h += `<button type="button" class="res-acao" data-palavra="1">🔎 Procurar “${esc(buscaBib.trim())}” em toda a Bíblia</button>`;
      if (nada && q.length < 3) h += '<p class="mut sm">Nenhum livro com esse nome.</p>';
      if (resBusca && resBusca.q === q) h += resBusca.html;
      res.innerHTML = h;
      const ab = res.querySelector('[data-abrir]'); if (ab) ab.onclick = () => { const [cod, c, v1, v2] = ab.dataset.abrir.split('.'); B.abrir(cod, +c, +v1 || 0, +v2 || 0); };
      const pl = res.querySelector('[data-palavra]'); if (pl) pl.onclick = () => buscarPalavra(q);
      res.querySelectorAll('[data-vs]').forEach(a => a.onclick = () => { const [cod, c, v] = a.dataset.vs.split('.'); B.abrir(cod, +c, +v, +v); });
    };
    async function buscarPalavra(q) {
      const minha = ++vezBusca, todos = q.split(/[^a-z0-9]+/).filter(Boolean), longos = todos.filter(w => w.length > 2), termos = longos.length ? longos : todos, achados = [], MAX = 300;
      const testes = termos.map(w => new RegExp('(^|[^a-z0-9])' + w));
      const marca = t => { let x = esc(t); termos.forEach(w => { const re = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').map(ch => ({ a: '[aáàâã]', e: '[eéê]', i: '[ií]', o: '[oóôõ]', u: '[uúü]', c: '[cç]' })[ch] || ch).join('') + ')', 'gi'); x = x.replace(re, '<mark>$1</mark>'); }); return x; };
      for (let i = 0; i < B.LIVROS.length && achados.length < MAX; i++) {
        const [cod, nome] = B.LIVROS[i];
        resBusca = { q, html: `<p class="mut sm">Procurando… ${esc(nome)} (${i + 1} de 66)</p>` }; if (minha === vezBusca) filtrar();
        let L; try { L = await B.carregar(cod); } catch (e) { resBusca = { q, html: '<p class="mut sm">Sem internet: a busca por palavra só funciona nos livros já abertos antes.</p>' }; continue; }
        if (minha !== vezBusca) return;
        L.c.forEach((vs, ci) => vs.forEach((t, vi) => { if (achados.length >= MAX || !t) return; const tl = semAcento(t.replace(/[{}]/g, '')); if (testes.every(re => re.test(tl))) achados.push([cod, ci + 1, vi + 1, t.replace(/[{}]/g, '')]); }));
      }
      if (minha !== vezBusca) return;
      resBusca = { q, html: `<p class="res-tot">${achados.length >= MAX ? 'Mais de ' + MAX + ' versículos. Use mais palavras para refinar.' : achados.length + (achados.length === 1 ? ' versículo encontrado' : ' versículos encontrados')}</p>
        <div class="res-lista">${achados.map(([cod, c, v, t]) => `<button type="button" class="res-vs" data-vs="${cod}.${c}.${v}"><b>${esc(B.INFO[cod].n)} ${c}:${v}</b><span>${marca(t)}</span></button>`).join('')}</div>` };
      filtrar();
    }
    $('qBib').oninput = e => { buscaBib = e.target.value; filtrar(); };
    if ($('contLer')) $('contLer').onclick = e => { e.preventDefault(); const [c, n] = ult.split('.'); B.abrir(c, +n, 0, 0); };
    refrescarBiblia = desenharLista;
    desenharLista();
    if (largo) { const a = $('bibLista').querySelector('.livro.aberto'); if (a) $('bibLista').scrollTop = a.offsetTop - 70; }
  }
  document.addEventListener('bs-abriu', e => { if (refrescarBiblia && location.hash === '#biblia') { livroAberto = e.detail.cod; capAtual = e.detail.cod + '.' + e.detail.c; refrescarBiblia(); } });

  let abaFav = 'versos', corFav = '';
  async function favoritosTela() {
    const B = window.BS_BIBLIA;
    const ordemLivro = cod => (B.INFO[cod] || { i: 99 }).i;
    const chaveOrd = r => { const [cod, c, v] = r.split('.'); return ordemLivro(cod) * 1e6 + (+c) * 1e3 + (+v); };
    const ETQ = B.ETIQ || {}, ordemEtq = Object.keys(ETQ);
    const versos = [...marcas.values()].filter(m => m.ref.startsWith('v:') && (abaFav === 'cores' ? m.cor && (!corFav || m.cor === corFav) : abaFav === 'caderno' ? m.etiqueta : m.favorito)).map(m => m.ref.slice(2));
    const notas = [...notasV.keys()].map(k => k.slice(6));
    const estudos = [...marcas.values()].filter(m => m.ref.startsWith('p:') && m.favorito && C.paginas[m.ref.slice(2)]).map(m => m.ref.slice(2));
    const abas = [['versos', '⭐ Versículos'], ['caderno', '🏷️ Caderno'], ['cores', '🖍️ Marcados'], ['notas', '📝 Notas'], ['estudos', '📖 Estudos']];
    const etqDe = r => (marcas.get('v:' + r) || {}).etiqueta;
    const refs = (abaFav === 'notas' ? notas : versos).sort((a, b) => abaFav === 'caderno' ? (ordemEtq.indexOf(etqDe(a)) - ordemEtq.indexOf(etqDe(b))) || (chaveOrd(a) - chaveOrd(b)) : chaveOrd(a) - chaveOrd(b));
    let etqAtual = null;
    const cab = r => { if (abaFav !== 'caderno' || etqDe(r) === etqAtual) return ''; etqAtual = etqDe(r); return `<h2 class="cad-tit">${esc(ETQ[etqAtual] || '')}</h2>`; };
    app.innerHTML = `<h1 class="tit-tela">Meus favoritos</h1>
      <p class="mut" style="margin-top:-8px">Só você vê seus favoritos, marcações e notas. Na Bíblia, toque num versículo para marcar.</p>
      <div class="abas">${abas.map(([k, t]) => `<button type="button" class="aba${abaFav === k ? ' on' : ''}" data-aba="${k}">${t}</button>`).join('')}</div>
      ${abaFav === 'cores' ? `<div class="abas cores-filtro">${['', 'amarelo', 'verde', 'azul', 'rosa'].map(k => `<button type="button" class="aba${corFav === k ? ' on' : ''}" data-corf="${k}">${k ? `<i class="bola c-${k}"></i>${k}` : 'Todas'}</button>`).join('')}</div>` : ''}
      <div class="busca"><input id="qFav" type="search" placeholder="Buscar nos favoritos e nas notas" autocomplete="off"></div>
      <div id="favLista" class="fav-lista">${abaFav === 'estudos'
        ? (estudos.length ? estudos.map(sl => `<a class="item" href="#p-${sl}"><span class="dot">★</span><span>${esc(C.paginas[sl].titulo)}</span></a>`).join('') : '<p class="mut">Nenhum estudo favorito. Toque em ☆ Favoritar no topo de um estudo.</p>')
        : (refs.length ? refs.map(r => cab(r) + `<div class="fav-v" data-r="${r}"><p class="mut">Carregando…</p></div>`).join('') : `<p class="mut">${abaFav === 'notas' ? 'Nenhuma nota ainda.' : abaFav === 'caderno' ? 'Seu caderno de descobertas está vazio. Na Bíblia, toque num versículo e escolha uma etiqueta: Promessa, Caráter de Deus, Para praticar ou Dúvida.' : 'Nada por aqui ainda.'} Abra a Bíblia, toque num versículo e use a barra que aparece.</p>`)}</div>`;
    app.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { abaFav = b.dataset.aba; favoritosTela(); });
    app.querySelectorAll('[data-corf]').forEach(b => b.onclick = () => { corFav = b.dataset.corf; favoritosTela(); });
    const fil = () => $('qFav') && filtroLista($('qFav'), $('favLista'), '.fav-v, .item');
    $('qFav').oninput = fil;
    for (const el of app.querySelectorAll('.fav-v')) {
      const [cod, c, v] = el.dataset.r.split('.'), m = marcas.get('v:' + el.dataset.r) || {}, nota = notasV.get('verso:' + el.dataset.r);
      let t = ''; try { t = (await B.versos(cod, +c))[+v - 1] || ''; } catch (e) { t = ''; }
      if (!document.body.contains(el)) return;
      el.className = 'fav-v' + (m.cor ? ' m-' + m.cor : '');
      el.innerHTML = `<a class="ref" role="button" tabindex="0" data-r="${cod}.${c}.${v}.${v}">${esc(B.nomeCap(cod + '.' + c))}:${v}</a>${m.favorito ? ' <span class="estrela">★</span>' : ''}
        <p class="fav-t">${t ? esc(t.replace(/[{}]/g, '')) : '<span class="mut">Abra para ler (sem internet agora).</span>'}</p>${nota ? `<p class="fav-n">📝 ${esc(nota)}</p>` : ''}`;
    }
    fil();
  }

  function conta() {
    app.innerHTML = `<p><a href="#inicio">← Início</a></p><h1>Minha conta</h1>
      <div class="card"><p><b>${esc(membro.nome)}</b></p>
        <label style="display:flex;gap:10px;align-items:center;font-weight:400"><input type="checkbox" id="cLembrar" ${lembrar() ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--az)"> Manter-me conectado neste aparelho</label>
        <p class="mut">Desmarque se este aparelho for usado por outras pessoas: o acesso termina ao fechar o navegador.</p>
        <p style="margin:14px 0 4px"><b>Tamanho da letra</b></p><div class="linha-acoes"><button class="btn" id="cfMenos">A− Diminuir</button><button class="btn" id="cfMais">A+ Aumentar</button></div>
        <p style="margin:14px 0 4px"><b>Aparência</b></p><div class="linha-acoes" id="cfTema">${[['claro', '☀️ Claro'], ['creme', '📜 Creme'], ['escuro', '🌙 Escuro']].map(([k, t]) => `<button class="btn${(document.documentElement.dataset.tema || 'claro') === k ? ' pri' : ''}" data-tema="${k}">${t}</button>`).join('')}</div></div>
      <div class="card" style="margin-top:14px"><h2 style="margin-top:0">Trocar senha</h2>
        <form id="fSenha"><label for="s1">Nova senha (mínimo 6 caracteres)</label><input id="s1" type="password" minlength="6" autocomplete="new-password" required>
        <label for="s2">Repita a nova senha</label><input id="s2" type="password" minlength="6" autocomplete="new-password" required>
        <p class="erro" id="sErro"></p><p class="okmsg" id="sOk"></p><button class="btn pri">Salvar nova senha</button></form></div>`;
    $('cfMenos').onclick = () => mudarFonte(-1); $('cfMais').onclick = () => mudarFonte(1);
    $('cfTema').querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { BS.mudarTema(b.dataset.tema); $('cfTema').querySelectorAll('[data-tema]').forEach(x => x.classList.toggle('pri', x === b)); });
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
    const grupos = [['pergunta', '❓ Perguntas'], ['pessoa', '👤 Pessoas'], ['tema', '🧵 Temas'], ['lugar', '📍 Lugares'], ['estudo', '✝️ Estudos sobre Jesus']];
    app.innerHTML = `<p><a href="#inicio">← Início</a></p><h1>Explorar</h1>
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
