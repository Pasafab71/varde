// Verifica dei GESTI dell'interfaccia, sul modello di Fjorden. Uso: npm run gesti
//
// ⚠️ Non misura la qualità: conta le cose che non devono esserci, e fallisce se ne trova. I controlli
// sono grezzi apposta: devono accorgersi di una schermata scritta distrattamente, non certificare
// che tutto funzioni. Quello lo fanno i test di montaggio (*.render.test.tsx).

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../apps/web/src', import.meta.url));

function sorgenti(dir) {
  const out = [];
  for (const voce of readdirSync(dir)) {
    const p = join(dir, voce);
    if (statSync(p).isDirectory()) {
      if (voce !== 'test') out.push(...sorgenti(p));
      continue;
    }
    if (/\.tsx?$/.test(voce) && !/\.test\.tsx?$/.test(voce)) out.push(p);
  }
  return out;
}

/** Il codice senza commenti né stringhe: un `alert(` citato in un commento non è un `alert`. */
function codice(testo) {
  return testo
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/`(?:[^`\\]|\\.)*`/g, '``')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
}

// Percorsi sempre con «/», anche su Windows: le eccezioni qui sotto li confrontano così.
const FILE = sorgenti(SRC).map((p) => ({ p: relative(SRC, p).split(sep).join('/'), testo: readFileSync(p, 'utf8') }));
const CSS = readFileSync(join(SRC, 'styles.css'), 'utf8');
// Il foglio del pannello di Outlook non ha blocchi di token: lì ogni colore scritto a mano è un errore.
const CSS_PANNELLO = readFileSync(join(SRC, 'outlook', 'pannello.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Il CSS fuori dai due blocchi di token: lì un colore scritto a mano è un errore. */
function cssFuoriDaiToken() {
  let resto = CSS;
  for (const sel of [':root {', ':root[data-tema="scuro"] {']) {
    const i = resto.indexOf(sel);
    const fine = resto.indexOf('\n}', i);
    resto = resto.slice(0, i) + resto.slice(fine + 2);
  }
  return resto.replace(/\/\*[\s\S]*?\*\//g, '');
}

function trova(re, filtro = () => true) {
  const dove = [];
  for (const { p, testo } of FILE) {
    if (!filtro(p)) continue;
    const n = codice(testo).match(re)?.length ?? 0;
    if (n) dove.push(`${p} (${n})`);
  }
  return dove;
}

const CONTROLLI = [
  ['alert( nei componenti', trova(/(?<![.\w])alert\s*\(/g)],
  ['confirm( nei componenti', trova(/(?<![.\w])confirm\s*\(/g)],
  ['prompt( nei componenti', trova(/(?<![.\w])prompt\s*\(/g)],
  ['finestre aperte a mano invece che con Finestra', trova(/className="overlay/g, (p) => p !== 'ui/comuni/Finestra.tsx')],
  // Nel codice i colori stanno nei token; quelli dei dati solo in coloriDato.ts. Il controllo guarda
  // il testo grezzo, perché un colore scritto a mano sta quasi sempre dentro una stringa.
  ['colori esadecimali nei componenti', FILE.filter(({ p, testo }) => p !== 'ui/coloriDato.ts' && /#[0-9a-f]{3,8}\b/i.test(testo.replace(/\/\/.*$/gm, ''))).map(({ p }) => p)],
  ['colori scritti a mano nel CSS, fuori dai token', (cssFuoriDaiToken().match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? [])],
  ['colori scritti a mano nel CSS del pannello di Outlook', (CSS_PANNELLO.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? [])],
  ['altezze in vh frazionarie nel CSS', (cssFuoriDaiToken().match(/:\s*(?!100vh)\d+vh\b/g) ?? [])],
];

let errori = 0;
for (const [titolo, trovati] of CONTROLLI) {
  const ok = trovati.length === 0;
  if (!ok) errori += 1;
  console.log(`${ok ? '  ok  ' : ' FUORI'} ${titolo}${ok ? '' : `: ${trovati.join(', ')}`}`);
}
if (errori > 0) {
  console.error(`\n${errori} controlli falliti.`);
  process.exit(1);
}
console.log('\nNessun gesto vietato.');
