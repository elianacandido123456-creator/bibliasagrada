// Painel do administrador: membros, convites, progresso e mensagens de WhatsApp
(function () {
  const { sb, esc, telefoneLimpo, telefoneFormatado, diasDesde, quando, carregarConteudo } = BS;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  let C, eu, membros = [], modelos = [], filtro = { q: '', tipo: 'todos' }, souSuper = false, souAdmin = false, perms = new Set(), aba = 'membros';
  const BASE = location.href.replace(/admin\.html.*$/, '').replace(/[#?].*$/, '');
  const linkConvite = tok => BASE + 'index.html?convite=' + tok;
  // api.whatsapp.com/send (e não wa.me): o redirecionamento do wa.me estraga emojis no WhatsApp do computador
  const zap = (tel, txt) => 'https://api.whatsapp.com/send?phone=' + tel + '&text=' + encodeURIComponent(txt);
  let nomeIgreja = '';

  $('btSair').onclick = async () => { await sb.auth.signOut(); location.href = 'index.html'; };

  // Módulos que o admin pode liberar para cada líder (mesma lista do banco: 12_igreja.sql)
  const MODULOS = [
    ['membros', 'Membros', 'Ver a lista e o progresso, cadastrar membros, gerar link de convite e mandar mensagens.', true],
    ['avisos', 'Recados para a igreja toda', 'Mandar recados para todos os membros (os próprios liderados todo líder já pode).', true], ['agenda', 'Agenda', 'Cultos e programações.', true],
    ['oracao', 'Pedidos de oração', 'Ver e cuidar dos pedidos.', true], ['testemunhos', 'Testemunhos', 'Aprovar e publicar testemunhos.', true],
    ['celulas', 'Todas as células', 'Criar células, escolher líderes e acompanhar todas (o líder de célula já cuida da sua sem precisar disto).', true], ['discipulado', 'Todo o discipulado e a integração', 'Formar duplas de discipulado, ver todas e definir as etapas da integração (cada líder já cuida dos seus).', true],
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

  // ---------- 📣 Recados: para a igreja toda (admin / permissão "avisos") ou para os liderados (líder) ----------
  const dataHora = iso => new Date(iso).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const localISO = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 16); };
  async function telaRecados() {
    const box = $('recadosAdm');
    const { data, error } = await sb.from('recados').select('*').order('publicar_em', { ascending: false }).limit(60);
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/14_comunicacao.sql.</p>`; return; }
    const meus = (data || []).filter(r => souAdmin || r.autor_id === eu.id), agora = Date.now();
    const podeIgreja = pode('avisos');
    box.innerHTML = `<h1>Recados</h1><p class="mut">O recado aparece em destaque no app, com aviso de novo. Você pode agendar para a hora certa.</p>
      <form class="card" id="fRec"><label for="rcT">Título</label><input id="rcT" maxlength="120" required placeholder="Ex.: Célula hoje às 20h">
        <label for="rcX">Mensagem</label><textarea id="rcX" maxlength="3000" style="min-height:90px"></textarea>
        <label for="rcP">Para quem</label><select id="rcP">${podeIgreja ? '<option value="igreja">Toda a igreja</option>' : ''}<option value="liderados">Meus liderados</option></select>
        <div class="grade"><div><label for="rcQ">Quando</label><input id="rcQ" type="datetime-local" value="${localISO(new Date())}"></div>
        <div><label for="rcV">Some depois de</label><select id="rcV"><option value="">Não some</option><option value="1">1 dia</option><option value="7" selected>7 dias</option><option value="30">30 dias</option></select></div></div>
        <p class="erro" id="rcErro"></p><button class="btn pri">Enviar recado</button></form>
      <h2>Enviados</h2><div class="lista">${meus.map(r => { const pub = new Date(r.publicar_em).getTime(), exp = r.expira_em && new Date(r.expira_em).getTime() < agora;
        const st = pub > agora ? `<span class="pill pend">agendado · ${esc(dataHora(r.publicar_em))}</span>` : exp ? '<span class="pill">expirado</span>' : '<span class="pill ok">no ar</span>';
        return `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${esc(r.titulo)}</b> ${st}<br><span class="mut">${r.publico === 'igreja' ? 'Toda a igreja' : 'Liderados'} · ${esc(r.autor_nome)} · ${esc(dataHora(r.publicar_em))}</span>${r.texto ? `<br><span style="white-space:pre-wrap">${esc(r.texto)}</span>` : ''}<br><span class="mut" data-vis="${r.id}"></span></span>
          <button class="btn peq" data-vistos="${r.id}">👁 Vistos</button><button class="btn peq" data-apagar="${r.id}">Apagar</button></div>`; }).join('') || '<p class="mut">Nenhum recado ainda.</p>'}</div>`;
    $('fRec').onsubmit = async e => {
      e.preventDefault(); const q = $('rcQ').value ? new Date($('rcQ').value) : new Date(), v = +$('rcV').value;
      const rec = { igreja_id: eu.igreja_id, autor_id: eu.id, autor_nome: eu.nome, titulo: $('rcT').value.trim(), texto: $('rcX').value.trim(), publico: $('rcP').value,
        publicar_em: q.toISOString(), expira_em: v ? new Date(q.getTime() + v * 864e5).toISOString() : null };
      const { error: er } = await sb.from('recados').insert(rec);
      if (er) { $('rcErro').textContent = 'Não foi possível enviar: ' + er.message; return; }
      alertaRapido(q.getTime() > Date.now() + 6e4 ? 'Recado agendado ✓' : 'Recado enviado ✓'); telaRecados();
    };
    box.querySelectorAll('[data-vistos]').forEach(b => b.onclick = async () => {
      const { data: v, error: er } = await sb.rpc('recado_vistos', { p_recado: b.dataset.vistos }); const el = box.querySelector(`[data-vis="${b.dataset.vistos}"]`);
      if (er) { el.textContent = er.message; return; } const x = (v || [])[0] || { vistos: 0, total: 0, nomes: [] };
      el.textContent = `Visto por ${x.vistos} de ${x.total}${x.nomes && x.nomes.length ? ': ' + x.nomes.join(', ') : ''}`;
    });
    box.querySelectorAll('[data-apagar]').forEach(b => b.onclick = async () => { if (!confirm('Apagar este recado?')) return;
      const { error: er } = await sb.from('recados').delete().eq('id', b.dataset.apagar); if (er) return alert(er.message); telaRecados(); });
  }

  // ---------- 📅 Agenda (permissão "agenda") ----------
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const LEMB = { 30: '30 min antes', 60: '1 hora antes', 120: '2 horas antes', 1440: '1 dia antes' };
  async function telaAgenda() {
    const box = $('agendaAdm');
    const { data, error } = await sb.from('agenda').select('*').order('dia_semana').order('hora');
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/14_comunicacao.sql.</p>`; return; }
    box.innerHTML = `<h1>Agenda</h1><p class="mut">Cultos e programações aparecem no app. Com o lembrete ligado, os membros recebem o aviso no celular na hora marcada (depois de ativar as notificações).</p>
      <form class="card" id="fAg"><div class="grade"><div><label for="agT">Nome</label><input id="agT" maxlength="120" required placeholder="Ex.: Culto da família"></div><div><label for="agL">Local</label><input id="agL" maxlength="160" placeholder="Ex.: Templo sede"></div></div>
        <div class="grade"><div><label for="agR">Repetição</label><select id="agR"><option value="s">Toda semana</option><option value="u">Uma vez</option></select></div>
          <div id="agDS"><label for="agD">Dia</label><select id="agD">${DIAS.map((d, i) => `<option value="${i}">${d}</option>`).join('')}</select></div>
          <div id="agDU" class="oculto"><label for="agDt">Data</label><input id="agDt" type="date"></div>
          <div><label for="agH">Hora</label><input id="agH" type="time" required value="19:30"></div>
          <div><label for="agLm">Lembrete</label><select id="agLm"><option value="">Sem lembrete</option>${Object.entries(LEMB).map(([k, t]) => `<option value="${k}" ${k === '60' ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
        <p class="erro" id="agErro"></p><button class="btn pri">Adicionar</button></form>
      <div class="lista" style="margin-top:12px">${(data || []).map(a => `<div class="item" style="cursor:default${a.ativo ? '' : ';opacity:.55'}"><span style="flex:1"><b>${esc(a.titulo)}</b><br><span class="mut">${a.dia_semana != null ? 'Toda ' + DIAS[a.dia_semana].toLowerCase() : new Date(a.data + 'T12:00').toLocaleDateString('pt-BR')} · ${esc(String(a.hora).slice(0, 5))}${a.local ? ' · ' + esc(a.local) : ''}${a.lembrete_min ? ' · 🔔 ' + LEMB[a.lembrete_min] : ''}</span></span>
        <button class="btn peq" data-on="${a.id}" data-v="${a.ativo ? 0 : 1}">${a.ativo ? 'Pausar' : 'Ativar'}</button><button class="btn peq" data-del="${a.id}">Excluir</button></div>`).join('') || '<p class="mut">Nada na agenda ainda.</p>'}</div>`;
    $('agR').onchange = () => { const u = $('agR').value === 'u'; $('agDS').classList.toggle('oculto', u); $('agDU').classList.toggle('oculto', !u); };
    $('fAg').onsubmit = async e => {
      e.preventDefault(); const u = $('agR').value === 'u';
      if (u && !$('agDt').value) { $('agErro').textContent = 'Escolha a data.'; return; }
      const { error: er } = await sb.from('agenda').insert({ igreja_id: eu.igreja_id, titulo: $('agT').value.trim(), local: $('agL').value.trim(), dia_semana: u ? null : +$('agD').value, data: u ? $('agDt').value : null, hora: $('agH').value, lembrete_min: +$('agLm').value || null });
      if (er) { $('agErro').textContent = er.message; return; } alertaRapido('Adicionado ✓'); telaAgenda();
    };
    box.querySelectorAll('[data-on]').forEach(b => b.onclick = async () => { const { error: er } = await sb.from('agenda').update({ ativo: b.dataset.v === '1' }).eq('id', b.dataset.on); if (er) return alert(er.message); telaAgenda(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir da agenda?')) return; const { error: er } = await sb.from('agenda').delete().eq('id', b.dataset.del); if (er) return alert(er.message); telaAgenda(); });
  }

  // ---------- 🙏 Pedidos de oração (permissão "oracao") ----------
  async function telaOracao() {
    const box = $('oracaoAdm');
    const { data, error } = await sb.from('pedidos_oracao').select('*').order('criado_em', { ascending: false }).limit(200);
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/14_comunicacao.sql.</p>`; return; }
    const st = { pendente: '<span class="pill pend">novo</span>', publicado: '<span class="pill ok">no mural</span>', oculto: '<span class="pill">oculto</span>', respondido: '<span class="pill ok">🙌 respondido</span>' };
    box.innerHTML = `<h1>Pedidos de oração</h1><p class="mut">Pedidos <b>privados</b> ficam só com quem cuida da oração. Os pedidos para o <b>mural</b> só aparecem para a igreja depois que você publica.</p>
      <div class="lista">${(data || []).map(p => `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${p.anonimo ? 'Anônimo' : esc(p.nome)}</b> ${p.privado ? '<span class="pill">🔒 privado</span>' : '<span class="pill">mural</span>'} ${st[p.status] || ''}<br><span class="mut">${esc(dataHora(p.criado_em))} · 🙏 ${p.orando} orando</span><br><span style="white-space:pre-wrap">${esc(p.texto)}</span>${p.resposta ? `<br><span class="mut">🙌 ${esc(p.resposta)}</span>` : ''}</span>
        <span class="linha-acoes" style="flex-direction:column">${!p.privado && p.status !== 'publicado' ? `<button class="btn peq pri" data-st="${p.id}" data-v="publicado">Publicar</button>` : ''}${p.status === 'publicado' ? `<button class="btn peq" data-st="${p.id}" data-v="oculto">Ocultar</button>` : ''}
        ${p.status !== 'respondido' ? `<button class="btn peq" data-resp="${p.id}">🙌 Respondido</button>` : ''}<button class="btn peq" data-del="${p.id}">Apagar</button></span></div>`).join('') || '<p class="mut">Nenhum pedido ainda.</p>'}</div>`;
    const upd = async (id, v) => { const { error: er } = await sb.from('pedidos_oracao').update(v).eq('id', id); if (er) return alert(er.message); telaOracao(); };
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => upd(b.dataset.st, { status: b.dataset.v }));
    box.querySelectorAll('[data-resp]').forEach(b => b.onclick = () => { const t = prompt('Como Deus respondeu? (opcional, aparece junto do pedido)'); if (t === null) return; upd(b.dataset.resp, { status: 'respondido', resposta: t.trim().slice(0, 1500) }); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Apagar este pedido?')) return; const { error: er } = await sb.from('pedidos_oracao').delete().eq('id', b.dataset.del); if (er) return alert(er.message); telaOracao(); });
  }

  // ---------- ✨ Testemunhos (permissão "testemunhos") ----------
  async function telaTestemunhos() {
    const box = $('testAdm');
    const { data, error } = await sb.from('testemunhos').select('*').order('criado_em', { ascending: false }).limit(200);
    if (error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(error.message)}. Rode o arquivo supabase/14_comunicacao.sql.</p>`; return; }
    const st = { pendente: '<span class="pill pend">aguardando</span>', publicado: '<span class="pill ok">publicado</span>', recusado: '<span class="pill">não publicado</span>' };
    box.innerHTML = `<h1>Testemunhos</h1><p class="mut">Os membros enviam pelo app. Só aparecem para a igreja depois que você publica.</p>
      <div class="lista">${(data || []).map(t => `<div class="item" style="cursor:default;align-items:flex-start"><span style="flex:1"><b>${esc(t.titulo)}</b> ${st[t.status]}<br><span class="mut">${esc(t.nome)} · ${esc(dataHora(t.criado_em))}</span><br><span style="white-space:pre-wrap">${esc(t.texto)}</span></span>
        <span class="linha-acoes" style="flex-direction:column">${t.status !== 'publicado' ? `<button class="btn peq pri" data-st="${t.id}" data-v="publicado">Publicar</button>` : `<button class="btn peq" data-st="${t.id}" data-v="recusado">Tirar do ar</button>`}${t.status === 'pendente' ? `<button class="btn peq" data-st="${t.id}" data-v="recusado">Não publicar</button>` : ''}<button class="btn peq" data-del="${t.id}">Apagar</button></span></div>`).join('') || '<p class="mut">Nenhum testemunho ainda.</p>'}</div>`;
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => { const v = b.dataset.v;
      const { error: er } = await sb.from('testemunhos').update({ status: v, publicado_em: v === 'publicado' ? new Date().toISOString() : null }).eq('id', b.dataset.st); if (er) return alert(er.message); telaTestemunhos(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Apagar este testemunho?')) return; const { error: er } = await sb.from('testemunhos').delete().eq('id', b.dataset.del); if (er) return alert(er.message); telaTestemunhos(); });
  }

  // ---------- 🏠 Células: admin / permissão "celulas" veem todas; o líder vê as suas ----------
  let celSel = null;
  async function telaCelulas() {
    const box = $('celulasAdm');
    const [cR, pR, eR] = await Promise.all([sb.from('celulas').select('*').order('nome'), sb.rpc('membros_para_celula'), sb.from('celula_encontros').select('celula_id,data,presentes,visitantes').gte('data', new Date(Date.now() - 70 * 864e5).toISOString().slice(0, 10)).order('data', { ascending: false })]);
    if (cR.error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(cR.error.message)}. Rode o arquivo supabase/17_celulas.sql.</p>`; return; }
    const todas = cR.data || [], pessoas = pR.data || [], encs = eR.data || [];
    const cels = pode('celulas') ? todas : todas.filter(c => c.lider_id === eu.id);
    const nomeDe = id => (pessoas.find(p => p.id === id) || {}).nome || '—';
    const lideres = pessoas.filter(p => p.papel === 'lider' || p.papel === 'admin');
    if (celSel && !cels.some(c => c.id === celSel)) celSel = null;
    const resumo = c => { const es = encs.filter(e => e.celula_id === c.id), mem = pessoas.filter(p => p.celula_id === c.id), ult4 = es.slice(0, 4);
      const media = ult4.length && mem.length ? Math.round(ult4.reduce((a, e) => a + e.presentes.length, 0) / ult4.length / mem.length * 100) : null;
      return { es, mem, media, vis: es.reduce((a, e) => a + (e.visitantes || []).length, 0) }; };
    const formCel = c => `<form class="card" id="fCel" style="margin-top:12px"><h3 style="margin-top:0">${c ? 'Editar célula' : 'Nova célula'}</h3>
      <div class="grade"><div><label for="ceN">Nome</label><input id="ceN" maxlength="80" required value="${esc(c ? c.nome : '')}" placeholder="Ex.: Célula Vida"></div>
      <div><label for="ceL">Líder</label><select id="ceL" ${pode('celulas') ? '' : 'disabled'}><option value="">— escolher —</option>${lideres.map(p => `<option value="${p.id}" ${c && c.lider_id === p.id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div></div>
      <div class="grade"><div><label for="ceA">Anfitrião (casa de quem)</label><input id="ceA" maxlength="80" value="${esc(c ? c.anfitriao : '')}"></div><div><label for="ceE">Endereço</label><input id="ceE" maxlength="200" value="${esc(c ? c.endereco : '')}"></div></div>
      <div class="grade"><div><label for="ceD">Dia</label><select id="ceD"><option value="">—</option>${DIAS.map((d, i) => `<option value="${i}" ${c && c.dia_semana === i ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div><label for="ceH">Hora</label><input id="ceH" type="time" value="${esc(c && c.hora ? String(c.hora).slice(0, 5) : '20:00')}"></div>
        <div><label for="ceLm">Lembrete no celular</label><select id="ceLm"><option value="">Sem lembrete</option>${Object.entries(LEMB).map(([k, t]) => `<option value="${k}" ${(c ? String(c.lembrete_min) === k : k === '60') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <label for="ceS">Estudo da semana</label><select id="ceS"><option value="">— nenhum —</option>${(C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(sl => `<option value="${esc(sl)}" ${c && c.estudo_slug === sl ? 'selected' : ''}>${esc(C.paginas[sl].titulo)}</option>`).join('')}</optgroup>`).join('')}</select>
      <p class="erro" id="ceErro"></p><div class="linha-acoes"><button class="btn pri">Salvar</button>${c ? '<button type="button" class="btn" id="ceCanc">Fechar</button>' : ''}${c && pode('celulas') ? '<button type="button" class="btn" id="ceDel">Excluir célula</button>' : ''}</div></form>`;
    const c = cels.find(x => x.id === celSel);
    let corpo = '';
    if (c) {
      const r = resumo(c), faltas = r.mem.filter(m => { const ult = r.es.slice(0, 3); return ult.length >= 2 && ult.filter(e => !e.presentes.includes(m.id)).length >= 2; });
      const visit = r.es.flatMap(e => (e.visitantes || []).map(v => ({ ...v, data: e.data }))).slice(0, 15);
      const msgVis = v => `Olá, ${String(v.nome).split(' ')[0]}! Foi muito bom ter você na ${c.nome}. Esperamos você de novo${c.dia_semana != null ? ' ' + DIAS[c.dia_semana].toLowerCase() : ''}! 🙏 ${eu.nome.split(' ')[0]} · ${nomeIgreja}`;
      const msgFal = m => `Oi, ${m.nome.split(' ')[0]}! Sentimos sua falta na ${c.nome}. Está tudo bem? Estamos orando por você. 🙏 ${eu.nome.split(' ')[0]}`;
      corpo = `<p><button class="btn peq" id="ceVolta">← Todas as células</button></p><h2>${esc(c.nome)}</h2>
        <div class="resumo"><div class="card"><b>${r.mem.length}</b>membros</div><div class="card"><b>${r.media == null ? '—' : r.media + '%'}</b>presença (4 últimas)</div><div class="card"><b>${r.es.length}</b>encontros (10 sem.)</div><div class="card"><b>${r.vis}</b>visitantes (10 sem.)</div></div>
        <section class="card" style="margin-top:12px"><h3 style="margin-top:0">💛 Radar de cuidado</h3>
          ${faltas.length ? `<p><b>Faltaram 2 das 3 últimas</b></p><div class="linha-acoes">${faltas.map(m => m.telefone ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(m.telefone, msgFal(m)))}">💬 ${esc(m.nome.split(' ')[0])}</a>` : `<span class="pill">${esc(m.nome)}</span>`).join('')}</div>` : '<p class="mut">Ninguém com faltas seguidas. 🙌</p>'}
          ${visit.length ? `<p style="margin-top:12px"><b>Visitantes recentes</b></p><div class="linha-acoes">${visit.map(v => v.telefone ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(String(v.telefone).replace(/\D/g, ''), msgVis(v)))}">💬 ${esc(v.nome)}</a>` : `<span class="pill">${esc(v.nome)}</span>`).join('')}</div>` : ''}</section>
        <section class="card" style="margin-top:12px"><h3 style="margin-top:0">👥 Membros da célula</h3><input id="ceQ" placeholder="Filtrar por nome…" style="margin-bottom:8px">
          <div class="perms" id="ceMem">${pessoas.map(p => { const outra = p.celula_id && p.celula_id !== c.id; const nomeOutra = outra ? (todas.find(x => x.id === p.celula_id) || {}).nome : '';
            return `<label class="perm" data-nome="${esc(BS.norm(p.nome))}"><input type="checkbox" data-mem="${p.id}" ${p.celula_id === c.id ? 'checked' : ''} ${outra && !pode('celulas') ? 'disabled' : ''}><span><b>${esc(p.nome)}</b>${outra ? `<small>está na ${esc(nomeOutra || 'outra célula')}</small>` : ''}</span></label>`; }).join('')}</div></section>
        <section class="card" style="margin-top:12px"><h3 style="margin-top:0">📋 Encontros</h3><p class="mut" style="font-size:13px">O líder registra a presença pelo app, no "Modo condução", em 1 minuto.</p>
          ${r.es.length ? `<div class="lista">${r.es.map(e => `<div class="item" style="cursor:default"><span class="dot">${new Date(e.data + 'T12:00').getDate()}</span><span style="flex:1"><b>${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}</b><br><span class="mut">${e.presentes.length} presentes${(e.visitantes || []).length ? ' · ' + e.visitantes.length + ' visitante(s): ' + e.visitantes.map(v => esc(v.nome)).join(', ') : ''}</span></span></div>`).join('')}</div>` : '<p class="mut">Nenhum encontro registrado ainda.</p>'}</section>
        ${formCel(c)}`;
    } else {
      corpo = `${cels.length ? `<div class="lista">${cels.map(x => { const r = resumo(x); return `<button class="item" data-cel="${x.id}"><span class="dot">🏠</span><span style="flex:1;text-align:left"><b>${esc(x.nome)}</b>${x.ativo ? '' : ' <span class="pill">pausada</span>'}<br><span class="mut">Líder: ${esc(nomeDe(x.lider_id))} · ${x.dia_semana != null ? DIAS[x.dia_semana] : 'dia a definir'}${x.hora ? ' ' + String(x.hora).slice(0, 5) : ''} · ${r.mem.length} membros · presença ${r.media == null ? '—' : r.media + '%'}</span></span><span aria-hidden="true">→</span></button>`; }).join('')}</div>`
        : `<p class="mut">${pode('celulas') ? 'Nenhuma célula cadastrada ainda.' : 'Você ainda não é líder de uma célula. O administrador cadastra as células e define o líder.'}</p>`}
        ${pode('celulas') ? formCel(null) : ''}`;
    }
    box.innerHTML = `<h1>Células</h1>${corpo}`;
    box.querySelectorAll('[data-cel]').forEach(b => b.onclick = () => { celSel = b.dataset.cel; telaCelulas(); window.scrollTo(0, 0); });
    if ($('ceVolta')) $('ceVolta').onclick = () => { celSel = null; telaCelulas(); };
    if ($('ceCanc')) $('ceCanc').onclick = () => { celSel = null; telaCelulas(); };
    if ($('ceQ')) $('ceQ').oninput = () => { const q = BS.norm($('ceQ').value); $('ceMem').querySelectorAll('[data-nome]').forEach(l => { l.hidden = !!q && !l.dataset.nome.includes(q); }); };
    box.querySelectorAll('[data-mem]').forEach(ch => ch.onchange = async () => {
      const { error } = await sb.rpc('celula_definir_membro', { p_membro: ch.dataset.mem, p_celula: ch.checked ? c.id : null });
      if (error) { alert(error.message); ch.checked = !ch.checked; return; } alertaRapido(ch.checked ? 'Adicionado à célula ✓' : 'Retirado da célula ✓');
    });
    $('fCel') && ($('fCel').onsubmit = async ev => {
      ev.preventDefault();
      const dados = { nome: $('ceN').value.trim(), anfitriao: $('ceA').value.trim(), endereco: $('ceE').value.trim(), dia_semana: $('ceD').value === '' ? null : +$('ceD').value,
        hora: $('ceH').value || null, lembrete_min: +$('ceLm').value || null, estudo_slug: $('ceS').value || null };
      if (pode('celulas')) dados.lider_id = $('ceL').value || null;
      const r = c ? await sb.from('celulas').update(dados).eq('id', c.id) : await sb.from('celulas').insert({ ...dados, igreja_id: eu.igreja_id });
      if (r.error) { $('ceErro').textContent = r.error.message; return; } alertaRapido('Célula salva ✓'); telaCelulas();
    });
    if ($('ceDel')) $('ceDel').onclick = async () => { if (!confirm('Excluir esta célula? Os membros continuam cadastrados, só saem da célula.')) return;
      const { error } = await sb.from('celulas').delete().eq('id', c.id); if (error) return alert(error.message); celSel = null; telaCelulas(); };
  }

  // ---------- 🤝 Discipulado 1 a 1 ----------
  let discAberto = null, discForm = null;
  const opcoesEstudo = sel => (C.trilhas || []).map(t => `<optgroup label="${esc(t.titulo)}">${t.paginas.map(sl => `<option value="${esc(sl)}" ${sel === sl ? 'selected' : ''}>${esc(C.paginas[sl].titulo)}</option>`).join('')}</optgroup>`).join('');
  async function telaDiscipulado() {
    const box = $('discAdm');
    const [dR, nR] = await Promise.all([sb.rpc('painel_discipulados'), pode('discipulado') ? sb.rpc('membros_nomes') : Promise.resolve({ data: null })]);
    if (dR.error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(dR.error.message)}. Rode o arquivo supabase/18_discipulado.sql.</p>`; return; }
    const lista = dR.data || [], nomes = nR.data || membros.map(m => ({ id: m.membro_id, nome: m.nome, papel: m.papel }));
    const ST = { ativo: '<span class="pill ok">ativo</span>', pausado: '<span class="pill pend">pausado</span>', concluido: '<span class="pill">concluído</span>' };
    let det = '';
    if (discAberto) {
      const d = lista.find(x => x.id === discAberto);
      if (d) {
        const [eR, ntR] = await Promise.all([sb.from('discipulado_encontros').select('*').eq('discipulado_id', d.id).order('data', { ascending: false }), sb.from('discipulado_notas').select('encontro_id,texto')]);
        const notas = new Map((ntR.data || []).map(n => [n.encontro_id, n.texto])), meu = d.discipulador_id === eu.id;
        det = `<section class="card" style="margin:12px 0;border-color:var(--az)"><div class="linha-acoes" style="justify-content:space-between"><h3 style="margin:0">${esc(d.discipulo)}</h3><button class="btn peq" id="dcFecha">Fechar</button></div>
          <p class="mut">Discipulador: ${esc(d.discipulador)} · desde ${new Date(d.inicio + 'T12:00').toLocaleDateString('pt-BR')}${d.estudo && C.paginas[d.estudo] ? ' · estudando: ' + esc(C.paginas[d.estudo].titulo) : ''}</p>
          ${meu ? `<form id="fDcEnc" class="card" style="background:var(--bg)"><b>Registrar encontro</b><div class="grade"><div><label for="deD">Data</label><input id="deD" type="date" value="${new Date().toISOString().slice(0, 10)}"></div><div><label for="deT">Tema</label><input id="deT" maxlength="160" placeholder="Ex.: Oração, Mateus 6"></div></div>
            <label for="deC">Combinado (o discípulo vê no app)</label><textarea id="deC" maxlength="2000" style="min-height:60px" placeholder="Ex.: Ler Mateus 6 e orar 10 minutos por dia"></textarea>
            <label for="deN">🔒 Anotação privada (só você vê)</label><textarea id="deN" maxlength="4000" style="min-height:60px"></textarea><button class="btn pri" style="margin-top:8px">Salvar encontro</button></form>` : ''}
          ${(eR.data || []).map(e => `<div class="item" style="cursor:default;align-items:flex-start"><span class="dot">${new Date(e.data + 'T12:00').getDate()}</span><span style="flex:1"><b>${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}${e.tema ? ' · ' + esc(e.tema) : ''}</b>${e.combinado ? `<br>✅ ${esc(e.combinado)}` : ''}${notas.get(e.id) ? `<br><span class="mut">🔒 ${esc(notas.get(e.id))}</span>` : ''}</span>${meu ? `<button class="btn peq" data-dele="${e.id}">✕</button>` : ''}</div>`).join('') || '<p class="mut">Nenhum encontro registrado.</p>'}</section>`;
      }
    }
    box.innerHTML = `<h1>Discipulado 1 a 1</h1><p class="mut">Cada discipulador acompanha seus discípulos. O discípulo vê no app o discipulador e os combinados. A anotação 🔒 privada só quem escreveu vê.</p>
      ${det}
      <div class="lista">${lista.map(d => `<div class="item" style="cursor:default"><span style="flex:1"><b>${esc(d.discipulo)}</b> ${ST[d.status]}<br><span class="mut">com ${esc(d.discipulador)} · ${d.encontros} encontro(s)${d.ultimo ? ' · último ' + quando(d.ultimo + 'T12:00') : ''}</span></span>
        ${d.discipulo_tel ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(d.discipulo_tel, `Oi, ${d.discipulo.split(' ')[0]}! Vamos marcar nosso próximo encontro? 🙏 ${eu.nome.split(' ')[0]}`))}">💬</a>` : ''}
        <button class="btn peq" data-abre="${d.id}">Abrir</button>${d.status !== 'ativo' ? `<button class="btn peq" data-st="${d.id}" data-v="ativo">Reativar</button>` : `<button class="btn peq" data-st="${d.id}" data-v="concluido">Concluir</button>`}${pode('discipulado') ? `<button class="btn peq" data-del="${d.id}">Excluir</button>` : ''}</div>`).join('') || '<p class="mut">Nenhum discipulado ainda.</p>'}</div>
      <form class="card" id="fDisc" style="margin-top:12px"><h3 style="margin-top:0">Novo discipulado</h3><div class="grade">
        ${pode('discipulado') ? `<div><label for="dcA">Discipulador</label><select id="dcA" required>${nomes.filter(n => n.papel !== 'membro').map(n => `<option value="${n.id}" ${n.id === eu.id ? 'selected' : ''}>${esc(n.nome)}</option>`).join('')}</select></div>` : ''}
        <div><label for="dcB">Discípulo</label><select id="dcB" required><option value="">— escolher —</option>${nomes.filter(n => n.id !== eu.id).map(n => `<option value="${n.id}">${esc(n.nome)}</option>`).join('')}</select></div>
        <div><label for="dcE">Estudo que vão seguir (opcional)</label><select id="dcE"><option value="">—</option>${opcoesEstudo('')}</select></div></div>
        <p class="erro" id="dcErro"></p><button class="btn pri">Começar discipulado</button></form>`;
    box.querySelectorAll('[data-abre]').forEach(b => b.onclick = () => { discAberto = b.dataset.abre; telaDiscipulado(); window.scrollTo(0, 0); });
    if ($('dcFecha')) $('dcFecha').onclick = () => { discAberto = null; telaDiscipulado(); };
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => { const { error } = await sb.from('discipulados').update({ status: b.dataset.v }).eq('id', b.dataset.st); if (error) return alert(error.message); telaDiscipulado(); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este discipulado e todos os encontros?')) return; const { error } = await sb.from('discipulados').delete().eq('id', b.dataset.del); if (error) return alert(error.message); discAberto = null; telaDiscipulado(); });
    box.querySelectorAll('[data-dele]').forEach(b => b.onclick = async () => { if (!confirm('Apagar este encontro?')) return; await sb.from('discipulado_encontros').delete().eq('id', b.dataset.dele); telaDiscipulado(); });
    $('fDisc').onsubmit = async e => { e.preventDefault();
      const { error } = await sb.from('discipulados').insert({ igreja_id: eu.igreja_id, discipulador_id: $('dcA') ? $('dcA').value : eu.id, discipulo_id: $('dcB').value, estudo: $('dcE').value || null });
      if (error) { $('dcErro').textContent = /um_ativo|duplicate/.test(error.message) ? 'Esta pessoa já tem um discipulado ativo.' : error.message; return; } alertaRapido('Discipulado criado ✓'); telaDiscipulado(); };
    if ($('fDcEnc')) $('fDcEnc').onsubmit = async e => { e.preventDefault();
      const { data: enc, error } = await sb.from('discipulado_encontros').insert({ discipulado_id: discAberto, igreja_id: eu.igreja_id, data: $('deD').value, tema: $('deT').value.trim(), combinado: $('deC').value.trim() }).select('id').single();
      if (error) return alert(error.message);
      const nota = $('deN').value.trim(); if (nota) { const { data: { session } } = await sb.auth.getSession(); await sb.from('discipulado_notas').insert({ encontro_id: enc.id, autor_user: session.user.id, texto: nota }); }
      alertaRapido('Encontro salvo ✓'); telaDiscipulado(); };
  }

  // ---------- 🌱 Integração: primeiros passos de quem chega ----------
  let integTodos = false;
  async function telaIntegracao() {
    const box = $('integAdm');
    const [eR, sR] = await Promise.all([sb.from('integracao_etapas').select('*').order('ordem'), sb.rpc('integracao_situacao')]);
    if (eR.error || sR.error) { box.innerHTML = `<p class="erro">Não foi possível carregar: ${esc((eR.error || sR.error).message)}. Rode o arquivo supabase/18_discipulado.sql.</p>`; return; }
    const etapas = eR.data || [], linhas = sR.data || [];
    const TIPO = { manual: 'marcada por um líder', acesso: 'automática: primeiro acesso', celula: 'automática: entrou numa célula', discipulado: 'automática: tem discipulador', estudo: 'automática: começou a estudar' };
    const pessoas = []; linhas.forEach(l => { let p = pessoas.find(x => x.id === l.membro_id); if (!p) pessoas.push(p = { id: l.membro_id, nome: l.nome, tel: l.telefone, criado: l.criado_em, et: [] }); p.et.push(l); });
    const vis = pessoas.filter(p => integTodos || p.et.some(e => !e.feito));
    box.innerHTML = `<h1>Integração</h1><p class="mut">Os primeiros passos de quem chega na igreja. As etapas automáticas se marcam sozinhas; as outras, o líder ou o discipulador marca.</p>
      ${!etapas.length ? (pode('discipulado') ? '<div class="card"><p>Nenhuma etapa cadastrada.</p><button class="btn pri" id="igPadrao">Usar etapas padrão</button></div>' : '<p class="mut">O administrador ainda não definiu as etapas.</p>') : `
      <label style="display:flex;gap:8px;align-items:center;font-weight:400;margin:8px 0"><input type="checkbox" id="igTodos" ${integTodos ? 'checked' : ''} style="width:20px;height:20px"> Mostrar também quem já completou</label>
      <div class="lista">${vis.map(p => { const ok = p.et.filter(e => e.feito).length; return `<div class="item" style="cursor:default;align-items:flex-start;flex-wrap:wrap"><span style="flex:1;min-width:200px"><b>${esc(p.nome)}</b> <span class="mut">${ok} de ${p.et.length}</span><div class="barra" style="margin:6px 0"><i style="width:${ok / p.et.length * 100}%"></i></div>
        <span class="etapas">${p.et.map(e => `<button type="button" class="etapa${e.feito ? ' on' : ''}" ${e.tipo === 'manual' ? `data-et="${e.etapa_id}" data-m="${p.id}" data-f="${e.feito ? 1 : 0}"` : 'disabled'} title="${esc(TIPO[e.tipo])}">${e.feito ? '✓' : '○'} ${esc(e.titulo)}</button>`).join('')}</span></span>
        ${p.tel ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(p.tel, `Oi, ${p.nome.split(' ')[0]}! Que alegria ter você na ${nomeIgreja}. Posso te ajudar com os próximos passos? 🙏 ${eu.nome.split(' ')[0]}`))}">💬</a>` : ''}</div>`; }).join('') || '<p class="mut">Todos completaram a integração. 🙌</p>'}</div>`}
      ${pode('discipulado') && etapas.length ? `<details class="card" style="margin-top:14px"><summary><b>⚙️ Etapas da integração</b></summary>
        ${etapas.map(e => `<div class="item" style="cursor:default"><span class="dot">${e.ordem}</span><span style="flex:1"><b>${esc(e.titulo)}</b>${e.ativo ? '' : ' <span class="pill">desligada</span>'}<br><span class="mut">${esc(TIPO[e.tipo])}${e.descricao ? ' · ' + esc(e.descricao) : ''}</span></span><button class="btn peq" data-on="${e.id}" data-v="${e.ativo ? 0 : 1}">${e.ativo ? 'Desligar' : 'Ligar'}</button><button class="btn peq" data-x="${e.id}">Excluir</button></div>`).join('')}
        <form id="fEt" class="grade" style="margin-top:10px"><input id="etT" maxlength="100" placeholder="Nova etapa, ex.: Curso de membros" required><input id="etD" maxlength="400" placeholder="Explicação (opcional)"><button class="btn">Adicionar</button></form></details>` : ''}`;
    if ($('igPadrao')) $('igPadrao').onclick = async () => { const { error } = await sb.rpc('integracao_padrao'); if (error) return alert(error.message); telaIntegracao(); };
    if ($('igTodos')) $('igTodos').onchange = () => { integTodos = $('igTodos').checked; telaIntegracao(); };
    box.querySelectorAll('[data-et]').forEach(b => b.onclick = async () => {
      const r = b.dataset.f === '1' ? await sb.from('integracao_feitas').delete().eq('etapa_id', b.dataset.et).eq('membro_id', b.dataset.m)
        : await sb.from('integracao_feitas').insert({ etapa_id: b.dataset.et, membro_id: b.dataset.m, igreja_id: eu.igreja_id, marcado_por: eu.id });
      if (r.error) return alert(r.error.message); telaIntegracao(); });
    box.querySelectorAll('[data-on]').forEach(b => b.onclick = async () => { await sb.from('integracao_etapas').update({ ativo: b.dataset.v === '1' }).eq('id', b.dataset.on); telaIntegracao(); });
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta etapa?')) return; await sb.from('integracao_etapas').delete().eq('id', b.dataset.x); telaIntegracao(); });
    if ($('fEt')) $('fEt').onsubmit = async e => { e.preventDefault(); const { error } = await sb.from('integracao_etapas').insert({ igreja_id: eu.igreja_id, ordem: etapas.length + 1, titulo: $('etT').value.trim(), descricao: $('etD').value.trim() }); if (error) return alert(error.message); telaIntegracao(); };
  }

  async function init() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { location.href = 'index.html'; return; }
    let { data: m, error: eM } = await sb.from('membros').select('id,igreja_id,nome,papel,permissoes').eq('user_id', session.user.id).maybeSingle();
    if (eM) ({ data: m } = await sb.from('membros').select('id,igreja_id,nome,papel').eq('user_id', session.user.id).maybeSingle());
    souAdmin = !!m && m.papel === 'admin'; perms = new Set(m && m.papel === 'lider' ? m.permissoes || [] : []);
    if (m) { const { data: ig } = await sb.from('igrejas').select('nome,cor').eq('id', m.igreja_id).maybeSingle(); if (ig) { nomeIgreja = ig.nome; if (ig.cor) BS.aplicarCorIgreja(ig.cor); } }
    if (m && m.papel === 'lider') {
      eu = m;
      try { C = await carregarConteudo(); } catch (e) { C = { paginas: {}, plano: { semanas: [] } }; }
      await Promise.all([carregarMembros(), carregarModelos()]); render(); return;
    }
    if (!m || m.papel !== 'admin') { app.innerHTML = '<div class="card"><h2>Acesso restrito</h2><p>Esta área é para administradores e líderes.</p><p><a href="index.html">Voltar ao estudo</a></p></div>'; return; }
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

  const pode = k => souAdmin || perms.has(k);
  function abas() {
    const bt = (k, t) => `<button class="btn ${aba === k ? 'pri' : ''}" data-aba="${k}">${t}</button>`;
    return `<div class="linha-acoes" style="margin-bottom:8px">
      ${bt('membros', souAdmin || perms.has('membros') ? '👥 Membros' : '👥 Meus liderados')}${bt('recados', '📣 Recados')}${bt('celulas', '🏠 Células')}${bt('discipulado', '🤝 Discipulado')}${bt('integracao', '🌱 Integração')}
      ${pode('agenda') ? bt('agenda', '📅 Agenda') : ''}${pode('oracao') ? bt('oracao', '🙏 Oração') : ''}${pode('testemunhos') ? bt('testemunhos', '✨ Testemunhos') : ''}
      ${souAdmin ? bt('igreja', '⛪ Igreja') + bt('planos', '📖 Planos') : ''}
      ${souSuper ? bt('igrejas', '🏢 Igrejas') + bt('planosApp', '📱 Planos do app') + bt('conteudo', '📚 Conteúdo') : ''}</div>`;
  }
  function ligarAbas() {
    app.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; render(); });
  }

  function render() {
    const tela = (id, fn) => { app.innerHTML = abas() + `<div id="${id}"></div>`; ligarAbas(); fn(); };
    if (!souAdmin && !['membros', 'recados', 'celulas', 'discipulado', 'integracao', 'agenda', 'oracao', 'testemunhos'].includes(aba)) aba = 'membros';
    if (aba === 'discipulado') return tela('discAdm', telaDiscipulado);
    if (aba === 'integracao') return tela('integAdm', telaIntegracao);
    if (aba === 'celulas') return tela('celulasAdm', telaCelulas);
    if (['agenda', 'oracao', 'testemunhos'].includes(aba) && !pode(aba)) aba = 'membros';
    if (aba === 'planos') return tela('planosAdm', telaPlanos);
    if (aba === 'recados') return tela('recadosAdm', telaRecados);
    if (aba === 'agenda') return tela('agendaAdm', telaAgenda);
    if (aba === 'oracao') return tela('oracaoAdm', telaOracao);
    if (aba === 'testemunhos') return tela('testAdm', telaTestemunhos);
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
      <h1>Olá, ${esc(eu.nome.split(' ')[0])}</h1>${!souAdmin && !perms.has('membros') ? '<p class="mut">Aqui estão as pessoas que estão sob o seu cuidado. O administrador define quem é liderado por quem.</p>' : ''}
      <div class="resumo">
        <div class="card"><b>${membros.length}</b>membros</div>
        <div class="card"><b>${ativos}</b>ativos</div>
        <div class="card"><b>${pend}</b>aguardando 1º acesso</div>
        <div class="card"><b>${par}</b>parados há 7+ dias</div>
      </div>

      ${incentivo()}
      <section class="card"><h2 style="margin-top:0">➕ Cadastrar ${souAdmin || perms.has('membros') ? 'membro' : 'liderado'}</h2>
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
      <p class="mut">Use <b>{nome}</b>, <b>{link}</b>, <b>{igreja}</b>, <b>{lider}</b> e <b>{semana}</b> no texto: eles são trocados automaticamente para cada pessoa.</p>
      <div id="modelos"></div>
      <div class="linha-acoes"><button class="btn" id="btNovoModelo">+ Nova mensagem</button><button class="btn" id="btPadrao">↺ Usar mensagens padrão</button></div>` : ''}`;
    ligarAbas();
    $('fNovo').onsubmit = cadastrar;
    $('fq').oninput = e => { filtro.q = e.target.value; tabela(); };
    $('ft').onchange = e => { filtro.tipo = e.target.value; tabela(); };
    if ($('btNovoModelo')) { $('btNovoModelo').onclick = () => editarModelo(null); $('btPadrao').onclick = restaurarModelos; listaModelos(); }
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
          <td data-l="Nome">${r.foto ? `<span class="mini-foto" data-foto="${esc(r.foto)}"></span>` : ''}<b>${esc(r.nome)}</b>${r.papel !== 'membro' ? ` <span class="tag">${esc(r.papel)}</span>` : ''}${r.lider_nome && (souAdmin || perms.has('membros')) ? `<br><span class="mut" style="font-size:12px">líder: ${esc(r.lider_nome)}</span>` : ''}${r.papel === 'lider' && (r.permissoes || []).length ? `<br><span class="mut" style="font-size:12px">pode: ${(r.permissoes || []).map(nomeModulo).map(esc).join(', ')}</span>` : ''}<br><span class="mut">${esc(telefoneFormatado(r.telefone))}</span></td>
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

  // "Quem precisa de incentivo hoje": parados, esfriando e quem ainda não entrou — com a mensagem certa
  function incentivo() {
    const dias = r => diasDesde(r.ultima_atividade || r.ultimo_acesso) ?? 999;
    const g = [
      ['🕊️ Ainda não fizeram o primeiro acesso', membros.filter(r => !r.ativado && diasDesde(r.criado_em) >= 2), /link/i],
      ['🧊 Parados há 7 dias ou mais', membros.filter(r => r.ativado && dias(r) >= 7 && r.membro_id !== eu.id), /falta/i],
      ['⏳ Esfriando (3 a 6 dias sem estudar)', membros.filter(r => r.ativado && dias(r) >= 3 && dias(r) < 7 && r.membro_id !== eu.id), /lembrete/i]
    ].filter(x => x[1].length);
    if (!g.length) return '<section class="card" style="margin-bottom:14px"><h2 style="margin-top:0">💛 Quem precisa de incentivo hoje</h2><p class="mut" style="margin:0">Ninguém atrasado. Glória a Deus! 🙌</p></section>';
    const modelo = re => modelos.find(m => re.test(m.titulo) || re.test(m.texto)) || modelos[0];
    return `<section class="card" style="margin-bottom:14px"><h2 style="margin-top:0">💛 Quem precisa de incentivo hoje</h2>
      ${g.map(([t, rs, re]) => { const m = modelo(re); return `<p style="margin:12px 0 6px"><b>${t}</b> <span class="mut">(${rs.length})</span></p><div class="linha-acoes">${rs.slice(0, 30).map(r =>
        m ? `<a class="btn zap peq" target="_blank" rel="noopener" href="${esc(zap(r.telefone, textoModelo(m, r)))}">💬 ${esc(r.nome.split(' ')[0])}</a>` : `<span class="pill">${esc(r.nome)}</span>`).join('')}</div>`; }).join('')}
      <p class="mut" style="font-size:13px;margin:10px 0 0">Cada botão abre o WhatsApp com a mensagem pronta. Você confere e envia.</p></section>`;
  }
  const MODELOS_PADRAO = [
    ['Convite de acesso', 'Olá, {nome}! 🙏 A {igreja} convidou você para estudar a Bíblia no app Bíblia Sagrada. Acesse pelo link abaixo, confirme seu nome e crie sua senha:\n{link}'],
    ['Lembrete', 'Olá, {nome}! Passando para lembrar do seu estudo bíblico. Separe alguns minutos hoje para estar com Deus. 📖 {link}'],
    ['Incentivo', '{nome}, "Lâmpada para os meus pés é tua palavra e luz para o meu caminho" (Salmos 119:105). Continue firme! 💛 {igreja}'],
    ['Sentimos sua falta', 'Oi, {nome}! Sentimos sua falta no estudo. Que tal voltar hoje? Estamos orando por você. 🙏 {lider} · {igreja}\n{link}'],
    ['Parabéns', 'Parabéns, {nome}! 🎉 Você está firme no estudo da Palavra. Que Deus continue falando ao seu coração! {igreja}']
  ];
  async function restaurarModelos() {
    if (!confirm('Trocar as mensagens prontas pelas mensagens padrão (com o nome da igreja)? As mensagens atuais serão apagadas.')) return;
    const { error: e1 } = await sb.from('mensagens_modelo').delete().eq('igreja_id', eu.igreja_id);
    if (e1) return alert(e1.message);
    const { error } = await sb.from('mensagens_modelo').insert(MODELOS_PADRAO.map(([titulo, texto], i) => ({ igreja_id: eu.igreja_id, titulo, texto, ordem: i + 1 })));
    if (error) return alert(error.message);
    await carregarModelos(); render(); alertaRapido('Mensagens atualizadas ✓');
  }

  function textoModelo(mod, r) {
    const semana = Math.min(totSem() || 1, (r.semanas_concluidas || 0) + 1);
    return mod.texto
      .replaceAll('{nome}', r.nome.split(' ')[0])
      .replaceAll('{link}', r.convite_token ? linkConvite(r.convite_token) : BASE + 'index.html')
      .replaceAll('{semana}', semana)
      .replaceAll('{igreja}', nomeIgreja || 'nossa igreja')
      .replaceAll('{lider}', eu.nome.split(' ')[0]);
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
        <label>Líder responsável</label><select id="eLider"><option value="">— nenhum —</option>${membros.filter(x => (x.papel === 'lider' || x.papel === 'admin') && x.membro_id !== r.membro_id).map(x => `<option value="${x.membro_id}" ${r.lider_id === x.membro_id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
        <div id="ePerms" class="${r.papel === 'lider' ? '' : 'oculto'}"><label style="margin-top:12px">O que este líder pode fazer no Painel</label>
          <div class="perms">${MODULOS.map(([k, t, d, pronto]) => `<label class="perm"><input type="checkbox" value="${k}" ${(r.permissoes || []).includes(k) ? 'checked' : ''}><span><b>${esc(t)}</b>${pronto ? '' : ' <span class="pill pend">em breve</span>'}<small>${esc(d)}</small></span></label>`).join('')}</div>
          <p class="mut" style="font-size:13px">Mudar perfil, senha ou remover pessoas continua só com o administrador. Áreas "em breve" já ficam liberadas e aparecem para o líder quando ficarem prontas.</p></div>
        <p class="erro" id="eErro"></p>
        <div class="linha-acoes"><button class="btn pri" id="eSalvar">Salvar</button><button class="btn" data-fechar>Cancelar</button></div>`);
      $('ePapel').onchange = () => $('ePerms').classList.toggle('oculto', $('ePapel').value !== 'lider');
      $('eSalvar').onclick = async () => {
        const upd = { nome: $('eNome').value.trim(), lider_id: $('eLider').value || null };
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
    const novo = { igreja_id: eu.igreja_id, nome, telefone: tel, papel: 'membro' };
    if (!souAdmin && !perms.has('membros')) novo.lider_id = eu.id;
    const { data, error } = await sb.from('membros').insert(novo).select('id').single();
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
