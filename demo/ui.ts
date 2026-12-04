/**
 * Démo de l'interface 2D sur un faux musée. `?etat=` ouvre directement un état pour les captures :
 * intro, intro-phrase, carnet, carnet-retrouver, paire, tutoriel-suivant, consigne, paire-vide, plan, fiche-reussite, fiche-souvenir, fiche-fantome, retrouve, indice, annonces,
 * tutoriel, tutoriel-fin, repere-cible, repere-direction, repere-ligne, repere-ligne-ouvert, repere-ligne-voisine, repere-carnet, repere-relier,
 * repere-fermer, repere-a-retrouver, geste, nom, page, page-4, page-20, plan-15, visite, confirmation, aide, apropos.
 */
import { creerInterface } from '../src/ui';
import { TEXTES_JEU } from '../src/textes';
import type { ActionsFiche, EtatVisuel, Id, Oeuvre, Plan, Salle, SectionCarnet, Souvenir } from '../src/contracts';
import { aleatoire, choisir, deriver } from '../src/aleatoire';
import { nouveauPlan } from '../src/plan';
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
let nomMusee: string | null = null;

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
    ombres: s.socles.filter((so) => etat(so.oeuvre) === 'ombre').map((so) => oeuvre(so.oeuvre)),
    paires: (s.socles.some((so) => so.oeuvre === 'traducteur-universel') ? { 'traducteur-universel': [oeuvreExemple('smartphone'), oeuvreExemple('ia-generative')] } : {}) as Record<Id, [Oeuvre, Oeuvre]>,
  }));
}

function majTout(): void {
  ui.majCarnet(sections(), retenue);
  ui.majPlan(PLAN, courante, etats());
}

/** La paire en bas de l'écran : la première œuvre retenue, puis la seconde choisie dans sa fiche. */
let seconde: Id | null = null;
function retenir(id: Id | null): void {
  retenue = id;
  seconde = null;
  ui.majPaire(id ? oeuvre(id) : null, null, id === 'smartphone' ? ['solaire-bon-marche'] : []);
  majTout();
}

function choisirSeconde(id: Id | null): void {
  seconde = id;
  ui.majPaire(retenue ? oeuvre(retenue) : null, id ? oeuvre(id) : null, retenue === 'smartphone' ? ['solaire-bon-marche'] : []);
}

function fiche(id: Id): void {
  const e = etat(id);
  const actions: ActionsFiche = {};
  if (e === 'trouvee') {
    if (!retenue) actions.retenir = () => (noter(`retenir → ${id}`), retenir(id));
    if (retenue && retenue !== id) {
      actions.relier = () => relier(retenue!, id);
      choisirSeconde(id);
    }
  }
  const paireDe = id === 'traducteur-universel' ? ([oeuvreExemple('smartphone'), oeuvreExemple('ia-generative')] as [Oeuvre, Oeuvre]) : undefined;
  ui.afficherFiche(oeuvre(id), e, e === 'fantome' && oeuvreExemple(id) ? motsVisiblesExemple(id) : null, actions, paireDe);
}

function relier(a: Id, b: Id): void {
  noter(`relier → ${a} + ${b}`);
  retenir(null);
  if ([a, b].sort().join() === 'ia-generative,smartphone') void annonceRetrouve();
  else {
    ui.signalerErreur();
    annonceIndice(3, a === 'solaire-bon-marche' || b === 'solaire-bon-marche');
  }
}

async function annonceRetrouve(): Promise<void> {
  retrouves += 1;
  await ui.afficherSouvenirRetrouve(oeuvreExemple('traducteur-universel'));
  noter('afficherSouvenirRetrouve → Continuer');
  ui.annoncer({ genre: 'salle', salle: PLAN.salles[1]!, ouvertePar: oeuvreExemple('traducteur-universel') });
  ui.majProgression(retrouves, nomMusee);
  if (retrouves >= 4 && !nomMusee) void inaugurer();
}

/** Une étape du tutoriel pour chaque repère : œuvre en 3D, œuvre hors du champ, ligne du carnet, ou bouton qui brille. */
function repere(genre: 'cible' | 'direction' | 'ligne' | 'carnet' | 'relier' | 'fermer' | 'a-retrouver'): void {
  cancelAnimationFrame(suivi);
  const socle = document.querySelector<HTMLElement>('.socle span')!.getBoundingClientRect();
  ui.tutoriel({
    texte: TEXTES_JEU.tutoriel.premiere('le smartphone'),
    cible: genre === 'cible' ? { x: socle.left + socle.width / 2, y: socle.top + socle.height / 2 } : null,
    finale: false,
    ...(genre === 'direction' ? { direction: 'droite' as const } : {}),
    ...(genre === 'ligne' ? { ligne: 'solaire-bon-marche' } : {}),
    ...(genre === 'carnet' || genre === 'relier' || genre === 'fermer' || genre === 'a-retrouver' ? { element: genre } : {}),
  });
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

ui.surSelectionCarnet((id) => (noter(`surSelectionCarnet → ${id}`), fiche(id)));
ui.surOuvrirCase((id) => (noter(`surOuvrirCase → ${id}`), fiche(id)));
ui.surViderCase((i) => (noter(`surViderCase → ${i}`), i === 0 ? retenir(seconde) : choisirSeconde(null)));
ui.surSuivantTutoriel(() => (noter('surSuivantTutoriel'), tutoriel(true)));
// Vignettes de démonstration : l'emoji de l'œuvre dessiné sur fond sombre, après un court délai (comme un vrai rendu).
ui.definirVignettes(
  (id) =>
    new Promise((resoudre) => {
      const toile = document.createElement('canvas');
      toile.width = toile.height = 96;
      const c = toile.getContext('2d')!;
      c.fillStyle = '#1b2342';
      c.fillRect(0, 0, 96, 96);
      c.font = '56px serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(oeuvre(id).emoji, 48, 54);
      window.setTimeout(() => resoudre(toile.toDataURL()), 120);
    }),
);
ui.surAllerSalle((s) => {
  noter(`surAllerSalle → ${s}`);
  courante = s;
  const sa = PLAN.salles.find((x) => x.id === s)!;
  const xs = sa.cellules.map((c) => c.x);
  const zs = sa.cellules.map((c) => c.z);
  ui.majPosition({ x: ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * 6, z: ((Math.min(...zs) + Math.max(...zs) + 1) / 2) * 6, cap: 0 });
  majTout();
});
/** Comme dans le jeu : à 4 souvenirs, la fenêtre d'inauguration s'ouvre d'elle-même. */
async function inaugurer(): Promise<void> {
  const nom = await ui.demanderNom();
  noter(`demanderNom → ${nom === null ? 'null' : `« ${nom} »`}`);
  if (!nom) return;
  nomMusee = nom;
  ui.majProgression(retrouves, nomMusee);
  pageMusee();
}
ui.surCreerMonMusee(() => noter('surCreerMonMusee'));
ui.surRecommencer(() => noter('surRecommencer'));
ui.surFermetureFiche((id) => noter(`surFermetureFiche → ${id}`));
ui.surFinTutoriel(() => (noter('surFinTutoriel'), ui.tutoriel(null)));
ui.surPasserTutoriel(() => (noter('surPasserTutoriel'), cancelAnimationFrame(suivi), ui.tutoriel(null)));
ui.surRevoirIntro(() => (noter('surRevoirIntro'), void ui.intro().then(() => tutoriel(false))));
ui.surOuvrirPageMusee(() => (noter('surOuvrirPageMusee'), pageMusee()));
ui.surSon((actif) => noter(`surSon → ${actif}`));
ui.surAllerOeuvre((id) => (noter(`surAllerOeuvre → ${id}`), fiche(id)));
ui.surFeuilleBasse((f) => noter(`surFeuilleBasse → ${f}`));

/** `nb` souvenirs retrouvés (pris en boucle dans les exemples) pour voir une liste courte ou longue. */
function pageMusee(nom = nomMusee ?? 'Le musée de la Nuit', nb = 1): void {
  const souvenirs = [...DONNEES_EXEMPLE.oeuvres, ...FICTIFS].filter((o) => o.nature === 'souvenir');
  ui.afficherPageMusee({
    nom,
    plan: PLAN,
    etats: etats(),
    duree: 432,
    souvenirsRetrouves: nb === 1 ? [oeuvreExemple('traducteur-universel')] : Array.from({ length: nb }, (_, i) => souvenirs[i % souvenirs.length]!),
    fondateur: oeuvreExemple('traducteur-universel'),
    complet: false,
    reussitesDecouvertes: 3,
    restants: { souvenirs: 3, reussites: 1 },
    plaque: `${nom}\nInauguré le 3 décembre 2026, ce musée a retrouvé 5 souvenirs en 6 salles.\nTout a commencé par « Le traducteur universel ».`,
    invitation: `${location.origin}${location.pathname}#invitation=eyJ2IjoxLCJnIjo0MiwiciI6W1sidHJhZHVjdGV1ci11bml2ZXJzZWwiLCJoYWxsIl1dLCJuIjoiTGUgbXVzw6llIn0`,
  });
}

ui.majProgression(retrouves, null);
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
      texte: finale ? TEXTES_JEU.tutoriel.fin : TEXTES_JEU.tutoriel.premiere('le smartphone'),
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
  ['4 souvenirs', () => ((retrouves = 4), ui.majProgression(4, null), void inaugurer())],
  ['Inauguré (8)', () => ((nomMusee = 'Le musée de la Nuit'), (retrouves = 8), ui.majProgression(8, nomMusee))],
  ['modeVisite()', () => ui.modeVisite('Le musée de la Nuit')],
]);
groupe('Cartel', [
  ['Réussite', () => fiche('smartphone')],
  ['Souvenir', () => fiche('traducteur-universel')],
  ['Fantôme', () => fiche('eau-douce-pour-tous')],
  ['Fermer', () => ui.fermerFiche()],
]);
groupe('Retenue', [
  ['Retenir smartphone', () => retenir('smartphone')],
  ['Lâcher', () => retenir(null)],
  ['Erreur', () => ui.signalerErreur()],
  ['Briller : carnet', () => ui.tutoriel({ texte: 'Ouvrez le carnet.', cible: null, finale: false, element: 'carnet' })],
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
  ['afficherPageMusee()', () => pageMusee()],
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
    // Une flèche lance le compte à rebours, la seconde le saute jusqu'à la première phrase.
    window.setTimeout(() => cliquer('.ui-intro-suivant'), 50);
    window.setTimeout(() => cliquer('.ui-intro-suivant'), 120);
    break;
  case 'carnet':
    retenir('ia-generative');
    cliquer('.ui-bouton-carnet');
    break;
  case 'carnet-retrouver':
    retenir('smartphone');
    cliquer('.ui-bouton-carnet');
    cliquer('[data-onglet="aRetrouver"]');
    break;
  case 'tutoriel-suivant':
    ui.tutoriel({ texte: TEXTES_JEU.tutoriel.premiere('le smartphone'), cible: null, finale: false, suivant: true, element: 'a-retrouver' });
    break;
  case 'consigne':
    ui.annoncer({ genre: 'info', texte: TEXTES_JEU.aidePremierLien, persistante: true });
    break;
  case 'paire':
    retenir('smartphone');
    choisirSeconde('ia-generative');
    break;
  case 'paire-vide':
    retenir('smartphone');
    break;
  case 'plan':
    cliquer('.ui-miniplan');
    annonceIndice();
    break;
  case 'plan-15': {
    // Un musée de 15 salles, pour voir le plan entier tenir à l'écran.
    const enCours = nouveauPlan({ reussites: ['r1', 'r2', 'r3'], fantome: 'f0' });
    const rng = aleatoire(7);
    for (let i = 1; i < 15; i++) {
      const oeuvres = Array.from({ length: 3 + (i % 3) }, (_, k) => ({ oeuvre: `o${i}-${k}`, role: k < 2 ? ('fantome' as const) : ('reussite' as const) }));
      enCours.emboiter({ souvenir: `o${i}-0`, depuis: choisir(rng, enCours.plan.salles).id, oeuvres, aleatoire: aleatoire(deriver(7, 'salle', i)) });
    }
    ui.majPlan(enCours.plan, 'hall', {});
    cliquer('.ui-miniplan');
    break;
  }
  case 'fiche-reussite':
    retenir('ia-generative');
    fiche('smartphone');
    break;
  case 'fiche-souvenir':
    fiche('traducteur-universel');
    break;
  case 'fiche-fantome':
    fiche('eau-douce-pour-tous');
    break;
  case 'retrouve':
    void annonceRetrouve();
    break;
  case 'salle':
    ui.annoncer({ genre: 'salle', salle: PLAN.salles[1]!, ouvertePar: oeuvreExemple('traducteur-universel') });
    ui.majProgression(8, 'Le musée de la Nuit');
    break;
  case 'indice':
  case 'annonces':
    retenir('smartphone');
    ui.annoncer({ genre: 'info', texte: 'Touchez une œuvre pour la retenir, puis une autre pour les relier.', persistante: true });
    if (etatDemande === 'annonces') ui.annoncer({ genre: 'decouverte', oeuvre: oeuvreExemple('accord-de-paris') });
    annonceIndice(etatDemande === 'indice' ? 3 : 1, etatDemande === 'indice');
    ui.majProgression(5, null);
    break;
  case 'tutoriel':
    tutoriel(false);
    break;
  case 'tutoriel-fin':
    tutoriel(true);
    break;
  case 'repere-cible':
  case 'repere-direction':
  case 'repere-ligne':
  case 'repere-carnet':
  case 'geste':
    ui.tutoriel({ texte: 'Regardez autour de vous : faites glisser votre doigt sur l’écran.', cible: null, finale: false, geste: 'glisser' });
    break;
  case 'repere-a-retrouver':
    repere(etatDemande.slice('repere-'.length) as 'cible');
    break;
  case 'repere-ligne-ouvert':
    repere('ligne');
    cliquer('.ui-bouton-carnet');
    break;
  case 'repere-ligne-voisine': {
    // L'œuvre retenue juste au-dessus de la ligne visée : les deux repères doivent se distinguer.
    cliquer('.ui-bouton-carnet');
    const voisine = document.querySelector<HTMLElement>('.ui-carnet-item[data-id="solaire-bon-marche"]')?.closest('li')?.previousElementSibling?.querySelector<HTMLElement>('.ui-carnet-item');
    if (voisine?.dataset.id) retenir(voisine.dataset.id);
    repere('ligne');
    break;
  }
  case 'repere-relier':
  case 'repere-fermer':
    retenir('smartphone');
    fiche('ia-generative');
    repere(etatDemande === 'repere-relier' ? 'relier' : 'fermer');
    break;
  case 'nom':
    void ui.demanderNom();
    break;
  case 'page':
    pageMusee();
    break;
  case 'page-4':
  case 'page-20':
    pageMusee(undefined, Number(etatDemande.slice('page-'.length)));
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
