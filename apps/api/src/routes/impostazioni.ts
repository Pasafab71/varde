// Le impostazioni: una riga sola, creata dalla migrazione. Tutti i valori dell'analisi funzionale si
// cambiano da qui (Fase 6).

import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { eData } from '@todo/dominio';
import type { DB } from '../db/client';
import * as schema from '../db/schema';
import { generaCodice, statoCodice } from '../servizi/codiceOutlook';
import { caricaImpostazioni } from '../servizi/dati';
import { corpo, nonValido } from '../servizi/richiesta';

const NUMERI = {
  giorniSollecito: { min: 1, max: 30, nome: 'Giorni al sollecito' },
  sogliaScadenza: { min: 0, max: 30, nome: 'Giorni di «in scadenza»' },
  sogliaFerma: { min: 1, max: 30, nome: 'Giorni di «ferma»' },
  sogliaRevisioneRinvii: { min: 2, max: 50, nome: 'Rinvii per la revisione' },
} as const;

const ORE = {
  oraSolleciti: 'Ora del riepilogo dei solleciti',
  lavoroDalle: 'Inizio dell\'orario di lavoro',
  lavoroAlle: 'Fine dell\'orario di lavoro',
} as const;
const ORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function rotteImpostazioni(app: FastifyInstance, db: DB, adesso: () => Date): Promise<void> {
  app.get('/impostazioni', async () => caricaImpostazioni(db));

  // Il codice personale del componente per Outlook: quando è stato generato, e un codice nuovo, che
  // si vede solo in questa risposta (docs/componente-outlook.md).
  app.get('/impostazioni/outlook', async () => statoCodice(db));
  app.post('/impostazioni/outlook/codice', async () => generaCodice(db, adesso()));

  app.patch('/impostazioni', async (req) => {
    const b = corpo(req.body);
    const modifiche: Partial<typeof schema.impostazioni.$inferInsert> = {};
    for (const [campo, r] of Object.entries(NUMERI) as Array<[keyof typeof NUMERI, (typeof NUMERI)[keyof typeof NUMERI]]>) {
      if (b[campo] === undefined) continue;
      const v = b[campo];
      if (!Number.isInteger(v) || (v as number) < r.min || (v as number) > r.max) throw nonValido(`${r.nome}: un numero da ${r.min} a ${r.max}.`);
      modifiche[campo] = v as number;
    }
    for (const [campo, nome] of Object.entries(ORE) as Array<[keyof typeof ORE, string]>) {
      if (b[campo] === undefined) continue;
      if (typeof b[campo] !== 'string' || !ORA.test(b[campo] as string)) throw nonValido(`${nome}: un'ora come 08:30.`);
      modifiche[campo] = b[campo] as string;
    }
    if (modifiche.lavoroDalle !== undefined || modifiche.lavoroAlle !== undefined) {
      const attuali = await caricaImpostazioni(db);
      const dalle = modifiche.lavoroDalle ?? attuali.lavoroDalle;
      const alle = modifiche.lavoroAlle ?? attuali.lavoroAlle;
      if (dalle >= alle) throw nonValido('L\'orario di lavoro finisce prima di cominciare: controlla le due ore.');
    }
    if (b.ferie !== undefined) {
      if (!Array.isArray(b.ferie) || b.ferie.some((d) => !eData(d))) throw nonValido('Le ferie sono un elenco di date.');
      modifiche.ferie = [...new Set(b.ferie as string[])].sort();
    }
    if (Object.keys(modifiche).length) await db.update(schema.impostazioni).set({ ...modifiche, aggiornataAt: sql`now()` });
    return caricaImpostazioni(db);
  });
}
