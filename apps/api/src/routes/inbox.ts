// L'Inbox: la vista, l'appunto veloce e i comandi delle voci (Crea l'attività, Altra scheda…, Attività
// sciolta, Un giorno, Scarta). Le voci della posta entrano da /ingresso/posta.

import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { fonteDelContesto, vistaInbox } from '@todo/dominio';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { datiContesto, daRigaVoce, giornata } from '../servizi/dati';
import { accettaVoce, scartaRientro } from '../servizi/inbox';
import { coloreDa, conflitto, contestoDa, corpo, dataFacoltativa, idDa, idFacoltativo, nonTrovato, testoFacoltativo, testoObbligatorio } from '../servizi/richiesta';

export async function rotteInbox(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  const caricaVoce = async (params: unknown) => {
    const id = idDa(corpo(params).id, 'Voce');
    const [r] = await db.select().from(schema.inboxVoci).where(eq(schema.inboxVoci.id, id));
    if (!r) throw nonTrovato('Voce');
    return daRigaVoce(r);
  };

  app.get('/viste/inbox', async (req) => {
    const contesto = contestoDa(corpo(req.query).contesto);
    const adesso = amb.adesso();
    const fonte = fonteDelContesto(contesto);
    const [g, dati, [giro]] = await Promise.all([
      giornata(db, adesso, amb.fuso),
      datiContesto(db, contesto, adesso, amb.utenteEmail),
      db.select().from(schema.giriPosta).where(eq(schema.giriPosta.fonte, fonte)),
    ]);
    return vistaInbox(dati, g, giro?.ultimoAt.toISOString() ?? null, fonte);
  });

  // L'appunto veloce: scrivi e smisti dopo. `dispositivo` dice da dove («iPhone», «Mac»).
  app.post('/inbox/appunto', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const testo = testoObbligatorio(b.testo, 'Appunto', 2000);
    const dispositivo = testoFacoltativo(b.dispositivo, 'Dispositivo', 40) ?? null;
    const adesso = amb.adesso();
    const [nuova] = await db.insert(schema.inboxVoci)
      .values({ contesto, fonte: 'appunto', richiestaTestuale: testo, dispositivo, dataMail: adesso, creataAt: adesso })
      .returning({ id: schema.inboxVoci.id });
    return { id: nuova.id };
  });

  // «Crea task»: la proposta, oppure le scelte di «Aggiungi a un'attività…» (con Area e progetto, per un
  // task fuori dalle attività o per un'attività nuova, `nuovaScheda`), «Fuori dalle attività» (schedaId
  // null) e «Un giorno» (unGiorno: true). La risposta dice dove è finito il task.
  app.post('/inbox/:id/accetta', async (req) => {
    const voce = await caricaVoce(req.params);
    const b = corpo(req.body);
    const adesso = amb.adesso();
    const { oggi } = await giornata(db, adesso, amb.fuso);
    const creata = await db.transaction((tx) => accettaVoce(tx, voce, {
      schedaId: idFacoltativo(b.schedaId, 'Attività'),
      areaId: idFacoltativo(b.areaId, 'Area'),
      progettoId: idFacoltativo(b.progettoId, 'Progetto'),
      nuovaScheda: b.nuovaScheda === undefined || b.nuovaScheda === null ? undefined : {
        titolo: testoObbligatorio(corpo(b.nuovaScheda).titolo, 'Nome dell\'attività', 200),
        colore: coloreDa(corpo(b.nuovaScheda).colore),
      },
      titolo: testoFacoltativo(b.titolo, 'Titolo', 300) ?? undefined,
      pianificataIl: dataFacoltativa(b.pianificataIl, 'Data pianificata'),
      scadenza: dataFacoltativa(b.scadenza, 'Scadenza'),
      unGiorno: b.unGiorno === true,
    }, oggi, adesso));
    return { ok: true, attivitaId: creata?.id ?? null, creata };
  });

  // Scarta: la voce esce dall'Inbox. Una voce tornata da Un giorno scarta anche quello che è tornato.
  app.post('/inbox/:id/scarta', async (req) => {
    const voce = await caricaVoce(req.params);
    if (voce.stato !== 'da_smistare') throw conflitto('La voce è già stata smistata.');
    await db.transaction(async (tx) => {
      if (voce.rientro) await scartaRientro(tx, voce.rientro, amb.adesso());
      await tx.update(schema.inboxVoci).set({ stato: 'scartata', aggiornataAt: sql`now()` }).where(eq(schema.inboxVoci.id, voce.id));
    });
    return { ok: true };
  });
}
