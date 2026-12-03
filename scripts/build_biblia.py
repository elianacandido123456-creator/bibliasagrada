# Converte a Bíblia Livre (BLIVRE, textos/f4/tr) em assets/biblia/<COD>.json
# Fonte: https://github.com/blivre/biblialivre  — Licença CC BY 3.0 Brasil
# Formato de saída: {"n": nome, "c": [[v1, v2, ...], ...], "t": {"3": "título do salmo"}}
# Palavras acrescentadas pelos tradutores ficam entre { } (exibidas em itálico).
import json, os, re, sys

ORDEM = ("GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN "
         "HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI "
         "TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV").split()

def limpa(t):
    t = re.sub(r'\s*\*added', '', t)
    if t.count('{') != t.count('}') or re.search(r'\{[^}]*\{', t): t = t.replace('{', '').replace('}', '')
    return re.sub(r'\s+', ' ', t).strip()

def ler(caminho):
    linhas = open(caminho, encoding='utf-8-sig').read().split('\n')
    meta, versos, titulos = {}, {}, {}
    i, atual, modo, buf, pend_tit = 0, None, None, [], None
    def fecha():
        if atual: versos[atual] = limpa(re.sub(r'\s+', ' ', ''.join(buf)).replace('{ ', '{').replace(' }', '}').replace(' ,', ',').replace(' .', '.').replace(' ;', ';').replace(' :', ':').strip())
    while i < len(linhas):
        l = linhas[i].rstrip() if linhas[i].strip().startswith('\\') else linhas[i]
        m = re.match(r'\\(name-long|name-short|abbreviation|ubs-code)$', l)
        if m:
            meta[m.group(1)] = linhas[i + 1].strip(); i += 3; continue
        if l.startswith('\\v '):
            fecha(); _, c, v = l[3:].strip().rsplit('.', 2)
            atual, buf = (int(c), int(v)), []
            if pend_tit: titulos[int(c)] = pend_tit; pend_tit = None
            i += 1; continue
        if l in ('\\fn', '\\key', '\\ref'):
            fim = '\\*' + l[1:]
            while i < len(linhas) and linhas[i].strip() != fim: i += 1
            i += 1; continue
        if l == '\\psalm-title':
            t = []; i += 1
            while linhas[i].strip() != '\\*psalm-title': t.append(linhas[i]); i += 1
            pend_tit = re.sub(r'\s+', ' ', ' '.join(t)).strip(); i += 1; continue
        if l == '\\added': buf.append(' {'); i += 1; continue
        if l.startswith('\\*added'): buf.append('}' + l[7:] + ' '); i += 1; continue
        if l.startswith('\\'): print('marcador desconhecido', caminho, l); i += 1; continue
        buf.append(l + ' '); i += 1
    fecha()
    caps = max(c for c, _ in versos)
    out = []
    for c in range(1, caps + 1):
        nv = max([v for cc, v in versos if cc == c] or [0])
        out.append([versos.get((c, v), '') for v in range(1, nv + 1)])
    return meta, out, titulos

# Restos de notas de rodapé que vazaram para o texto na fonte (conferidos à mão)
CORRECOES = {
    ('ROM', 5, 1): 'Portanto, visto que somos justificados pela fé, temos paz com Deus, por meio do nosso Senhor Jesus Cristo.',
    ('1CO', 13, 10): 'Mas quando vier o {que é} completo, então o que é em parte será aniquilado.',
}

def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    livros = {}
    for f in sorted(os.listdir(src)):
        meta, caps, tit = ler(os.path.join(src, f))
        cod = meta['ubs-code']
        livros[cod] = (meta['name-short'], len(caps))
        for (cc, c, v), t in CORRECOES.items():
            if cc == cod: caps[c - 1][v - 1] = t
        d = {'n': meta['name-short'], 'c': caps}
        if tit: d['t'] = {str(k): v for k, v in tit.items()}
        json.dump(d, open(os.path.join(dst, cod + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps([[c, livros[c][0], livros[c][1]] for c in ORDEM], ensure_ascii=False, separators=(',', ':')))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
