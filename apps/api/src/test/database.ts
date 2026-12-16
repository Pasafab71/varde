// Il database dei test: `<nome>_test` accanto a quello di sviluppo, nello stesso Postgres.
//
// I test lo svuotano a ogni prova, quindi non deve mai essere quello di sviluppo. Se Postgres non
// c'è, `preparaDbDiProva` restituisce null e i test sul database si saltano (vedi CLAUDE.md: il
// conteggio da controllare è quello dei test eseguiti, non saltati).

import { Pool } from 'pg';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { CARTELLA_MIGRAZIONI, creaDb, type DB } from '../db/client';

export interface DbDiProva {
  db: DB;
  pool: Pool;
  url: string;
}

export async function preparaDbDiProva(): Promise<DbDiProva | null> {
  const base = new URL(process.env.DATABASE_URL ?? 'postgres://varde:varde@localhost:5433/varde');
  const nome = `${base.pathname.slice(1)}_test`;
  const amministrazione = new Pool({ connectionString: base.toString(), connectionTimeoutMillis: 2000 });
  try {
    const { rows } = await amministrazione.query('select 1 from pg_database where datname = $1', [nome]);
    if (rows.length === 0) await amministrazione.query(`create database "${nome}"`);
  } catch {
    return null;
  } finally {
    await amministrazione.end().catch(() => {});
  }
  base.pathname = `/${nome}`;
  const { db, pool } = creaDb(base.toString());
  await migrate(db, { migrationsFolder: CARTELLA_MIGRAZIONI });
  return { db, pool, url: base.toString() };
}

/** Svuota i dati di lavoro. Le impostazioni restano: sono una riga sola, creata dalla migrazione. */
export async function svuota(pool: Pool): Promise<void> {
  await pool.query('truncate lezioni, corsi_stato, push_iscrizioni, notifiche_inviate, collegamenti_posta, inbox_voci, giri_posta, attivita, schede, aree, persone, ricorrenze, modelli_scheda, giri_notturni, codice_outlook, progetti, cartelle, serie_riunioni, riunioni, riunioni_persone, impegni_calendario, sincronie_calendario restart identity cascade');
}
