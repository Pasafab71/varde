// Verifica dei contrasti (WCAG 2.1) sui token di apps/web/src/styles.css, in entrambi i temi.
// Uso: npm run contrasto
// Esce con codice 1 se una coppia testo/fondo scende sotto la soglia. Ripreso da Fjorden.
//
// Se aggiungi una coppia testo/fondo nell'interfaccia, aggiungila anche qui (design.md §4).

import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('../apps/web/src/styles.css', import.meta.url), 'utf8');

// --- token per tema ----------------------------------------------------------------------
function blocco(selettore) {
  const i = CSS.indexOf(selettore);
  if (i < 0) throw new Error(`blocco non trovato: ${selettore}`);
  const apre = CSS.indexOf('{', i);
  const chiude = CSS.indexOf('\n}', apre);
  return CSS.slice(apre + 1, chiude);
}

function token(testo) {
  const out = {};
  for (const [, nome, valore] of testo.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[nome] = valore.trim();
  return out;
}

const chiaro = token(blocco(':root {'));
const scuro = { ...chiaro, ...token(blocco(':root[data-tema="scuro"] {')) };

// --- colore ------------------------------------------------------------------------------
function risolvi(valore, tema, profondita = 0) {
  if (valore === undefined) throw new Error('token mancante');
  if (profondita > 8) throw new Error(`riferimento circolare: ${valore}`);
  const rif = valore.match(/^var\((--[a-z0-9-]+)\)$/);
  if (rif) return risolvi(tema[rif[1]], tema, profondita + 1);
  return valore;
}

function rgba(valore) {
  const v = valore.trim();
  let m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  m = v.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]];
  }
  throw new Error(`colore non riconosciuto: ${valore}`);
}

/** Sovrappone un colore (anche translucido) a un fondo opaco. */
function componi(sopra, sotto) {
  const [r1, g1, b1, a] = sopra;
  const [r2, g2, b2] = sotto;
  return [r1 * a + r2 * (1 - a), g1 * a + g2 * (1 - a), b1 * a + b2 * (1 - a), 1];
}

function luminanza([r, g, b]) {
  const f = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrasto(a, b) {
  const [l1, l2] = [luminanza(a), luminanza(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// --- coppie ------------------------------------------------------------------------------
// [ token del testo, fondi dal più interno al più esterno, soglia, dove compare ]
const COPPIE = [
  ['--testo', ['--superficie'], 4.5, 'corpo su superficie'],
  ['--testo', ['--fondo'], 4.5, 'titolo della vista sul fondo'],
  ['--testo-soffuso', ['--fondo'], 4.5, 'riga sotto il titolo della vista'],
  ['--testo-soffuso', ['--superficie'], 4.5, 'meta delle righe'],
  ['--testo-soffuso', ['--fondo-testata'], 4.5, 'intestazione di sezione e conteggio'],
  ['--testo-soffuso', ['--superficie-alt'], 4.5, 'righe di gruppo della tabella'],
  ['--testo', ['--superficie-alt'], 4.5, '«dove eri rimasto» e richiesta riportata'],
  ['--testo', ['--riga-evidenza'], 4.5, 'riga sotto il cursore'],
  ['--testo-soffuso', ['--riga-evidenza'], 4.5, 'meta sulla riga sotto il cursore'],
  ['--testo', ['--chip-fondo', '--superficie'], 4.5, 'chip della scheda'],
  ['--accento-forte', ['--superficie'], 4.5, '«Aggiorna», numero di Prima di tutto, voce attiva della barra in basso'],
  ['--accento-forte', ['--accento-tenue', '--superficie'], 4.5, 'badge teal («prossima azione», «da fare»)'],
  ['--accento-forte', ['--accento-tenue', '--superficie-alt'], 4.5, '«in uso» nello storico delle versioni'],
  ['--bottone-primario-testo', ['--bottone-primario'], 4.5, 'pulsante primario'],
  ['--bottone-primario-testo', ['--bottone-primario-hover'], 4.5, 'pulsante primario al passaggio'],
  ['--bottone-distruttivo-testo', ['--bottone-distruttivo'], 4.5, 'primario della conferma che cancella'],
  ['--bottone-distruttivo-testo', ['--bottone-distruttivo-hover'], 4.5, 'conferma che cancella, al passaggio'],
  ['--negativo', ['--superficie'], 4.5, 'comando che cancella'],
  ['--libero-testo', ['--libero-fondo'], 4.5, '«libero 13:00–14:00» nella griglia e nella riga Libero dell\'Agenda'],
  ['--personale-testo', ['--personale-tenue', '--superficie'], 4.5, 'sigla P delle attività personali nell\'Agenda'],
  ['--testo-soffuso', ['--fuori-orario-b'], 4.5, 'ora e scheda di un blocco che sta nel fuori orario'],
  ['--accento-forte', ['--accento-tenue', '--superficie'], 4.5, 'ora di rilascio mentre si trascina nell\'Agenda'],
  ['--impegno-testo', ['--impegno-fondo'], 4.5, 'orario e oggetto di un impegno di Outlook'],
  ['--impegno-testo', ['--impegno-provvisorio-fondo'], 4.5, 'impegno provvisorio'],
  ['--impegno-personale-testo', ['--impegno-personale-fondo'], 4.5, 'impegno personale con Entrambi'],
  ['--impegno-testo', ['--superficie'], 4.5, 'etichetta «fuori sede» e «altrove» su un impegno'],
  ['--avviso-testo', ['--superficie'], 4.5, '«si sovrappone a…» e «Nello stesso orario»'],
  ['--avviso-testo', ['--avviso-tenue', '--superficie'], 4.5, 'avviso del calendario non aggiornato'],
  ['--allarme-testo', ['--fondo-testata'], 4.5, 'titolo di sezione «Scaduto»'],
  ['--allarme-testo', ['--allarme-tenue', '--superficie'], 4.5, 'badge rosso e banda di errore'],
  ['--allarme-testo', ['--allarme-tenue', '--fondo'], 4.5, 'banda di errore sul fondo'],
  ['--avviso-testo', ['--avviso-tenue', '--superficie'], 4.5, 'badge ambra («rinviata 4 volte»)'],
  ['--positivo-testo', ['--positivo-tenue', '--superficie'], 4.5, 'badge verde («risposta arrivata»)'],
  ['--info-testo', ['--info-tenue', '--superficie'], 4.5, 'badge ardesia («da rispondere»)'],
  ['--filtro-acceso-testo', ['--filtro-acceso'], 4.5, 'filtro acceso'],
  ['--oggi-testo', ['--oggi-fondo'], 4.5, 'oggi nel calendario di Scegli giorno…'],
  ['--testo', ['--linea'], 4.5, 'interruttore del contesto sull\'iPhone e Sequenziale/Parallela'],
  ['--testo', ['--prossima-fondo'], 4.5, 'riga della prossima azione nella scheda'],
  ['--testo-soffuso', ['--prossima-fondo'], 4.5, 'meta della prossima azione'],
  ['--accento-forte', ['--accento-tenue', '--prossima-fondo'], 4.5, 'badge «prossima azione» sulla sua riga'],
  ['--testo-soffuso', ['--fondo'], 4.5, 'nota sotto la lista dei passi'],
  ['--avviso-testo', ['--avviso-tenue', '--riga-evidenza'], 4.5, 'badge ambra sulla riga sotto il cursore'],
  ['--allarme-testo', ['--allarme-tenue', '--riga-evidenza'], 4.5, 'badge rosso sulla riga sotto il cursore'],
  ['--testo', ['--chip-fondo', '--riga-evidenza'], 4.5, 'chip sulla riga sotto il cursore'],
  ['--allarme-testo', ['--superficie-alt'], 4.5, 'gruppo «Scadute» nella tabella'],

  // Oggi, Domani e Settimana (0.9.0).
  ['--testo-soffuso', ['--chip-fondo', '--superficie'], 4.5, 'data del sollecito nel pannello («lun 30 nov»)'],
  ['--sollecito-testo', ['--sollecito-tenue', '--superficie'], 4.5, 'badge viola del sollecito nella Settimana'],
  ['--sollecito-linea', ['--colonna-fondo'], 3, 'bordo tratteggiato della card del sollecito'],
  ['--testo', ['--colonna-fondo'], 4.5, 'intestazione di una colonna della Settimana'],
  ['--testo-soffuso', ['--colonna-fondo'], 4.5, 'numero di attività di una colonna'],
  ['--testo', ['--colonna-non-lavorativa'], 4.5, 'intestazione di un giorno non lavorativo'],
  ['--testo-soffuso', ['--colonna-non-lavorativa'], 4.5, 'etichetta di un giorno non lavorativo'],
  ['--testo', ['--accento-tenue', '--colonna-fondo'], 4.5, 'intestazione della colonna sotto il trascinamento'],
  ['--testo', ['--linea'], 4.5, 'selettore Oggi, Domani, Settimana (segmenti spenti)'],
  ['--avviso-testo', ['--fondo'], 4.5, 'avviso «oltre la scadenza» nella Settimana'],
  ['--nuova-testo', ['--nuova'], 3, 'segno + del pulsante verde (segno grafico)'],
  ['--nuova-testo', ['--nuova-hover'], 3, 'segno + al passaggio'],
  ['--nuova-testo', ['--nuova-bottone'], 4.5, '«Aggiungi» della finestra Nuova attività'],
  ['--nuova-testo', ['--nuova-bottone-hover'], 4.5, '«Aggiungi» al passaggio'],
  // Progetti e riunioni (0.10.0).
  ['--accento-testo', ['--accento'], 4.5, 'segno «nuova» di una riunione non ancora aperta'],
  ['--accento-forte', ['--riunione-fondo'], 4.5, '«Dalla riunione» e «Riunioni nuove» sulla loro testata'],
  ['--testo', ['--riunione-fondo'], 4.5, 'titolo della riunione nella testata del gruppo dell\'Inbox'],
  ['--testo', ['--chip-fondo', '--riunione-fondo'], 4.5, 'chip di Area e progetto nella testata del gruppo'],
  ['--testo-soffuso', ['--riunione-fondo'], 4.5, 'conteggio delle riunioni nuove'],
  ['--info-testo', ['--info-tenue', '--riunione-fondo'], 4.5, 'chip della serie su un fondo di riunione'],
  ['--positivo-testo', ['--positivo-tenue', '--fondo'], 4.5, '«Minuta copiata»'],
  ['--avviso-testo', ['--superficie'], 4.5, 'riga sotto il campo Progetto quando il cambio d\'Area lo toglie'],
  // Pagina Riunioni, Elenco e Per Area (0.10.1).
  ['--testo', ['--fondo-testata'], 4.5, 'giorno nell\'elenco delle riunioni e nome dell\'Area nel riquadro'],
  ['--testo', ['--chip-fondo', '--fondo'], 4.5, 'temi della riunione nel dettaglio'],
  ['--accento-forte', ['--riga-evidenza'], 4.5, '«nuova» sulla riga scelta dell\'elenco'],
  ['--avviso-testo', ['--riga-evidenza'], 4.5, '«minuta da inviare» sulla riga scelta dell\'elenco'],
  ['--testo-soffuso', ['--superficie'], 4.5, 'temi e ora delle righe dell\'elenco'],
  ['--filtro-acceso-testo', ['--filtro-acceso'], 4.5, 'conferma dopo l\'aggiunta, con «Apri»'],

  // La barra laterale: scura in entrambi i temi.
  ['--marchio', ['--superficie-scura'], 4.5, 'nome del marchio'],
  ['--su-scuro', ['--superficie-scura'], 4.5, 'voce di navigazione'],
  ['--su-scuro-acceso', ['--su-scuro-attivo', '--superficie-scura'], 4.5, 'voce di navigazione attiva'],
  ['--su-scuro-soffuso', ['--superficie-scura'], 4.5, 'conteggi, titoli di gruppo, versione'],
  ['--su-scuro-medio', ['--su-scuro-fondo', '--superficie-scura'], 4.5, 'interruttore del contesto, voce spenta'],
  ['--seg-scuro-acceso-testo', ['--seg-scuro-acceso'], 4.5, 'interruttore del contesto, voce accesa'],
  ['--conteggio-urgente-testo', ['--conteggio-urgente'], 4.5, 'conteggio dell\'Inbox'],
];

let errori = 0;
for (const [nomeTema, tema] of [['CHIARO', chiaro], ['SCURO', scuro]]) {
  console.log(`\n=== TEMA ${nomeTema} ===`);
  for (const [tTesto, fondi, soglia, descrizione] of COPPIE) {
    let fondo = rgba(risolvi(tema[fondi[fondi.length - 1]], tema));
    for (let i = fondi.length - 2; i >= 0; i -= 1) fondo = componi(rgba(risolvi(tema[fondi[i]], tema)), fondo);
    const testo = componi(rgba(risolvi(tema[tTesto], tema)), fondo);
    const r = contrasto(testo, fondo);
    const ok = r >= soglia;
    if (!ok) errori += 1;
    console.log(`${ok ? '  ok  ' : ' FUORI'} ${r.toFixed(2).padStart(5)}:1  (min ${soglia})  ${descrizione}`);
  }
}

if (errori > 0) {
  console.error(`\n${errori} coppie sotto soglia.`);
  process.exit(1);
}
console.log('\nTutte le coppie sono sopra soglia.');
