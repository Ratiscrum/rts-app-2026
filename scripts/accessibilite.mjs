#!/usr/bin/env node
// Passe axe-core (WCAG 2.1 A et AA) sur chaque état réel du jeu, au format mobile.
// Usage : node scripts/accessibilite.mjs   (code de sortie 1 s'il reste une violation)
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, devices } from '@playwright/test';
import { createServer } from 'vite';

const CLE = 'musee-des-souvenirs:partie';
const cache = `node_modules/.vite-a11y-${process.pid}`;
const serveur = await createServer({ logLevel: 'error', cacheDir: cache, server: { host: '127.0.0.1' } });
await serveur.listen();
const base = serveur.resolvedUrls?.local[0] ?? 'http://127.0.0.1:5173/';
const navigateur = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mobile = { ...devices['iPhone 13'], deviceScaleFactor: 2 };
const resultats = [];
const erreurs = [];

async function analyser(page, etat) {
  // On mesure l'écran au repos : un contraste lu en plein fondu d'apparition serait faux.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity))
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('canvas').analyze();
  for (const v of r.violations) resultats.push({ etat, regle: v.id, impact: v.impact, noeuds: v.nodes.map((n) => `${n.target.join(' ')} — ${n.failureSummary?.split('\n').slice(1, 3).join(' ').trim()}`) });
  const aVerifier = r.incomplete.map((i) => i.id);
  console.log(`${r.violations.length ? '✗' : '✓'} ${etat}${aVerifier.length ? ` (à vérifier à la main : ${[...new Set(aVerifier)].join(', ')})` : ''}`);
}

async function partieSimulee(objectif) {
  const { nouvellePartie } = await serveur.ssrLoadModule('/src/core/index.ts');
  const { DONNEES } = await serveur.ssrLoadModule('/src/data/index.ts');
  const partie = nouvellePartie(DONNEES, 2026);
  while (partie.etat().retrouves.length < objectif) {
    for (const salle of partie.plan().salles) for (const s of salle.socles) if (partie.etatVisuel(s.oeuvre) === 'ombre') partie.decouvrir(s.oeuvre);
    const carnet = new Set(partie.etat().carnet);
    const recette = DONNEES.recettes.find((r) => partie.etatVisuel(r.donne) === 'fantome' && carnet.has(r.a) && carnet.has(r.b));
    if (!recette) throw new Error('Simulation bloquée : aucune recette possible');
    partie.lier(recette.a, recette.b);
  }
  return partie.etat();
}

/** Les titres du premier lien : la recette du hall de cette partie (lu dans le carnet), puis une paire sans recette (indice). */
async function premiersLiens(page) {
  const { DONNEES } = await serveur.ssrLoadModule('/src/data/index.ts');
  // Le hall change d'une partie à l'autre : ses œuvres trouvées et son souvenir flou sont dans la première section du carnet.
  const titres = await page.evaluate(() => [...document.querySelectorAll('.ui-carnet-section:first-child .ui-carnet-item-reussite .ui-carnet-nom')].map((n) => n.firstChild?.textContent ?? ''));
  const norme = (t) => t.replace(/[\u00a0\u202f]/g, ' ');
  const reussites = DONNEES.oeuvres.filter((o) => titres.some((t) => norme(t) === norme(o.titre))).map((o) => o.id);
  const recetteHall = DONNEES.recettes.find((r) => reussites.includes(r.a) && reussites.includes(r.b));
  const hallPartie = { reussites, fantome: recetteHall?.donne };
  const titre = (id) => DONNEES.oeuvres.find((o) => o.id === id).titre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hall = hallPartie.reussites;
  const recette = DONNEES.recettes.find((r) => r.donne === hallPartie.fantome && hall.includes(r.a) && hall.includes(r.b));
  const estRecette = (a, b) => DONNEES.recettes.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
  const paires = hall.flatMap((a) => hall.map((b) => [a, b])).filter(([a, b]) => a !== b && !estRecette(a, b));
  const rate = paires[0];
  return { bonne: [titre(recette.a), titre(recette.b)], rate: [titre(rate[0]), titre(rate[1])] };
}

const ouvrirCarnet = (page) => page.getByRole('button', { name: /^Carnet/ }).first().click();
const choisir = async (page, titre) => {
  if ((await page.locator('#ui-carnet[data-ouverte="oui"]').count()) === 0) await ouvrirCarnet(page);
  await page.waitForTimeout(300);
  // Les œuvres trouvées sont sous l'onglet « Tout voir » (l'onglet choisi reste d'une ouverture à l'autre).
  await page.getByRole('tab', { name: 'Tout voir' }).click();
  await page.locator('#ui-carnet').getByRole('button', { name: new RegExp(titre) }).first().click();
};
/** Relier en deux temps : la seconde œuvre s'ouvre dans sa fiche, avec « Relier à … ». */
const relierAvec = async (page, titre) => {
  await choisir(page, titre);
  await page.waitForTimeout(400);
  const bouton = page.getByRole('button', { name: /^Relier à/ });
  await bouton.click({ timeout: 5000 });
};

try {
  // Nouvelle partie.
  const contexte = await navigateur.newContext(mobile);
  const page = await contexte.newPage();
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(base, { waitUntil: 'load' });
  await analyser(page, 'intro');
  await page.getByRole('button', { name: 'Continuer', exact: true }).click({ timeout: 15000 });
  await analyser(page, 'intro : compte à rebours');
  await page.getByRole('button', { name: 'Passer', exact: true }).click();
  await page.waitForTimeout(4000);
  await analyser(page, 'hall après l’intro');
  const liens = await premiersLiens(page);
  await ouvrirCarnet(page);
  await page.waitForTimeout(500);
  await analyser(page, 'carnet ouvert');
  await page.getByRole('button', { name: new RegExp(liens.bonne[0]) }).first().click();
  await page.waitForTimeout(500);
  await analyser(page, 'fiche d’une réussite');
  await page.getByRole('button', { name: 'Relier', exact: true }).click();
  await page.waitForTimeout(500);
  await analyser(page, 'œuvre retenue');
  await relierAvec(page, liens.bonne[1]);
  await page.getByRole('button', { name: 'Continuer' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(2500);
  await analyser(page, 'souvenir retrouvé (récit)');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(3000);
  // Fin du tutoriel : « Suivant » sur les bulles qui expliquent, jusqu'à « Compris » (la bulle peut arriver un peu après).
  const bulle = page.locator('.ui-tuto-bulle');
  for (let i = 0; i < 20; i++) {
    if (await bulle.getByRole('button', { name: 'Compris' }).isVisible()) {
      await bulle.getByRole('button', { name: 'Compris' }).click();
      break;
    }
    if (await bulle.getByRole('button', { name: 'Suivant' }).isVisible()) await bulle.getByRole('button', { name: 'Suivant' }).click();
    await page.waitForTimeout(400);
  }
  await choisir(page, liens.rate[0]);
  await page.getByRole('button', { name: 'Relier', exact: true }).click();
  await relierAvec(page, liens.rate[1]);
  await page.getByText('Indice', { exact: true }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await analyser(page, 'indice (toast)');
  await page.getByRole('button', { name: 'Agrandir le plan' }).click();
  await page.waitForTimeout(500);
  await analyser(page, 'plan ouvert');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForTimeout(300);
  await analyser(page, 'menu ouvert');
  for (const nom of ['Comment jouer', 'À propos']) {
    await page.getByRole('menuitem', { name: nom }).click();
    await page.waitForTimeout(400);
    await analyser(page, `fenêtre « ${nom} »`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.waitForTimeout(200);
  }
  await page.getByRole('menuitem', { name: /Recommencer/ }).click();
  await page.waitForTimeout(500);
  await analyser(page, 'confirmation « Recommencer »');
  await contexte.close();

  // Partie à 5 souvenirs : nom, invitation, visite.
  const etat = await partieSimulee(5);
  const contexte2 = await navigateur.newContext(mobile);
  await contexte2.addInitScript(([cle, valeur]) => localStorage.setItem(cle, valeur), [CLE, JSON.stringify(etat)]);
  const page2 = await contexte2.newPage();
  page2.on('pageerror', (e) => erreurs.push(e.message));
  await page2.goto(base, { waitUntil: 'load' });
  // Avec 4 souvenirs ou plus et sans nom, la fenêtre d'inauguration s'ouvre d'elle-même.
  await page2.getByLabel('Nom du musée').waitFor({ timeout: 15000 });
  await page2.waitForTimeout(400);
  await analyser(page2, 'fenêtre du nom (ouverte d’elle-même)');
  await page2.getByLabel('Nom du musée').fill('Le musée de la 20e Nuit');
  await page2.getByRole('dialog').getByRole('button', { name: 'Inaugurer' }).click();
  const champ = page2.getByLabel('Invitation à partager');
  await champ.waitFor({ timeout: 10000 });
  const invitation = await champ.inputValue();
  await page2.waitForTimeout(500);
  await analyser(page2, 'page du musée');
  await contexte2.close();

  const contexte3 = await navigateur.newContext(mobile);
  const page3 = await contexte3.newPage();
  page3.on('pageerror', (e) => erreurs.push(e.message));
  await page3.goto(invitation, { waitUntil: 'load' });
  await page3.getByText('Vous visitez', { exact: false }).first().waitFor({ timeout: 15000 });
  await page3.waitForTimeout(2500);
  await analyser(page3, 'mode visite');
  await contexte3.close();

  // États difficiles à atteindre dans le jeu : la page de démo de l'interface les montre, en 360 px puis sur ordinateur.
  const etatsDemo = ['fiche-fantome', 'fiche-souvenir', 'carnet', 'carnet-retrouver', 'paire', 'paire-vide', 'plan', 'tutoriel', 'tutoriel-suivant', 'tutoriel-fin', 'geste', 'repere-cible', 'repere-direction', 'repere-ligne-ouvert', 'repere-ligne-voisine', 'repere-fermer', 'retrouve', 'salle', 'annonces', 'intro-phrase', 'page'];
  for (const [format, options] of [['360 px', { ...mobile, viewport: { width: 360, height: 740 } }], ['ordinateur', { viewport: { width: 1280, height: 800 } }]]) {
    const contexte4 = await navigateur.newContext(options);
    for (const etatDemo of format === 'ordinateur' ? ['base', 'plan', 'carnet', 'paire', 'fiche-reussite', 'page'] : etatsDemo) {
      const page4 = await contexte4.newPage();
      page4.on('pageerror', (e) => erreurs.push(e.message));
      await page4.goto(`${base}demo/ui.html${etatDemo === 'base' ? '' : `?etat=${etatDemo}`}`, { waitUntil: 'load' });
      await page4.waitForTimeout(etatDemo === 'retrouve' ? 2600 : 900);
      await analyser(page4, `démo ${format} : ${etatDemo === 'base' ? 'plan et carnet' : etatDemo}`);
      await page4.close();
    }
    await contexte4.close();
  }
} catch (e) {
  erreurs.push(`ÉCHEC : ${e.message}`);
} finally {
  await navigateur.close();
  await serveur.close();
}

for (const r of resultats) {
  console.log(`\n[${r.impact}] ${r.regle} — ${r.etat} (${r.noeuds.length})`);
  r.noeuds.slice(0, 6).forEach((n) => console.log(`   ${n}`));
}
if (erreurs.length) console.log(erreurs.join('\n'));
if (resultats.length || erreurs.length) process.exitCode = 1;
else console.log('\nAccessibilité : aucune violation WCAG 2.1 A/AA.');
