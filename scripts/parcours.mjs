#!/usr/bin/env node
// Joue une vraie partie dans Chromium (format mobile) et capture chaque étape :
// premier lien, nouvelle salle, indice, reprise après rechargement, inauguration, visite d'une invitation.
// Usage : node scripts/parcours.mjs [dossier=captures/parcours] [--webkit]  (--webkit : moteur de Safari, comme sur iPhone)
import { mkdirSync, rmSync } from 'node:fs';
import { chromium, devices, webkit } from '@playwright/test';
import { createServer } from 'vite';

const avecWebkit = process.argv.includes('--webkit');
const dossier = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'captures/parcours';
mkdirSync(dossier, { recursive: true });
const CLE = 'musee-des-souvenirs:partie';
const cache = `node_modules/.vite-parcours-${process.pid}`;
const serveur = await createServer({ logLevel: 'error', cacheDir: cache, server: { host: '127.0.0.1' } });
await serveur.listen();
const base = serveur.resolvedUrls?.local[0] ?? 'http://127.0.0.1:5173/';
const navigateur = avecWebkit
  ? await webkit.launch()
  : await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mobile = { ...devices['iPhone 13'], deviceScaleFactor: 2 };
const erreurs = [];
let etape = 0;

function surveiller(page, nom) {
  page.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('GPU stall'))) erreurs.push(`[${nom}] ${m.type()} : ${m.text()}`);
  });
  page.on('pageerror', (e) => erreurs.push(`[${nom}] exception : ${e.message}`));
}

async function capture(page, nom) {
  etape += 1;
  const fichier = `${dossier}/${String(etape).padStart(2, '0')}-${nom}.png`;
  await page.screenshot({ path: fichier });
  console.log(`✓ ${nom} → ${fichier}`);
}

async function choisirDansLeCarnet(page, titre) {
  // Le bouton Carnet ouvre et ferme : on ne le touche que si le carnet est fermé, et on revient sur « Tout voir ».
  if ((await page.locator('#ui-carnet[data-ouverte="oui"]').count()) === 0) await page.getByRole('button', { name: /^Carnet/ }).first().click();
  await page.getByRole('tab', { name: 'Tout voir' }).click();
  await page.locator('#ui-carnet').getByRole('button', { name: new RegExp(titre) }).first().click();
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

/** Partie simulée avec le vrai cœur du jeu, jusqu'à `objectif` souvenirs retrouvés. */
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

try {
  // 1. Première arrivée : intro (flèche puis « Passer »), tutoriel, premier lien en deux temps (« Relier », puis « Relier à … » dans la seconde fiche), indice depuis la fiche (consigne fermée par « Compris »), onglets du carnet, reprise.
  const contexte = await navigateur.newContext(mobile);
  const page = await contexte.newPage();
  surveiller(page, 'partie');
  await page.goto(base, { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Continuer', exact: true }).click({ timeout: 15000 });
  await page.getByRole('button', { name: 'Passer', exact: true }).click();
  await page.waitForTimeout(4500);
  await capture(page, 'hall-tutoriel');
  const liens = await premiersLiens(page);
  await choisirDansLeCarnet(page, liens.bonne[0]);
  await page.getByRole('button', { name: 'Relier', exact: true }).click();
  await choisirDansLeCarnet(page, liens.bonne[1]);
  await page.getByRole('button', { name: /^Relier à/ }).click();
  await page.getByText('Souvenir retrouvé', { exact: false }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await capture(page, 'souvenir-retrouve');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(3000);
  await capture(page, 'salle-nee');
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
  const sauvegarde = await page.evaluate((cle) => JSON.parse(localStorage.getItem(cle) ?? 'null'), CLE);
  if (sauvegarde?.retrouves?.length !== 1) throw new Error(`Sauvegarde inattendue : ${JSON.stringify(sauvegarde?.retrouves)}`);
  if (!(sauvegarde.duree > 0)) throw new Error(`Temps de visite non compté : ${sauvegarde.duree}`);

  await choisirDansLeCarnet(page, liens.rate[0]);
  await page.getByRole('button', { name: 'Relier', exact: true }).click();
  await choisirDansLeCarnet(page, liens.rate[1]);
  // Le lien se fait depuis la fiche de la seconde œuvre (« Relier à … ») ; la paire en bas les montre toutes les deux.
  await page.locator('.ui-paire .ui-paire-case:not([hidden])').nth(1).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /^Relier à/ }).click({ timeout: 10000 });
  await page.getByText('Indice', { exact: true }).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await capture(page, 'indice');
  // L'indice est une consigne : il reste jusqu'à « Compris ».
  await page.locator('.ui-toast-indice').getByRole('button', { name: 'Compris' }).click();
  await page.locator('.ui-toast-indice').waitFor({ state: 'detached', timeout: 5000 });
  // Le carnet en onglets : « À retrouver » ne montre que les souvenirs flous et les œuvres dans l'ombre.
  await page.getByRole('button', { name: /^Carnet/ }).first().click();
  await page.getByRole('tab', { name: 'À retrouver' }).click();
  await page.getByRole('tab', { name: 'Tout voir' }).click();
  await page.keyboard.press('Escape');

  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(4000);
  if (await page.getByRole('button', { name: 'Passer', exact: true }).isVisible()) throw new Error('L’intro rejoue après une reprise');
  await capture(page, 'reprise');
  await contexte.close();

  // 2. Partie avancée (5 souvenirs) : inauguration et invitation.
  const etat = await partieSimulee(5);
  const contexte2 = await navigateur.newContext(mobile);
  await contexte2.addInitScript(([cle, valeur]) => localStorage.setItem(cle, valeur), [CLE, JSON.stringify(etat)]);
  const page2 = await contexte2.newPage();
  surveiller(page2, 'inauguration');
  await page2.goto(base, { waitUntil: 'load' });
  // Avec 4 souvenirs ou plus et sans nom, la fenêtre d'inauguration s'ouvre d'elle-même.
  await page2.getByLabel('Nom du musée').waitFor({ timeout: 15000 });
  await capture(page2, 'cinq-souvenirs');
  await page2.getByLabel('Nom du musée').fill('Le musée de la 20e Nuit');
  await page2.getByRole('dialog').getByRole('button', { name: 'Inaugurer' }).click();
  const champ = page2.getByLabel('Invitation à partager');
  await champ.waitFor({ timeout: 10000 });
  const invitation = await champ.inputValue();
  await page2.waitForTimeout(800);
  await capture(page2, 'page-du-musee');
  // La page se ferme sur « Continuer la visite » et se rouvre depuis le nom du musée, en haut à gauche.
  await page2.getByRole('button', { name: 'Continuer la visite' }).click();
  await page2.waitForTimeout(400);
  await page2.getByRole('button', { name: /ouvrir la page du musée/ }).click();
  await champ.waitFor({ timeout: 5000 });
  await contexte2.close();

  // 3. Un visiteur ouvre l'invitation.
  const contexte3 = await navigateur.newContext(mobile);
  const page3 = await contexte3.newPage();
  surveiller(page3, 'visite');
  await page3.goto(invitation, { waitUntil: 'load' });
  await page3.getByText('Vous visitez', { exact: false }).first().waitFor({ timeout: 15000 });
  await page3.waitForTimeout(3000);
  await capture(page3, 'visite');
  await contexte3.close();
} catch (e) {
  erreurs.push(`ÉCHEC à l’étape ${etape + 1} : ${e.message}`);
} finally {
  await navigateur.close();
  await serveur.close();
  rmSync(cache, { recursive: true, force: true });
}

if (erreurs.length) {
  console.log(erreurs.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Parcours complet, aucune erreur.');
}
