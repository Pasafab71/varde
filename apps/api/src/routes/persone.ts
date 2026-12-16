// Le persone a cui si delega. L'elenco cresce da solo: un nome nuovo scritto in una delega crea la
// persona. Il nome è unico senza badare alle maiuscole.

import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { daRigaPersona, indirizziMiei } from '../servizi/dati';
import { conNomeBreve } from '@todo/dominio';
import { conflitto, corpo, idDa, nonTrovato, nonValido, testoObbligatorio } from '../servizi/richiesta';

/** La persona con quel nome, senza badare alle maiuscole. Se non c'è, la crea. */
export async function personaPerNome(db: Esecutore, nome: string): Promise<string> {
  const pulito = nome.trim().replace(/\s+/g, ' ');
  const condizione = sql`lower(${schema.persone.nome}) = lower(${pulito})`;
  const [esistente] = await db.select({ id: schema.persone.id }).from(schema.persone).where(condizione);
  if (esistente) return esistente.id;
  const [nuova] = await db.insert(schema.persone).values({ nome: pulito }).onConflictDoNothing().returning({ id: schema.persone.id });
  if (nuova) return nuova.id;
  const [riletta] = await db.select({ id: schema.persone.id }).from(schema.persone).where(condizione);
  return riletta.id;
}

/** Postgres rifiuta un doppione (codice 23505). Drizzle mette l'errore originale in `cause`. */
export function violaUnicita(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err.code === '23505' || err.cause?.code === '23505';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function rottePersone(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;
  // Le persone, con il nome breve che si usa (scritto a mano, o quello proposto) e se risultano esterne
  // dai loro indirizzi: le Impostazioni li mostrano accanto ai campi da correggere.
  app.get('/persone', async () => {
    const [righe, io] = await Promise.all([db.select().from(schema.persone).orderBy(asc(schema.persone.nome)), indirizziMiei(db, amb.utenteEmail)]);
    const persone = righe.map(daRigaPersona);
    return conNomeBreve(persone, io);
  });

  // Nome, indirizzi, nome breve ed esterna di una persona: si correggono dalle impostazioni. Il nome
  // breve vuoto torna a quello proposto; `esterno: null` torna a quello ricavato dagli indirizzi.
  app.patch('/persone/:id', async (req) => {
    const id = idDa(corpo(req.params).id, 'Persona');
    const b = corpo(req.body);
    const modifiche: Partial<typeof schema.persone.$inferInsert> = {};
    if (b.nome !== undefined) modifiche.nome = testoObbligatorio(b.nome, 'Nome', 120).replace(/\s+/g, ' ');
    if (b.email !== undefined) {
      if (!Array.isArray(b.email) || b.email.some((e) => typeof e !== 'string' || !EMAIL.test(e.trim()))) {
        throw nonValido('Gli indirizzi devono essere email valide.');
      }
      modifiche.email = [...new Set((b.email as string[]).map((e) => e.trim().toLowerCase()))];
    }
    if (b.nomeBreve !== undefined) {
      if (b.nomeBreve !== null && typeof b.nomeBreve !== 'string') throw nonValido('Nome breve: un testo.');
      const breve = (b.nomeBreve ?? '').trim().replace(/\s+/g, ' ');
      if (breve.length > 60) throw nonValido('Nome breve: al massimo 60 caratteri.');
      modifiche.nomeBreve = breve || null;
    }
    if (b.esterno !== undefined) {
      if (b.esterno !== null && typeof b.esterno !== 'boolean') throw nonValido('Esterna: sì, no, o niente per ricavarlo dagli indirizzi.');
      modifiche.esterno = b.esterno;
    }
    if (Object.keys(modifiche).length === 0) return { ok: true };
    try {
      const aggiornate = await db.update(schema.persone).set({ ...modifiche, aggiornataAt: sql`now()` }).where(eq(schema.persone.id, id)).returning({ id: schema.persone.id });
      if (!aggiornate.length) throw nonTrovato('Persona');
      // Il nome e il nome breve si leggono nelle riunioni: quelle della persona risultano modificate,
      // così la copia sul Mac le riscrive.
      if (modifiche.nome !== undefined || modifiche.nomeBreve !== undefined || modifiche.esterno !== undefined) {
        await db.update(schema.riunioni).set({ aggiornataAt: amb.adesso() })
          .where(inArray(schema.riunioni.id, db.select({ id: schema.riunioniPersone.riunioneId }).from(schema.riunioniPersone).where(eq(schema.riunioniPersone.personaId, id))));
      }
    } catch (e) {
      if (violaUnicita(e)) throw conflitto('C\'è già una persona con questo nome.');
      throw e;
    }
    return { ok: true };
  });
}
