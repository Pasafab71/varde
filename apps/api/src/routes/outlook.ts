// Le rotte del componente «Invia a Varde» per Outlook (docs/componente-outlook.md).
//
// Stanno fuori da Cloudflare Access e le protegge il codice personale: il controllo è in auth.ts,
// per tutto ciò che comincia con /outlook/. Qui ci sono solo le due rotte che servono al pannello.

import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { SchedaOutlook } from '@todo/dominio';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { inviaDaOutlook, vocePostaDa } from '../servizi/posta';
import { corpo } from '../servizi/richiesta';

export async function rotteOutlook(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  // Le schede fra cui scegliere nel pannello: in corso e attive del Lavoro, prima quelle in corso.
  app.get('/outlook/schede', async (): Promise<SchedaOutlook[]> => {
    const righe = await db.select({ id: schema.schede.id, titolo: schema.schede.titolo, colore: schema.schede.colore, stato: schema.schede.stato })
      .from(schema.schede)
      .where(and(eq(schema.schede.contesto, 'lavoro'), inArray(schema.schede.stato, ['in_corso', 'attiva'])));
    const ordine = { in_corso: 0, attiva: 1 } as Record<string, number>;
    return righe
      .sort((a, b) => ordine[a.stato] - ordine[b.stato] || a.titolo.localeCompare(b.titolo, 'it'))
      .map((s) => ({ ...s, stato: s.stato as SchedaOutlook['stato'] }));
  });

  // La mail aperta in Outlook entra nell'Inbox del Lavoro, con le regole del giro della posta. Non
  // segna l'ora del giro: il pulsante non è il giro.
  app.post('/outlook/voce', async (req) => {
    const adesso = amb.adesso();
    return db.transaction(async (tx) => {
      const voce = await vocePostaDa(tx, corpo(req.body), 'outlook', (nome) => nome, adesso);
      return inviaDaOutlook(tx, voce, adesso);
    });
  });
}
