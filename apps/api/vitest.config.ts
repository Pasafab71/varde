import { defineConfig } from 'vitest/config';

// I test sul database condividono `varde_test` e lo svuotano: i file girano uno alla volta.
export default defineConfig({
  test: {
    fileParallelism: false,
  },
});
