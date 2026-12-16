// I modelli di scheda: «Salva come modello» dalla scheda, «Da modello» in «+ Nuova scheda».

import { and, asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { applicaSegnaposti, MODALITA_SCHEDA, type ModalitaScheda } from '@todo/dominio';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { attivitaDellaScheda, caricaScheda } from '../servizi/dati';
import { coloreDa, contestoDa, corpo, dataFacoltativa, idDa, nonTrovato, nonValido, testoFacoltativo, testoObbligatorio, idFacoltativo } from '../servizi/richiesta';
import { areaPerNome } from './aree';
import { progettoPer } from './progetti';

export async function rotteModelli(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  app.get('/modelli', async (req) => {
    const contesto = contestoDa(corpo(req.query).contesto);
    return db.select({
      id: schema.modelliScheda.id, contesto: schema.modelliScheda.contesto, nome: schema.modelliScheda.nome,
      titoloModello: schema.modelliScheda.titoloModello, modalita: schema.modelliScheda.modalita, passi: schema.modelliScheda.passi,
    }).from(schema.modelliScheda).where(eq(schema.modelliScheda.contesto, contesto)).orderBy(asc(schema.modelliScheda.nome));
  });

  // Il modello nasce da una scheda: nome, titolo con segnaposto, passi (uno per riga, già scritti
  // con i segnaposto dal client) e la modalità della scheda.
  app.post('/schede/:id/salva-modello', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    const b = corpo(req.body);
    const nome = testoObbligatorio(b.nome, 'Nome del modello', 120);
    const titoloModello = testoObbligatorio(b.titoloModello, 'Titolo del modello', 200);
    let passi: string[];
    if (b.passi === undefined) {
      passi = (await attivitaDellaScheda(db, scheda.id)).filter((a) => a.stato !== 'scartata').map((a) => a.titolo);
    } else {
      if (!Array.isArray(b.passi) || b.passi.some((p) => typeof p !== 'string')) throw nonValido('I task sono un elenco di titoli.');
      passi = (b.passi as string[]).map((p) => p.trim()).filter(Boolean);
    }
    const [nuovo] = await db.insert(schema.modelliScheda)
      .values({ contesto: scheda.contesto, nome, titoloModello, modalita: scheda.modalita, passi: passi.map((titolo) => ({ titolo })) })
      .returning({ id: schema.modelliScheda.id });
    return { id: nuovo.id };
  });

  // Una scheda nuova da un modello: i valori dei segnaposto, Area, scadenza e colore.
  app.post('/schede/da-modello', async (req) => {
    const b = corpo(req.body);
    const modelloId = idDa(b.modelloId, 'Modello');
    const [modello] = await db.select().from(schema.modelliScheda).where(eq(schema.modelliScheda.id, modelloId));
    if (!modello) throw nonTrovato('Modello');
    const valori = corpo(b.valori ?? {}) as Record<string, string>;
    if (Object.values(valori).some((v) => typeof v !== 'string')) throw nonValido('I valori dei segnaposto sono testi.');
    const titolo = applicaSegnaposti(modello.titoloModello, valori);
    const colore = coloreDa(b.colore);
    const scadenza = dataFacoltativa(b.scadenza, 'Scadenza') ?? null;
    const nomeArea = testoFacoltativo(b.area, 'Area', 80);
    const areaId = nomeArea ? await areaPerNome(db, modello.contesto, nomeArea) : null;
    // Dal 27 novembre 2026 anche il progetto, della stessa Area.
    const progettoId = idFacoltativo(b.progettoId, 'Progetto') ?? null;
    if (progettoId) await progettoPer(db, progettoId, modello.contesto, areaId);
    const modalita: ModalitaScheda = MODALITA_SCHEDA.includes(modello.modalita) ? modello.modalita : 'sequenziale';
    const id = await db.transaction(async (tx) => {
      const [scheda] = await tx.insert(schema.schede)
        .values({ contesto: modello.contesto, titolo, colore, scadenza, areaId, progettoId, modalita, toccataAt: amb.adesso(), creataAt: amb.adesso() })
        .returning({ id: schema.schede.id });
      for (const [i, p] of modello.passi.entries()) {
        await tx.insert(schema.attivita).values({ contesto: modello.contesto, schedaId: scheda.id, titolo: applicaSegnaposti(p.titolo, valori), ordine: i, creataAt: amb.adesso() });
      }
      return scheda.id;
    });
    return { id };
  });

  app.delete('/modelli/:id', async (req) => {
    const id = idDa(corpo(req.params).id, 'Modello');
    await db.delete(schema.modelliScheda).where(and(eq(schema.modelliScheda.id, id)));
    return { ok: true };
  });
}
