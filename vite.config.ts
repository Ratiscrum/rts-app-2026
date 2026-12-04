import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Image d'aperçu des invitations partagées (Discord, Messenger…). Ces services exigent une adresse absolue :
 * on la connaît seulement au build sur Vercel ; ailleurs, la balise est omise.
 */
function apercuDePartage(): Plugin {
  // Pas de types Node dans ce projet (le code du jeu tourne dans le navigateur) : on lit l'environnement sans eux.
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const domaine = env.VERCEL_PROJECT_PRODUCTION_URL ?? env.VERCEL_URL;
  return {
    name: 'apercu-de-partage',
    transformIndexHtml(html) {
      if (!domaine) return html;
      const base = `https://${domaine}`;
      const balises = [
        `<meta property="og:image" content="${base}/apercu.png" />`,
        '<meta property="og:image:width" content="1200" />',
        '<meta property="og:image:height" content="630" />',
        '<meta property="og:image:alt" content="Le logo Ratiscope devant une salle du musée en 3D" />',
        `<meta property="og:url" content="${base}/" />`,
        '<meta name="twitter:card" content="summary_large_image" />',
      ];
      return html.replace('</head>', `    ${balises.join('\n    ')}\n  </head>`);
    },
  };
}

export default defineConfig({
  // Chemins relatifs : le site doit marcher tel quel dans un sous-dossier (site pérenne de La Nuit de l'Info).
  base: './',
  plugins: [apercuDePartage()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
