// Planos de leitura do app (automáticos) — usado pelo app e pelo Painel ("Planos do app").
// Ajustes do dono da plataforma ficam em conteudo_config, chave 'planos_app' (JSON):
//   { ocultos: [id...], edits: { id: { titulo, desc, ritmos:[dias], itens:[{t,v}] } }, novos: [{ id:'app:...', titulo, desc, ritmos, itens }] }
(function () {
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const COMPLEMENTAR = 50;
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

  function item(C, x) {
    const B = window.BS_BIBLIA, cap = /^([1-3]?[A-Z]{2,3})\.(\d+)$/.exec(x);
    if (cap) return B.INFO[cap[1]] ? { t: 'c', v: x } : null;
    const n = norm(x), sl = Object.keys(C.paginas).find(k => norm(C.paginas[k].titulo) === n) || C.alias[n];
    return sl && C.paginas[sl] && C.paginas[sl].publicado !== false ? { t: 'p', v: sl } : null;
  }

  function base(C) {
    const B = window.BS_BIBLIA, pub = s => C.paginas[s] && C.paginas[s].publicado !== false;
    const capsDe = cods => cods.flatMap(c => Array.from({ length: B.INFO[c].k }, (_, i) => ({ t: 'c', v: c + '.' + (i + 1) })));
    const cods = B.LIVROS.map(l => l[0]);
    const cam = C.trilhas.filter(t => !(t.ordem >= COMPLEMENTAR));
    const sal = capsDe(['PSA']), prov = capsDe(['PRO']), sp = [];
    for (let i = 0, j = 0; i < sal.length || j < prov.length;) { for (let k = 0; k < 5 && i < sal.length; k++) sp.push(sal[i++]); if (j < prov.length) sp.push(prov[j++]); }
    const lista = [];
    JORNADAS.forEach(([id, titulo, desc, its, ritmos]) => { const itens = its.map(x => item(C, x)).filter((x, i, a) => x && a.findIndex(y => y && y.v === x.v) === i);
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
      itens: [...(item(C, 'Paulo') ? [item(C, 'Paulo')] : []), ...faixas('ACT:7-9 ACT:11-14 GAL ACT:15-17 1TH 2TH ACT:18-19 1CO 2CO ACT:20-20 ROM ACT:21-28 EPH PHP COL PHM 1TI TIT 2TI')], ritmos: [30, 60, 90] });
    lista.push({ id: 'auto:sp', grupo: 'leitura', titulo: 'Salmos e Provérbios', desc: 'Cinco salmos e um provérbio, alternados, para orar e viver com sabedoria.', itens: sp, ritmos: [31, 181] });
    return lista;
  }

  function config(C) { try { const j = JSON.parse((C && C.planosApp) || '{}'); return { ocultos: j.ocultos || [], edits: j.edits || {}, novos: j.novos || [] }; } catch (e) { return { ocultos: [], edits: {}, novos: [] }; } }
  const valido = (C, it) => it && (it.t === 'c' ? !!window.BS_BIBLIA.INFO[String(it.v).split('.')[0]] : !!(C.paginas[it.v] && C.paginas[it.v].publicado !== false));
  // Lista final: novos do app + automáticos com ajustes. Cada plano traz "oculto" e "editado".
  function catalogo(C) {
    const cfg = config(C), ocultos = new Set(cfg.ocultos);
    const novos = cfg.novos.map(n => ({ id: n.id, grupo: 'app', titulo: n.titulo, desc: n.desc || '', itens: (n.itens || []).filter(it => valido(C, it)), ritmos: (n.ritmos && n.ritmos.length ? n.ritmos : [30]), novo: true }));
    const auto = base(C).map(x => { const e = cfg.edits[x.id]; if (!e) return x;
      return { ...x, titulo: e.titulo || x.titulo, desc: e.desc != null ? e.desc : x.desc, ritmos: e.ritmos && e.ritmos.length ? e.ritmos : x.ritmos, itens: e.itens ? e.itens.filter(it => valido(C, it)) : x.itens, editado: true }; });
    return [...novos, ...auto].filter(x => x.itens.length).map(x => ({ ...x, oculto: ocultos.has(x.id) }));
  }
  window.BS_PLANOS = { item, base, catalogo, config };
})();
