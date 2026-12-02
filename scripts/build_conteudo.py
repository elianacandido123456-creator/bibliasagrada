#!/usr/bin/env python3
"""Gera assets/conteudo.json a partir dos arquivos .md da pasta conteudo/.
Uso: python3 scripts/build_conteudo.py  (rodar na raiz do projeto)
"""
import json, re, unicodedata, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CONT = RAIZ / 'conteudo'

def norm(t):
    t = unicodedata.normalize('NFD', t)
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', ' ', t.lower()).strip()

def slug(t):
    return norm(t).replace(' ', '-')

MINUSC = {'e', 'de', 'da', 'do', 'das', 'dos', 'a', 'o', 'as', 'os', 'em', 'no', 'na', 'ao'}
def titulo_bonito(t):
    pal = t.lower().split()
    return ' '.join(p if (i and p in MINUSC) else p[:1].upper() + p[1:] for i, p in enumerate(pal))

TIPOS = {'👤': 'pessoa', '🧵': 'tema', '📍': 'lugar'}

paginas, ordem_genesis = {}, []

def add(slug_, **kw):
    assert slug_ not in paginas, slug_
    paginas[slug_] = kw

# ---------- Trilha Jesus ----------
md = (CONT / 'jesus.md').read_text()
secoes = re.split(r'(?m)^## ', md)
ordem_jesus, plano = [], None
for s in secoes:
    if not s.strip():
        continue
    tit, corpo = s.split('\n', 1)
    tit = tit.strip()
    if tit.startswith('Plano de estudo'):
        plano = corpo
        continue
    sl = 'j-' + slug(tit)
    add(sl, titulo=tit, tipo='estudo', trilha='jesus', md=corpo.strip())
    ordem_jesus.append(sl)

# plano de semanas
semanas = []
for m in re.finditer(r'^- \[ \] \*\*Semana (\d+): (.+?)\*\* \((.+?)\)\n((?:    - .+\n?)*)', plano, re.M):
    semanas.append({'n': int(m.group(1)), 'titulo': m.group(2), 'leitura': m.group(3),
                    'perguntas': [q.strip()[2:] for q in m.group(4).splitlines() if q.strip()]})
extra_plano = plano[plano.index('**Método diário'):].strip()

# ---------- Trilha Gênesis ----------
for f in sorted(CONT.glob('onda1_parte*.md')):
    txt = f.read_text()
    blocos = re.split(r'(?m)^# ', txt)
    for b in blocos:
        if not b.strip():
            continue
        cab, corpo = (b.split('\n', 1) + [''])[:2]
        cab = cab.strip()
        if cab.startswith('Onda '):
            continue
        emoji = cab[:1]
        resto = cab[1:].strip() if emoji in TIPOS else cab
        corpo = re.sub(r'\n-{3,}\n-{3,}\s*$', '\n', corpo).strip()
        corpo = re.sub(r'\n---\s*$', '', corpo).strip()
        if resto.upper().startswith('LUGARES DE'):
            for sub in re.split(r'(?m)^## ', corpo)[1:]:
                t2, c2 = sub.split('\n', 1)
                nome = titulo_bonito(t2.replace('📍', '').strip())
                sl = slug(nome)
                add(sl, titulo=nome, tipo='lugar', trilha='genesis', md=c2.strip())
                ordem_genesis.append(sl)
            continue
        tipo = TIPOS.get(emoji, 'estudo')
        if resto.upper().startswith('TEMA:'):
            resto = resto[5:].strip()
        nome, _, sub = resto.partition(':')
        nome = titulo_bonito(nome.strip())
        sl = slug(nome)
        add(sl, titulo=nome, subtitulo=sub.strip(), tipo=tipo, trilha='genesis', md=corpo)
        ordem_genesis.append(sl)

# ---------- Índice de links [[...]] ----------
alias = {}
def reg(chave, sl):
    alias.setdefault(norm(chave), sl)

for sl, p in paginas.items():
    reg(p['titulo'], sl)
    base = p['titulo'].split(':')[0].split('?')[0]
    reg(base, sl)
    reg(re.sub(r'^(a|as|o|os) ', '', base, flags=re.I), sl)
    if ' e ' in p['titulo'] and p['tipo'] == 'pessoa':
        for parte in p['titulo'].split(' e '):
            reg(parte, sl)

MANUAL = {
    'Jesus': 'j-por-que-jesus-e-deus',
    'Pecado': 'j-o-pecado-o-que-e-o-que-causa-e-como-jesus-nos-liberta',
    'Graça': 'j-a-graca-imerecida-e-a-seguranca-da-salvacao',
    'Justificação pela fé': 'j-a-graca-imerecida-e-a-seguranca-da-salvacao',
    'Misericórdia': 'j-a-misericordia',
    'Fé': 'j-fe', 'Oração': 'j-oracao',
    'Por que existe o mal': 'j-por-que-existe-o-mal-por-que-ha-doencas-e-criancas-morrem',
    'As promessas do Messias': 'j-as-promessas-do-messias-epoca-por-epoca',
    'Dízimos, ofertas e dinheiro': 'j-jesus-sobre-dizimos-ofertas-e-dinheiro',
    'Pentecostes e a Igreja': 'j-pentecostes-e-o-nascimento-da-igreja',
    'Igreja': 'j-pentecostes-e-o-nascimento-da-igreja',
    'A tentação no deserto': 'j-a-tentacao-no-deserto',
    'Batismo': 'j-joao-batista-e-o-batismo-de-jesus',
    'Santa Ceia': 'j-a-pascoa-cristo-o-nosso-cordeiro',
    'Páscoa': 'j-a-pascoa-cristo-o-nosso-cordeiro',
    'Ressurreição': 'j-a-ressurreicao-e-a-ascensao',
    'A samaritana': 'j-o-inicio-do-ministerio',
    'Perdão': 'j-os-principais-ensinamentos-de-jesus',
    'Arrependimento': 'j-os-principais-ensinamentos-de-jesus',
    'Jesus, nosso sumo sacerdote': 'j-por-que-jesus-e-deus',
    'Os heróis da fé': 'j-fe',
    'Intimidade com Deus': 'j-oracao',
    'Monte Moriá': 'abraao', 'Ur': 'ur-dos-caldeus', 'As doze tribos': 'as-doze-tribos-de-israel', 'Sodoma e Gomorra': 'lo',
    'Sacrifício e sangue': 'j-por-que-ele-teve-que-morrer-e-se-entregar-por-nos',
    'Cordeiro': 'j-a-pascoa-cristo-o-nosso-cordeiro',
}
for k, v in MANUAL.items():
    if v in paginas:
        alias[norm(k)] = v
        paginas[v].setdefault('aliases', []).append(k)

# ---------- Ordem cronológica e seções ----------
SECOES_GENESIS = [
    ('As origens (Gênesis 1–11)', ['a-criacao', 'eden', 'adao-e-eva', 'caim-e-abel', 'enoque', 'noe', 'as-aliancas', 'a-torre-de-babel']),
    ('Abraão (Gênesis 11–25)', ['ur-dos-caldeus', 'abraao', 'canaa-a-terra-prometida', 'betel-a-casa-de-deus', 'lo', 'melquisedeque', 'hebrom', 'sara', 'agar-e-ismael']),
    ('Isaque e Jacó (Gênesis 25–36)', ['isaque-e-rebeca', 'esau', 'jaco', 'raquel-e-lia']),
    ('José e as doze tribos (Gênesis 37–50)', ['jose', 'juda', 'as-doze-tribos-de-israel']),
]
SECOES_JESUS = [
    ('Começando', ['j-introducao', 'j-o-plano-de-deus-para-a-sua-vida']),
    ('Antes de Jesus: as promessas', ['j-as-promessas-do-messias-epoca-por-epoca', 'j-figuras-de-jesus-no-antigo-testamento', 'j-a-pascoa-cristo-o-nosso-cordeiro']),
    ('Quem é Jesus', ['j-por-que-jesus-e-deus', 'j-para-que-ele-veio']),
    ('A vida de Jesus', ['j-o-nascimento-e-a-infancia-de-jesus', 'j-joao-batista-e-o-batismo-de-jesus', 'j-a-tentacao-no-deserto', 'j-o-inicio-do-ministerio', 'j-os-milagres-e-o-que-revelam', 'j-os-principais-ensinamentos-de-jesus', 'j-jesus-sobre-dizimos-ofertas-e-dinheiro', 'j-quem-dizem-que-eu-sou-a-transfiguracao-e-o-caminho-para-jerusalem', 'j-a-ultima-semana-em-jerusalem']),
    ('A cruz e a ressurreição', ['j-prisao-julgamentos-e-crucificacao', 'j-por-que-ele-teve-que-morrer-e-se-entregar-por-nos', 'j-a-descida-ao-mundo-dos-mortos', 'j-a-ressurreicao-e-a-ascensao']),
    ('A Igreja e a salvação', ['j-pentecostes-e-o-nascimento-da-igreja', 'j-a-graca-imerecida-e-a-seguranca-da-salvacao', 'j-a-misericordia', 'j-quem-serao-salvos']),
    ('A vida com Cristo', ['j-quem-eu-sou-em-cristo', 'j-como-buscar-o-espirito-santo', 'j-o-espirito-santo-habita-em-mim', 'j-o-fruto-do-espirito', 'j-os-dons-espirituais', 'j-o-pecado-o-que-e-o-que-causa-e-como-jesus-nos-liberta', 'j-por-que-existe-o-mal-por-que-ha-doencas-e-criancas-morrem', 'j-separacao-e-santificacao', 'j-oracao', 'j-fe', 'j-negue-se-a-si-mesmo-tome-a-sua-cruz-e-siga-me', 'j-para-que-fomos-chamados-imitadores-de-cristo']),
    ('O fim e o recomeço', ['j-a-volta-de-jesus']),
]
def aplicar(secoes, ordem_atual):
    nova = [s for _, lst in secoes for s in lst]
    assert sorted(nova) == sorted(ordem_atual), set(nova) ^ set(ordem_atual)
    for sec, lst in secoes:
        for sl in lst:
            paginas[sl]['secao'] = sec
    for i, sl in enumerate(nova):
        paginas[sl]['ordem'] = i + 1
    return nova
ordem_genesis = aplicar(SECOES_GENESIS, ordem_genesis)
ordem_jesus = aplicar(SECOES_JESUS, ordem_jesus)

# validação: links que não resolvem
faltando = {}
for sl, p in paginas.items():
    for m in re.finditer(r'\[\[([^\]|]+)(?:\|[^\]]+)?\]\]', p['md']):
        if norm(m.group(1)) not in alias:
            faltando[m.group(1)] = faltando.get(m.group(1), 0) + 1

saida = {
    'versao': 1,
    'trilhas': [
        {'id': 'genesis', 'titulo': 'Gênesis: as origens',
         'descricao': 'Da criação a José, em ordem cronológica: pessoas, temas e lugares ligados entre si.',
         'paginas': ordem_genesis},
        {'id': 'jesus', 'titulo': 'Jesus: Da Promessa à Volta',
         'descricao': 'Das promessas do Antigo Testamento à volta de Cristo, em ordem cronológica.',
         'paginas': ordem_jesus},
    ],
    'paginas': paginas,
    'alias': alias,
    'plano': {'titulo': f'Plano de estudo de {len(semanas)} semanas', 'semanas': semanas, 'rodape': extra_plano},
}
(RAIZ / 'assets' / 'conteudo.json').write_text(json.dumps(saida, ensure_ascii=False, separators=(',', ':')))
print(f'Páginas: {len(paginas)} (Jesus {len(ordem_jesus)}, Gênesis {len(ordem_genesis)}) · semanas: {len(semanas)}')
print(f'Links sem página ainda ({len(faltando)}):', ', '.join(sorted(faltando)))
