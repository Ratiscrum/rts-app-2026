/**
 * Démo de l'interface 2D sur un faux musée. `?etat=` ouvre directement un état pour les captures :
 * intro, carnet, plan, cartel-reussite, cartel-souvenir, cartel-fantome, retrouve, indice, annonces,
 * tutoriel, tutoriel-fin, nom, invitation, visite, confirmation, aide, apropos.
 */
import { creerInterface } from '../src/ui';
import type { ActionsCartel, EtatVisuel, Id, Oeuvre, Plan, Salle, SectionCarnet, Souvenir } from '../src/contracts';
import { DONNEES_EXEMPLE, PLAN_EXEMPLE, etatVisuelExemple, motsVisiblesExemple, oeuvreExemple } from '../src/fixtures/exemple';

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

// ───────── Musée d'exemple agrandi ─────────
const FICTIFS: Souvenir[] = [
  { id: 'fusion-maitrisee', nature: 'souvenir', titre: 'La fusion maîtrisée', annee: 2041, emoji: '⚛️', etiquettes: ['energie', 'cooperation'], cartel: 'Un réacteur international fournit une électricité propre et presque illimitée.', recit: 'Je me souviens du soir où la ville s’est rallumée sans une seule cheminée.' },
  { id: 'vaccin-universel', nature: 'souvenir', titre: 'Le vaccin universel', annee: 2033, emoji: '💉', etiquettes: ['information', 'cooperation'], cartel: 'Un seul vaccin protège de toutes les grippes, distribué partout le même jour.', recit: 'Je me souviens d’une file d’attente joyeuse devant une école, partout dans le monde.' },
];
const oeuvre = (id: Id): Oeuvre => FICTIFS.find((o) => o.id === id) ?? oeuvreExemple(id);

function salle(id: string, nom: string, forme: Salle['forme'], x0: number, z0: number, l: number, p: number, parent: string, ouvertures: Salle['ouvertures'], souvenir: Id, fantome?: Id): Salle {
  const cellules = [];
  for (let x = x0; x < x0 + l; x++) for (let z = z0; z < z0 + p; z++) cellules.push({ x, z });
  const centre: [number, number, number] = [(x0 + l / 2) * 6, 0, (z0 + p / 2) * 6];
  return {
    id, type: forme, forme, nom, souvenir, parent, cellules, ouvertures, pointsDeVue: [],
    socles: fantome ? [{ id: `${id}:0`, position: centre, orientation: 0, oeuvre: fantome, role: 'fantome' }] : [],
  };
}
const PLAN: Plan = {
  salles: [
    ...PLAN_EXEMPLE.salles,
    salle('s2', 'Salle 2', 'rect', 2, 2, 1, 3, 's1', [{ cellule: { x: 2, z: 2 }, direction: 'n', versSalle: 's1' }], 'eau-douce-pour-tous'),
    salle('s3', 'Salle 3', 'rect', 4, 0, 3, 2, 's1', [{ cellule: { x: 4, z: 0 }, direction: 'o', versSalle: 's1' }], 'traducteur-universel', 'fusion-maitrisee'),
    salle('s4', 'Salle 4', 'rotonde', -2, 0, 2, 2, 'hall', [{ cellule: { x: -1, z: 0 }, direction: 'e', versSalle: 'hall' }], 'traducteur-universel'),
    salle('s5', 'Salle 5', 'rect', 0, 2, 2, 1, 'hall', [{ cellule: { x: 0, z: 2 }, direction: 'n', versSalle: 'hall' }], 'traducteur-universel', 'vaccin-universel'),
  ],
};

// ───────── Partie simulée ─────────
let retenue: Id | null = null;
const decouvertes = new Set<Id>();
let courante = 'hall';
let retrouves = 1;
let inaugure = false;

function etat(id: Id): EtatVisuel {
  if (FICTIFS.some((o) => o.id === id)) return 'fantome';
  if (decouvertes.has(id)) return 'trouvee';
  return etatVisuelExemple(id) ?? 'ombre';
}

function etats(): Record<Id, EtatVisuel> {
  return Object.fromEntries(PLAN.salles.flatMap((s) => s.socles.map((so) => [so.oeuvre, etat(so.oeuvre)])));
}

function sections(): SectionCarnet[] {
  return PLAN.salles.map((s) => ({
    salle: s,
    ouvertePar: s.souvenir ? oeuvre(s.souvenir) : null,
    fantomes: s.socles.filter((so) => etat(so.oeuvre) === 'fantome').map((so) => oeuvre(so.oeuvre)),
    trouvees: s.socles.filter((so) => etat(so.oeuvre) === 'trouvee').map((so) => oeuvre(so.oeuvre)),
  }));
}

function majTout(): void {
  ui.majCarnet(sections(), retenue);
  ui.majPlan(PLAN, courante, etats());
}

function retenir(id: Id | null): void {
  retenue = id;
  ui.majRetenue(id ? oeuvre(id) : null);
  majTout();
}

function cartel(id: Id): void {
  const e = etat(id);
  const actions: ActionsCartel = {};
  if (e === 'trouvee') {
    if (retenue !== id) actions.retenir = () => (noter(`retenir → ${id}`), retenir(id));
    if (retenue && retenue !== id) actions.relier = () => relier(retenue!, id);
  }
  ui.afficherCartel(oeuvre(id), e, e === 'fantome' && oeuvreExemple(id) ? motsVisiblesExemple(id) : null, actions);
}

function relier(a: Id, b: Id): void {
  noter(`relier → ${a} + ${b}`);
  retenir(null);
  if ([a, b].sort().join() === 'ia-generative,smartphone') void annonceRetrouve();
  else annonceIndice(3, a === 'solaire-bon-marche' || b === 'solaire-bon-marche');
}

async function annonceRetrouve(): Promise<void> {
  retrouves += 1;
  await ui.afficherSouvenirRetrouve(oeuvreExemple('traducteur-universel'));
  noter('afficherSouvenirRetrouve → Continuer');
  ui.annoncer({ genre: 'salle', salle: PLAN.salles[1]!, ouvertePar: oeuvreExemple('traducteur-universel') });
  ui.majProgression(retrouves, retrouves >= 5, inaugure);
}

/** Piste de précision 1, 2 ou 3 ; `garder` ajoute « Gardez … : ». */
function annonceIndice(precision: 1 | 2 | 3 = 3, garder = false): void {
  const etiquette = DONNEES_EXEMPLE.etiquettes.find((e) => e.id === 'energie')!;
  ui.annoncer({
    genre: 'indice',
    fantome: oeuvreExemple('eau-douce-pour-tous'),
    piste: { salle: PLAN.salles[1]!, etiquette, precision, eteinte: true, garder: garder ? oeuvreExemple('smartphone') : null },
  });
}

ui.surSelectionCarnet((id) => (noter(`surSelectionCarnet → ${id}`), retenue && retenue !== id && etat(id) === 'trouvee' ? relier(retenue, id) : cartel(id)));
ui.surLacher(() => (noter('surLacher'), retenir(null)));
ui.surAllerSalle((s) => {
  noter(`surAllerSalle → ${s}`);
  courante = s;
  const sa = PLAN.salles.find((x) => x.id === s)!;
  const xs = sa.cellules.map((c) => c.x);
  const zs = sa.cellules.map((c) => c.z);
  ui.majPosition({ x: ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * 6, z: ((Math.min(...zs) + Math.max(...zs) + 1) / 2) * 6, cap: 0 });
  majTout();
});
ui.surInaugurer(async () => {
  noter('surInaugurer');
  const nom = await ui.demanderNom();
  noter(`demanderNom → ${nom === null ? 'null' : `« ${nom} »`}`);
  if (nom) invitation(nom);
});
ui.surCreerMonMusee(() => noter('surCreerMonMusee'));
ui.surRecommencer(() => noter('surRecommencer'));
ui.surFermetureCartel((id) => noter(`surFermetureCartel → ${id}`));
ui.surFinTutoriel(() => (noter('surFinTutoriel'), ui.tutoriel(null)));
ui.surTutoriel((actif) => (noter(`surTutoriel → ${actif}`), !actif && ui.tutoriel(null)));
ui.surSon((actif) => noter(`surSon → ${actif}`));
ui.surAllerOeuvre((id) => (noter(`surAllerOeuvre → ${id}`), cartel(id)));
ui.surFeuilleBasse((f) => noter(`surFeuilleBasse → ${f}`));

function invitation(nom = 'Le musée de la Nuit'): void {
  ui.afficherInvitation(
    `${location.origin}${location.pathname}#invitation=eyJ2IjoxLCJnIjo0MiwiciI6W1sidHJhZHVjdGV1ci11bml2ZXJzZWwiLCJoYWxsIl1dLCJuIjoiTGUgbXVzw6llIn0`,
    `${nom}\nInauguré le 3 décembre 2026, ce musée a retrouvé 5 souvenirs en 6 salles.\nTout a commencé par « Le traducteur universel ».`,
  );
}

ui.majProgression(retrouves, false, false);
ui.majTemps(432);
majTout();
ui.majPosition({ x: 6, z: 8, cap: Math.PI });
document.querySelector('#scene')!.addEventListener('click', () => noter('toucher la scène (passe à travers l’interface)'));

/** Le joueur fait le tour du hall : le plan suit en direct. */
let promenade = 0;
function promener(): void {
  window.clearInterval(promenade);
  let t = 0;
  promenade = window.setInterval(() => {
    t += 0.1;
    ui.majPosition({ x: 6 + Math.cos(t / 2) * 3, z: 6 + Math.sin(t / 2) * 3, cap: -t / 2 });
    ui.majTemps(432 + Math.floor(t));
  }, 100);
}

/** Bulle du tutoriel qui suit le premier socle du faux musée, recalculée à chaque image. */
let suivi = 0;
function tutoriel(finale: boolean): void {
  cancelAnimationFrame(suivi);
  const socle = document.querySelector<HTMLElement>('.socle span')!;
  const image = (): void => {
    const r = socle.getBoundingClientRect();
    ui.tutoriel({
      texte: finale ? 'Votre premier souvenir est revenu, et une salle avec lui. Les étiquettes des fantômes disent quoi relier ; le plan vous mène partout.' : 'Touchez le smartphone pour l’examiner, puis « Relier ».',
      cible: finale ? null : { x: r.left + r.width / 2, y: r.top + r.height / 2 },
      finale,
    });
    if (!finale) suivi = requestAnimationFrame(image);
  };
  image();
}

groupe('Déroulé', [
  ['intro()', () => void ui.intro().then(() => noter('intro terminée'))],
  ['Aide du hall', () => ui.annoncer({ genre: 'info', texte: 'Touchez une œuvre pour la retenir, puis une autre pour les relier.', persistante: true })],
  ['Tutoriel', () => tutoriel(false)],
  ['Tutoriel (fin)', () => (cancelAnimationFrame(suivi), tutoriel(true))],
  ['Promenade', promener],
  ['5 souvenirs', () => ((retrouves = 5), ui.majProgression(5, true, false))],
  ['Inauguré (8)', () => ((inaugure = true), (retrouves = 8), ui.majProgression(8, true, true))],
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
  ['Découvrir l’Accord', () => (decouvertes.add('accord-de-paris'), majTout())],
]);
groupe('Annonces', [
  ['retrouve', () => void annonceRetrouve()],
  ['indice 1', () => annonceIndice(1)],
  ['indice 2', () => annonceIndice(2)],
  ['indice 3', () => annonceIndice(3)],
  ['indice gardez', () => annonceIndice(3, true)],
  ['salle', () => ui.annoncer({ genre: 'salle', salle: PLAN.salles[1]!, ouvertePar: oeuvreExemple('traducteur-universel') })],
  ['decouverte', () => ui.annoncer({ genre: 'decouverte', oeuvre: oeuvreExemple('accord-de-paris') })],
  ['info', () => ui.annoncer({ genre: 'info', texte: 'Ces deux œuvres ont déjà fait retrouver un souvenir.' })],
]);
groupe('Fenêtres', [
  ['demanderNom()', () => void ui.demanderNom().then((n) => noter(`demanderNom → ${n}`))],
  ['afficherInvitation()', () => invitation()],
]);

// ───────── États directs pour les captures ─────────
const etatDemande = new URLSearchParams(location.search).get('etat');
if (etatDemande) panneau.hidden = true;
else panneau.open = window.innerWidth >= 900;
const cliquer = (selecteur: string): void => document.querySelector<HTMLElement>(selecteur)?.click();
switch (etatDemande) {
  case 'intro':
    void ui.intro();
    break;
  case 'intro-phrase':
    void ui.intro();
    window.setTimeout(() => document.querySelector('.ui-intro')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 100);
    break;
  case 'carnet':
    retenir('ia-generative');
    cliquer('.ui-bouton-carnet');
    break;
  case 'plan':
    cliquer('.ui-miniplan');
    annonceIndice();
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
  case 'retrouve':
    void annonceRetrouve();
    break;
  case 'salle':
    ui.annoncer({ genre: 'salle', salle: PLAN.salles[1]!, ouvertePar: oeuvreExemple('traducteur-universel') });
    ui.majProgression(8, true, true);
    break;
  case 'indice':
  case 'annonces':
    retenir('smartphone');
    ui.annoncer({ genre: 'info', texte: 'Touchez une œuvre pour la retenir, puis une autre pour les relier.', persistante: true });
    if (etatDemande === 'annonces') ui.annoncer({ genre: 'decouverte', oeuvre: oeuvreExemple('accord-de-paris') });
    annonceIndice(etatDemande === 'indice' ? 3 : 1, etatDemande === 'indice');
    ui.majProgression(5, true, false);
    break;
  case 'tutoriel':
    tutoriel(false);
    break;
  case 'tutoriel-fin':
    tutoriel(true);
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
    cliquer(`.ui-menu-item:nth-child(${etatDemande === 'aide' ? 1 : 3})`);
    break;
  case 'confirmation':
    cliquer('[aria-controls="ui-menu"]');
    cliquer('.ui-menu-item:last-child');
    break;
}
