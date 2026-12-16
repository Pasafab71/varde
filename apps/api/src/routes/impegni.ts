// Gli impegni del calendario di Outlook, dalla web app (2 dicembre 2026, docs/modifica-calendario-lettura.md):
// un impegno provvisorio si toglie dall'Agenda e si rimette. Varde non scrive mai sul calendario: in
// Outlook l'impegno resta com'è. Le regole stanno in servizi/calendario.ts e nel dominio (impegni.ts).

import type { FastifyInstance } from 'fastify';
import type { Ambiente } from '../servizi/ambiente';
import { impegniTolti, rimettiImpegno, togliImpegno } from '../servizi/calendario';
import { corpo, testoObbligatorio } from '../servizi/richiesta';

/** L'id di Outlook sta nel corpo e non nel percorso: contiene «/», «+» e «=». */
const idImpegno = (b: unknown) => testoObbligatorio(corpo(b).id, 'id', 1000);

export async function rotteImpegni(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  // Gli impegni tolti dall'Agenda e non ancora finiti: l'elenco di Impostazioni › Impegni tolti dall'Agenda.
  app.get('/impegni/tolti', async () => impegniTolti(db, amb.adesso()));

  // Toglie dall'Agenda un impegno provvisorio. Un impegno di un altro stato risponde 409.
  app.post('/impegni/togli', async (req) => togliImpegno(db, idImpegno(req.body), amb.adesso()));

  // Rimette nell'Agenda un impegno tolto.
  app.post('/impegni/rimetti', async (req) => rimettiImpegno(db, idImpegno(req.body)));
}
