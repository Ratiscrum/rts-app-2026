#!/usr/bin/env node
// Lance le site, le capture en desktop et en mobile, puis liste les erreurs et avertissements console.
// Usage : pnpm capture [chemin=/] [sortie=captures/capture] [--attente=4000] [--seul=mobile|desktop]
// Exemple : pnpm capture demo/scene.html captures/scene --attente=6000
import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium, devices } from '@playwright/test';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const options = Object.fromEntries(
  args.filter((a) => a.startsWith('--')).map((a) => {
    const [cle, valeur = 'true'] = a.slice(2).split('=');
    return [cle, valeur];
  }),
);
const [chemin = '/', sortie = 'captures/capture'] = args.filter((a) => !a.startsWith('--'));
const attente = Number(options.attente ?? 4000);
const formats = {
  desktop: { viewport: { width: 1280, height: 800 } },
  mobile: { ...devices['iPhone 13'], deviceScaleFactor: 2 },
};
const choisis = options.seul ? [options.seul] : Object.keys(formats);

mkdirSync(dirname(sortie), { recursive: true });
// Un cache Vite par capture : plusieurs captures peuvent tourner en même temps sans se marcher dessus.
const cache = `node_modules/.vite-capture-${process.pid}`;
const serveur = await createServer({ logLevel: 'error', cacheDir: cache, server: { host: '127.0.0.1' } });
await serveur.listen();
const base = serveur.resolvedUrls?.local[0] ?? 'http://127.0.0.1:5173/';
const navigateur = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const messages = [];
try {
  for (const nom of choisis) {
    const contexte = await navigateur.newContext(formats[nom]);
    const page = await contexte.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') messages.push(`[${nom}] ${m.type()} : ${m.text()}`);
    });
    page.on('pageerror', (e) => messages.push(`[${nom}] exception : ${e.message}`));
    await page.goto(new URL(chemin.replace(/^\//, ''), base).href, { waitUntil: 'load' });
    await page.waitForTimeout(attente);
    const fichier = `${sortie}-${nom}.png`;
    await page.screenshot({ path: fichier });
    console.log(`Capture : ${fichier}`);
    await contexte.close();
  }
} finally {
  await navigateur.close();
  await serveur.close();
  rmSync(cache, { recursive: true, force: true });
}
console.log(messages.length ? messages.join('\n') : 'Aucune erreur ni avertissement console.');
