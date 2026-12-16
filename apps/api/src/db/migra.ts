// Applica le migrazioni SQL generate da drizzle-kit (cartella ./drizzle).
// Gira all'avvio dell'API in produzione (vedi Dockerfile) e a mano in sviluppo:
//   npm run db:migrate --workspace apps/api
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { CARTELLA_MIGRAZIONI, creaDb } from './client';

try {
  process.loadEnvFile();
} catch {
  // Nessun file .env: si usano le variabili d'ambiente già presenti (in produzione).
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Variabile d'ambiente mancante: DATABASE_URL");
  process.exit(1);
}

const { db, pool } = creaDb(url);
try {
  await migrate(db, { migrationsFolder: CARTELLA_MIGRAZIONI });
  console.log('Migrazioni applicate.');
} catch (err) {
  console.error('Migrazione fallita:', err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
