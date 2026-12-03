/**
 * Démo de l'interface 2D sur un faux musée. `?etat=` ouvre directement un état pour les captures :
 * intro, carnet, cartel-reussite, cartel-souvenir, cartel-fantome, plan, retrouve, indice, annonces,
 * nom, invitation, visite, confirmation.
 */
import { creerInterface } from '../src/ui';
import type { ActionsCartel, Id, Plan, Salle } from '../src/contracts';
import { DONNEES_EXEMPLE, ETAT_EXEMPLE, PLAN_EXEMPLE, etatVisuelExemple, motsVisiblesExemple, oeuvreExemple } from '../src/fixtures/exemple';

const ui = creerInterface(document.querySelector<HTMLElement>('#ui')!);
ui.definirEtiquettes(DONNEES_EXEMPLE.etiquettes);

// ───────── Journal et panneau ─────────
const panneau = document.createElement('details');
panneau.className = 'demo-panneau';
panneau.innerHTML = '<summary>Démo</summary><div class="demo-contenu"><pre class="demo-journal" aria-live="off"></pre></div>';
document.body.append(panneau);
const contenu = panneau.querySelector<HTMLElement>('.demo-contenu')!;
const journal = panneau.querySelector<HTMLElement>('.demo-journal')!;

function noter(texte: string): void {
  journal.textContent = `${new Date().toLocaleTimeString('fr-FR')}  ${texte}\n${journal.textContent}`;
  console.info(`[ui] ${texte}`);
}

function groupe(titre: string, boutons: [string, () => void][]): void {
  const div = document.createElement('div');
  const t = document.createElement('strong');
  t.textContent = titre;
  t.style.width = '100%';
  div.append(t);
  for (const [nom, f] of boutons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = nom;
    b.addEventListener('click', f);
    div.append(b);
  }
  contenu.insertBefore(div, journal);
}

// ───────── Plan plus grand, pour le dessin ─────────
function salle(id: string, nom: string, forme: Salle['forme'], x0: number, z0: number, l: number, p: number, parent: string, ouvertures: Salle['ouvertures'], fantome?: Id): Salle {
  const cellules = [];
  for (let x = x0; x < x0 + l; x++) for (let z = z0; z < z0 + p; z++) cellules.push({ x, z });
  return {
    id, type: forme, forme, nom, souvenir: null, parent, cellules, ouvertures, pointsDeVue: [],
    socles: fantome ? [{ id: `${id}:0`, position: [0, 0, 0], orientation: 0, oeuvre: fantome, role: 'fantome' }] : [],
  };
}
const PLAN_GRAND: Plan = {
  salles: [
    ...PLAN_EXEMPLE.salles,
    salle('s2', 'Salle de l’eau douce pour tous', 'rect', 2, 2, 1, 3, 's1', [{ cellule: { x: 2, z: 2 }, direction: 'n', versSalle: 's1' }]),
    salle('s3', 'Salle de la fusion maîtrisée', 'rect', 4, 0, 3, 2, 's1', [{ cellule: { x: 4, z: 0 }, direction: 'o', versSalle: 's1' }], 'x'),
    salle('s4', 'Salle des forêts revenues', 'rotonde', -2, 0, 2, 2, 'hall', [{ cellule: { x: -1, z: 0 }, direction: 'e', versSalle: 'hall' }]),
    salle('s5', 'Salle du vaccin universel', 'rect', 0, 2, 2, 1, 'hall', [{ cellule: { x: 0, z: 2 }, direction: 'n', versSalle: 'hall' }], 'y'),
  ],
};

// ───────── Partie simulée ─────────
let retenue: Id | null = null;
let carnet: Id[] = [...ETAT_EXEMPLE.carnet];
let retrouves = 1;
const total = 40;

function majCarnet(): void {
  ui.majCarnet(carnet.map(oeuvreExemple), retenue, [oeuvreExemple('eau-douce-pour-tous')]);
}

function retenir(id: Id | null): void {
  retenue = id;
  ui.majRetenue(id ? oeuvreExemple(id) : null);
  majCarnet();
}

function cartel(id: Id): void {
  const etat = etatVisuelExemple(id) ?? 'trouvee';
  const actions: ActionsCartel = { aller: () => noter(`aller → ${id}`) };
  if (etat === 'trouvee') {
    if (retenue !== id) actions.retenir = () => (noter(`retenir → ${id}`), retenir(id));
    if (retenue && retenue !== id) actions.relier = () => relier(retenue!, id);
  }
  ui.afficherCartel(oeuvreExemple(id), etat, motsVisiblesExemple(id), actions);
}

function relier(a: Id, b: Id): void {
  noter(`relier → ${a} + ${b}`);
  retenir(null);
  if ((a === 'smartphone' && b === 'ia-generative') || (a === 'ia-generative' && b === 'smartphone')) annonceRetrouve();
  else annonceIndice();
}

function annonceRetrouve(): void {
  retrouves = Math.min(total, retrouves + 1);
  ui.annoncer({ genre: 'retrouve', oeuvre: oeuvreExemple('traducteur-universel'), salle: PLAN_EXEMPLE.salles[1]! });
  ui.majProgression(retrouves, total, retrouves >= 5);
}

function annonceIndice(proche = false): void {
  const etiquettes = DONNEES_EXEMPLE.etiquettes.filter((e) => e.id === 'energie' || e.id === 'soleil');
  ui.annoncer({ genre: 'indice', fantome: oeuvreExemple('eau-douce-pour-tous'), salle: PLAN_EXEMPLE.salles[1]!, etiquettes, proche });
}

ui.surSelectionCarnet((id) => (noter(`surSelectionCarnet → ${id}`), cartel(id)));
ui.surLacher(() => (noter('surLacher'), retenir(null)));
ui.surAllerSalle((s) => (noter(`surAllerSalle → ${s}`), ui.majPlan(PLAN_GRAND, s, ['eau-douce-pour-tous', 'x', 'y'])));
ui.surInaugurer(async () => {
  noter('surInaugurer');
  const nom = await ui.demanderNom();
  noter(`demanderNom → ${nom === null ? 'null' : `« ${nom} »`}`);
  if (nom) invitation(nom);
});
ui.surCreerMonMusee(() => noter('surCreerMonMusee'));
ui.surRecommencer(() => noter('surRecommencer'));

function invitation(nom = 'Le musée de la Nuit'): void {
  ui.afficherInvitation(
    `${location.origin}${location.pathname}#invitation=eyJ2IjoxLCJnIjo0MiwiciI6W1sidHJhZHVjdGV1ci11bml2ZXJzZWwiLCJoYWxsIl1dLCJuIjoiTGUgbXVzw6llIn0`,
    `${nom}\nInauguré le 3 décembre 2026, ce musée a retrouvé 5 souvenirs en 6 salles.\nTout a commencé par « Le traducteur universel ».`,
  );
}

ui.majProgression(retrouves, total, false);
ui.majPlan(PLAN_GRAND, 'hall', ['eau-douce-pour-tous', 'x', 'y']);
majCarnet();
document.querySelector('#scene')!.addEventListener('click', () => noter('toucher la scène (passe à travers l’interface)'));

groupe('Déroulé', [
  ['intro()', () => void ui.intro().then(() => noter('intro terminée'))],
  ['Aide du hall', () => ui.annoncer({ genre: 'info', texte: 'Touchez une œuvre pour la retenir, puis une autre pour les relier.', persistante: true })],
  ['Progression 5/40', () => ((retrouves = 5), ui.majProgression(5, total, true))],
  ['modeVisite()', () => ui.modeVisite('Le musée de la Nuit')],
]);
groupe('Cartel', [
  ['Réussite', () => cartel('smartphone')],
  ['Souvenir', () => cartel('traducteur-universel')],
  ['Fantôme', () => cartel('eau-douce-pour-tous')],
  ['Fermer', () => ui.fermerCartel()],
]);
groupe('Retenue', [
  ['Retenir smartphone', () => retenir('smartphone')],
  ['Lâcher', () => retenir(null)],
  ['+ œuvre au carnet', () => ((carnet = [...carnet, 'accord-de-paris'].filter((v, i, t) => t.indexOf(v) === i)), majCarnet())],
]);
groupe('Annonces', [
  ['retrouve', annonceRetrouve],
  ['indice', () => annonceIndice()],
  ['indice proche', () => annonceIndice(true)],
  ['decouverte', () => ui.annoncer({ genre: 'decouverte', oeuvre: oeuvreExemple('accord-de-paris') })],
  ['info', () => ui.annoncer({ genre: 'info', texte: 'Ces deux œuvres ont déjà fait retrouver un souvenir.' })],
]);
groupe('Fenêtres', [
  ['demanderNom()', () => void ui.demanderNom().then((n) => noter(`demanderNom → ${n}`))],
  ['afficherInvitation()', () => invitation()],
]);

// ───────── États directs pour les captures ─────────
const etat = new URLSearchParams(location.search).get('etat');
if (etat) panneau.hidden = true;
else panneau.open = window.innerWidth >= 900;
const cliquer = (selecteur: string): void => document.querySelector<HTMLElement>(selecteur)?.click();
switch (etat) {
  case 'intro':
    void ui.intro();
    break;
  case 'carnet':
    retenir('ia-generative');
    cliquer('.ui-bouton-carnet');
    break;
  case 'cartel-reussite':
    retenir('ia-generative');
    cartel('smartphone');
    break;
  case 'cartel-souvenir':
    cartel('traducteur-universel');
    break;
  case 'cartel-fantome':
    cartel('eau-douce-pour-tous');
    break;
  case 'plan':
    cliquer('.ui-barre-actions .ui-bouton-icone');
    break;
  case 'retrouve':
    annonceRetrouve();
    break;
  case 'indice':
  case 'annonces':
    retenir('smartphone');
    ui.annoncer({ genre: 'info', texte: 'Touchez une œuvre pour la retenir, puis une autre pour les relier.', persistante: true });
    if (etat === 'annonces') ui.annoncer({ genre: 'decouverte', oeuvre: oeuvreExemple('accord-de-paris') });
    annonceIndice(etat === 'indice');
    ui.majProgression(5, total, true);
    break;
  case 'nom':
    void ui.demanderNom();
    break;
  case 'invitation':
    invitation();
    break;
  case 'visite':
    ui.modeVisite('Le musée de la Nuit de l’Info');
    retenir('smartphone');
    break;
  case 'aide':
  case 'apropos':
    cliquer('[aria-controls="ui-menu"]');
    cliquer(`.ui-menu-item:nth-child(${etat === 'aide' ? 1 : 2})`);
    break;
  case 'confirmation':
    cliquer('[aria-controls="ui-menu"]');
    cliquer('.ui-menu-item:last-child');
    break;
}
