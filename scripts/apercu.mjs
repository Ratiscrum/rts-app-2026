// Image d'aperçu de partage (1200×630, public/apercu.png) : un musée à 5 souvenirs vu du hall, sans l'interface,
// sous le logo Ratiscope (public/ratiscope-logo.png, rendu par captures/da/ratiscope.mjs).
// Usage : node scripts/apercu.mjs [graine=7]
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const racine = process.cwd();
const cache = `node_modules/.vite-apercu-${process.pid}`;
const serveur = await createServer({ root: racine, logLevel: 'error', cacheDir: cache, server: { host: '127.0.0.1' } });
await serveur.listen();
const base = serveur.resolvedUrls.local[0];
const { nouvellePartie } = await serveur.ssrLoadModule('/src/core/index.ts');
const { DONNEES } = await serveur.ssrLoadModule('/src/data/index.ts');
const partie = nouvellePartie(DONNEES, Number(process.argv[2] ?? 7));
while (partie.etat().retrouves.length < 5) {
  for (const s of partie.plan().salles) for (const x of s.socles) if (partie.etatVisuel(x.oeuvre) === 'ombre') partie.decouvrir(x.oeuvre);
  const carnet = new Set(partie.etat().carnet);
  const r = DONNEES.recettes.find((r) => partie.etatVisuel(r.donne) === 'fantome' && carnet.has(r.a) && carnet.has(r.b));
  partie.lier(r.a, r.b, partie.plan().salles.find((s) => s.socles.some((x) => x.oeuvre === r.donne)).id);
}
const navigateur = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const contexte = await navigateur.newContext({ viewport: { width: 1200, height: 630 } });
await contexte.addInitScript(([cle, valeur]) => localStorage.setItem(cle, valeur), ['musee-des-souvenirs:partie', JSON.stringify(partie.etat())]);
const page = await contexte.newPage();
await page.goto(base, { waitUntil: 'load' });
await page.addStyleTag({ content: '#ui{display:none!important}' });
await page.waitForTimeout(5000);
const vue = (await page.screenshot()).toString('base64');
const logo = (await import('node:fs')).readFileSync(`${racine}/public/ratiscope-logo.png`).toString('base64');
await page.setContent(`<body style="margin:0;width:1200px;height:630px;background:#070b1a url(data:image/png;base64,${vue}) center/cover">
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,11,26,.82) 0%,rgba(7,11,26,.45) 55%,rgba(7,11,26,0) 80%)"></div>
<img src="data:image/png;base64,${logo}" style="position:absolute;left:30px;top:10px;width:900px"></body>`);
await page.waitForTimeout(200);
await page.screenshot({ path: `${racine}/public/apercu.png` });
await navigateur.close();
await serveur.close();
const { rmSync } = await import('node:fs');
rmSync(cache, { recursive: true, force: true });
console.log('public/apercu.png');
