# Confere se todo [[link]] dos arquivos aponta para uma página existente (título ou apelido).
import re, glob, unicodedata, json, sys
def n(x): return unicodedata.normalize('NFD', x.lower()).encode('ascii', 'ignore').decode().strip()
keys = set()
for f in glob.glob('conteudo/*.md'):
    s = open(f).read()
    for h in re.findall(r'(?m)^#{1,2} (?:[👤🧵📍❓]+)\s*(?:TEMA:\s*)?(.+)$', s):
        keys.add(n(h)); keys.add(n(h.split(':')[0])); keys.add(n(re.sub(r'^(a|as|o|os) ', '', h.split(':')[0], flags=re.I)))
    for a in re.findall(r'aliases:\s*(.*?)-->', s): keys |= {n(x) for x in a.split(',')}
j = json.load(open('assets/conteudo.json'))
for p in j['paginas'].values(): keys.add(n(p['titulo'])); keys |= {n(a) for a in p.get('aliases', [])}
falta = 0
for f in (sys.argv[1:] or glob.glob('conteudo/*.md')):
    for t in sorted({t for t in re.findall(r'\[\[([^\]|]+)', open(f).read())}):
        if n(t) not in keys: print(f, '→', t); falta += 1
print('links sem página:', falta)
