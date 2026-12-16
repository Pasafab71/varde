import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Le funzioni pure girano in Node; i test che MONTANO le viste (*.render.test.tsx) hanno bisogno
// di un DOM, e jsdom si applica solo a loro.
export default defineConfig({
  plugins: [react()],
  test: {
    environmentMatchGlobs: [['**/*.render.test.tsx', 'jsdom']],
    setupFiles: ['./src/test/setup.ts'],
  },
});
