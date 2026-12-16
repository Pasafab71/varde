// Le rotte di ingresso: le sole aperte ai service token (il giro della posta e Claude, dal Mac o da
// Cowork, e dal 1° dicembre 2026 lo script del calendario di Outlook).
// Documentate, con gli esempi curl, in docs/api-ingresso.md.

import { readFileSync } from 'node:fs';
import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  cartellaDellaRiunione, CONTESTI, eData, FONTI_POSTA, FONTI_VOCE, normalizzaThreadId, prossimaAzione, type Contesto, type FontePosta, type FonteVoce,
} from '@todo/dominio';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { attivitaDellaScheda, caricaScheda, daRigaScheda, giornata } from '../servizi/dati';
import { applicaEvento, segnaGiroPosta, type EventoThread } from '../servizi/inbox';
import { inserisciVocePosta, istanteDa, mittenteDa, voceClaudeDa, vocePostaDa } from '../servizi/posta';
import { corpo, contestoDa, ErroreRichiesta, nonValido, testoFacoltativo, testoObbligatorio } from '../servizi/richiesta';
import { collocazioneDaClaude, riunioneDaClaude, riunioniModificateDal, riunioniPerChiave } from '../servizi/riunioni';
import { applicaFotografia, fotografiaDa, impegniDeiGiorni, istanteCalendario, statoCalendario } from '../servizi/calendario';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * La versione di Varde, dall'unica fonte: apps/web/package.json. Il Dockerfile dell'API copia quel file
 * per `npm ci`, quindi c'è anche nel container. Serve a sapere da fuori quale API è in produzione.
 */
const VERSIONE: string = JSON.parse(readFileSync(new URL('../../../web/package.json', import.meta.url), 'utf8')).version;

function fonteDa(v: unknown): FontePosta {
  if (!FONTI_POSTA.includes(v as FontePosta)) throw nonValido('La fonte è «outlook» o «gmail».');
  return v as FontePosta;
}

export async function rotteIngresso(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  // Serve a provare la configurazione del service token con curl. Dal 1° dicembre 2026 dice anche
  // quando è arrivata l'ultima fotografia del calendario di Outlook, così il giro di Claude lo controlla.
  // Se il database non risponde, `calendario` manca: la prova del token deve riuscire lo stesso.
  // Dal 16 dicembre 2026 dice anche la versione, così dopo un deploy si vede se l'API nuova è partita.
  app.get('/ingresso/stato', async (req) => {
    const id = req.identita;
    const calendario = await statoCalendario(db).catch((err: unknown) => {
      req.log.warn({ err }, 'Stato del calendario non leggibile.');
      return undefined;
    });
    return { stato: 'ok', versione: VERSIONE, chi: id.tipo === 'persona' ? id.email : id.tipo === 'servizio' ? id.clientId : id.tipo, calendario };
  });

  // La fotografia del calendario di Outlook (docs/specifica-calendario-outlook.md): gli impegni della
  // finestra `dal`–`al`, dallo script del Mac ogni 15 minuti. Idempotente; una fotografia più vecchia
  // dell'ultima si scarta e la risposta lo dice.
  app.post('/ingresso/calendario', { bodyLimit: 5 * 1024 * 1024 }, async (req) => applicaFotografia(db, fotografiaDa(req.body), amb.adesso()));

  // La lettura degli impegni (2 dicembre 2026, docs/modifica-calendario-lettura.md): a Claude serve il
  // nome della riunione del calendario vicina all'ora di una registrazione. `dal` e `al` sono giorni di
  // Roma, estremi compresi, al massimo 31; `contesto` è facoltativo. Gli orari hanno l'ora di Roma.
  // Gli impegni tolti dall'Agenda non ci sono.
  app.get('/ingresso/calendario', async (req) => {
    const q = corpo(req.query);
    if (!eData(q.dal)) throw nonValido('dal: la data non è valida (2026-12-01).');
    if (!eData(q.al)) throw nonValido('al: la data non è valida (2026-12-01).');
    const contesto = q.contesto === undefined || q.contesto === '' ? null : contestoDa(q.contesto);
    return impegniDeiGiorni(db, q.dal, q.al, contesto, amb.fuso);
  });

  // Le voci della posta: una, un elenco, oppure `{fonte, voci}`. Idempotente su (fonte, messageId):
  // una mail già entrata si scarta come doppione. Ogni chiamata segna l'ora del giro della fonte,
  // anche con l'elenco vuoto.
  app.post('/ingresso/posta', async (req) => {
    const b = req.body;
    const grezze: unknown[] = Array.isArray(b) ? b : Array.isArray(corpo(b).voci) ? (corpo(b).voci as unknown[]) : corpo(b).messageId ? [b] : [];
    const fontiDelGiro = new Set<FontePosta>();
    if (!Array.isArray(b) && corpo(b).fonte !== undefined) fontiDelGiro.add(fonteDa(corpo(b).fonte));
    const adesso = amb.adesso();
    const esiti: Array<{ messageId: string; esito: 'creata' | 'doppione'; id: string | null }> = [];

    await db.transaction(async (tx) => {
      for (const [i, g] of grezze.entries()) {
        const v = corpo(g);
        const fonte = fonteDa(v.fonte);
        fontiDelGiro.add(fonte);
        const voce = await vocePostaDa(tx, v, fonte, (nome) => `Voce ${i + 1}, ${nome}`, adesso);
        const id = await inserisciVocePosta(tx, voce);
        esiti.push({ messageId: voce.messageId, esito: id ? 'creata' : 'doppione', id });
      }
      for (const f of fontiDelGiro) await segnaGiroPosta(tx, f, adesso);
    });
    return {
      create: esiti.filter((e) => e.esito === 'creata').length,
      doppioni: esiti.filter((e) => e.esito === 'doppione').length,
      voci: esiti,
    };
  });

  // Le cose da fare che Claude trova in trascrizioni, note vocali e riunioni: una voce, un elenco,
  // oppure `{voci}`. Entrano in Inbox con la fonte «Claude», nel contesto che Claude sceglie.
  // Idempotente sulla `chiave`. Non segna l'ora del giro della posta. Una voce con `riunione` (la
  // chiave di una riunione già mandata) sta con le voci di quella riunione; se la riunione non c'è,
  // entra senza, e un avviso lo dice.
  app.post('/ingresso/claude', async (req) => {
    const b = req.body;
    // Un oggetto senza `voci` è una voce, anche se le manca la chiave: così l'errore si vede.
    const grezze: unknown[] = Array.isArray(b) ? b : Array.isArray(corpo(b).voci) ? (corpo(b).voci as unknown[]) : Object.keys(corpo(b)).length ? [b] : [];
    const adesso = amb.adesso();
    const esiti: Array<{ chiave: string; esito: 'creata' | 'doppione'; id: string | null }> = [];
    const avvisi: string[] = [];
    await db.transaction(async (tx) => {
      const chiaviRiunioni = grezze.map((g) => testoFacoltativo(corpo(g).riunione, 'riunione', 300)).filter((c): c is string => Boolean(c));
      const riunioni = await riunioniPerChiave(tx, chiaviRiunioni);
      for (const [i, g] of grezze.entries()) {
        const voce = await voceClaudeDa(tx, corpo(g), (nome) => `Voce ${i + 1}, ${nome}`, adesso);
        const chiaveRiunione = testoFacoltativo(corpo(g).riunione, `Voce ${i + 1}, riunione`, 300);
        const riunioneId = chiaveRiunione ? (riunioni.get(chiaveRiunione) ?? null) : null;
        if (chiaveRiunione && !riunioneId) avvisi.push(`Voce ${i + 1}: la riunione «${chiaveRiunione}» non c'è, la voce entra senza riunione.`);
        const id = await inserisciVocePosta(tx, { ...voce, riunioneId });
        esiti.push({ chiave: voce.messageId, esito: id ? 'creata' : 'doppione', id });
      }
    });
    return {
      create: esiti.filter((e) => e.esito === 'creata').length,
      doppioni: esiti.filter((e) => e.esito === 'doppione').length,
      voci: esiti,
      avvisi,
    };
  });

  // Una riunione con le sue cose da fare (specifica del 27 novembre 2026). Idempotente sulla chiave:
  // rimandata aggiorna la riunione. Con `importata: true` per i resoconti già fatti in WorkHub.
  // Il resoconto può essere lungo: il corpo arriva fino a 5 MB.
  app.post('/ingresso/riunione', { bodyLimit: 5 * 1024 * 1024 }, async (req) => {
    const b = corpo(req.body);
    const adesso = amb.adesso();
    return db.transaction((tx) => riunioneDaClaude(tx, b, adesso));
  });

  // Sposta riunioni e serie già mandate (1° dicembre 2026, docs/modifica-riunioni-cartella.md): Area,
  // cartella e progetto per nome, con le regole di /ingresso/riunione. Una chiave o una serie che non
  // c'è è un esito (`non_trovata`), non un errore. Tutto o niente: un dato sbagliato risponde 400.
  app.post('/ingresso/collocazione', async (req) => {
    const b = corpo(req.body);
    const adesso = amb.adesso();
    return db.transaction((tx) => collocazioneDaClaude(tx, b, adesso));
  });

  // Le riunioni già mandate (dal giorno `dal`, nel contesto, se dati): a Claude servono per sapere
  // quali ha già mandato e quale è la precedente di una serie. Ognuna ha `modificata`, l'istante
  // dell'ultima modifica, e dal 1° dicembre 2026 Area, cartella (la sua o quella del progetto) e
  // progetto. Con `modificate_dal` (un istante ISO) la rotta dà invece le riunioni create o
  // modificate da allora, con tutti i campi: servono alla copia dei resoconti sul Mac (1° dicembre 2026).
  app.get('/ingresso/riunioni', async (req) => {
    const q = corpo(req.query);
    if (q.modificate_dal !== undefined) return riunioniModificateDal(db, istanteCalendario(q.modificate_dal, 'modificate_dal'), amb.utenteEmail);
    const condizioni = [];
    if (q.contesto !== undefined && q.contesto !== '') condizioni.push(eq(schema.riunioni.contesto, contestoDa(q.contesto)));
    if (q.dal !== undefined && q.dal !== '') {
      if (!eData(q.dal)) throw nonValido('dal: la data non è valida (2026-11-01).');
      condizioni.push(gte(schema.riunioni.data, q.dal));
    }
    const [righe, aree, progetti, cartelle] = await Promise.all([
      db.select({
        chiave: schema.riunioni.chiave, titolo: schema.riunioni.titolo, data: schema.riunioni.data, ora: schema.riunioni.ora,
        contesto: schema.riunioni.contesto, serie: schema.serieRiunioni.nome, modificata: schema.riunioni.aggiornataAt,
        areaId: schema.riunioni.areaId, cartellaId: schema.riunioni.cartellaId, progettoId: schema.riunioni.progettoId,
      }).from(schema.riunioni)
        .leftJoin(schema.serieRiunioni, eq(schema.serieRiunioni.id, schema.riunioni.serieId))
        .where(and(...condizioni))
        .orderBy(asc(schema.riunioni.data), asc(schema.riunioni.ora)),
      db.select({ id: schema.aree.id, nome: schema.aree.nome }).from(schema.aree),
      db.select({ id: schema.progetti.id, nome: schema.progetti.nome, areaId: schema.progetti.areaId, cartellaId: schema.progetti.cartellaId }).from(schema.progetti),
      db.select({ id: schema.cartelle.id, nome: schema.cartelle.nome, areaId: schema.cartelle.areaId }).from(schema.cartelle),
    ]);
    const nomeArea = new Map(aree.map((a) => [a.id, a.nome]));
    const perIdProgetti = new Map(progetti.map((p) => [p.id, p]));
    const perIdCartelle = new Map(cartelle.map((c) => [c.id, c]));
    return righe.map(({ areaId, cartellaId, progettoId, ...r }) => ({
      ...r, ora: r.ora ? r.ora.slice(0, 5) : null, modificata: r.modificata.toISOString(),
      area: areaId ? (nomeArea.get(areaId) ?? null) : null,
      cartella: cartellaDellaRiunione({ areaId, cartellaId, progettoId }, perIdProgetti, perIdCartelle)?.nome ?? null,
      progetto: progettoId ? (perIdProgetti.get(progettoId)?.nome ?? null) : null,
    }));
  });

  // Gli esiti delle voci di una fonte arrivate da un giorno in poi: a Claude servono per dire a
  // Fabrizio, a fine prova, quante voci della rete di sicurezza della posta sono diventate attività.
  app.get('/ingresso/esiti', async (req) => {
    const q = corpo(req.query);
    if (!FONTI_VOCE.includes(q.fonte as FonteVoce)) throw nonValido('fonte: «outlook», «gmail» o «claude».');
    if (!eData(q.dal)) throw nonValido('dal: la data non è valida (2026-11-27).');
    const dal = q.dal;
    const righe = await db.select({
      messageId: schema.inboxVoci.messageId, arrivata: schema.inboxVoci.creataAt, stato: schema.inboxVoci.stato, motivo: schema.inboxVoci.motivo,
    }).from(schema.inboxVoci)
      .where(and(
        eq(schema.inboxVoci.fonte, q.fonte as FonteVoce),
        // Dall'inizio del giorno `dal` a Roma.
        gte(schema.inboxVoci.creataAt, sql`(${dal}::date)::timestamp at time zone ${amb.fuso}`),
      ))
      .orderBy(asc(schema.inboxVoci.creataAt), asc(schema.inboxVoci.messageId));
    return { voci: righe.map((r) => ({ ...r, arrivata: r.arrivata.toISOString() })) };
  });

  // Gli eventi sui thread: un evento, un elenco, oppure `{eventi}`.
  app.post('/ingresso/thread', async (req) => {
    const b = req.body;
    const grezzi: unknown[] = Array.isArray(b) ? b : Array.isArray(corpo(b).eventi) ? (corpo(b).eventi as unknown[]) : [b];
    const eventi: EventoThread[] = grezzi.map((g, i) => {
      const e = corpo(g);
      if (e.tipo !== 'risposta_inviata' && e.tipo !== 'risposta_ricevuta') throw nonValido(`Evento ${i + 1}: il tipo è «risposta_inviata» o «risposta_ricevuta».`);
      return {
        tipo: e.tipo,
        fonte: fonteDa(e.fonte),
        threadId: normalizzaThreadId(testoObbligatorio(e.threadId, `Evento ${i + 1}, threadId`, 500)),
        mittente: mittenteDa(e.mittente),
        data: istanteDa(e.data, `Evento ${i + 1}, data`)?.toISOString(),
        oggetto: testoFacoltativo(e.oggetto, `Evento ${i + 1}, oggetto`, 500) ?? null,
        testo: testoFacoltativo(e.testo, `Evento ${i + 1}, testo`, 5000) ?? null,
      };
    });
    const adesso = amb.adesso();
    const { oggi } = await giornata(db, adesso, amb.fuso);
    let chiuse = 0;
    let risposte = 0;
    await db.transaction(async (tx) => {
      for (const e of eventi) {
        const r = await applicaEvento(tx, e, oggi, adesso);
        chiuse += r.chiuse;
        risposte += r.risposte;
      }
    });
    return { chiuse, risposte };
  });

  // Il punto di ripresa scritto da Claude: l'attività per id o per titolo (prima fra le in corso).
  // `attivita` è il nome nuovo, `scheda` il sinonimo che vale fino al 31 gennaio 2027.
  app.post('/ingresso/ripresa', async (req) => {
    const b = corpo(req.body);
    const cercata = testoObbligatorio(b.attivita ?? b.scheda, 'Attività', 300);
    const testo = testoObbligatorio(b.testo, 'Testo', 2000);
    let scheda;
    if (UUID.test(cercata)) {
      scheda = await caricaScheda(db, cercata);
    } else {
      const righe = (await db.select().from(schema.schede).where(sql`lower(${schema.schede.titolo}) = lower(${cercata.trim()})`))
        .map(daRigaScheda).filter((s) => s.stato !== 'chiusa');
      scheda = righe.find((s) => s.stato === 'in_corso') ?? righe[0];
      if (!scheda) {
        const inCorso = await db.select({ titolo: schema.schede.titolo }).from(schema.schede).where(eq(schema.schede.stato, 'in_corso'));
        throw new ErroreRichiesta(404, `Nessuna attività aperta si chiama «${cercata}». In corso: ${inCorso.map((s) => s.titolo).sort((a, b) => a.localeCompare(b, 'it')).join(', ') || 'nessuna'}.`);
      }
    }
    const adesso = amb.adesso();
    await db.update(schema.schede)
      .set({ ripresaTesto: testo, ripresaAutore: 'claude', ripresaAt: adesso, toccataAt: adesso, aggiornataAt: sql`now()` })
      .where(eq(schema.schede.id, scheda.id));
    const trovata = { id: scheda.id, titolo: scheda.titolo };
    return { ok: true, attivita: trovata, scheda: trovata };
  });

  // Le attività che lavorano (in corso e attive), le Aree, le cartelle, i progetti e le serie di
  // riunioni, nei due contesti: a Claude servono per proporre il posto giusto alle voci che manda con
  // /ingresso/claude («Alfa › Dispatching automatico › Presentare piano progetto»). Dal 1° dicembre 2026
  // (gerarchia) la rotta si chiama /ingresso/attivita e l'elenco `attivita`; /ingresso/schede e
  // l'elenco `schede`, uguali, restano fino al 31 gennaio 2027.
  const elencoPosti = async () => {
    const [schede, aree, progetti, serie, cartelle] = await Promise.all([
      db.select().from(schema.schede).where(inArray(schema.schede.stato, ['in_corso', 'attiva'])),
      db.select().from(schema.aree).where(eq(schema.aree.archiviata, false)),
      db.select().from(schema.progetti),
      db.select().from(schema.serieRiunioni),
      db.select().from(schema.cartelle),
    ]);
    const perContesto = (a: { contesto: Contesto }, b: { contesto: Contesto }) => CONTESTI.indexOf(a.contesto) - CONTESTI.indexOf(b.contesto);
    const nomeArea = new Map(aree.map((a) => [a.id, a.nome]));
    const ordineArea = new Map(aree.map((a) => [a.id, a.ordine]));
    const nomeProgetto = new Map(progetti.map((p) => [p.id, p.nome]));
    const nomeCartella = new Map(cartelle.map((c) => [c.id, c.nome]));
    const perIdProgetti = new Map(progetti.map((p) => [p.id, p]));
    const perIdCartelle = new Map(cartelle.map((c) => [c.id, c]));
    const attivita = schede
      .map((x) => ({
        id: x.id, titolo: x.titolo, contesto: x.contesto as Contesto, stato: x.stato, area: x.areaId ? (nomeArea.get(x.areaId) ?? null) : null,
        progetto: x.progettoId ? (nomeProgetto.get(x.progettoId) ?? null) : null,
      }))
      .sort((a, b) => perContesto(a, b) || (a.stato === b.stato ? 0 : a.stato === 'in_corso' ? -1 : 1) || a.titolo.localeCompare(b.titolo, 'it'));
    return {
      attivita,
      schede: attivita,
      aree: aree
        .map((a) => ({ nome: a.nome, contesto: a.contesto as Contesto, ordine: a.ordine }))
        .sort((a, b) => perContesto(a, b) || a.ordine - b.ordine || a.nome.localeCompare(b.nome, 'it'))
        .map(({ nome, contesto }) => ({ nome, contesto })),
      cartelle: cartelle
        .filter((c) => nomeArea.has(c.areaId))
        .sort((a, b) => perContesto(a, b) || (ordineArea.get(a.areaId) ?? 0) - (ordineArea.get(b.areaId) ?? 0) || a.ordine - b.ordine)
        .map((c) => ({ id: c.id, nome: c.nome, area: nomeArea.get(c.areaId) ?? null, contesto: c.contesto as Contesto })),
      progetti: progetti
        .filter((p) => nomeArea.has(p.areaId))
        .sort((a, b) => perContesto(a, b) || (ordineArea.get(a.areaId) ?? 0) - (ordineArea.get(b.areaId) ?? 0) || a.ordine - b.ordine)
        .map((p) => ({
          id: p.id, nome: p.nome, area: nomeArea.get(p.areaId) ?? null, cartella: p.cartellaId ? (nomeCartella.get(p.cartellaId) ?? null) : null,
          contesto: p.contesto as Contesto, stato: p.stato, scadenza: p.scadenza,
        })),
      serie: serie
        .sort((a, b) => perContesto(a, b) || a.nome.localeCompare(b.nome, 'it'))
        .map((s) => ({
          id: s.id, nome: s.nome, contesto: s.contesto as Contesto,
          area: s.areaId ? (nomeArea.get(s.areaId) ?? null) : null,
          // La cartella della serie: la sua, o quella del progetto (1° dicembre 2026).
          cartella: cartellaDellaRiunione(s, perIdProgetti, perIdCartelle)?.nome ?? null,
          progetto: s.progettoId ? (nomeProgetto.get(s.progettoId) ?? null) : null,
        })),
    };
  };
  app.get('/ingresso/attivita', elencoPosti);
  app.get('/ingresso/schede', elencoPosti);

  // Le attività in corso, con la prossima azione e la ripresa: /ingresso/attivita-in-corso dal
  // 1° dicembre 2026, /ingresso/schede-in-corso fino al 31 gennaio 2027.
  const inCorso = async () => {
    const righe = (await db.select().from(schema.schede).where(eq(schema.schede.stato, 'in_corso'))).map(daRigaScheda);
    const out = [];
    for (const s of righe) {
      const prossima = prossimaAzione(await attivitaDellaScheda(db, s.id));
      out.push({
        id: s.id, titolo: s.titolo, contesto: s.contesto as Contesto,
        prossimaAzione: prossima?.titolo ?? null,
        ripresa: s.ripresaTesto ? { testo: s.ripresaTesto, autore: s.ripresaAutore, at: s.ripresaAt } : null,
      });
    }
    return out.sort((a, b) => CONTESTI.indexOf(a.contesto) - CONTESTI.indexOf(b.contesto) || a.titolo.localeCompare(b.titolo, 'it'));
  };
  app.get('/ingresso/attivita-in-corso', inCorso);
  app.get('/ingresso/schede-in-corso', inCorso);
}
