// Il codice personale del componente per Outlook (docs/componente-outlook.md, «Accesso e sicurezza»).
//
// Il codice è casuale, con 192 bit di entropia: un'impronta SHA-256 basta, senza sale né funzioni
// lente, perché non si può indovinare per tentativi. Varde lo mostra una volta sola e ne salva solo
// l'impronta. Generarne uno nuovo invalida il precedente.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';

export function impronta(codice: string): string {
  return createHash('sha256').update(codice, 'utf8').digest('hex');
}

export async function statoCodice(db: Esecutore): Promise<{ generatoAt: string | null }> {
  const [r] = await db.select({ creataAt: schema.codiceOutlook.creataAt }).from(schema.codiceOutlook).limit(1);
  return { generatoAt: r?.creataAt.toISOString() ?? null };
}

export async function generaCodice(db: Esecutore, adesso: Date): Promise<{ codice: string; generatoAt: string }> {
  const codice = `varde_${randomBytes(24).toString('base64url')}`;
  const valori = { id: 1, impronta: impronta(codice), creataAt: adesso };
  await db.insert(schema.codiceOutlook).values(valori)
    .onConflictDoUpdate({ target: schema.codiceOutlook.id, set: { impronta: valori.impronta, creataAt: adesso } });
  return { codice, generatoAt: adesso.toISOString() };
}

export async function codiceValido(db: Esecutore, codice: string): Promise<boolean> {
  const [r] = await db.select({ impronta: schema.codiceOutlook.impronta }).from(schema.codiceOutlook).limit(1);
  if (!r) return false;
  const atteso = Buffer.from(r.impronta, 'hex');
  const dato = Buffer.from(impronta(codice), 'hex');
  return atteso.length === dato.length && timingSafeEqual(atteso, dato);
}
