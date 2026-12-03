// Mostra as perguntas do quiz que cada estudo terá (e quantas frases foram rejeitadas).
// Uso: node scripts/verificar_quiz.js [--todas]
const fs = require('fs'), path = require('path');
global.window = { addEventListener() {} }; global.document = { addEventListener() {} }; global.navigator = {}; global.location = { protocol: 'file:' };
eval(fs.readFileSync(path.join(__dirname, '../assets/biblia.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '../assets/quiz.js'), 'utf8'));
const B = window.BS_BIBLIA, Q = window.BS_QUIZ, cache = {};
const livro = c => cache[c] ||= JSON.parse(fs.readFileSync(path.join(__dirname, `../assets/biblia/${c}.json`)));
const dir = path.join(__dirname, '../conteudo'); let pags = 0, com = 0, ok = 0, rej = 0; const rejeitadas = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md'))) {
  const partes = fs.readFileSync(path.join(dir, f), 'utf8').split(/^(?=# )/m).filter(p => p.startsWith('# '));
  for (const p of partes) {
    const tit = p.split('\n')[0]; if (tit.startsWith('# ❓')) continue; pags++;
    const c = Q.candidatas(p, B), boas = c.filter(o => Q.confere(o, livro(o.cod).c[o.c - 1]));
    c.filter(o => !boas.includes(o)).forEach(o => rejeitadas.push(`${tit.slice(2, 50)} | "${o.q}" (${o.cod} ${o.c}:${o.v1})`));
    ok += boas.length; rej += c.length - boas.length; if (boas.length >= 2) com++;
    if (process.argv.includes('--todas')) { console.log('\n' + tit); boas.forEach(o => console.log(`  ✓ "${o.q}" → ${B.nomeCap(o.cod + '.' + o.c)}:${o.v1}${o.v2 > o.v1 ? '-' + o.v2 : ''}`)); }
  }
}
if (process.argv.includes('--rejeitadas')) rejeitadas.forEach(r => console.log('  ✗ ' + r));
console.log(`\n${pags} estudos · ${com} com quiz (2+ frases) · ${ok} frases aprovadas · ${rej} rejeitadas`);
