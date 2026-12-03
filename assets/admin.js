// Painel do administrador: membros, convites, progresso e mensagens de WhatsApp
(function () {
  const { sb, esc, telefoneLimpo, telefoneFormatado, diasDesde, quando, carregarConteudo } = BS;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  let C, eu, membros = [], modelos = [], filtro = { q: '', tipo: 'todos' }, souSuper = false, souAdmin = false, perms = new Set(), aba = 'membros';
  const BASE = location.href.replace(/admin\.html.*$/, '').replace(/[#?].*$/, '');
  const linkConvite = tok => BASE + 'index.html?convite=' + tok;
  const zap = (tel, txt) => 'https://wa.me/' + tel + '?text=' + encodeURIComponent(txt);

  $('btSair').onclick = async () => { await sb.auth.signOut(); location.href = 'index.html'; };

  // Módulos que o admin pode liberar para cada líder (mesma lista do banco: 12_igreja.sql)
  const MODULOS = [
    ['membros', 'Membros', 'Ver a lista e o progresso, cadastrar membros, gerar link de convite e mandar mensagens.', true],
    ['avisos', 'Avisos', 'Publicar avisos para a igreja.'], ['agenda', 'Agenda', 'Cultos e programações.'],
    ['oracao', 'Pedidos de oração', 'Ver e cuidar dos pedidos.'], ['testemunhos', 'Testemunhos', 'Aprovar e publicar testemunhos.'],
    ['celulas', 'Células', 'Células, presença e visitantes.'], ['discipulado', 'Discipulado', 'Acompanhamento 1 a 1 e integração.'],
    ['eventos', 'Eventos', 'Criar e organizar retiros, encontros e conferências.'], ['eventos_caixa', 'Caixa dos eventos', 'Pagamentos, parcelas e despesas.'],
    ['eventos_saude', 'Saúde nos eventos', 'Ver fichas médicas e alergias dos inscritos.'], ['checkin', 'Check-in', 'Recepção dos eventos.'],
    ['departamentos', 'Departamentos', 'Cronogramas e escalas.'], ['financeiro', 'Financeiro', 'Entradas e saídas da igreja.'], ['relatorios', 'Relatórios', 'Números e acompanhamento.']
  ];
  const nomeModulo = k => (MODULOS.find(m => m[0] === k) || [k, k])[1];

  // ---------- modal ----------
  function abrirModal(html) { $('modalCorpo').innerHTML = html; $('modal').classList.remove('oculto'); }
  function fecharModal() { $('modal').classList.add('oculto'); }
  $('modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.dataset.fechar !== undefined) fecharModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal(); });

  // ---------- planos da igreja (criados pelo pastor/admin) ----------
  let planosAdm = [], plEdit = null;
  const nomeIt = it => it.t === 'p' ? (C.paginas[it.v] ? '📄 ' + C.paginas[it.v].titulo : '⚠️ página removida') : '📖 ' + BS_BIBLIA.nomeCap(it.v);
  async function telaPlanos() {
    const box = $('planosAdm');
    const { data, error } = await sb.from('planos').select('*').order('criado_em');
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar os planos: ${esc(error.message)}. Rode o arquivo supabase/05_planos.sql no Supabase.</p>`; return; }
    planosAdm = data || [];
    if (plEdit) return formPlano(box);
    box.innerHTML = `<h1>Planos da igreja</h1>
      <p class="mut">Crie planos com os estudos do app e capítulos da Bíblia. O app divide a leitura pelos dias. Os planos publicados aparecem para todos os membros em "Planos". Os planos automáticos (Bíblia em ordem, Bíblia inteira, Novo Testamento…) já aparecem sozinhos.</p>
      <p><button class="btn pri" id="plNovo">+ Novo plano</button></p>
      <div class="lista">${planosAdm.map(p => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(p.titulo)}</b><br><span class="mut">${(p.itens || []).length} leituras · ${p.dias} dias</span></span>
        <span class="pill ${p.publicado ? 'ok' : 'pend'}">${p.publicado ? 'publicado' : 'rascunho'}</span>
        <button class="btn peq" data-ed="${p.id}">Editar</button></div>`).join('') || '<p class="mut">Nenhum plano criado ainda.</p>'}</div>`;
    $('plNovo').onclick = () => { plEdit = { titulo: '', descricao: '', dias: 30, itens: [], publicado: false }; formPlano(box); };
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { plEdit = JSON.parse(JSON.stringify(planosAdm.find(p => p.id === b.dataset.ed))); formPlano(box); });
  }
  function formPlano(box) {
    const P = plEdit;
    const opcoes = (C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(s => `<option value="${esc(s)}">${esc(C.paginas[s].titulo)}</option>`).join('')}</optgroup>`).join('');
    box.innerHTML = `<p><button class="btn peq" id="plVoltar">← Planos</button></p>
      <div class="card"><h2 style="margin-top:0">${P.id ? 'Editar plano' : 'Novo plano'}</h2>
        <label for="plT">Título</label><input id="plT" maxlength="120" value="${esc(P.titulo)}" placeholder="Ex.: 21 dias de oração">
        <label for="plD">Descrição</label><textarea id="plD" maxlength="1000" style="min-height:70px">${esc(P.descricao)}</textarea>
        <label for="plDias">Duração (dias)</label><input id="plDias" type="number" min="1" max="730" value="${P.dias}" style="max-width:160px">
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="plPub" ${P.publicado ? 'checked' : ''} style="width:22px;height:22px"> Publicado (os membros veem)</label>
      </div>
      <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Leituras (${P.itens.length})</h3>
        <label for="plPag">Adicionar um estudo do app</label>
        <div class="linha-acoes"><select id="plPag" style="flex:1">${opcoes}</select><button class="btn" id="plAddPag">Adicionar</button></div>
        <label for="plRef">Adicionar capítulos da Bíblia</label>
        <div class="linha-acoes"><input id="plRef" placeholder="Ex.: João 3; Salmos 1-10; Rute" style="flex:1"><button class="btn" id="plAddRef">Adicionar</button></div>
        <div class="estado" id="plRefEst"></div>
        <div class="lista" style="margin-top:10px">${P.itens.map((it, i) => `<div class="item" style="cursor:default"><span class="dot">${i + 1}</span><span style="flex:1">${esc(nomeIt(it))}</span>
          <button class="btn peq" data-up="${i}" aria-label="Subir">↑</button><button class="btn peq" data-dn="${i}" aria-label="Descer">↓</button><button class="btn peq" data-rm="${i}" aria-label="Remover">✕</button></div>`).join('')}</div>
        ${P.itens.length ? `<p class="mut">≈ ${Math.max(1, Math.ceil(P.itens.length / (P.dias || 1)))} leitura(s) por dia.</p>` : ''}
      </div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri" id="plSalvar">Salvar</button>${P.id ? '<button class="btn" id="plExcluir">Excluir plano</button>' : ''}</div>`;
    const ler = () => { P.titulo = $('plT').value.trim(); P.descricao = $('plD').value.trim(); P.dias = Math.min(730, Math.max(1, +$('plDias').value || 30)); P.publicado = $('plPub').checked; };
    const redesenhar = () => { ler(); formPlano(box); };
    $('plVoltar').onclick = () => { plEdit = null; telaPlanos(); };
    $('plAddPag').onclick = () => { P.itens.push({ t: 'p', v: $('plPag').value }); redesenhar(); };
    $('plAddRef').onclick = () => {
      const r = BS_BIBLIA.capitulos($('plRef').value);
      const msg = r.erros.length ? 'Não entendi: ' + r.erros.join('; ') + '. Use o nome completo do livro, como "1 Coríntios 13".' : '';
      if (!r.caps.length) { $('plRefEst').textContent = msg; return; }
      r.caps.forEach(v => P.itens.push({ t: 'c', v })); redesenhar(); if (msg) $('plRefEst').textContent = msg;
    };
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { P.itens.splice(+b.dataset.rm, 1); redesenhar(); });
    box.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) [P.itens[i - 1], P.itens[i]] = [P.itens[i], P.itens[i - 1]]; redesenhar(); });
    box.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; if (i < P.itens.length - 1) [P.itens[i + 1], P.itens[i]] = [P.itens[i], P.itens[i + 1]]; redesenhar(); });
    $('plSalvar').onclick = async () => {
      ler();
      if (P.titulo.length < 2) return alert('Dê um título ao plano.');
      if (!P.itens.length) return alert('Adicione pelo menos uma leitura.');
      const rec = { igreja_id: eu.igreja_id, titulo: P.titulo, descricao: P.descricao, dias: P.dias, itens: P.itens, publicado: P.publicado, atualizado_em: new Date().toISOString() };
      const { error } = P.id ? await sb.from('planos').update(rec).eq('id', P.id) : await sb.from('planos').insert(rec);
      if (error) return alert('Não foi possível salvar: ' + error.message);
      plEdit = null; alertaRapido('Plano salvo ✓'); telaPlanos();
    };
    if ($('plExcluir')) $('plExcluir').onclick = async () => {
      if (!confirm('Excluir este plano? Quem estiver seguindo deixará de vê-lo.')) return;
      const { error } = await sb.from('planos').delete().eq('id', P.id);
      if (error) return alert('Não foi possível excluir: ' + error.message);
      plEdit = null; telaPlanos();
    };
  }

  // ---------- planos do app (só o dono da plataforma): ocultar, editar, incluir estudos, criar ----------
  let appEdit = null;
  const GRUPO_APP = [['app', 'Criados por você (aparecem como "Planos recomendados")'], ['jornada', 'Jornadas por tema'], ['estudo', 'A Bíblia em ordem'], ['leitura', 'Leitura da Bíblia'], ['trilha', 'Uma trilha por vez']];
  const ritmoTxtA = d => d === 7 ? '1 semana' : d % 7 === 0 ? (d / 7) + ' semanas' : d + ' dias';
  async function salvarCfgApp(cfg) {
    const { error } = await sb.from('conteudo_config').upsert({ chave: 'planos_app', valor: JSON.stringify(cfg) });
    if (error) { alert('Não foi possível salvar: ' + error.message); return false; }
    try { C = await carregarConteudo(true); } catch (e) { C.planosApp = JSON.stringify(cfg); }
    return true;
  }
  function telaPlanosApp() {
    const box = $('planosApp'); if (appEdit) return formPlanoApp(box);
    const lista = BS_PLANOS.catalogo(C), cfg = BS_PLANOS.config(C);
    box.innerHTML = `<h1>Planos do app</h1><p class="mut">Valem para todas as igrejas. Oculte o que não quer mostrar, edite título, ritmos e leituras, ou crie planos novos. Os planos de cada igreja continuam na aba "Planos".</p>
      <p><button class="btn pri" id="paNovo">+ Novo plano do app</button></p>
      ${GRUPO_APP.map(([g, rot]) => { const its = lista.filter(x => x.grupo === g); return its.length ? `<h3>${esc(rot)}</h3><div class="lista">${its.map(x => `<div class="item" style="cursor:default${x.oculto ? ';opacity:.55' : ''}"><span style="flex:1"><b>${esc(x.titulo)}</b><br><span class="mut">${x.itens.length} leituras · ${x.ritmos.map(ritmoTxtA).join(', ')}</span></span>
        ${x.oculto ? '<span class="pill pend">oculto</span>' : ''}${x.editado ? '<span class="pill">editado</span>' : ''}
        <button class="btn peq" data-oc="${esc(x.id)}">${x.oculto ? 'Mostrar' : 'Ocultar'}</button><button class="btn peq" data-ped="${esc(x.id)}">Editar</button></div>`).join('')}</div>` : ''; }).join('')}`;
    $('paNovo').onclick = () => { appEdit = { id: 'app:' + Date.now().toString(36), titulo: '', desc: '', ritmos: [30], itens: [], novo: true }; formPlanoApp(box); };
    box.querySelectorAll('[data-oc]').forEach(b => b.onclick = async () => {
      const id = b.dataset.oc, o = new Set(cfg.ocultos); o.has(id) ? o.delete(id) : o.add(id);
      if (await salvarCfgApp({ ...cfg, ocultos: [...o] })) { alertaRapido(o.has(id) ? 'Plano oculto ✓' : 'Plano visível ✓'); telaPlanosApp(); }
    });
    box.querySelectorAll('[data-ped]').forEach(b => b.onclick = () => { const x = lista.find(y => y.id === b.dataset.ped); appEdit = JSON.parse(JSON.stringify({ id: x.id, titulo: x.titulo, desc: x.desc, ritmos: x.ritmos, itens: x.itens, novo: !!x.novo, editado: !!x.editado })); formPlanoApp(box); });
  }
  function formPlanoApp(box) {
    const P = appEdit;
    const opcoes = (C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(s => `<option value="${esc(s)}">${esc(C.paginas[s].titulo)}</option>`).join('')}</optgroup>`).join('');
    box.innerHTML = `<p><button class="btn peq" id="paVoltar">← Planos do app</button></p>
      <div class="card"><h2 style="margin-top:0">${P.novo && !P.titulo ? 'Novo plano do app' : 'Editar plano do app'}</h2>
        <label for="paT">Título</label><input id="paT" maxlength="120" value="${esc(P.titulo)}">
        <label for="paD">Descrição</label><textarea id="paD" maxlength="1000" style="min-height:70px">${esc(P.desc || '')}</textarea>
        <label for="paR">Ritmos em dias (até 4, separados por vírgula)</label><input id="paR" value="${esc(P.ritmos.join(', '))}" placeholder="Ex.: 7, 14" style="max-width:240px">
      </div>
      <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Leituras (${P.itens.length})</h3>
        <label for="paQ">Adicionar um estudo do app</label>
        <input id="paQ" placeholder="Digite parte do título para filtrar…" autocomplete="off">
        <div class="linha-acoes" style="margin-top:6px"><select id="paPag" style="flex:1">${opcoes}</select><button class="btn" id="paAddPag">Adicionar</button></div>
        <label for="paRef">Adicionar capítulos da Bíblia</label>
        <div class="linha-acoes"><input id="paRef" placeholder="Ex.: João 3; Salmos 1-10; Rute" style="flex:1"><button class="btn" id="paAddRef">Adicionar</button></div>
        <div class="estado" id="paRefEst"></div>
        <div class="lista" style="margin-top:10px">${P.itens.map((it, i) => `<div class="item" style="cursor:default"><span class="dot">${i + 1}</span><span style="flex:1">${esc(nomeIt(it))}</span>
          <button class="btn peq" data-up="${i}" aria-label="Subir">↑</button><button class="btn peq" data-dn="${i}" aria-label="Descer">↓</button><button class="btn peq" data-rm="${i}" aria-label="Remover">✕</button></div>`).join('')}</div>
      </div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri" id="paSalvar">Salvar</button>
        ${!P.novo && P.editado ? '<button class="btn" id="paPadrao">Voltar ao original</button>' : ''}${P.novo && BS_PLANOS.config(C).novos.some(n => n.id === P.id) ? '<button class="btn" id="paExcluir">Excluir plano</button>' : ''}</div>`;
    const ler = () => { P.titulo = $('paT').value.trim(); P.desc = $('paD').value.trim(); P.ritmos = $('paR').value.split(/[,;\s]+/).map(Number).filter(n => n >= 1 && n <= 730).slice(0, 4); };
    const redesenhar = () => { ler(); formPlanoApp(box); };
    $('paVoltar').onclick = () => { appEdit = null; telaPlanosApp(); };
    $('paQ').oninput = () => { const q = BS.norm($('paQ').value); $('paPag').querySelectorAll('option').forEach(o => { o.hidden = !!q && !BS.norm(o.textContent).includes(q); }); const v = [...$('paPag').options].find(o => !o.hidden); if (v) $('paPag').value = v.value; };
    $('paAddPag').onclick = () => { if (!$('paPag').value) return; P.itens.push({ t: 'p', v: $('paPag').value }); redesenhar(); };
    $('paAddRef').onclick = () => {
      const r = BS_BIBLIA.capitulos($('paRef').value);
      const msg = r.erros.length ? 'Não entendi: ' + r.erros.join('; ') + '. Use o nome completo do livro, como "1 Coríntios 13".' : '';
      if (!r.caps.length) { $('paRefEst').textContent = msg; return; }
      r.caps.forEach(v => P.itens.push({ t: 'c', v })); redesenhar(); if (msg) $('paRefEst').textContent = msg;
    };
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { P.itens.splice(+b.dataset.rm, 1); redesenhar(); });
    box.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) [P.itens[i - 1], P.itens[i]] = [P.itens[i], P.itens[i - 1]]; redesenhar(); });
    box.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; if (i < P.itens.length - 1) [P.itens[i + 1], P.itens[i]] = [P.itens[i], P.itens[i + 1]]; redesenhar(); });
    $('paSalvar').onclick = async () => {
      ler();
      if (P.titulo.length < 2) return alert('Dê um título ao plano.');
      if (!P.itens.length) return alert('Adicione pelo menos uma leitura.');
      if (!P.ritmos.length) return alert('Informe pelo menos um ritmo, em dias.');
      const cfg = BS_PLANOS.config(C);
      if (P.novo) cfg.novos = [...cfg.novos.filter(n => n.id !== P.id), { id: P.id, titulo: P.titulo, desc: P.desc, ritmos: P.ritmos, itens: P.itens }];
      else {
        const orig = BS_PLANOS.catalogo({ ...C, planosApp: JSON.stringify({ ...cfg, edits: {} }) }).find(x => x.id === P.id);
        const mudouItens = !orig || JSON.stringify(orig.itens) !== JSON.stringify(P.itens);
        cfg.edits = { ...cfg.edits, [P.id]: { titulo: P.titulo, desc: P.desc, ritmos: P.ritmos, ...(mudouItens ? { itens: P.itens } : {}) } };
      }
      if (await salvarCfgApp(cfg)) { appEdit = null; alertaRapido('Plano salvo ✓'); telaPlanosApp(); }
    };
    if ($('paPadrao')) $('paPadrao').onclick = async () => {
      if (!confirm('Voltar este plano ao original? Título, ritmos e leituras voltam ao automático.')) return;
      const cfg = BS_PLANOS.config(C); delete cfg.edits[P.id];
      if (await salvarCfgApp(cfg)) { appEdit = null; telaPlanosApp(); }
    };
    if ($('paExcluir')) $('paExcluir').onclick = async () => {
      if (!confirm('Excluir este plano do app? Quem estiver seguindo deixará de vê-lo.')) return;
      const cfg = BS_PLANOS.config(C); cfg.novos = cfg.novos.filter(n => n.id !== P.id); cfg.ocultos = cfg.ocultos.filter(x => x !== P.id);
      if (await salvarCfgApp(cfg)) { appEdit = null; telaPlanosApp(); }
    };
  }

  // ---------- ⛪ Igreja (admin): nome, cidade, logo, cor e história ----------
  let igEdit = null, igLogoBlob = null;
  async function telaIgreja() {
    const box = $('igrejaAdm');
    if (!igEdit) {
      const { data, error } = await sb.from('igrejas').select('*').eq('id', eu.igreja_id).maybeSingle();
      if (error || !data) { box.innerHTML = `<p class="erro">Não foi possível carregar a igreja${error ? ': ' + esc(error.message) : ''}.</p>`; return; }
      if (data.cor === undefined) { box.innerHTML = '<p class="erro">Rode o arquivo supabase/12_igreja.sql no Supabase para liberar esta tela.</p>'; return; }
      igEdit = data; igLogoBlob = null;
    }
    const I = igEdit, cores = BS.CORES_IGREJA;
    box.innerHTML = `<h1>Nossa igreja</h1><p class="mut">Estes dados aparecem para os membros no app: o logo e o nome no topo, a cor nos botões e a história na tela "Nossa igreja".</p>
      <div class="card"><label for="igN">Nome da igreja</label><input id="igN" maxlength="120" value="${esc(I.nome)}">
        <label for="igC">Cidade</label><input id="igC" maxlength="80" value="${esc(I.cidade || '')}" placeholder="Ex.: Mesquita, RJ">
        <label>Logo</label><div class="foto-linha"><div class="igreja-logo peq" id="igLogoPrev">⛪</div>
          <div class="linha-acoes"><label class="btn peq" style="cursor:pointer">📷 ${I.logo ? 'Trocar logo' : 'Enviar logo'}<input type="file" id="igLogoArq" accept="image/*" hidden></label>${I.logo || igLogoBlob ? '<button class="btn peq" id="igLogoTirar">Tirar logo</button>' : ''}</div></div>
        <p class="mut" style="font-size:13px">PNG com fundo transparente fica melhor. A imagem é reduzida automaticamente.</p>
        <label>Cor da igreja</label><div class="cores-ig">${Object.entries(cores).map(([k, c]) => `<button type="button" class="cor-ig${I.cor === k ? ' on' : ''}" data-cor="${k}" style="--c:${c[1]}"><i></i>${esc(c[0])}</button>`).join('')}</div>
        <label for="igH">Nossa história</label><textarea id="igH" maxlength="6000" style="min-height:180px" placeholder="Como a igreja começou, a visão, os pastores…">${esc(I.historia || '')}</textarea>
      </div>
      <div class="linha-acoes" style="margin-top:14px"><button class="btn pri" id="igSalvar">Salvar</button><span class="estado" id="igEst"></span></div>`;
    const prev = $('igLogoPrev');
    if (igLogoBlob) prev.innerHTML = `<img src="${URL.createObjectURL(igLogoBlob)}" alt="">`;
    else if (I.logo) BS.urlArquivo(I.logo).then(u => { if (u && prev.isConnected) prev.innerHTML = `<img src="${esc(u)}" alt="">`; });
    const ler = () => { I.nome = $('igN').value; I.cidade = $('igC').value; I.historia = $('igH').value; };
    box.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { ler(); I.cor = b.dataset.cor; telaIgreja(); });
    $('igLogoArq').onchange = async e => { const f = e.target.files[0]; if (!f) return; ler();
      try { igLogoBlob = await BS.redimensionar(f, 512, 'image/png'); telaIgreja(); } catch (err) { $('igEst').textContent = err.message; } };
    if ($('igLogoTirar')) $('igLogoTirar').onclick = () => { ler(); igLogoBlob = null; I.logo = null; I._tirarLogo = true; telaIgreja(); };
    $('igSalvar').onclick = async () => {
      ler(); const est = $('igEst'); est.textContent = 'Salvando…'; $('igSalvar').disabled = true;
      try {
        let logo = I.logo || null;
        if (igLogoBlob) logo = await BS.enviarImagem(`${eu.igreja_id}/logo.png`, igLogoBlob, 'image/png');
        else if (I._tirarLogo) { await sb.storage.from('igrejas').remove([`${eu.igreja_id}/logo.png`]).catch(() => {}); BS.esquecerUrl(`${eu.igreja_id}/logo.png`); }
        const { error } = await sb.rpc('salvar_minha_igreja', { p_nome: I.nome, p_cidade: I.cidade, p_cor: I.cor, p_historia: I.historia, p_logo: logo });
        if (error) throw new Error(error.message);
        igEdit = null; alertaRapido('Igreja salva ✓'); try { localStorage.removeItem('bs-igreja'); } catch (e) {} telaIgreja();
      } catch (err) { est.textContent = 'Não foi possível salvar: ' + err.message; $('igSalvar').disabled = false; }
    };
  }

  // ---------- 🏢 Igrejas (só o dono da plataforma) ----------
  async function telaIgrejas(novo) {
    const box = $('igrejasAdm');
    const { data, error } = await sb.rpc('super_igrejas');
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/12_igreja.sql.</p>`; return; }
    box.innerHTML = `<h1>Igrejas</h1><p class="mut">Crie uma igreja e envie o link de primeiro acesso ao responsável. Ele entra como administrador e cadastra os membros.</p>
      ${novo ? `<div class="card" style="border-color:var(--ok)"><h3 style="margin-top:0">✓ ${esc(novo.igreja)} criada</h3><p>Link de primeiro acesso de <b>${esc(novo.nome)}</b>:</p><p><input readonly value="${esc(novo.link)}" onclick="this.select()"></p>
        <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(novo.tel, novo.msg))}">💬 Enviar no WhatsApp</a><button class="btn" id="igCopiar">Copiar link</button></div></div>` : ''}
      <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Nova igreja</h3>
        <form id="fIgNova"><label for="niN">Nome da igreja</label><input id="niN" maxlength="120" required>
        <label for="niC">Cidade</label><input id="niC" maxlength="80">
        <label for="niP">Nome do pastor ou responsável</label><input id="niP" maxlength="120" required>
        <label for="niT">WhatsApp do responsável</label><input id="niT" inputmode="tel" placeholder="(21) 99999-9999" required>
        <p class="erro" id="niErro"></p><button class="btn pri">Criar igreja</button></form></div>
      <div class="scroll" style="margin-top:14px"><table class="adm"><thead><tr><th>Igreja</th><th>Membros</th><th>Administrador</th><th>Último acesso</th><th>Situação</th><th></th></tr></thead><tbody>
      ${(data || []).map(r => `<tr><td data-l="Igreja"><b>${esc(r.nome)}</b>${r.cidade ? `<br><span class="mut">${esc(r.cidade)}</span>` : ''}</td>
        <td data-l="Membros">${r.ativados} de ${r.membros} ativos</td><td data-l="Admin">${esc(r.admins || '—')}</td><td data-l="Acesso">${quando(r.ultimo_acesso)}</td>
        <td data-l="Situação"><span class="pill ${r.ativo ? 'ok' : 'pend'}">${r.ativo ? 'ativa' : 'suspensa'}</span></td>
        <td>${r.id === eu.igreja_id ? '<span class="mut">sua igreja</span>' : `<button class="btn peq" data-at="${r.id}" data-v="${r.ativo ? 0 : 1}">${r.ativo ? 'Suspender' : 'Reativar'}</button>`}</td></tr>`).join('')}</tbody></table></div>`;
    if ($('igCopiar')) $('igCopiar').onclick = async () => { try { await navigator.clipboard.writeText(novo.link); alertaRapido('Link copiado ✓'); } catch (e) {} };
    $('fIgNova').onsubmit = async e => {
      e.preventDefault(); const tel = telefoneLimpo($('niT').value), nome = $('niP').value.trim(), ig = $('niN').value.trim();
      if (!tel) { $('niErro').textContent = 'Telefone inválido. Use DDD + número.'; return; }
      const { data: tok, error: er } = await sb.rpc('super_criar_igreja', { p_nome: ig, p_cidade: $('niC').value.trim(), p_admin_nome: nome, p_admin_tel: tel });
      if (er) { $('niErro').textContent = er.message; return; }
      const link = linkConvite(tok);
      telaIgrejas({ igreja: ig, nome, tel, link, msg: `Olá, ${nome.split(' ')[0]}! 🙏 A ${ig} já está cadastrada no Bíblia Sagrada. Acesse pelo link abaixo, confirme seu nome e crie sua senha. Você entra como administrador e pode cadastrar os membros:\n${link}` });
    };
    box.querySelectorAll('[data-at]').forEach(b => b.onclick = async () => {
      const on = b.dataset.v === '1'; if (!on && !confirm('Suspender esta igreja? Os membros dela deixam de acessar o app até você reativar.')) return;
      const { error: er } = await sb.rpc('super_ativar_igreja', { p_id: b.dataset.at, p_ativo: on }); if (er) return alert(er.message); telaIgrejas();
    });
  }

  async function init() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { location.href = 'index.html'; return; }
    let { data: m, error: eM } = await sb.from('membros').select('id,igreja_id,nome,papel,permissoes').eq('user_id', session.user.id).maybeSingle();
    if (eM) ({ data: m } = await sb.from('membros').select('id,igreja_id,nome,papel').eq('user_id', session.user.id).maybeSingle());
    souAdmin = !!m && m.papel === 'admin'; perms = new Set(m && m.papel === 'lider' ? m.permissoes || [] : []);
    if (m && !souAdmin && perms.size) {
      eu = m;
      if (!perms.has('membros')) { app.innerHTML = `<div class="card"><h2>Olá, ${esc(m.nome.split(' ')[0])}</h2><p>Você é líder com acesso a: <b>${[...perms].map(nomeModulo).map(esc).join(', ')}</b>.</p><p class="mut">Essas áreas estão chegando ao Painel. Assim que estiverem prontas, aparecem aqui automaticamente.</p><p><a href="index.html">Voltar ao estudo</a></p></div>`; return; }
      try { C = await carregarConteudo(); } catch (e) { C = { paginas: {}, plano: { semanas: [] } }; }
      await Promise.all([carregarMembros(), carregarModelos()]); render(); return;
    }
    if (!m || m.papel !== 'admin') { app.innerHTML = '<div class="card"><h2>Acesso restrito</h2><p>Esta área é apenas para administradores.</p><p><a href="index.html">Voltar ao estudo</a></p></div>'; return; }
    eu = m;
    const { data: sa } = await sb.from('superadmins').select('user_id').eq('user_id', session.user.id).maybeSingle();
    souSuper = !!sa;
    try { C = await carregarConteudo(); } catch (e) { C = { paginas: {}, plano: { semanas: [] } }; }
    await Promise.all([carregarMembros(), carregarModelos()]);
    render();
  }

  async function carregarMembros() {
    const { data, error } = await sb.rpc('painel_admin');
    if (error) { alert('Erro ao carregar membros: ' + error.message); return; }
    membros = data || [];
  }
  async function carregarModelos() {
    const { data } = await sb.from('mensagens_modelo').select('*').order('ordem');
    modelos = data || [];
  }

  const totPag = () => Object.keys(C.paginas).length;
  const totSem = () => C.plano.semanas.length;
  const parado = r => r.ativado && (diasDesde(r.ultima_atividade || r.ultimo_acesso) ?? 999) >= 7;

  function abas() {
    return `<div class="linha-acoes" style="margin-bottom:8px">
      <button class="btn ${aba === 'membros' ? 'pri' : ''}" data-aba="membros">👥 Membros</button>
      ${souAdmin ? `<button class="btn ${aba === 'igreja' ? 'pri' : ''}" data-aba="igreja">⛪ Igreja</button>
      <button class="btn ${aba === 'planos' ? 'pri' : ''}" data-aba="planos">📅 Planos</button>` : ''}
      ${souSuper ? `<button class="btn ${aba === 'igrejas' ? 'pri' : ''}" data-aba="igrejas">🏢 Igrejas</button><button class="btn ${aba === 'planosApp' ? 'pri' : ''}" data-aba="planosApp">📱 Planos do app</button><button class="btn ${aba === 'conteudo' ? 'pri' : ''}" data-aba="conteudo">📚 Conteúdo</button>` : ''}</div>`;
  }
  function ligarAbas() {
    app.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; render(); });
  }

  function render() {
    if (aba === 'planos') { app.innerHTML = abas() + '<div id="planosAdm"></div>'; ligarAbas(); telaPlanos(); return; }
    if (!souAdmin) aba = 'membros';
    if (aba === 'igreja') { igEdit = null; app.innerHTML = abas() + '<div id="igrejaAdm"></div>'; ligarAbas(); telaIgreja(); return; }
    if (aba === 'igrejas' && souSuper) { app.innerHTML = abas() + '<div id="igrejasAdm"></div>'; ligarAbas(); telaIgrejas(); return; }
    if (aba === 'planosApp' && souSuper) { app.innerHTML = abas() + '<div id="planosApp"></div>'; ligarAbas(); telaPlanosApp(); return; }
    if (aba === 'conteudo' && souSuper) {
      app.innerHTML = abas() + '<div id="editor"></div>'; ligarAbas();
      window.BS_EDITOR.abrir($('editor'), { esc, abrirModal, fecharModal, alertaRapido });
      return;
    }
    const ativos = membros.filter(r => r.ativado).length;
    const pend = membros.length - ativos;
    const par = membros.filter(parado).length;
    app.innerHTML = abas() + `
      <h1>Olá, ${esc(eu.nome.split(' ')[0])}</h1>
      <div class="resumo">
        <div class="card"><b>${membros.length}</b>membros</div>
        <div class="card"><b>${ativos}</b>ativos</div>
        <div class="card"><b>${pend}</b>aguardando 1º acesso</div>
        <div class="card"><b>${par}</b>parados há 7+ dias</div>
      </div>

      <section class="card"><h2 style="margin-top:0">➕ Cadastrar membro</h2>
        <form id="fNovo" class="grade" style="align-items:end">
          <div><label for="nNome">Nome</label><input id="nNome" required maxlength="120"></div>
          <div><label for="nTel">Telefone (WhatsApp) com DDD</label><input id="nTel" inputmode="tel" placeholder="(21) 99999-9999" required></div>
          <div><button class="btn pri" style="width:100%">Cadastrar</button></div>
        </form><p class="erro" id="nErro"></p><div id="nOk"></div>
      </section>

      <h2>👥 Membros</h2>
      <div class="grade" style="margin-bottom:10px">
        <input id="fq" type="search" placeholder="Buscar por nome ou telefone" value="${esc(filtro.q)}">
        <select id="ft">
          ${[['todos', 'Todos'], ['ativos', 'Ativos'], ['pendentes', 'Aguardando 1º acesso'], ['parados', 'Parados há 7+ dias']].map(([v, t]) => `<option value="${v}" ${filtro.tipo === v ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <div id="tabela"></div>

      ${souAdmin ? `<h2>💬 Mensagens prontas</h2>
      <p class="mut">Use <b>{nome}</b>, <b>{link}</b> e <b>{semana}</b> no texto: eles são trocados automaticamente para cada pessoa.</p>
      <div id="modelos"></div>
      <button class="btn" id="btNovoModelo">+ Nova mensagem</button>` : ''}`;
    ligarAbas();
    $('fNovo').onsubmit = cadastrar;
    $('fq').oninput = e => { filtro.q = e.target.value; tabela(); };
    $('ft').onchange = e => { filtro.tipo = e.target.value; tabela(); };
    if ($('btNovoModelo')) { $('btNovoModelo').onclick = () => editarModelo(null); listaModelos(); }
    tabela();
  }

  function tabela() {
    const q = filtro.q.toLowerCase().replace(/\D/g, '') || null;
    const qt = filtro.q.toLowerCase();
    const rows = membros.filter(r => {
      if (filtro.tipo === 'ativos' && !r.ativado) return false;
      if (filtro.tipo === 'pendentes' && r.ativado) return false;
      if (filtro.tipo === 'parados' && !parado(r)) return false;
      return !qt || r.nome.toLowerCase().includes(qt) || (q && r.telefone.includes(q));
    });
    if (!rows.length) { $('tabela').innerHTML = '<p class="mut">Nenhum membro encontrado.</p>'; return; }
    $('tabela').innerHTML = `<div class="scroll"><table class="adm"><thead><tr><th>Nome</th><th>Situação</th><th>Páginas lidas</th><th>Semanas</th><th>Última atividade</th><th>Ações</th></tr></thead><tbody>
      ${rows.map(r => {
        const sit = !r.ativado ? '<span class="pill pend">Aguardando 1º acesso</span>' : parado(r) ? '<span class="pill parado">Parado</span>' : '<span class="pill ok">Ativo</span>';
        const pp = totPag() ? Math.round(r.topicos_lidos * 100 / totPag()) : 0;
        return `<tr>
          <td data-l="Nome">${r.foto ? `<span class="mini-foto" data-foto="${esc(r.foto)}"></span>` : ''}<b>${esc(r.nome)}</b>${r.papel !== 'membro' ? ` <span class="tag">${esc(r.papel)}</span>` : ''}${r.papel === 'lider' && (r.permissoes || []).length ? `<br><span class="mut" style="font-size:12px">pode: ${(r.permissoes || []).map(nomeModulo).map(esc).join(', ')}</span>` : ''}<br><span class="mut">${esc(telefoneFormatado(r.telefone))}</span></td>
          <td data-l="Situação">${sit}</td>
          <td data-l="Páginas">${r.topicos_lidos} de ${totPag()} (${pp}%)<div class="barra" style="margin-top:4px"><i style="width:${pp}%"></i></div></td>
          <td data-l="Semanas">${r.semanas_concluidas} de ${totSem()}</td>
          <td data-l="Atividade">${r.ativado ? quando(r.ultima_atividade || r.ultimo_acesso) : '—'}</td>
          <td><div class="linha-acoes">
            <button class="btn zap peq" data-acao="msg" data-id="${r.membro_id}">💬 WhatsApp</button>
            ${!r.ativado && r.convite_token ? `<button class="btn peq" data-acao="copiar" data-id="${r.membro_id}">Copiar link</button>` : ''}${!r.ativado && (souAdmin || r.papel === 'membro') ? `<button class="btn peq" data-acao="novolink" data-id="${r.membro_id}">Novo link</button>` : ''}
            ${souAdmin && r.ativado ? `<button class="btn peq" data-acao="senha" data-id="${r.membro_id}">Nova senha</button>` : ''}
            ${souAdmin ? `<button class="btn peq" data-acao="editar" data-id="${r.membro_id}">Editar</button>` : ''}
            ${souAdmin && r.membro_id !== eu.id ? `<button class="btn peq" data-acao="remover" data-id="${r.membro_id}">Remover</button>` : ''}
          </div></td></tr>`;
      }).join('')}</tbody></table></div>`;
    $('tabela').querySelectorAll('button[data-acao]').forEach(b => b.onclick = () => acao(b.dataset.acao, membros.find(r => r.membro_id === b.dataset.id)));
    $('tabela').querySelectorAll('[data-foto]').forEach(el => BS.urlArquivo(el.dataset.foto).then(u => { if (u) el.style.backgroundImage = `url("${u}")`; }));
  }

  function textoModelo(mod, r) {
    const semana = Math.min(totSem() || 1, (r.semanas_concluidas || 0) + 1);
    return mod.texto
      .replaceAll('{nome}', r.nome.split(' ')[0])
      .replaceAll('{link}', r.convite_token ? linkConvite(r.convite_token) : BASE + 'index.html')
      .replaceAll('{semana}', semana);
  }

  async function acao(tipo, r) {
    if (!r) return;
    if (tipo === 'msg') {
      abrirModal(`<h2 style="margin-top:0">💬 Mensagem para ${esc(r.nome)}</h2>
        ${modelos.map(m => `<div class="card" style="margin-bottom:10px"><b>${esc(m.titulo)}</b>
          <p style="white-space:pre-wrap;font-size:15px">${esc(textoModelo(m, r))}</p>
          <a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(r.telefone, textoModelo(m, r)))}">Abrir no WhatsApp</a></div>`).join('') || '<p>Nenhuma mensagem cadastrada.</p>'}
        <button class="btn" data-fechar>Fechar</button>`);
    }
    if (tipo === 'copiar') {
      try { await navigator.clipboard.writeText(linkConvite(r.convite_token)); alertaRapido('Link copiado!'); }
      catch (e) { abrirModal(`<h3>Link de convite</h3><input value="${esc(linkConvite(r.convite_token))}" readonly onclick="this.select()"><p></p><button class="btn" data-fechar>Fechar</button>`); }
    }
    if (tipo === 'novolink') {
      const { error } = await sb.rpc('gerar_novo_convite', { p_membro: r.membro_id });
      if (error) return alert(error.message);
      await carregarMembros(); tabela(); alertaRapido('Novo link gerado. O link anterior não funciona mais.');
    }
    if (tipo === 'senha') {
      const alfa = 'abcdefghjkmnpqrstuvwxyz23456789';
      const nova = Array.from(crypto.getRandomValues(new Uint32Array(8)), x => alfa[x % alfa.length]).join('');
      abrirModal(`<h2 style="margin-top:0">Nova senha para ${esc(r.nome)}</h2>
        <p>Use quando a pessoa esqueceu a senha. A senha atual deixa de funcionar e passa a ser:</p>
        <p style="font-size:26px;font-weight:700;letter-spacing:2px;text-align:center;background:var(--azc);border-radius:12px;padding:12px">${nova}</p>
        <p class="mut">Depois de entrar, a pessoa pode trocar em <b>Conta → Trocar senha</b>.</p><p class="erro" id="pErro"></p>
        <div class="linha-acoes"><button class="btn pri" id="pSim">Confirmar nova senha</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('pSim').onclick = async () => {
        $('pSim').disabled = true;
        const { data, error } = await sb.functions.invoke('admin-redefinir-senha', { body: { membro_id: r.membro_id, nova_senha: nova } });
        let msg = error ? (error.message || 'Erro') : (data && data.error);
        if (error && error.context && error.context.json) { try { msg = (await error.context.json()).error || msg; } catch (e) {} }
        if (msg) { $('pSim').disabled = false; return ($('pErro').textContent = 'Não foi possível: ' + msg); }
        const txt = `Olá, ${r.nome.split(' ')[0]}! Sua nova senha do estudo bíblico é: ${nova}\nEntre em ${BASE}index.html com seu telefone e essa senha. Depois, se quiser, troque em Conta → Trocar senha.`;
        abrirModal(`<h2 style="margin-top:0">✓ Senha alterada</h2><p>Nova senha de ${esc(r.nome)}: <b style="font-size:20px">${nova}</b></p>
          <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(r.telefone, txt))}">💬 Enviar pelo WhatsApp</a><button class="btn" data-fechar>Fechar</button></div>`);
      };
    }
    if (tipo === 'editar') {
      abrirModal(`<h2 style="margin-top:0">Editar membro</h2>
        <label>Nome</label><input id="eNome" value="${esc(r.nome)}" maxlength="120">
        <label>Telefone</label><input id="eTel" value="${esc(telefoneFormatado(r.telefone))}" ${r.ativado ? 'disabled' : ''}>
        ${r.ativado ? '<p class="mut">O telefone é o login da pessoa e não pode ser alterado depois do primeiro acesso.</p>' : ''}
        <label>Perfil</label><select id="ePapel" ${r.membro_id === eu.id ? 'disabled' : ''}>${[['membro', 'Membro'], ['lider', 'Líder'], ['admin', 'Administrador (pode tudo)']].map(([p, t]) => `<option ${r.papel === p ? 'selected' : ''} value="${p}">${t}</option>`).join('')}</select>
        ${r.membro_id === eu.id ? '<p class="mut">Você não pode mudar o seu próprio perfil. Peça a outro administrador.</p>' : ''}
        <div id="ePerms" class="${r.papel === 'lider' ? '' : 'oculto'}"><label style="margin-top:12px">O que este líder pode fazer no Painel</label>
          <div class="perms">${MODULOS.map(([k, t, d, pronto]) => `<label class="perm"><input type="checkbox" value="${k}" ${(r.permissoes || []).includes(k) ? 'checked' : ''}><span><b>${esc(t)}</b>${pronto ? '' : ' <span class="pill pend">em breve</span>'}<small>${esc(d)}</small></span></label>`).join('')}</div>
          <p class="mut" style="font-size:13px">Mudar perfil, senha ou remover pessoas continua só com o administrador. Áreas "em breve" já ficam liberadas e aparecem para o líder quando ficarem prontas.</p></div>
        <p class="erro" id="eErro"></p>
        <div class="linha-acoes"><button class="btn pri" id="eSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('ePapel').onchange = () => $('ePerms').classList.toggle('oculto', $('ePapel').value !== 'lider');
      $('eSalvar').onclick = async () => {
        const upd = { nome: $('eNome').value.trim() };
        if (r.membro_id !== eu.id) upd.papel = $('ePapel').value;
        if (upd.papel === 'lider') upd.permissoes = [...document.querySelectorAll('#ePerms input:checked')].map(x => x.value);
        if (!r.ativado) { const t = telefoneLimpo($('eTel').value); if (!t) return ($('eErro').textContent = 'Telefone inválido.'); upd.telefone = t; }
        const { error } = await sb.from('membros').update(upd).eq('id', r.membro_id);
        if (error) return ($('eErro').textContent = /duplicate|unique/i.test(error.message) ? 'Este telefone já está cadastrado.' : error.message);
        fecharModal(); await carregarMembros(); render();
      };
    }
    if (tipo === 'remover') {
      abrirModal(`<h2 style="margin-top:0">Remover ${esc(r.nome)}?</h2><p>O cadastro deixa de ter acesso ao estudo. O progresso dessa pessoa deixa de aparecer no painel.</p>
        <div class="linha-acoes"><button class="btn pri" id="rSim">Remover</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('rSim').onclick = async () => {
        const { error } = await sb.from('membros').delete().eq('id', r.membro_id);
        if (error) return alert(error.message);
        fecharModal(); await carregarMembros(); render();
      };
    }
  }

  async function cadastrar(e) {
    e.preventDefault();
    $('nErro').textContent = ''; $('nOk').innerHTML = '';
    const nome = $('nNome').value.trim(), tel = telefoneLimpo($('nTel').value);
    if (!tel) return ($('nErro').textContent = 'Telefone inválido. Use DDD + número.');
    const bt = e.target.querySelector('button'); bt.disabled = true;
    const { data, error } = await sb.from('membros').insert({ igreja_id: eu.igreja_id, nome, telefone: tel, papel: 'membro' }).select('id').single();
    bt.disabled = false;
    if (error) return ($('nErro').textContent = /duplicate|unique/i.test(error.message) ? 'Este telefone já está cadastrado.' : error.message);
    e.target.reset();
    await carregarMembros(); render();
    const r = membros.find(x => x.membro_id === data.id);
    const conv = modelos.find(m => m.texto.includes('{link}')) || { texto: 'Olá, {nome}! Seu acesso ao estudo bíblico: {link}' };
    $('nOk').innerHTML = `<p class="okmsg">✓ ${esc(nome)} cadastrado(a).</p>
      <div class="linha-acoes"><a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(tel, textoModelo(conv, r)))}">💬 Enviar convite pelo WhatsApp</a>
      <button class="btn" id="cpNovo">Copiar link</button></div>`;
    $('cpNovo').onclick = () => acao('copiar', r);
  }

  // ---------- modelos de mensagem ----------
  function listaModelos() {
    $('modelos').innerHTML = modelos.map(m => `<div class="card" style="margin-bottom:10px"><b>${esc(m.titulo)}</b>
      <p style="white-space:pre-wrap;font-size:15px;margin:6px 0">${esc(m.texto)}</p>
      <div class="linha-acoes"><button class="btn peq" data-ed="${m.id}">Editar</button><button class="btn peq" data-del="${m.id}">Excluir</button></div></div>`).join('');
    $('modelos').querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editarModelo(modelos.find(m => m.id === b.dataset.ed)));
    $('modelos').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const { error } = await sb.from('mensagens_modelo').delete().eq('id', b.dataset.del);
      if (error) return alert(error.message);
      await carregarModelos(); listaModelos();
    });
  }
  function editarModelo(m) {
    abrirModal(`<h2 style="margin-top:0">${m ? 'Editar' : 'Nova'} mensagem</h2>
      <label>Título</label><input id="mTit" maxlength="80" value="${esc(m ? m.titulo : '')}">
      <label>Texto</label><textarea id="mTxt" maxlength="2000">${esc(m ? m.texto : 'Olá, {nome}! ')}</textarea>
      <p class="mut">Variáveis: {nome}, {link}, {semana}</p><p class="erro" id="mErro"></p>
      <div class="linha-acoes"><button class="btn pri" id="mSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
    $('mSalvar').onclick = async () => {
      const reg = { titulo: $('mTit').value.trim(), texto: $('mTxt').value.trim() };
      if (!reg.titulo || !reg.texto) return ($('mErro').textContent = 'Preencha título e texto.');
      const { error } = m ? await sb.from('mensagens_modelo').update(reg).eq('id', m.id)
        : await sb.from('mensagens_modelo').insert({ ...reg, igreja_id: eu.igreja_id, ordem: modelos.length + 1 });
      if (error) return ($('mErro').textContent = error.message);
      fecharModal(); await carregarModelos(); listaModelos();
    };
  }

  function alertaRapido(t) {
    const d = document.createElement('div');
    d.textContent = t;
    d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#14202c;color:#fff;padding:12px 18px;border-radius:12px;z-index:30;font-weight:600';
    document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
  }

  init();
})();
