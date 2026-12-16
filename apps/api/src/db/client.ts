// Connessione a PostgreSQL e istanza Drizzle.
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

export type DB = NodePgDatabase<typeof schema>;

/** Chi può eseguire query: il database o una transazione aperta su di esso. */
export type Esecutore = DB | Parameters<Parameters<DB['transaction']>[0]>[0];

/**
 * La cartella delle migrazioni generate da drizzle-kit.
 *
 * ⚠️ fileURLToPath e non `.pathname`: il percorso del repo contiene uno spazio («ToDo App»), che
 * `.pathname` lascia codificato come %20, e allora la cartella non si trova.
 */
export const CARTELLA_MIGRAZIONI = fileURLToPath(new URL('../../drizzle', import.meta.url));

export function creaDb(databaseUrl: string): { db: DB; pool: Pool } {
  const pool = new Pool({ connectionString: databaseUrl });
  return { db: drizzle(pool, { schema }), pool };
}
