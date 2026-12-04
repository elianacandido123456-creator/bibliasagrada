// Página pública de inscrição (sem login): formulário por link e página do participante com o QR
(function () {
  const { sb, esc } = BS, app = document.getElementById('app'), $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search), token = q.get('f'), codigo = q.get('c');
  const INFO = [['local', '📍 Local'], ['horario', '🗓️ Datas e horários'], ['saida', '🚌 Saída'], ['chegada', '🚌 Chegada / volta'], ['levar', '🎒 O que levar'], ['nao_levar', '🚫 O que NÃO levar'],
    ['valor', '💰 Valor'], ['pix', '💳 Como pagar'], ['avisos', '📣 Avisos']];
  // links colados nas informações viram clicáveis (só https)
  const linkar = t => esc(t).replace(/https:\/\/[^\s<>"']+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  const topo = (ig, cor, logo) => { if (cor) BS.aplicarCorIgreja(cor);
    const u = logo ? sb.storage.from('igrejas-publico').getPublicUrl(logo).data.publicUrl : '';
    return `<div class="conv-topo"><div class="igreja-logo peq">${u ? `<img src="${esc(u)}" alt="">` : '⛪'}</div><b>${esc(ig || '')}</b></div>`; };
  const infoHtml = (info, dt) => { const l = INFO.filter(([k]) => info && info[k]); return l.length || dt ? `<div class="card info-ev" style="margin:12px 0">${dt ? `<p><b>📅 Data</b>${esc(new Date(dt + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</p>` : ''}${l.map(([k, t]) => `<p><b>${t}</b>${linkar(info[k])}</p>`).join('')}</div>` : ''; };

  async function participante() {
    const { data, error } = await sb.rpc('inscricao_publica', { p_codigo: codigo }); const x = data && data[0];
    if (error || !x) { app.innerHTML = '<h1>Inscrição não encontrada</h1><p class="mut">Confira o link.</p>'; return; }
    document.title = x.titulo;
    const ST = { pendente: x.tipo === 'membro' ? '⏳ Recebido · aguardando aprovação' : '⏳ Recebida', confirmada: '✅ Confirmada', aprovada: '✅ Aprovado', cancelada: '❌ Cancelada', recusada: '❌ Não aprovado' };
    const PG = { pendente: '💰 Pagamento pendente', parcial: '💰 Pagamento parcial', pago: '✅ Pago', isento: '✅ Isento' };
    app.innerHTML = topo(x.igreja, x.igreja_cor, x.igreja_logo) + `<h1 style="margin-bottom:4px">${esc(x.titulo)}</h1><p style="font-size:20px;margin:0"><b>${esc(x.nome)}</b></p>
      <p style="margin:6px 0">${ST[x.status] || esc(x.status)}${x.tipo === 'evento' ? ' · ' + (PG[x.pagamento] || '') + (x.valor_pago > 0 ? ` (R$ ${Number(x.valor_pago).toFixed(2).replace('.', ',')})` : '') : ''}${x.presente_em ? ' · ✓ check-in feito' : ''}</p>
      ${x.tipo === 'evento' ? `<div style="text-align:center;margin:14px 0"><div class="qr-box">${await BS.qrSvg(codigo, 230)}</div><p class="mut">Apresente este QR Code na chegada (check-in).<br><b>Salve esta página</b> nos favoritos ou tire um print.</p></div>` : '<p class="mut">Você vai receber pelo WhatsApp o link para criar sua senha no app assim que o cadastro for aprovado.</p>'}
      ${infoHtml(x.info, x.data_evento)}`;
  }

  async function formulario() {
    const { data, error } = await sb.rpc('form_publico', { p_token: token }); const f = data && data[0];
    if (error || !f) { app.innerHTML = '<h1>Formulário não encontrado</h1><p class="mut">Confira o link com quem enviou.</p>'; return; }
    document.title = f.titulo;
    const salvo = (() => { try { return localStorage.getItem('bs-insc-' + f.id); } catch (e) { return null; } })();
    const cab = topo(f.igreja, f.igreja_cor, f.igreja_logo) + `<h1 style="margin-bottom:4px">${esc(f.titulo)}</h1>${f.unidade ? `<p class="mut" style="margin:0">⛪ ${esc(f.unidade)}</p>` : ''}${f.descricao ? `<p style="white-space:pre-wrap">${esc(f.descricao)}</p>` : ''}${infoHtml(f.info, f.data_evento)}`;
    if (!f.aberto_agora) { app.innerHTML = cab + `<div class="card"><b>As inscrições estão encerradas.</b>${f.vagas_restantes === 0 ? '<p class="mut" style="margin:4px 0 0">As vagas acabaram.</p>' : ''}</div>${salvo ? `<p><a class="btn" href="?c=${esc(salvo)}">Ver minha inscrição</a></p>` : ''}`; return; }
    const tem = k => (f.campos || []).find(c => c.k === k), obr = k => tem(k) && tem(k).obr ? 'required' : '', R = k => tem(k) && tem(k).obr ? ' *' : '';
    const xs = (f.campos || []).filter(c => /^x\d$/.test(c.k));
    app.innerHTML = cab + `${salvo ? `<div class="card" style="margin-bottom:12px">Você já se inscreveu neste aparelho. <a href="?c=${esc(salvo)}">Ver minha inscrição</a></div>` : ''}
      ${f.vagas_restantes != null ? `<p class="mut">${f.vagas_restantes} vaga(s) restante(s)</p>` : ''}
      <form id="fi" class="card" novalidate>
        ${tem('foto') ? `<label>Sua foto${R('foto')}</label>${BS.campoFoto('fFoto', 'Rosto de frente, com boa luz. Usada no crachá.')}` : ''}
        <label for="iN">Nome completo *</label><input id="iN" maxlength="120" required autocomplete="name">
        <label for="iT">WhatsApp com DDD *</label><input id="iT" inputmode="tel" required autocomplete="tel" placeholder="(21) 99999-9999">
        ${tem('email') ? `<label for="iE">E-mail${R('email')}</label><input id="iE" type="email" maxlength="160" ${obr('email')} autocomplete="email">` : ''}
        <div class="grade">${tem('nascimento') ? `<div><label for="iD">Nascimento${R('nascimento')}</label><input id="iD" type="date" ${obr('nascimento')}></div>` : ''}
          ${tem('sexo') ? `<div><label for="iS">Sexo${R('sexo')}</label><select id="iS" ${obr('sexo')}><option value="">—</option><option value="F">Feminino</option><option value="M">Masculino</option></select></div>` : ''}</div>
        ${tem('endereco') ? `<label for="iC">CEP${R('endereco')}</label><input id="iC" inputmode="numeric" maxlength="9" ${obr('endereco')} placeholder="00000-000" autocomplete="postal-code"><small class="mut" id="iCe"></small>
          <label for="iL">Rua</label><input id="iL" maxlength="160"><div class="grade"><div><label for="iNu">Número</label><input id="iNu" maxlength="20"></div><div><label for="iCo">Complemento</label><input id="iCo" maxlength="80"></div></div>
          <div class="grade"><div><label for="iB">Bairro</label><input id="iB" maxlength="80"></div><div><label for="iCi">Cidade</label><input id="iCi" maxlength="80"></div><div><label for="iU">UF</label><input id="iU" maxlength="2" style="text-transform:uppercase"></div></div>` : ''}
        ${tem('lider') ? `<label for="iLi">Seu líder / célula${R('lider')}</label><input id="iLi" maxlength="120" ${obr('lider')}>` : ''}
        ${tem('conjuge') ? `<div class="grade"><div><label for="iCj">Nome do cônjuge${R('conjuge')}</label><input id="iCj" maxlength="120" ${obr('conjuge')}></div><div><label for="iCt">WhatsApp do cônjuge</label><input id="iCt" inputmode="tel"></div></div>` : ''}
        ${tem('tempo_casados') ? `<label for="iTc">Tempo de casados${R('tempo_casados')}</label><input id="iTc" maxlength="40" ${obr('tempo_casados')}>` : ''}
        ${tem('igreja_origem') ? `<label for="iIo">Igreja de origem${R('igreja_origem')}</label><input id="iIo" maxlength="120" ${obr('igreja_origem')}>` : ''}
        ${tem('camiseta') ? `<label for="iCa">Tamanho de camiseta${R('camiseta')}</label><select id="iCa" ${obr('camiseta')}><option value="">—</option>${['PP', 'P', 'M', 'G', 'GG', 'XG', 'Infantil'].map(t => `<option>${t}</option>`).join('')}</select>` : ''}
        ${tem('emergencia') ? `<div class="grade"><div><label for="iEn">Contato de emergência${R('emergencia')}</label><input id="iEn" maxlength="120" ${obr('emergencia')} placeholder="Nome"></div><div><label for="iEt">Telefone</label><input id="iEt" inputmode="tel" ${obr('emergencia')}></div></div>` : ''}
        ${tem('saude') ? `<h3 style="margin-bottom:0">🩺 Saúde</h3><p class="mut" style="margin-top:2px;font-size:13px">Só a equipe responsável vê.</p><label for="iAl">Alergias${R('saude')}</label><input id="iAl" maxlength="800" ${obr('saude')} placeholder="Se não tiver, escreva: nenhuma">
          <label for="iMe">Medicamentos de uso contínuo</label><input id="iMe" maxlength="800"><label for="iRe">Restrições alimentares</label><input id="iRe" maxlength="800"><label for="iCd">Condições de saúde que a equipe deve saber</label><input id="iCd" maxlength="800"><label for="iPs">Plano de saúde</label><input id="iPs" maxlength="200">` : ''}
        ${xs.map(c => `<label for="i_${c.k}">${esc(c.rot)}${c.obr ? ' *' : ''}</label><textarea id="i_${c.k}" maxlength="500" style="min-height:50px" ${c.obr ? 'required' : ''}></textarea>`).join('')}
        ${tem('autorizacao') ? `<div id="iAut" class="card oculto" style="background:var(--bg);margin-top:10px"><b>Menor de idade: autorização do responsável</b><div class="grade"><div><label for="iAn">Nome do responsável</label><input id="iAn" maxlength="120"></div><div><label for="iAt">WhatsApp do responsável</label><input id="iAt" inputmode="tel"></div></div>
          <label class="perm"><input type="checkbox" id="iAo"><span>Eu, responsável, autorizo a participação.</span></label></div>` : ''}
        <label class="perm" style="margin-top:12px"><input type="checkbox" id="iLg"><span>Autorizo o uso dos meus dados para esta inscrição. <a href="termos.html" target="_blank" rel="noopener">Privacidade</a></span></label>
        <p class="erro" id="iErro"></p><button class="btn pri" style="width:100%">${f.tipo === 'membro' ? 'Enviar cadastro' : 'Fazer inscrição'}</button></form>`;
    const foto = tem('foto') ? BS.ligarCampoFoto('fFoto', 480) : null;
    if ($('iC')) $('iC').oninput = async e => { const c = e.target.value.replace(/\D/g, ''); if (c.length !== 8) return; $('iCe').textContent = 'Buscando endereço…';
      const r = await BS.buscarCep(c); $('iCe').textContent = r ? '' : 'CEP não encontrado. Preencha à mão.'; if (r) { $('iL').value = r.logradouro; $('iB').value = r.bairro; $('iCi').value = r.cidade; $('iU').value = r.uf; $('iNu').focus(); } };
    const idade = () => { const d = $('iD') && $('iD').value; return d ? Math.floor((Date.now() - new Date(d + 'T12:00')) / 31557600000) : null; };
    if ($('iD') && $('iAut')) $('iD').onchange = () => { const i = idade(); $('iAut').classList.toggle('oculto', !(i !== null && i < 18)); };
    const v = id => ($(id) ? $(id).value.trim() : '');
    $('fi').onsubmit = async e => {
      e.preventDefault(); const bt = e.target.querySelector('button.pri'), err = t => { $('iErro').textContent = t; bt.disabled = false; };
      const falta = [...e.target.querySelectorAll('[required]')].find(el => !el.value.trim()); if (falta) { falta.focus(); return err('Preencha os campos com *.'); }
      if (tem('foto') && tem('foto').obr && !foto.blob()) return err('Tire ou escolha a sua foto.');
      const i = idade(); if ($('iAut') && i !== null && i < 18 && (!v('iAn') || !$('iAo').checked)) return err('Menor de idade: preencha a autorização do responsável.');
      if (!$('iLg').checked) return err('Marque a autorização de uso dos dados.');
      bt.disabled = true; bt.textContent = 'Enviando…';
      let caminho = null;
      if (foto && foto.blob()) { caminho = `${f.igreja_id}/inscricoes/${f.id}/${crypto.randomUUID()}.jpg`;
        const { error: e1 } = await sb.storage.from('inscricoes').upload(caminho, foto.blob(), { contentType: 'image/jpeg' });
        if (e1) { bt.textContent = 'Tentar de novo'; return err('Não foi possível enviar a foto. Tente de novo.'); } }
      const dados = {}; const put = (k, val) => { if (val) dados[k] = val; };
      put('lider', v('iLi')); put('conjuge_nome', v('iCj')); put('conjuge_tel', v('iCt')); put('tempo_casados', v('iTc')); put('igreja_origem', v('iIo')); put('camiseta', v('iCa'));
      put('emergencia_nome', v('iEn')); put('emergencia_tel', v('iEt')); if ($('iAut') && !$('iAut').classList.contains('oculto')) { put('autorizacao_nome', v('iAn')); put('autorizacao_tel', v('iAt')); put('autorizacao_ok', $('iAo').checked ? 'sim' : ''); }
      xs.forEach(c => put(c.k, v('i_' + c.k)));
      const { data: cod, error: e2 } = await sb.rpc('inscrever', { p_token: token, p_dados: { nome: v('iN'), telefone: v('iT'), email: v('iE'), nascimento: v('iD'), sexo: v('iS'), cep: v('iC'), foto: caminho,
        endereco: { logradouro: v('iL'), numero: v('iNu'), complemento: v('iCo'), bairro: v('iB'), cidade: v('iCi'), uf: v('iU').toUpperCase() }, dados,
        saude: { alergias: v('iAl'), medicamentos: v('iMe'), restricoes: v('iRe'), condicoes: v('iCd'), plano_saude: v('iPs') } } });
      if (e2) { bt.textContent = 'Tentar de novo'; return err(e2.message); }
      try { localStorage.setItem('bs-insc-' + f.id, cod); } catch (x) {}
      location.href = '?c=' + cod;
    };
  }
  if (codigo) participante(); else if (token) formulario(); else app.innerHTML = '<h1>Link incompleto</h1>';
})();
