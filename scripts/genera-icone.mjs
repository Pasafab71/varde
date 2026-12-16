// Genera le icone di Varde in apps/web/public/: tre pietre bianche impilate su fondo teal.
// Uso: npm run icone
//
// Node puro, nessuna dipendenza: le forme si disegnano con un campionamento 4×4 per pixel (bordi
// morbidi) e il PNG si scrive a mano con zlib. Così le icone si rigenerano su qualunque macchina.
//
// ⚠️ La geometria delle pietre è la stessa di apps/web/src/ui/guscio/Marchio.tsx: se cambia qui,
// va cambiata anche là.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const TEAL = [0x0c, 0x85, 0x7a];
const PIETRA = [0xff, 0xff, 0xff];

/** Dal basso: centro e raggi in frazioni del lato della tessera. */
const PIETRE = [
  { cx: 0.5, cy: 0.68, rx: 0.26, ry: 0.1 },
  { cx: 0.49, cy: 0.47, rx: 0.19, ry: 0.085 },
  { cx: 0.51, cy: 0.29, rx: 0.12, ry: 0.07 },
];

const CAMPIONI = 4;

/**
 * Disegna un'icona quadrata di `lato` pixel.
 * - `margine`: lo spazio trasparente attorno alla tessera, in frazioni del lato (0 = a tutto campo);
 * - `raggio`: il raggio degli angoli della tessera, in frazioni del lato della tessera (0 = quadrata).
 */
function disegna(lato, { margine = 0, raggio = 0 } = {}) {
  const dati = Buffer.alloc(lato * lato * 4);
  const t0 = margine * lato;
  const tl = lato - 2 * t0; // lato della tessera
  const r = raggio * tl;

  const dentroTessera = (x, y) => {
    if (x < t0 || y < t0 || x > t0 + tl || y > t0 + tl) return false;
    if (r === 0) return true;
    // Angoli arrotondati: fuori dal quadrato interno, conta la distanza dal centro dell'angolo.
    const qx = Math.max(t0 + r - x, 0, x - (t0 + tl - r));
    const qy = Math.max(t0 + r - y, 0, y - (t0 + tl - r));
    return qx * qx + qy * qy <= r * r;
  };
  const dentroPietra = (x, y) => {
    const u = (x - t0) / tl;
    const v = (y - t0) / tl;
    return PIETRE.some((p) => ((u - p.cx) / p.rx) ** 2 + ((v - p.cy) / p.ry) ** 2 <= 1);
  };

  for (let py = 0; py < lato; py++) {
    for (let px = 0; px < lato; px++) {
      // Somme pre-moltiplicate per l'alfa.
      let rr = 0, gg = 0, bb = 0, aa = 0;
      for (let sy = 0; sy < CAMPIONI; sy++) {
        for (let sx = 0; sx < CAMPIONI; sx++) {
          const x = px + (sx + 0.5) / CAMPIONI;
          const y = py + (sy + 0.5) / CAMPIONI;
          if (!dentroTessera(x, y)) continue;
          const c = dentroPietra(x, y) ? PIETRA : TEAL;
          rr += c[0]; gg += c[1]; bb += c[2]; aa += 1;
        }
      }
      const i = (py * lato + px) * 4;
      if (aa > 0) {
        dati[i] = Math.round(rr / aa);
        dati[i + 1] = Math.round(gg / aa);
        dati[i + 2] = Math.round(bb / aa);
      }
      dati[i + 3] = Math.round((aa / (CAMPIONI * CAMPIONI)) * 255);
    }
  }
  return png(lato, lato, dati);
}

// --- PNG ---------------------------------------------------------------------------------
const TABELLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABELLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function blocco(tipo, contenuto) {
  const lunghezza = Buffer.alloc(4);
  lunghezza.writeUInt32BE(contenuto.length);
  const tipoEContenuto = Buffer.concat([Buffer.from(tipo, 'ascii'), contenuto]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tipoEContenuto));
  return Buffer.concat([lunghezza, tipoEContenuto, crc]);
}

function png(larghezza, altezza, rgba) {
  const testata = Buffer.alloc(13);
  testata.writeUInt32BE(larghezza, 0);
  testata.writeUInt32BE(altezza, 4);
  testata[8] = 8; // bit per canale
  testata[9] = 6; // RGBA
  const righe = Buffer.alloc((larghezza * 4 + 1) * altezza);
  for (let y = 0; y < altezza; y++) {
    righe[y * (larghezza * 4 + 1)] = 0; // nessun filtro
    rgba.copy(righe, y * (larghezza * 4 + 1) + 1, y * larghezza * 4, (y + 1) * larghezza * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    blocco('IHDR', testata),
    blocco('IDAT', deflateSync(righe, { level: 9 })),
    blocco('IEND', Buffer.alloc(0)),
  ]);
}

// --- SVG (favicon) -----------------------------------------------------------------------
function svg() {
  const esad = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const pietre = PIETRE.map((p) => `<ellipse cx="${p.cx * 100}" cy="${p.cy * 100}" rx="${p.rx * 100}" ry="${p.ry * 100}" fill="${esad(PIETRA)}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="27" fill="${esad(TEAL)}"/>${pietre}</svg>\n`;
}

// --- Uscita ------------------------------------------------------------------------------
const PUBBLICA = new URL('../apps/web/public/', import.meta.url);
const ICONE = new URL('icone/', PUBBLICA);
mkdirSync(ICONE, { recursive: true });

// Sull'iPhone l'icona è quadrata e piena: gli angoli li arrotonda iOS, e un'icona con la
// trasparenza verrebbe riempita di nero.
// Nel manifest («any») la tessera ha gli angoli e il margine delle icone del Mac, così nel Dock
// sta allineata alle altre app. La «maskable» è a tutto campo: la ritaglia il sistema, e le pietre
// stanno dentro la zona sicura (il cerchio del 40% attorno al centro).
const USCITE = [
  ['icone/apple-touch-icon.png', 180, {}],
  ['icone/icona-192.png', 192, { margine: 0.0977, raggio: 0.225 }],
  ['icone/icona-512.png', 512, { margine: 0.0977, raggio: 0.225 }],
  ['icone/icona-maskable-512.png', 512, {}],
  ['icone/favicon-32.png', 32, { raggio: 0.27 }],
];

// Il componente per Outlook (docs/componente-outlook.md): le icone stanno in outlook/, fuori da
// Cloudflare Access come il resto del componente. Il pulsante sul Mac e sul web usa 16, 32 e 80 px,
// l'elenco dei componenti 64 e 128, l'iPhone 25, 32 e 48 px nelle scale 1, 2 e 3.
const OUTLOOK = new URL('outlook/', PUBBLICA);
mkdirSync(OUTLOOK, { recursive: true });
for (const lato of [16, 25, 32, 48, 50, 64, 75, 80, 96, 128, 144]) {
  USCITE.push([`outlook/icona-${lato}.png`, lato, { raggio: 0.27 }]);
}

for (const [nome, lato, forma] of USCITE) {
  writeFileSync(new URL(nome, PUBBLICA), disegna(lato, forma));
  console.log(`  ${nome} (${lato}×${lato})`);
}
writeFileSync(new URL('favicon.svg', PUBBLICA), svg());
console.log('  favicon.svg');
