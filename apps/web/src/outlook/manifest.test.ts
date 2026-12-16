// Il manifest del componente per Outlook, letto come testo: ogni file che nomina esiste davvero sotto
// /outlook/, con la misura giusta. La validazione completa è quella di Microsoft (npm run manifest).

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

const PUBBLICA = new URL('../../public/', import.meta.url);
const MANIFEST = readFileSync(new URL('outlook/manifest.xml', PUBBLICA), 'utf8');
const NGINX = readFileSync(new URL('../nginx.conf', PUBBLICA), 'utf8');
/** Il segnaposto del manifest: nginx lo sostituisce con l'indirizzo vero quando il file si scarica. */
const SEGNAPOSTO = 'https://varde.example.com';
const SITO = `${SEGNAPOSTO}/`;

/** La larghezza di un PNG, dall'intestazione IHDR. */
const larghezza = (file: URL) => readFileSync(file).readUInt32BE(16);

describe('manifest di Outlook', () => {
  it('ogni indirizzo è sotto /outlook/, fuori da Access, e punta a un file che c\'è', () => {
    const indirizzi = [...MANIFEST.matchAll(/DefaultValue="(https:\/\/[^"]+)"/g)].map((m) => m[1]);
    expect(indirizzi.length).toBeGreaterThan(10);
    for (const u of indirizzi) {
      expect(u.startsWith(`${SITO}outlook/`), u).toBe(true);
      const percorso = u.slice(SITO.length);
      // La pagina del pannello è la build a parte (outlook/pannello.html), il resto sta in public/.
      const file = percorso === 'outlook/pannello.html' ? new URL('../outlook/pannello.html', PUBBLICA) : new URL(percorso, PUBBLICA);
      expect(existsSync(file), u).toBe(true);
    }
  });

  it('nginx sostituisce il segnaposto con l\'indirizzo da cui si scarica il manifest', () => {
    const blocco = /location = \/outlook\/manifest\.xml \{([^}]*)\}/.exec(NGINX)?.[1] ?? '';
    expect(blocco).toContain(`sub_filter '${SEGNAPOSTO}' 'https://$host';`);
    expect(blocco).toContain('sub_filter_once off;');
    expect(blocco).toContain('text/xml');
  });

  it('le icone hanno la misura che il nome promette', () => {
    for (const [, lato] of MANIFEST.matchAll(/outlook\/icona-(\d+)\.png/g)) {
      expect(larghezza(new URL(`outlook/icona-${lato}.png`, PUBBLICA)), `icona-${lato}`).toBe(Number(lato));
    }
  });

  it('dominio, permessi, punti di estensione e telefono', () => {
    expect(MANIFEST).toContain(`<AppDomain>${SEGNAPOSTO}</AppDomain>`);
    expect(MANIFEST).toContain('<Permissions>ReadItem</Permissions>');
    expect(MANIFEST).toContain('<Set Name="Mailbox" MinVersion="1.5"/>');
    expect(MANIFEST).toContain('xsi:type="MessageReadCommandSurface"');
    expect(MANIFEST).toContain('xsi:type="MobileMessageReadCommandSurface"');
    expect(MANIFEST).toMatch(/<Version>\d+\.\d+\.\d+\.\d+<\/Version>/);
    expect(MANIFEST).toMatch(/<Id>[0-9a-f-]{36}<\/Id>/);
  });
});
