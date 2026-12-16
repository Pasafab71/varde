// Chi sta usando l'app. Il guscio web lo chiede all'avvio: se risponde, la catena Cloudflare Access,
// Coolify e API funziona.
import type { FastifyInstance } from 'fastify';

export async function rotteUtente(app: FastifyInstance): Promise<void> {
  app.get('/utente', async (req) => {
    const id = req.identita;
    if (id.tipo === 'persona') return { tipo: 'persona', email: id.email };
    if (id.tipo === 'servizio') return { tipo: 'servizio', clientId: id.clientId };
    return { tipo: id.tipo };
  });
}
