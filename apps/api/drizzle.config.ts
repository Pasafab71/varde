// Configurazione di drizzle-kit: genera le migrazioni da src/db/schema.ts.
//   npm run db:generate --workspace apps/api
import { defineConfig } from 'drizzle-kit';

try {
  process.loadEnvFile();
} catch {
  // nessun .env: si usa la variabile d'ambiente già presente
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://varde:varde@localhost:5433/varde',
  },
});
