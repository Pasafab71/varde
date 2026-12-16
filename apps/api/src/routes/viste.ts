// Le viste: Oggi, Domani, Settimana (anche in Agenda), il pannello accanto a Oggi, Tutte le attività, In attesa, In
// corso, Un giorno, Revisione, Aree, la pagina di un'Area, la barra laterale e i dati della finestra
// «Nuova attività».
// Le costruisce il dominio (risposte.ts) dai dati del contesto.

import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  contaOggiDelContesto, FILTRI_TUTTE, POSTI_PRIMA_DI_TUTTO, RAGGRUPPAMENTI_IN_ATTESA, type ContiContesti, vistaArea, vistaAree, vistaBarra, vistaDomani, vistaInAttesa, vistaInCorso,
  vistaNuovaAttivita, vistaOggi, vistaPannello, vistaRevisione, vistaSettimana, vistaTutte, vistaUnGiorno, vistaAgenda, VISTE_AGENDA,
  aggiungiGiorni, GIORNI_SETTIMANA, istanteDi,
  type FiltroTutte, type RaggruppamentoInAttesa, type VistaConAgenda,
} from '@todo/dominio';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { datiContesto, giornata, indirizziMiei } from '../servizi/dati';
import { impegniFra, statoCalendario } from '../servizi/calendario';
import { contestoDa, corpo, elencoId, idDa, idFacoltativo, nonTrovato, nonValido } from '../servizi/richiesta';

export async function rotteViste(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  /** I dati di un contesto e la giornata, insieme. */
  const carica = async (contesto: 'lavoro' | 'personale') => {
    const adesso = amb.adesso();
    const [g, dati] = await Promise.all([giornata(db, adesso, amb.fuso), datiContesto(db, contesto, adesso, amb.utenteEmail)]);
    return { g, dati };
  };

  app.get('/viste/oggi', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaOggi(dati, g);
  });

  app.get('/viste/domani', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaDomani(dati, g);
  });

  app.get('/viste/settimana', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaSettimana(dati, g);
  });

  // L'Agenda di Oggi, Domani o Settimana (1° dicembre 2026): le attività dei due contesti, con l'ora
  // nella griglia. `contesto` è quello della barra: decide il giorno di Domani.
  app.get('/viste/agenda', async (req) => {
    const q = corpo(req.query);
    const contesto = contestoDa(q.contesto);
    const vista = q.vista as VistaConAgenda;
    if (!VISTE_AGENDA.includes(vista)) throw nonValido('La vista è «oggi», «domani» o «settimana».');
    const adesso = amb.adesso();
    const g = await giornata(db, adesso, amb.fuso);
    // Gli impegni di Outlook dei giorni della vista: dalla mezzanotte di oggi alla fine del settimo giorno.
    const dal = istanteDi(g.oggi, '00:00', amb.fuso);
    const al = istanteDi(aggiungiGiorni(g.oggi, GIORNI_SETTIMANA + 3), '00:00', amb.fuso);
    const [lavoro, personale, impegni, stato, io] = await Promise.all([
      datiContesto(db, 'lavoro', adesso, amb.utenteEmail), datiContesto(db, 'personale', adesso, amb.utenteEmail),
      impegniFra(db, dal, al), statoCalendario(db), indirizziMiei(db, amb.utenteEmail),
    ]);
    return vistaAgenda([lavoro, personale], g, vista, contesto, { impegni, stato, io });
  });

  // Il pannello accanto a Oggi e Domani (In attesa, Prossime azioni senza data) e il riquadro in
  // basso della Settimana.
  app.get('/viste/pannello', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaPannello(dati, g);
  });

  // Quello che serve alla finestra «Nuova attività»: Aree, schede, persone, giorni e sollecito.
  app.get('/viste/nuova-attivita', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaNuovaAttivita(dati, g);
  });

  // Prima di tutto: il client manda l'elenco completo e ordinato delle scelte di oggi (da 0 a 3).
  // Così mettere, togliere e riordinare sono la stessa operazione.
  app.post('/viste/oggi/prima-di-tutto', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const ids = elencoId(b.ids, 'Prima di tutto');
    if (ids.length > POSTI_PRIMA_DI_TUTTO) throw nonValido(`In Prima di tutto vanno al massimo ${POSTI_PRIMA_DI_TUTTO} task.`);
    const { oggi } = await giornata(db, amb.adesso(), amb.fuso);
    await db.transaction(async (tx) => {
      if (ids.length) {
        const righe = await tx.select({ id: schema.attivita.id, stato: schema.attivita.stato, contesto: schema.attivita.contesto })
          .from(schema.attivita).where(inArray(schema.attivita.id, ids));
        if (righe.length !== ids.length || righe.some((r) => r.contesto !== contesto || r.stato !== 'aperta')) {
          throw nonValido('In Prima di tutto vanno solo task aperti di questo contesto.');
        }
      }
      await tx.update(schema.attivita).set({ primaDiTutto: null, primaDiTuttoIl: null })
        .where(and(eq(schema.attivita.contesto, contesto), isNotNull(schema.attivita.primaDiTutto)));
      for (const [i, id] of ids.entries()) {
        await tx.update(schema.attivita).set({ primaDiTutto: i + 1, primaDiTuttoIl: oggi }).where(eq(schema.attivita.id, id));
      }
    });
    return { ok: true };
  });

  app.get('/viste/tutte', async (req) => {
    const q = corpo(req.query);
    const area = idFacoltativo(q.area, 'Area');
    if (q.filtro !== undefined && q.filtro !== '' && !FILTRI_TUTTE.includes(q.filtro as FiltroTutte)) {
      throw nonValido('Il filtro è «mie» o «delegate».');
    }
    const { g, dati } = await carica(contestoDa(q.contesto));
    return vistaTutte(dati, g, { area, filtro: (q.filtro || null) as FiltroTutte | null });
  });

  app.get('/viste/in-attesa', async (req) => {
    const q = corpo(req.query);
    const raggruppa = (q.raggruppa ?? 'persona') as RaggruppamentoInAttesa;
    if (!RAGGRUPPAMENTI_IN_ATTESA.includes(raggruppa)) throw nonValido('Si raggruppa per «persona», «scheda» o «sollecito».');
    const { g, dati } = await carica(contestoDa(q.contesto));
    return vistaInAttesa(dati, g, raggruppa);
  });

  app.get('/viste/in-corso', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaInCorso(dati, g);
  });

  app.get('/viste/un-giorno', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaUnGiorno(dati, g);
  });

  app.get('/viste/revisione', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaRevisione(dati, g);
  });

  app.get('/viste/aree', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaAree(dati, g);
  });

  // La pagina di un'Area: il contesto è quello dell'Area. Un'Area archiviata non ha pagina.
  app.get('/viste/aree/:id', async (req) => {
    const id = idDa(corpo(req.params).id, 'Area');
    const [area] = await db.select({ contesto: schema.aree.contesto }).from(schema.aree).where(eq(schema.aree.id, id));
    if (!area) throw nonTrovato('Area');
    const { g, dati } = await carica(area.contesto);
    const v = vistaArea(dati, g, id);
    if (!v) throw nonTrovato('Area');
    return v;
  });

  app.get('/viste/barra', async (req) => {
    const { g, dati } = await carica(contestoDa(corpo(req.query).contesto));
    return vistaBarra(dati, g);
  });

  // Le cose da fare oggi in ciascun contesto: il numeretto sull'altro contesto nell'interruttore.
  app.get('/viste/contesti', async (): Promise<ContiContesti> => {
    const [lavoro, personale] = await Promise.all([carica('lavoro'), carica('personale')]);
    return { oggi: { lavoro: contaOggiDelContesto(lavoro.dati, lavoro.g), personale: contaOggiDelContesto(personale.dati, personale.g) } };
  });
}
