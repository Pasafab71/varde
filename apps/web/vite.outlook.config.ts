import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La build del pannello di Outlook (docs/componente-outlook.md). Tutti i suoi file vanno sotto
// dist/outlook/ e si servono da /outlook/: su Cloudflare quel percorso ha la policy Bypass, mentre
// /assets/ (gli asset dell'app) resta dietro Access e il pannello, dentro Outlook, non lo vedrebbe.
// Gira dopo la build dell'app, che copia anche public/outlook/ (manifest e icone).
export default defineConfig({
  root: 'outlook',
  base: '/outlook/',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: '../dist/outlook',
    emptyOutDir: false,
    rollupOptions: { input: 'outlook/pannello.html' },
  },
  server: {
    port: 5175,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:3002', changeOrigin: true, rewrite: (percorso) => percorso.replace(/^\/api/, '') },
    },
  },
});
