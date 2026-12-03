import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Chemins relatifs : le site doit marcher tel quel dans un sous-dossier (site pérenne de La Nuit de l'Info).
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
