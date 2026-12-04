#!/usr/bin/env node
// Capture chaque état de demo/ui.html (paramètre ?etat=) en mobile, et quelques-uns en desktop.
// Usage : node demo/ui-etats.mjs [sortie=captures/ui] [etat1,etat2…]
import { mkdirSync, rmSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import { createServer } from 'vite';

const [sortie = 'captures/ui', liste] = process.argv.slice(2);
const etats = (liste ?? 'base,carnet,carnet-retrouver,paire,paire-vide,plan,fiche-reussite,fiche-souvenir,fiche-fantome,tutoriel,tutoriel-suivant,consigne,annonces,page').split(',');
mkdirSync(sortie, { recursive: true });
const cache = `node_modules/.vite-capture-${process.pid}`;
const serveur = await createServer({ logLevel: 'error', cacheDir: cache, server: { host: '127.0.0.1' } });
await serveur.listen();
const base = serveur.resolvedUrls?.local[0];
const navigateur = await chromium.launch();
const formats = {
  mobile: { ...devices['iPhone 13'], viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 },
  p390: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  paysage: { ...devices['iPhone 13 landscape'], deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1280, height: 800 } },
};
const choisis = (process.env.FORMATS ?? 'mobile,desktop').split(',');
const messages = [];
try {
  for (const nom of choisis) {
    const contexte = await navigateur.newContext(formats[nom]);
    for (const etat of etats) {
      const page = await contexte.newPage();
      page.on('pageerror', (e) => messages.push(`[${nom}/${etat}] ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && messages.push(`[${nom}/${etat}] ${m.text()}`));
      await page.goto(`${base}demo/ui.html${etat === 'base' ? '' : `?etat=${etat}`}`);
      await page.waitForTimeout(etat === 'retrouve' ? 2600 : etat === 'intro' ? 700 : 900);
      await page.screenshot({ path: `${sortie}/${etat}-${nom}.png` });
      await page.close();
    }
    await contexte.close();
  }
} finally {
  await navigateur.close();
  await serveur.close();
  rmSync(cache, { recursive: true, force: true });
}
console.log(messages.length ? messages.join('\n') : 'Aucune erreur.');
