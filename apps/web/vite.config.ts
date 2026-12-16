import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La web app sta a root (varde.example.com/) e le chiamate /api vanno all'API.
// In sviluppo il dev server fa da proxy verso l'API locale (porta 3002) e toglie /api, come fa
// Coolify in produzione. Porta 5174 e non 5173: così gira insieme a Fjorden.
export default defineConfig({
  plugins: [react()],
  // ⚠️ `/` e non `./`: gli indirizzi delle viste sono veri (/tutte, /in-attesa), e con una base
  // relativa gli asset si cercherebbero sotto quegli indirizzi.
  base: '/',
  build: { outDir: 'dist' },
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3002',
        changeOrigin: true,
        rewrite: (percorso) => percorso.replace(/^\/api/, ''),
      },
    },
  },
});
