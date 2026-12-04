// Image d'aperçu de partage (1200×630, public/apercu.png) : une salle d'un musée à 5 souvenirs, sans l'interface,
// avec le logo Ratiscope et une phrase d'accroche, composés dans la page du jeu (ses polices y sont chargées).
// Usage : node scripts/apercu.mjs [graine=7] [glissé horizontal en px pour tourner la vue=-800] [sortie=public/apercu.png]
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const racine = process.cwd();
const [graine = '7', glisse = '-800', sortie = 'public/apercu.png'] = process.argv.slice(2);
const cache = `node_modules/.vite-apercu-${process.pid}`;
const serveur = await createServer({ root: racine, logLevel: 'error', cacheDir: cache, server: { host: '127.0.0.1' } });
await serveur.listen();
const base = serveur.resolvedUrls.local[0];
const { nouvellePartie } = await serveur.ssrLoadModule('/src/core/index.ts');
const { DONNEES } = await serveur.ssrLoadModule('/src/data/index.ts');
const partie = nouvellePartie(DONNEES, Number(graine));
while (partie.etat().retrouves.length < 5) {
  for (const s of partie.plan().salles) for (const x of s.socles) if (partie.etatVisuel(x.oeuvre) === 'ombre') partie.decouvrir(x.oeuvre);
  const carnet = new Set(partie.etat().carnet);
  const r = DONNEES.recettes.find((r) => partie.etatVisuel(r.donne) === 'fantome' && carnet.has(r.a) && carnet.has(r.b));
  partie.lier(r.a, r.b);
}
// Un nom évite la fenêtre d'inauguration, qui s'ouvre d'elle-même à 4 souvenirs.
partie.inaugurer('Ratiscope');
const navigateur = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const contexte = await navigateur.newContext({ viewport: { width: 1200, height: 630 } });
await contexte.addInitScript(([cle, valeur]) => localStorage.setItem(cle, valeur), ['musee-des-souvenirs:partie', JSON.stringify(partie.etat())]);
const page = await contexte.newPage();
await page.goto(base, { waitUntil: 'load' });
await page.addStyleTag({ content: '#ui{display:none!important}' });
await page.waitForTimeout(4000);
// Un glissé tourne la vue d'un angle proportionnel à sa longueur : le cadrage est le même à chaque rendu.
if (Number(glisse)) {
  await page.mouse.move(600, 420);
  await page.mouse.down();
  await page.mouse.move(600 + Number(glisse), 420, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(1500);
}
// Mêmes mots que la description de partage d'index.html.
const accroche = 'Reliez les réussites d’aujourd’hui pour retrouver les inventions de 2046.';
const signature = 'Jeu 3D · Nuit de l’Info 2026 · équipe Ratiscrum';
await page.evaluate(
  ([accroche, signature]) => {
    const calque = document.createElement('div');
    calque.style.cssText = 'position:fixed;inset:0;z-index:9;pointer-events:none;background:linear-gradient(90deg,rgba(7,11,26,.92) 0%,rgba(7,11,26,.78) 38%,rgba(7,11,26,0) 70%)';
    calque.innerHTML = `<img src="./ratiscope-logo.png" style="position:absolute;left:44px;top:64px;width:600px">
      <p style="position:absolute;left:64px;top:296px;width:600px;margin:0;font:600 36px/1.2 'Fraunces Variable',Georgia,serif;color:#eef1ff;text-wrap:balance">${accroche}</p>
      <p style="position:absolute;left:66px;top:470px;margin:0;font:400 24px/1.3 'Atkinson Hyperlegible',system-ui,sans-serif;color:#ffc861">${signature}</p>`;
    document.body.append(calque);
  },
  [accroche, signature],
);
await page.waitForTimeout(400);
await page.screenshot({ path: `${racine}/${sortie}` });
await navigateur.close();
await serveur.close();
const { rmSync } = await import('node:fs');
rmSync(cache, { recursive: true, force: true });
console.log(sortie);
