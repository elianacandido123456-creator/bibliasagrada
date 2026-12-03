// Confere todas as referências bíblicas do conteúdo: livro, capítulo e versículo precisam existir.
// Uso: node scripts/verificar_referencias.js [arquivos.md...]   (sem argumentos: conteudo/*.md e assets/livros.js)
const fs = require('fs'), path = require('path');
global.window = { addEventListener() {} }; global.document = { addEventListener() {} }; global.navigator = {}; global.location = { protocol: 'file:' };
eval(fs.readFileSync(path.join(__dirname, '../assets/biblia.js'), 'utf8'));
const B = window.BS_BIBLIA, cache = {};
const livro = c => cache[c] ||= JSON.parse(fs.readFileSync(path.join(__dirname, `../assets/biblia/${c}.json`)));
let arqs = process.argv.slice(2);
if (!arqs.length) arqs = fs.readdirSync(path.join(__dirname, '../conteudo')).filter(f => f.endsWith('.md')).map(f => path.join(__dirname, '../conteudo', f)).concat(path.join(__dirname, '../assets/livros.js'), path.join(__dirname, '../assets/glossario.js'), path.join(__dirname, '../assets/citacoes.js'));
let total = 0, erros = 0;
for (const a of arqs) {
  B.inicio();
  fs.readFileSync(a, 'utf8').split('\n').forEach((linha, i) => {
    if (/^#{1,3} /.test(linha)) B.cabecalho(linha);
    const h = B.linkar(linha);
    for (const m of h.matchAll(/data-r="([^"]+)">([^<]*)</g)) {
      total++;
      const [cod, c, v1, v2] = m[1].split('.'), vs = livro(cod).c[+c - 1];
      const ruim = !vs || [v1, v2].filter(Boolean).some(v => !vs[+v - 1] && vs[+v - 1] !== '' ) || (v1 && v2 && +v2 < +v1);
      if (ruim) { erros++; console.log(`${path.basename(a)}:${i + 1}  ${m[2]}  → não existe`); }
    }
  });
}
console.log(`\n${total} referências conferidas, ${erros} com problema.`);
process.exit(erros ? 1 : 0);
