/**
 * Interface 2D posée sur la scène 3D. La racine laisse passer les touchers ; seuls les contrôles,
 * les feuilles, le plan et les fenêtres les reçoivent. Disposition : le jeu en haut (objectif, messages
 * « que faire », plan, carnet), les options en bas à droite, la paire d'œuvres à relier en bas au centre.
 * Les phrases viennent de `TEXTES_UI` (src/textes.ts) ; ici, seulement la typographie et la mise en forme.
 */
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import './ui.css';
import { SOUVENIRS_POUR_INAUGURER } from '../contracts';
import type { ActionsFiche, Annonce, CreerInterface, EtapeTutoriel, EtatVisuel, Id, Interface2D, Oeuvre, PageMusee, Plan, Salle, SectionCarnet } from '../contracts';
import { formaterDuree } from '../core/plaque';
import { NUANCIER_SCULPTURES, PALETTE } from '../palette';
import { TEXTES_UI as T } from '../textes';
import { el, icone, masquer, mouvementReduit } from './dom';
import { creerPlan } from './plan';
import type { VuePlan } from './plan';

const LONGUEUR_NOM = 40;
/** Orange du nuancier : réservé à l'action qui efface (« Recommencer »). */
const ALERTE = NUANCIER_SCULPTURES[5];

const FINE = ' ';
const INSECABLE = ' ';

/** Typographie française : espace fine insécable avant « ; ? ! » et dans « », espace insécable avant « : ». */
function fr(texte: string): string {
  return texte
    .replace(/[   ]+([;?!»])/g, `${FINE}$1`)
    .replace(/«[   ]+/g, `«${FINE}`)
    .replace(/[   ]+:/g, `${INSECABLE}:`);
}

/** Séparateur entre deux mots d'une fiche découpée sur les espaces. */
function separateur(avant: string, apres: string): string {
  if (/^[;?!»]/.test(apres) || avant === '«') return FINE;
  if (apres.startsWith(':')) return INSECABLE;
  return ' ';
}

type Enfant = Node | string | null | undefined | false;

/** `el` dont chaque texte passe par la typographie française. */
function e<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string | number | boolean | undefined> = {}, ...enfants: Enfant[]): HTMLElementTagNameMap[K] {
  return el(tag, attrs, ...enfants.map((x) => (typeof x === 'string' ? fr(x) : x)));
}

/** « Salle 2 » → « dans la salle 2 » ; « Hall d’entrée » → « dans le hall d’entrée ». */
function dansLaSalle(salle: Salle): string {
  const nom = salle.nom;
  if (/^Salle\b/.test(nom)) return `dans la s${nom.slice(1)}`;
  if (/^Hall\b/.test(nom)) return `dans le h${nom.slice(1)}`;
  return `dans « ${nom} »`;
}

function libelleEtat(oeuvre: Oeuvre, etat: EtatVisuel): string {
  if (etat === 'fantome') return T.fiche.nature.fantome;
  if (etat === 'ombre') return T.fiche.nature.ombre;
  return oeuvre.nature === 'reussite' ? T.fiche.nature.reussite : T.fiche.nature.souvenir;
}

/** Texte d'une piste : jamais le nom de l'œuvre cherchée, seulement son thème, sa salle, ou les deux. */
function textePiste(piste: { salle: Salle; etiquette: { libelle: string }; precision: 1 | 2 | 3; eteinte: boolean; garder: Oeuvre | null }): string {
  const theme = T.indice.theme(piste.etiquette.libelle);
  const deLaSalle = dansLaSalle(piste.salle).replace(/^dans /, 'de ').replace(/^de le /, 'du ');
  const phrase =
    piste.precision === 1 ? T.indice.manque(theme) : piste.precision === 2 ? T.indice.cherchez(dansLaSalle(piste.salle)) : T.indice.oeuvre(piste.eteinte, deLaSalle, theme);
  if (!piste.garder) return phrase;
  return T.indice.gardez(piste.garder.titre, `${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`);
}

export const creerInterface: CreerInterface = (conteneur) => {
  // ───────── État et rappels ─────────
  /** Les deux cases de la paire à relier, et les œuvres déjà essayées avec la première. */
  let paire: [Oeuvre | null, Oeuvre | null] = [null, null];
  let dejaEssayes = new Set<Id>();
  /** Œuvres connues de l'interface (par le carnet), pour nommer les points du plan. */
  const oeuvres = new Map<Id, Oeuvre>();
  let ongletCarnet: 'tout' | 'aRetrouver' = 'tout';
  /** Élément que le tutoriel fait briller. */
  let tutoElement: EtapeTutoriel['element'] | null = null;
  /** L'étape du tutoriel montre la liste « À retrouver » (avec un halo). */
  let tutoListe = false;
  /** Source des vignettes 3D, et leurs adresses déjà calculées. */
  let sourceVignettes: ((id: Id) => Promise<string>) | null = null;
  const vignettes = new Map<string, Promise<string>>();
  const vignettesPretes = new Map<string, string>();
  let enVisite = false;
  let planCourant: { plan: Readonly<Plan>; salle: string; etats: Readonly<Record<Id, EtatVisuel>> } | null = null;
  /** Fantôme désigné par le dernier indice : il clignote sur le plan jusqu'au lien suivant. */
  let clignote: Id | null = null;
  let ficheId: Id | null = null;
  let dernierCarnet: [SectionCarnet[], Id | null] | null = null;
  let sonActif = true;
  /** Libellés accentués des étiquettes, donnés par `definirEtiquettes`. */
  const libelles = new Map<string, string>();
  const rappels = {
    selection: (_id: Id) => {},
    ouvrirCase: (_id: Id) => {},
    viderCase: (_i: 0 | 1) => {},
    allerSalle: (_salle: string) => {},
    allerOeuvre: (_id: Id) => {},
    creer: () => {},
    recommencer: () => {},
    fermetureFiche: (_id: Id) => {},
    finTutoriel: () => {},
    suivantTutoriel: () => {},
    passerTutoriel: () => {},
    revoirIntro: () => {},
    ouvrirPageMusee: () => {},
    son: (_actif: boolean) => {},
    feuilleBasse: (_fraction: number) => {},
  };

  // Les couleurs vivent sur la racine du document : le canevas et les voiles des fenêtres les voient aussi.
  for (const [cle, valeur] of Object.entries(PALETTE)) document.documentElement.style.setProperty(`--${cle}`, valeur);
  document.documentElement.style.setProperty('--alerte', ALERTE);
  const racine = el('div', { class: 'ui', lang: 'fr' });
  conteneur.append(racine);

  /** Grand écran : la fiche devient un panneau à gauche, le carnet reste ouvert pendant un lien. */
  const ecranLarge = window.matchMedia('(min-width: 900px)');
  /** La fiche est une feuille du bas (téléphone en portrait). */
  const feuilleEnBas = window.matchMedia('not ((min-width: 900px) or ((orientation: landscape) and (max-height: 520px)))');

  const direct = el('div', { class: 'ui-sr', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let minuterieDirect = 0;
  function dire(texte: string): void {
    direct.textContent = '';
    window.clearTimeout(minuterieDirect);
    minuterieDirect = window.setTimeout(() => (direct.textContent = fr(texte)), 60);
  }

  function bouton(classe: string, contenu: (Node | string)[], attrs: Record<string, string | boolean> = {}): HTMLButtonElement {
    return e('button', { type: 'button', class: classe, ...attrs }, ...contenu);
  }

  function libelleEtiquette(id: string): string {
    return libelles.get(id) ?? id.replace(/-/g, ' ');
  }

  /**
   * La vignette 3D d'une œuvre : un emplacement de taille fixe, rempli quand l'image arrive. `floue` pour un souvenir
   * pas encore retrouvé, `eteinte` pour une œuvre dans l'ombre.
   */
  function vignette(o: Oeuvre, taille: 'petite' | 'paire' | 'moyenne' | 'carnet' | 'grande', aspect: 'nette' | 'floue' | 'eteinte' = 'nette'): HTMLElement {
    const boite = el('span', { class: `ui-vignette ui-vignette-${taille} ui-vignette-${aspect}`, 'aria-hidden': 'true' });
    if (!sourceVignettes) return boite;
    // La clé tient compte de l'état : un fantôme retrouvé redemande sa vignette au lieu de garder l'image floue.
    const cle = `${o.id}|${aspect}`;
    const prete = vignettesPretes.get(cle);
    if (prete) {
      // Déjà vue : affichée tout de suite, sans fondu (le carnet se redessine souvent).
      const img = el('img', { src: prete, alt: '', draggable: 'false' });
      // Une adresse libérée par la scène (blob: d'un ancien état) n'est jamais réutilisée : on la redemande.
      img.addEventListener('error', () => {
        vignettesPretes.delete(cle);
        vignettes.delete(cle);
        img.remove();
      });
      boite.append(img);
      return boite;
    }
    let adresse = vignettes.get(cle);
    if (!adresse) {
      adresse = sourceVignettes(o.id);
      vignettes.set(cle, adresse);
    }
    adresse
      .then((src) => {
        vignettesPretes.set(cle, src);
        boite.append(el('img', { class: 'apparait', src, alt: '', draggable: 'false' }));
      })
      .catch(() => {});
    return boite;
  }

  /** Emblème et mot-symbole de Ratiscope ; l'image porte seule le nom pour les lecteurs d'écran. */
  function marque(taille: 'grand' | 'petit'): HTMLElement {
    return el(
      'div',
      { class: `ui-marque ui-marque-${taille}` },
      el('img', { class: 'ui-marque-embleme', src: `${import.meta.env.BASE_URL}ratiscope-embleme.svg`, alt: T.embleme, width: 512, height: 512 }),
      el('p', { class: 'ui-marque-mot', 'aria-hidden': 'true' }, el('span', { class: 'ui-marque-rati' }, 'Rati'), el('span', { class: 'ui-marque-scope' }, 'scope')),
    );
  }

  // ───────── En haut à gauche : objectif (ou nom du musée), messages ─────────
  const compte = el('span', { class: 'ui-compte' });
  const jauge = el('span', { class: 'ui-jauge-remplie' });
  const blocJauge = el('span', { class: 'ui-jauge', 'aria-hidden': 'true' }, jauge);
  const objectif = el('div', { class: 'ui-objectif', role: 'group' }, compte, blocJauge);
  const boutonNom = bouton('ui-nom-musee', []);
  boutonNom.hidden = true;
  const progression = el('div', { class: 'ui-progression' }, boutonNom, objectif);
  const bandeau = el('div', { class: 'ui-bandeau', hidden: true });
  const boutonCreer = bouton('ui-bouton ui-bouton-or', [T.objectif.batir], { hidden: true });
  boutonCreer.addEventListener('click', () => rappels.creer());
  boutonNom.addEventListener('click', () => rappels.ouvrirPageMusee());
  /** Messages « que faire » : indices, aide, bulle du tutoriel, sous l'objectif. */
  const messages = el('div', { class: 'ui-messages' });
  /** Les souvenirs flous à retrouver, en haut à gauche : au plus trois, ceux d'ici d'abord. */
  const listeARetrouver = el('ul', { class: 'ui-a-retrouver-liste' });
  const boutonToutVoir = bouton('ui-bouton-lien ui-a-retrouver-tout', [T.aRetrouver.toutVoir]);
  const aRetrouver = el(
    'nav',
    { class: 'ui-a-retrouver', 'aria-label': T.aRetrouver.titre, hidden: true },
    e('span', { class: 'ui-a-retrouver-titre', 'aria-hidden': 'true' }, T.aRetrouver.titre),
    listeARetrouver,
    boutonToutVoir,
  );
  boutonToutVoir.addEventListener('click', () => {
    ongletCarnet = 'aRetrouver';
    if (dernierCarnet) ui.majCarnet(...dernierCarnet);
    ouvrirCarnet();
  });
  // Le haut à gauche s'empile dans le flux : rien ne se chevauche quand un bloc passe sur deux lignes.
  const barre = el('header', { class: 'ui-barre' }, progression, bandeau, boutonCreer, aRetrouver, messages);

  /** Liseré rouge des erreurs. */
  const erreur = el('div', { class: 'ui-erreur', 'aria-hidden': 'true' });

  // ───────── En bas à droite : options ─────────
  const boutonSon = bouton('ui-bouton-icone ui-bouton-son', [icone('son'), icone('muet')], { 'aria-label': T.options.son, 'aria-pressed': 'true', 'data-infobulle': T.options.son });
  const boutonEcran = bouton('ui-bouton-icone ui-bouton-ecran', [icone('plein'), icone('sortir')], { 'aria-label': T.options.pleinEcran, 'aria-pressed': 'false', 'data-infobulle': T.options.pleinEcran });
  const boutonMenu = bouton('ui-bouton-icone', [icone('menu')], { 'aria-label': T.options.menu, 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'ui-menu', 'data-infobulle': T.options.menu });
  const itemAide = bouton('ui-menu-item', [icone('aide'), T.options.aide], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const itemRevoir = bouton('ui-menu-item', [icone('revoir'), T.options.revoirIntro], { role: 'menuitem' });
  const itemAPropos = bouton('ui-menu-item', [icone('apropos'), T.options.aPropos], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const itemRecommencer = bouton('ui-menu-item', [icone('recommencer'), T.options.recommencer], { role: 'menuitem' });
  const menu = el('div', { class: 'ui-menu', id: 'ui-menu', role: 'menu', 'aria-label': T.options.menu, hidden: true }, itemAide, itemRevoir, itemAPropos, itemRecommencer);
  if (!document.fullscreenEnabled) boutonEcran.hidden = true;
  const options = el('div', { class: 'ui-options', role: 'group', 'aria-label': T.options.groupe }, boutonSon, boutonEcran, el('div', { class: 'ui-menu-ancre' }, boutonMenu, menu));

  boutonSon.addEventListener('click', () => {
    ui.definirSon(!sonActif);
    rappels.son(sonActif);
  });
  boutonEcran.addEventListener('click', () => {
    const demande = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    demande.catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    const plein = !!document.fullscreenElement;
    boutonEcran.setAttribute('aria-pressed', String(plein));
    boutonEcran.dataset.actif = plein ? 'oui' : 'non';
    boutonEcran.dataset.infobulle = plein ? T.options.quitterPleinEcran : T.options.pleinEcran;
  });

  function ouvrirMenu(ouvert: boolean): void {
    menu.hidden = !ouvert;
    boutonMenu.setAttribute('aria-expanded', String(ouvert));
    if (ouvert) itemAide.focus();
  }
  boutonMenu.addEventListener('click', () => ouvrirMenu(menu.hidden !== false));
  menu.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Home' || ev.key === 'End') {
      ev.preventDefault();
      const items = [...menu.querySelectorAll<HTMLElement>('.ui-menu-item:not([hidden])')];
      const i = items.indexOf(document.activeElement as HTMLElement);
      const n = items.length;
      const cible = ev.key === 'Home' ? 0 : ev.key === 'End' ? n - 1 : (i + (ev.key === 'ArrowDown' ? 1 : -1) + n) % n;
      items[cible]?.focus();
    }
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      ouvrirMenu(false);
      boutonMenu.focus();
    }
  });
  itemRevoir.addEventListener('click', () => {
    ouvrirMenu(false);
    rappels.revoirIntro();
  });
  itemAide.addEventListener('click', () => {
    ouvrirMenu(false);
    fenetreTexte('ui-fenetre-aide', T.aide.titre, [
      e('ol', { class: 'ui-aide-liste' }, ...T.aide.etapes.map((x) => e('li', {}, typeof x === 'function' ? x(SOUVENIRS_POUR_INAUGURER) : x))),
      e('p', { class: 'ui-fenetre-texte' }, T.aide.gestes),
    ]);
  });
  itemAPropos.addEventListener('click', () => {
    ouvrirMenu(false);
    fenetreTexte('ui-fenetre-apropos', T.aPropos.titre, [
      marque('petit'),
      e('p', {}, e('em', { class: 'ui-apropos-titre' }, T.titrePage), T.aPropos.origine),
      e('p', {}, T.aPropos.faits),
      e('p', {}, T.aPropos.donnees),
      e('h3', { class: 'ui-apropos-sous-titre' }, T.aPropos.credits),
      e('p', { class: 'ui-fenetre-texte' }, T.aPropos.licences),
      el(
        'p',
        { class: 'ui-sources' },
        el('a', { href: T.aPropos.equipeAdresse, target: '_blank', rel: 'noopener' }, fr(T.aPropos.equipe), icone('externe'), el('span', { class: 'ui-sr' }, T.fiche.nouvelOnglet)),
      ),
    ]);
  });
  itemRecommencer.addEventListener('click', async () => {
    ouvrirMenu(false);
    const ok = await confirmer(T.recommencer.titre, T.recommencer.texte, T.recommencer.valider);
    if (ok) rappels.recommencer();
    else boutonMenu.focus({ preventScroll: true });
  });

  // ───────── En bas au centre : la paire à relier ─────────
  // Compacte : la première œuvre, puis « + » et la seconde seulement quand sa fiche est ouverte. On relie depuis la fiche.
  const cases = [el('div', { class: 'ui-paire-case' }), el('div', { class: 'ui-paire-case' })] as const;
  const plusPaire = el('span', { class: 'ui-paire-plus', 'aria-hidden': 'true' }, '+');
  const blocPaire = el('div', { class: 'ui-paire', role: 'group', 'aria-label': T.paire.groupe, hidden: true }, el('div', { class: 'ui-paire-cases' }, cases[0], plusPaire, cases[1]));

  /** `attente` : la seconde case n'a pas encore d'œuvre, un cadre de vignette vide l'annonce (sans texte visible). */
  function remplirCase(i: 0 | 1, o: Oeuvre | null, attente = false): void {
    const c = cases[i];
    c.hidden = !o && !attente;
    if (i === 1) plusPaire.hidden = c.hidden;
    if (!o) {
      // Le cadre qui attend la seconde œuvre : pointillés qui respirent et « ? » au centre, sans phrase visible.
      c.replaceChildren(
        ...(attente ? [el('span', { class: 'ui-vignette ui-vignette-paire ui-paire-attente', role: 'img', 'aria-label': fr(T.paire.choisir) }, el('span', { 'aria-hidden': 'true' }, '?'))] : []),
      );
      return;
    }
    const ouvrir = bouton('ui-paire-ouvrir', [vignette(o, 'paire'), e('span', { class: 'ui-paire-titre' }, o.titre)], { 'aria-label': fr(T.paire.ouvrir(o.titre)) });
    const vider = bouton('ui-bouton-icone ui-bouton-nu ui-paire-vider', [icone('fermer')], { 'aria-label': fr(T.paire.vider(o.titre)) });
    ouvrir.addEventListener('click', () => rappels.ouvrirCase(o.id));
    vider.addEventListener('click', () => rappels.viderCase(i));
    c.replaceChildren(ouvrir, vider);
  }

  // ───────── Feuilles : fiche (du bas) et carnet (grand panneau à droite) ─────────
  interface Feuille {
    noeud: HTMLElement;
    corps: HTMLElement;
    titre: HTMLHeadingElement;
    surtitre: HTMLElement;
    fermer: HTMLButtonElement;
    ouverte: boolean;
    retour: HTMLElement | null;
  }

  function creerFeuille(id: string, classe: string, libelleFermer: string): Feuille {
    const titre = el('h2', { class: 'ui-feuille-titre', id: `${id}-titre`, tabindex: '-1' });
    const surtitre = el('p', { class: 'ui-feuille-surtitre', hidden: true });
    const fermer = bouton('ui-bouton-icone ui-bouton-nu', [icone('fermer')], { 'aria-label': libelleFermer });
    const corps = el('div', { class: 'ui-feuille-corps' });
    const noeud = el(
      'section',
      { class: `ui-feuille ${classe}`, id, role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': `${id}-titre`, 'data-ouverte': 'non' },
      el('div', { class: 'ui-feuille-tete' }, el('div', { class: 'ui-feuille-titres' }, surtitre, titre), fermer),
      corps,
    );
    const f: Feuille = { noeud, corps, titre, surtitre, fermer, ouverte: false, retour: null };
    fermer.addEventListener('click', () => fermerParLeJoueur(f));
    // Le focus entre à l'ouverture (sur le titre) et Tab tourne dans la feuille ; Échap la ferme.
    pieger(noeud);
    return f;
  }

  function basculer(f: Feuille, ouvrir: boolean, focus = true): void {
    if (f.ouverte === ouvrir) {
      if (ouvrir && focus) f.titre.focus({ preventScroll: true });
      if (f === fiche) signalerFeuilleBasse();
      return;
    }
    f.ouverte = ouvrir;
    f.noeud.dataset.ouverte = ouvrir ? 'oui' : 'non';
    if (f === carnet) boutonCarnet.setAttribute('aria-expanded', String(ouvrir));
    if (ouvrir) {
      const actif = document.activeElement;
      f.retour = actif instanceof HTMLElement && !f.noeud.contains(actif) ? actif : null;
      if (focus) f.titre.focus({ preventScroll: true });
    } else if (f.noeud.contains(document.activeElement)) {
      (f.retour?.isConnected ? f.retour : boutonCarnet).focus({ preventScroll: true });
    }
    if (f === fiche) {
      signalerFeuilleBasse();
      placerBulleTuto();
    }
    if (tutoElement || tutoLigne) briller(tutoElement ?? null);
  }

  /**
   * Téléphone, fiche ouverte : la bulle du tutoriel passe en tête de la fiche, pour ne pas couvrir l'œuvre au-dessus
   * (portrait) ni rester cachée sous la fiche (paysage) ; elle revient en haut à gauche quand la fiche se ferme.
   */
  function placerBulleTuto(): void {
    // Sur téléphone (portrait ou paysage), la fiche recouvre l'emplacement du haut à gauche : la bulle y entre.
    const dansFiche = fiche.ouverte && !ecranLarge.matches;
    if (dansFiche && tutoBulle.parentElement !== fiche.noeud) fiche.noeud.querySelector('.ui-feuille-tete')?.after(tutoBulle);
    else if (!dansFiche && tutoBulle.parentElement !== messages) messages.prepend(tutoBulle);
    tutoBulle.classList.toggle('dans-fiche', dansFiche);
  }

  function fermerParLeJoueur(f: Feuille): void {
    if (f === fiche && finSouvenir) return finSouvenir();
    basculer(f, false);
    if (f === fiche && ficheId) {
      const id = ficheId;
      ficheId = null;
      rappels.fermetureFiche(id);
    }
  }

  const carnet = creerFeuille('ui-carnet', 'ui-feuille-carnet', T.carnet.fermer);
  carnet.titre.textContent = T.carnet.titre;
  const fiche = creerFeuille('ui-fiche', 'ui-feuille-fiche', T.fiche.fermer);
  const carnetContenu = el('div', { class: 'ui-carnet-contenu' });
  /** Onglets du carnet : tout, ce qui reste à retrouver, ou la collection. */
  const onglets = (['tout', 'aRetrouver'] as const).map((cle) => {
    const b = bouton('ui-onglet-carnet', [T.carnet.onglets[cle]], { role: 'tab', 'aria-selected': String(cle === ongletCarnet), 'aria-controls': 'ui-carnet-contenu', 'data-onglet': cle });
    b.addEventListener('click', () => {
      ongletCarnet = cle;
      if (dernierCarnet) ui.majCarnet(...dernierCarnet);
      b.focus();
    });
    return b;
  });
  const barreOnglets = el('div', { class: 'ui-onglets', role: 'tablist', 'aria-label': T.carnet.onglets.groupe }, ...onglets);
  barreOnglets.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    const i = onglets.findIndex((b) => b.dataset.onglet === ongletCarnet);
    onglets[(i + 1) % onglets.length]?.click();
  });
  carnetContenu.id = 'ui-carnet-contenu';
  carnetContenu.setAttribute('role', 'tabpanel');
  carnet.noeud.querySelector('.ui-feuille-tete')?.after(barreOnglets);
  carnet.corps.append(carnetContenu);
  /** Souvenir retrouvé affiché dans la fiche : « Continuer » (ou Échap) appelle cette fonction. */
  let finSouvenir: (() => void) | null = null;

  /** Part de l'écran couverte par la feuille de la fiche, pour que la scène recentre l'œuvre au-dessus. */
  let derniereFraction = -1;
  function signalerFeuilleBasse(): void {
    const fraction = fiche.ouverte && feuilleEnBas.matches ? Math.min(1, fiche.noeud.offsetHeight / window.innerHeight) : 0;
    const arrondie = Math.round(fraction * 100) / 100;
    if (arrondie === derniereFraction) return;
    derniereFraction = arrondie;
    rappels.feuilleBasse(arrondie);
  }
  window.addEventListener('resize', signalerFeuilleBasse);
  feuilleEnBas.addEventListener('change', () => {
    signalerFeuilleBasse();
    placerBulleTuto();
  });

  // ───────── En haut à droite : plan et bouton du carnet ─────────
  const miniPlan = creerPlan('mini');
  const grandPlan = creerPlan(
    'grand',
    (salle) => {
      rappels.allerSalle(salle);
      if (!ecranLarge.matches) ouvrirPanneau(false, false);
    },
    (id) => {
      rappels.allerOeuvre(id);
      if (!ecranLarge.matches) ouvrirPanneau(false, false);
    },
    {
      // Jamais un titre caché : un souvenir flou ou une œuvre dans l'ombre se nomme par son état.
      nommer: (id, genre) => (genre === 'fantome' ? T.plan.nomFlou : genre === 'ombre' ? T.plan.nomOmbre : (oeuvres.get(id)?.titre ?? T.plan.legende[genre])),
      montrer: (nom, point) => montrerNomPoint(nom, point),
    },
  );
  /** Bulle du nom d'un point du plan, posée au-dessus du point. */
  const nomPoint = el('p', { class: 'ui-plan-nom', 'aria-hidden': 'true', hidden: true });
  function montrerNomPoint(nom: string | null, point: SVGElement): void {
    if (!nom) {
      nomPoint.hidden = true;
      return;
    }
    nomPoint.textContent = fr(nom);
    nomPoint.hidden = false;
    const r = point.getBoundingClientRect();
    const cadre = panneau.getBoundingClientRect();
    nomPoint.style.left = `${r.left + r.width / 2 - cadre.left}px`;
    nomPoint.style.top = `${r.top - cadre.top}px`;
  }
  const boutonPlan = bouton('ui-miniplan', [miniPlan.svg], {
    'aria-label': T.plan.agrandir,
    'aria-expanded': 'false',
    'aria-controls': 'ui-panneau',
    'data-infobulle': T.plan.infobulle,
  });
  const nbCarnet = el('span', { class: 'ui-pastille' }, '0');
  const boutonCarnet = bouton('ui-bouton ui-bouton-carnet', [icone('carnet'), e('span', {}, T.carnet.bouton), nbCarnet], { 'aria-expanded': 'false', 'aria-controls': 'ui-carnet' });
  const droite = el('div', { class: 'ui-droite' }, boutonPlan, boutonCarnet);

  const panneauTitre = e('h2', { class: 'ui-panneau-titre', id: 'ui-panneau-titre', tabindex: '-1' }, T.plan.titre);
  const boutonFermerPlan = bouton('ui-bouton-icone ui-bouton-nu', [icone('fermer')], { 'aria-label': T.plan.fermer });
  const cadrePlan = el('div', { class: 'ui-panneau-plan' }, grandPlan.svg);
  const L = T.plan.legende;
  const legende = (): HTMLElement =>
    e(
      'p',
      { class: 'ui-plan-legende' },
      e('span', { class: 'ui-legende ui-legende-joueur' }, L.joueur),
      e('span', { class: 'ui-legende ui-legende-reussite' }, L.reussite),
      e('span', { class: 'ui-legende ui-legende-souvenir' }, L.souvenir),
      e('span', { class: 'ui-legende ui-legende-ombre' }, L.ombre),
      e('span', { class: 'ui-legende ui-legende-fantome' }, L.fantome),
      e('span', { class: 'ui-legende ui-legende-indice' }, L.indice),
    );
  const panneau = el(
    'aside',
    { class: 'ui-panneau', id: 'ui-panneau', 'aria-labelledby': 'ui-panneau-titre', 'data-ouvert': 'non' },
    el('div', { class: 'ui-panneau-tete' }, panneauTitre, boutonFermerPlan),
    e('p', { class: 'ui-panneau-aide' }, T.plan.aide),
    cadrePlan,
    legende(),
    nomPoint,
  );

  let panneauOuvert = false;

  function ouvrirPanneau(ouvrir: boolean, focus = true): void {
    if (panneauOuvert === ouvrir) return;
    panneauOuvert = ouvrir;
    panneau.dataset.ouvert = ouvrir ? 'oui' : 'non';
    boutonPlan.setAttribute('aria-expanded', String(ouvrir));
    if (ouvrir) {
      basculer(carnet, false, false);
      if (focus) panneauTitre.focus({ preventScroll: true });
    } else if (panneau.contains(document.activeElement)) {
      boutonPlan.focus({ preventScroll: true });
    }
  }

  boutonPlan.addEventListener('click', () => ouvrirPanneau(!panneauOuvert));
  boutonFermerPlan.addEventListener('click', () => ouvrirPanneau(false));

  /** À l'ouverture, le carnet défile jusqu'à la salle où se tient le joueur. */
  function ouvrirCarnet(): void {
    ouvrirPanneau(false, false);
    basculer(carnet, true);
    const ici = carnetContenu.querySelector<HTMLElement>('.ui-carnet-section.est-courante');
    const premiere = carnetContenu.querySelector('.ui-carnet-section');
    carnet.corps.scrollTop = 0;
    if (ici && ici !== premiere) carnet.corps.scrollTop = ici.getBoundingClientRect().top - carnet.corps.getBoundingClientRect().top - 8;
  }
  boutonCarnet.addEventListener('click', () => (carnet.ouverte ? basculer(carnet, false) : ouvrirCarnet()));

  /** Plan de la page du musée, mis à jour en direct tant qu'elle est ouverte. */
  let planPage: VuePlan | null = null;

  function majPlans(): void {
    if (!planCourant) return;
    miniPlan.maj(planCourant.plan, planCourant.salle, planCourant.etats, clignote);
    grandPlan.maj(planCourant.plan, planCourant.salle, planCourant.etats, clignote);
    cadrePlan.style.setProperty('--ratio-plan', String(grandPlan.ratio));
    if (planPage) {
      planPage.maj(planCourant.plan, planCourant.salle, planCourant.etats, null);
      planPage.svg.parentElement?.style.setProperty('--ratio-plan', String(planPage.ratio));
    }
  }

  /** Distance en portes entre la salle courante et chaque salle. */
  function distancesSalles(): Map<string, number> {
    const d = new Map<string, number>();
    if (!planCourant) return d;
    const voisins = new Map(planCourant.plan.salles.map((s) => [s.id, s.ouvertures.map((o) => o.versSalle)]));
    const file = [planCourant.salle];
    d.set(planCourant.salle, 0);
    while (file.length) {
      const ici = file.shift()!;
      for (const v of voisins.get(ici) ?? []) {
        if (d.has(v)) continue;
        d.set(v, d.get(ici)! + 1);
        file.push(v);
      }
    }
    return d;
  }

  /**
   * La liste « À retrouver » en haut à gauche : trois souvenirs flous au plus (deux au téléphone en portrait), de la salle
   * courante puis des plus proches, chacun avec ses thèmes ; ceux qu'il partage avec l'œuvre retenue passent en bleu.
   */
  function majARetrouver(): void {
    const [sections = [], idRetenue = null] = dernierCarnet ?? [];
    const themesRetenue = new Set(idRetenue ? (oeuvres.get(idRetenue)?.etiquettes ?? []) : []);
    const d = distancesSalles();
    const flous = sections
      .flatMap((sec) => sec.fantomes.map((o) => ({ o, distance: d.get(sec.salle.id) ?? 99 })))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
    aRetrouverVide = flous.length === 0;
    majEmplacement();
    listeARetrouver.replaceChildren(
      ...flous.map(({ o }) => {
        const themes = o.etiquettes.map((id) => libelleEtiquette(id) + (themesRetenue.has(id) ? T.carnet.themeCommun : '')).join(', ');
        const visibles = o.etiquettes.flatMap((id, i) => {
          const libelle = libelleEtiquette(id);
          return [...(i > 0 ? [' · '] : []), themesRetenue.has(id) ? el('span', { class: 'ui-theme-commun' }, libelle) : libelle];
        });
        const b = bouton('ui-a-retrouver-item', [
          vignette(o, 'petite', 'floue'),
          el(
            'span',
            { class: 'ui-a-retrouver-texte', 'aria-hidden': 'true' },
            el('span', { class: 'ui-masque ui-a-retrouver-titre-flou' }, o.titre.split(' ').map(masquer).join(' ')),
            el('span', { class: 'ui-a-retrouver-themes' }, ...visibles),
          ),
          el('span', { class: 'ui-sr' }, fr(T.aRetrouver.souvenir(o.annee, themes))),
        ]);
        b.addEventListener('click', () => rappels.allerOeuvre(o.id));
        return el('li', {}, b);
      }),
    );
  }

  // ───────── Annonces ─────────
  /** Consignes (une à la fois, dans l'emplacement du haut) et notifications qui partent seules (à part, jamais sur la paire). */
  const annonces = el('div', { class: 'ui-annonces' });
  const notifs = el('div', { class: 'ui-notifs' });
  let aRetrouverVide = true;

  /**
   * Un seul emplacement en haut à gauche, par priorité : la bulle du tutoriel, sinon la consigne en cours, sinon la liste
   * « À retrouver » (que le tutoriel peut aussi montrer avec un halo).
   */
  function majEmplacement(): void {
    const tuto = !tutoBulle.hidden;
    const consigne = !!annonces.querySelector('.est-consigne:not([data-sortie])');
    annonces.hidden = tuto;
    aRetrouver.hidden = enVisite || aRetrouverVide || (tuto ? !tutoListe : consigne);
  }

  interface OptionsAnnonce {
    duree: number | null;
    refermable?: boolean;
    /** Une consigne : seule de sa famille à l'écran, elle reste jusqu'à « Compris ». */
    consigne?: boolean;
    /** Toucher l'annonce déclenche cette action (aller dans une salle). */
    action?: { libelle: string; f: () => void };
  }

  /**
   * Deux familles : les consignes (salle, indice, aide) n'existent qu'une à la fois, une nouvelle remplace l'ancienne, et
   * elles restent jusqu'à leur bouton « Compris » ; les notifications (découverte, info) partent seules.
   */
  function toast(genre: string, surtitre: string | null, texte: (Node | string)[], o: OptionsAnnonce): HTMLElement {
    if (o.consigne) for (const ancien of annonces.querySelectorAll('.est-consigne')) retirerToast(ancien as HTMLElement);
    const contenu: (Node | string)[] = [...(surtitre ? [e('span', { class: 'ui-surtitre' }, surtitre)] : []), e('span', { class: 'ui-toast-texte' }, ...texte)];
    const corps = o.action ? bouton('ui-toast-corps ui-toast-action', [...contenu, el('span', { class: 'ui-sr' }, `. ${o.action.libelle}`)]) : el('div', { class: 'ui-toast-corps' }, ...contenu);
    const t = el('div', { class: `ui-toast ui-toast-${genre}${o.consigne ? ' est-consigne' : ''}` }, corps);
    if (o.action) corps.addEventListener('click', o.action.f);
    if (o.consigne) {
      const compris = bouton('ui-bouton ui-bouton-lien ui-toast-compris', [T.annonces.compris]);
      compris.addEventListener('click', () => retirerToast(t));
      t.append(el('div', { class: 'ui-toast-pied' }, compris));
    }
    if (o.refermable) {
      const fermer = bouton('ui-bouton-icone ui-bouton-nu ui-toast-fermer', [icone('fermer')], { 'aria-label': surtitre ? T.annonces.fermer(surtitre.toLowerCase()) : T.annonces.fermerAnnonce });
      fermer.addEventListener('click', () => retirerToast(t));
      t.append(fermer);
    }
    if (o.consigne) annonces.prepend(t);
    else {
      notifs.prepend(t);
      [...notifs.children].slice(2).forEach((n) => retirerToast(n as HTMLElement));
    }
    majEmplacement();
    if (o.duree !== null) minuterAnnonce(t, Math.max(o.duree, 6000 + 60 * (t.textContent ?? '').length));
    return t;
  }

  /**
   * Une annonce qui s'efface seule reste au moins 6 s, plus 60 ms par caractère (WCAG 2.2.1), et se met en pause tant
   * que la souris la survole, que le focus y est ou qu'un doigt la touche.
   */
  function minuterAnnonce(t: HTMLElement, duree: number): void {
    let reste = duree;
    let debut = performance.now();
    let minuterie = window.setTimeout(() => retirerToast(t), reste);
    const raisons = new Set<string>();
    const pause = (raison: string) => (): void => {
      if (!raisons.size) {
        window.clearTimeout(minuterie);
        reste = Math.max(1500, reste - (performance.now() - debut));
      }
      raisons.add(raison);
    };
    const reprise = (raison: string) => (): void => {
      if (!raisons.delete(raison) || raisons.size) return;
      debut = performance.now();
      minuterie = window.setTimeout(() => retirerToast(t), reste);
    };
    t.addEventListener('pointerenter', pause('survol'));
    t.addEventListener('pointerleave', reprise('survol'));
    t.addEventListener('pointerdown', pause('toucher'));
    t.addEventListener('pointerup', reprise('toucher'));
    t.addEventListener('pointercancel', reprise('toucher'));
    t.addEventListener('focusin', pause('focus'));
    t.addEventListener('focusout', reprise('focus'));
  }

  /** L'annonce s'efface en fondu et glisse un peu vers le haut (transform et opacity seulement), puis quitte la page. */
  function retirerToast(t: HTMLElement): void {
    if (t.dataset.sortie) return;
    t.dataset.sortie = 'oui';
    majEmplacement();
    window.setTimeout(() => t.remove(), mouvementReduit() ? 160 : 220);
  }

  /** Un nouveau lien arrête le clignotement du fantôme de l'indice précédent (la consigne, elle, reste jusqu'à « Compris »). */
  function nouveauLien(): void {
    clignote = null;
  }

  // ───────── Tutoriel : une bulle compacte en haut à gauche ─────────
  const tutoTexte = el('p', { class: 'ui-tuto-texte' });
  const tutoCompris = bouton('ui-bouton ui-bouton-or', [T.tutoriel.compris]);
  // « Passer » : un lien sur ordinateur, une petite croix dans le coin de la bulle sur téléphone ; toujours avec confirmation.
  const tutoPasser = bouton('ui-bouton ui-bouton-lien ui-tuto-passer', [icone('fermer'), el('span', { class: 'ui-tuto-passer-texte' }, T.tutoriel.passerCourt)], { 'aria-label': T.tutoriel.passer });
  const tutoSuivant = bouton('ui-bouton ui-bouton-or', [T.tutoriel.suivant]);
  tutoSuivant.addEventListener('click', () => rappels.suivantTutoriel());
  const tutoActions = el('div', { class: 'ui-tuto-actions' }, tutoSuivant, tutoCompris, tutoPasser);
  const tutoBulle = el('div', { class: 'ui-tuto-bulle', hidden: true }, e('span', { class: 'ui-surtitre' }, T.tutoriel.surtitre), tutoTexte, tutoActions);
  // Le halo 3D de la scène montre la cible : plus d'anneau ni de flèche dans l'interface.
  messages.append(tutoBulle, annonces, notifs);
  let tutoCle = '';
  tutoCompris.addEventListener('click', () => {
    tutoBulle.hidden = true;
    majEmplacement();
    rappels.finTutoriel();
  });
  tutoPasser.addEventListener('click', async () => {
    const ok = await confirmer(T.tutoriel.confirmerTitre, T.tutoriel.confirmerTexte, T.tutoriel.confirmerValider, false);
    if (!ok) return;
    tutoBulle.hidden = true;
    majEmplacement();
    rappels.passerTutoriel();
  });

  /**
   * Repères du tutoriel : chaque geste demandé a quelque chose qui y mène. Un bouton qui brille (Carnet, « Relier », la
   * paire, la liste « À retrouver », la croix de la fiche), la ligne d'une œuvre dans le carnet, un repère qui pulse sur
   * l'œuvre en 3D, ou une flèche au bord de l'écran quand l'œuvre est hors du champ.
   */
  const tutoRepere = el('div', { class: 'ui-tuto-repere', 'aria-hidden': 'true', hidden: true });
  const tutoFleche = el('div', { class: 'ui-tuto-fleche', 'aria-hidden': 'true', hidden: true }, icone('aller'));
  /** Geste « glisser » : un doigt qui glisse de gauche à droite au milieu de l'écran, avec sa trace ; il laisse passer les touchers. */
  const tutoGeste = el('div', { class: 'ui-tuto-geste', 'aria-hidden': 'true', hidden: true }, el('span', { class: 'ui-tuto-geste-trace' }), el('span', { class: 'ui-tuto-geste-doigt' }));
  const calqueTuto = el('div', { class: 'ui-tuto' }, tutoRepere, tutoFleche, tutoGeste);
  let tutoLigne: Id | null = null;
  let cleReperes = '';
  let placeRepere = '';

  function briller(element: EtapeTutoriel['element'] | null): void {
    tutoElement = element;
    const cle = `${element}|${tutoLigne}|${carnet.ouverte}|${fiche.ouverte}`;
    if (cle === cleReperes) return;
    cleReperes = cle;
    for (const n of racine.querySelectorAll('.ui-brille')) n.classList.remove('ui-brille');
    for (const n of racine.querySelectorAll('.ui-tuto-ici')) n.remove();
    if (element === 'carnet') boutonCarnet.classList.add('ui-brille');
    if (element === 'paire') blocPaire.classList.add('ui-brille');
    if (element === 'a-retrouver') aRetrouver.classList.add('ui-brille');
    if (element === 'fermer') fiche.fermer.classList.add('ui-brille');
    if (element === 'relier') fiche.corps.querySelector('.ui-fiche-actions .ui-bouton-indice')?.classList.add('ui-brille');
    if (tutoLigne) brillerLigne();
  }

  /** L'œuvre à toucher dans le carnet : le bouton Carnet brille tant qu'il est fermé, puis sa ligne, amenée à l'écran. */
  function brillerLigne(): void {
    if (!tutoLigne) return;
    if (!carnet.ouverte) {
      boutonCarnet.classList.add('ui-brille');
      return;
    }
    if (ongletCarnet !== 'tout' && dernierCarnet) {
      ongletCarnet = 'tout';
      ui.majCarnet(...dernierCarnet);
      return;
    }
    const ligne = carnetContenu.querySelector<HTMLElement>(`.ui-carnet-item[data-id="${CSS.escape(tutoLigne)}"]`);
    if (!ligne) return;
    ligne.classList.add('ui-brille');
    if (!ligne.querySelector('.ui-tuto-ici')) ligne.append(el('span', { class: 'ui-tuto-ici', 'aria-hidden': 'true' }, `← ${T.tutoriel.ici}`));
    ligne.scrollIntoView({ block: 'nearest', behavior: mouvementReduit() ? 'auto' : 'smooth' });
  }

  /** Repère qui pulse sur l'œuvre en 3D, ou flèche au bord de l'écran ; mis à jour seulement quand il bouge. */
  function placerReperes(etape: EtapeTutoriel | null): void {
    const cible = etape?.cible ?? null;
    tutoRepere.hidden = !cible;
    if (cible) {
      const place = `${Math.round(cible.x)},${Math.round(cible.y)}`;
      if (place !== placeRepere) {
        placeRepere = place;
        tutoRepere.style.transform = `translate3d(${Math.round(cible.x)}px, ${Math.round(cible.y)}px, 0)`;
      }
    }
    tutoGeste.hidden = etape?.geste !== 'glisser';
    const direction = cible ? undefined : etape?.direction;
    tutoFleche.hidden = !direction;
    if (direction) tutoFleche.dataset.cote = direction;
  }

  // ───────── Fenêtres ─────────
  let nbFenetres = 0;
  function fenetre(classe: string, titre: string): { dialog: HTMLDialogElement; corps: HTMLElement; fermer: () => void } {
    const id = `ui-fenetre-${++nbFenetres}`;
    const corps = el('div', { class: 'ui-fenetre-corps' });
    const dialog = el('dialog', { class: `ui-fenetre ${classe}`, 'aria-labelledby': id }, e('h2', { class: 'ui-fenetre-titre', id, tabindex: '-1' }, titre), corps);
    racine.append(dialog);
    /** La fenêtre s'efface en 150 ms avant de se fermer. */
    const fermer = (): void => {
      if (dialog.classList.contains('sort')) return;
      dialog.classList.add('sort');
      window.setTimeout(() => dialog.close(), mouvementReduit() ? 0 : 150);
    };
    dialog.addEventListener('cancel', (ev) => {
      ev.preventDefault();
      fermer();
    });
    dialog.addEventListener('close', () => window.setTimeout(() => dialog.remove(), 0));
    // Toucher hors de la boîte visible la ferme ; un clic arrivé juste après l'ouverture (double toucher) est ignoré.
    dialog.addEventListener('click', (ev) => {
      if (ev.target !== dialog || performance.now() - Number(dialog.dataset.ouverture ?? 0) < 300) return;
      const r = dialog.getBoundingClientRect();
      const dedans = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
      if (!dedans) fermer();
    });
    pieger(dialog);
    return { dialog, corps, fermer };
  }

  function ouvrirFenetre(dialog: HTMLDialogElement): void {
    dialog.dataset.ouverture = String(performance.now());
    dialog.showModal();
  }

  /** Garde le focus dans la fenêtre (le dialogue natif laisse sinon filer vers le navigateur). */
  function pieger(conteneurFocus: HTMLElement): void {
    conteneurFocus.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Tab') return;
      const focusables = [...conteneurFocus.querySelectorAll<HTMLElement>('button:not([hidden]), a[href], input, [tabindex="0"]')].filter((n) => !n.closest('[hidden]'));
      const premier = focusables[0];
      const dernier = focusables[focusables.length - 1];
      if (!premier || !dernier) return;
      // Depuis un élément hors de la liste (le titre qui reçoit le focus à l'ouverture), Tab entre dans la boucle.
      if (!focusables.includes(document.activeElement as HTMLElement)) {
        ev.preventDefault();
        (ev.shiftKey ? dernier : premier).focus();
        return;
      }
      if (ev.shiftKey && document.activeElement === premier) {
        ev.preventDefault();
        dernier.focus();
      } else if (!ev.shiftKey && document.activeElement === dernier) {
        ev.preventDefault();
        premier.focus();
      }
    });
  }

  function confirmer(titre: string, texte: string, valider: string, danger = true): Promise<boolean> {
    return new Promise((resoudre) => {
      const { dialog, corps, fermer } = fenetre('ui-fenetre-confirmation', titre);
      const annuler = bouton('ui-bouton', [T.annuler]);
      const ok = bouton(`ui-bouton ${danger ? 'ui-bouton-danger' : 'ui-bouton-or'}`, [valider]);
      corps.append(e('p', { class: 'ui-fenetre-texte' }, texte), el('div', { class: 'ui-fenetre-actions' }, annuler, ok));
      let reponse = false;
      annuler.addEventListener('click', fermer);
      ok.addEventListener('click', () => {
        reponse = true;
        fermer();
      });
      dialog.addEventListener('close', () => resoudre(reponse));
      ouvrirFenetre(dialog);
      annuler.focus();
    });
  }

  /** Fenêtre de lecture (aide, à propos) : contenu libre, une croix et un bouton « Fermer ». */
  function fenetreTexte(classe: string, titre: string, contenu: Node[]): void {
    const { dialog, corps, fermer } = fenetre(`ui-fenetre-lecture ${classe}`, titre);
    const croix = bouton('ui-bouton-icone ui-bouton-nu ui-fenetre-fermer', [icone('fermer')], { 'aria-label': T.fermer });
    const boutonFermer = bouton('ui-bouton', [T.fermer]);
    croix.addEventListener('click', fermer);
    boutonFermer.addEventListener('click', fermer);
    dialog.prepend(croix);
    corps.append(...contenu, el('div', { class: 'ui-fenetre-actions' }, boutonFermer));
    dialog.addEventListener('close', () => boutonMenu.focus({ preventScroll: true }));
    ouvrirFenetre(dialog);
    boutonFermer.focus({ preventScroll: true });
  }

  // ───────── Clavier et toucher global ─────────
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || ev.defaultPrevented) return;
    if (racine.querySelector('dialog[open]')) return;
    if (!menu.hidden) return ouvrirMenu(false);
    if (fiche.ouverte) return fermerParLeJoueur(fiche);
    if (carnet.ouverte) return basculer(carnet, false);
    if (panneauOuvert) ouvrirPanneau(false);
  });

  /** Toucher ou cliquer ailleurs referme ce qui est ouvert : menu, plan, carnet, fiche. */
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (racine.querySelector('dialog[open]') || !(ev.target instanceof Node)) return;
      const cible = ev.target;
      const dans = (...noeuds: Node[]): boolean => noeuds.some((n) => n.contains(cible));
      if (!menu.hidden && !dans(menu, boutonMenu)) ouvrirMenu(false);
      if (panneauOuvert && !dans(panneau, boutonPlan)) ouvrirPanneau(false, false);
      if (carnet.ouverte && !dans(carnet.noeud, boutonCarnet, fiche.noeud, messages)) basculer(carnet, false, false);
      if (fiche.ouverte && !finSouvenir && !dans(fiche.noeud, carnet.noeud, blocPaire, messages, aRetrouver)) fermerParLeJoueur(fiche);
    },
    true,
  );

  racine.append(e('h1', { class: 'ui-sr' }, T.titrePage), barre, droite, blocPaire, options, erreur, panneau, carnet.noeud, fiche.noeud, direct, calqueTuto);

  // ───────── Interface2D ─────────
  const ui: Interface2D = {
    definirEtiquettes(etiquettes) {
      etiquettes.forEach((x) => libelles.set(x.id, x.libelle));
    },

    definirVignettes(source) {
      sourceVignettes = source;
      vignettes.clear();
      vignettesPretes.clear();
    },

    /** Liseré rouge et court tremblement de toute la page ; le liseré seul en mouvement réduit. */
    signalerErreur() {
      for (const [n, classe] of [
        [erreur, 'joue'],
        [racine, 'ui-tremble'],
      ] as const) {
        if (classe === 'ui-tremble' && mouvementReduit()) continue;
        n.classList.remove(classe);
        void n.offsetWidth;
        n.classList.add(classe);
      }
      window.setTimeout(() => racine.classList.remove('ui-tremble'), 300);
    },

    intro() {
      return new Promise((resoudre) => {
        const reduit = mouvementReduit();
        const titre = marque('grand');
        const date = el('p', { class: 'ui-intro-date' }, fr(T.intro.dateFutur));
        const phrase = el('p', { class: 'ui-intro-phrase', 'aria-live': 'polite' });
        const compteur = el('p', { class: 'ui-intro-compte', 'aria-hidden': 'true' });
        const suivant = bouton('ui-intro-suivant', [el('span', { 'aria-hidden': 'true' }, '→')], { 'aria-label': T.intro.suivant });
        const passer = bouton('ui-intro-passer', [T.intro.passer]);
        const intro = el('div', { class: `ui-intro titre${reduit ? ' reduit' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': T.titrePage }, titre, date, phrase, compteur, suivant, passer);
        pieger(intro);
        racine.append(intro);
        suivant.focus({ preventScroll: true });
        const minuteries: number[] = [];
        const plus = (ms: number, f: () => void): void => void minuteries.push(window.setTimeout(f, ms));
        const annuler = (): void => {
          minuteries.forEach(window.clearTimeout);
          minuteries.length = 0;
        };
        /** 'titre', puis 'dates' (le compte à rebours, seul moment animé), puis une phrase par étape. */
        let phase: 'titre' | 'dates' | 'phrases' = 'titre';
        let fini = false;
        let etape = -1;
        const finir = (): void => {
          if (fini) return;
          fini = true;
          annuler();
          intro.classList.add('sortie');
          window.setTimeout(() => {
            intro.remove();
            resoudre();
          }, reduit ? 200 : 350);
        };
        /** Phrase suivante ; chacune attend la flèche ou un toucher. Après la dernière, l'intro se termine. */
        const phraseSuivante = (): void => {
          annuler();
          phase = 'phrases';
          etape++;
          const texte = T.intro.phrases[etape];
          if (texte === undefined) return finir();
          intro.classList.remove('titre');
          intro.classList.add('phrases');
          phrase.textContent = fr(texte);
          phrase.classList.remove('entre');
          void phrase.offsetWidth;
          phrase.classList.add('entre');
          compteur.textContent = fr(T.intro.compte(etape + 1, T.intro.phrases.length));
        };
        /** Après la carte de titre : le compte à rebours 2046 → 2026, qui attend ensuite la flèche ou un toucher. */
        const dates = (): void => {
          phase = 'dates';
          intro.classList.remove('titre');
          if (reduit) {
            plus(900, () => intro.classList.add('fondu'));
            plus(1300, () => {
              date.textContent = fr(T.intro.datePresent);
              intro.classList.remove('fondu');
              intro.classList.add('arrivee');
            });
            return;
          }
          // L'année remonte le temps, de plus en plus vite puis de plus en plus lentement, et vire du cyan à l'or.
          let t = 500;
          for (let annee = 2045; annee >= 2026; annee--) {
            const n = 2045 - annee;
            t += 30 + Math.max(0, n - 12) * 9;
            const a = annee;
            plus(t, () => {
              date.textContent = fr(T.intro.date(a > 2026 ? 4 : 3, a));
            });
          }
          plus(t + 60, () => intro.classList.add('arrivee'));
        };
        const avancer = (): void => {
          if (phase === 'titre') dates();
          else phraseSuivante();
        };
        intro.addEventListener('pointerdown', (ev) => {
          if (ev.target instanceof Node && (passer.contains(ev.target) || suivant.contains(ev.target))) return;
          avancer();
        });
        suivant.addEventListener('click', avancer);
        passer.addEventListener('click', finir);
        intro.addEventListener('keydown', (ev) => {
          if (ev.key === 'Escape') return finir();
          if (ev.key === 'Tab' || ev.key === 'Shift') return;
          if ((ev.key === 'Enter' || ev.key === ' ') && (ev.target === passer || ev.target === suivant)) return;
          ev.preventDefault();
          avancer();
        });
      });
    },

    afficherFiche(oeuvre, etat, mots, actions: ActionsFiche, paireDe) {
      finSouvenir?.();
      ficheId = oeuvre.id;
      fiche.surtitre.hidden = true;
      fiche.fermer.hidden = false;
      fiche.noeud.classList.remove('joue');
      const fantome = etat === 'fantome';
      const motsFiche = oeuvre.cartel.split(' ');
      const visibles = fantome ? (mots ?? motsFiche.map(() => null)) : motsFiche;
      fiche.noeud.dataset.nature = fantome ? 'fantome' : etat === 'ombre' ? 'ombre' : oeuvre.nature;

      fiche.titre.replaceChildren();
      if (fantome) {
        fiche.titre.append(el('span', { class: 'ui-masque', 'aria-hidden': 'true' }, oeuvre.titre.split(' ').map(masquer).join(' ')), el('span', { class: 'ui-sr' }, T.fiche.titreEfface));
      } else {
        fiche.titre.textContent = fr(oeuvre.titre);
      }

      const texte = el('p', { class: 'ui-fiche-texte' });
      visibles.forEach((mot, i) => {
        if (i > 0) texte.append(separateur(motsFiche[i - 1] ?? '', motsFiche[i] ?? ''));
        if (mot !== null) texte.append(mot);
        else texte.append(el('span', { class: 'ui-masque', 'aria-hidden': 'true' }, masquer(motsFiche[i] ?? '')), el('span', { class: 'ui-sr' }, T.fiche.motEfface));
      });

      const contenu: Node[] = [
        el(
          'div',
          { class: 'ui-fiche-entete' },
          vignette(oeuvre, 'grande', fantome ? 'floue' : etat === 'ombre' ? 'eteinte' : 'nette'),
          e('p', { class: 'ui-fiche-nature' }, e('span', {}, libelleEtat(oeuvre, etat)), el('span', { class: 'ui-fiche-annee' }, String(oeuvre.annee))),
        ),
      ];
      if (fantome) {
        contenu.push(
          e(
            'p',
            { class: 'ui-fiche-evoque' },
            e('span', { class: 'ui-fiche-evoque-intro' }, T.fiche.evoque),
            ...oeuvre.etiquettes.flatMap((id, i) => [...(i > 0 ? [' · '] : []), el('strong', {}, libelleEtiquette(id))]),
          ),
        );
      }
      contenu.push(texte);
      if (!fantome && oeuvre.nature === 'souvenir' && etat === 'trouvee') {
        contenu.push(el('figure', { class: 'ui-fiche-recit' }, e('figcaption', { class: 'ui-surtitre' }, T.fiche.recit), e('blockquote', {}, oeuvre.recit)));
        if (paireDe) {
          contenu.push(el('p', { class: 'ui-fiche-paire' }, vignette(paireDe[0], 'petite'), vignette(paireDe[1], 'petite'), e('span', {}, T.fiche.retrouveAvec(paireDe[0].titre, paireDe[1].titre))));
        }
      }
      if (!fantome && etat === 'trouvee') {
        contenu.push(el('ul', { class: 'ui-etiquettes', 'aria-label': T.fiche.etiquettes }, ...oeuvre.etiquettes.map((id) => el('li', {}, libelleEtiquette(id)))));
      }
      if (!fantome && oeuvre.nature === 'reussite') {
        const sources = el('p', { class: 'ui-sources' });
        oeuvre.sources.forEach((url, i) => {
          sources.append(el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, oeuvre.sources.length > 1 ? T.fiche.sourceN(i + 1) : T.fiche.source, icone('externe'), el('span', { class: 'ui-sr' }, T.fiche.nouvelOnglet)));
        });
        contenu.push(sources);
      }

      const rangee = el('div', { class: 'ui-fiche-actions' });
      const agir = (f: () => void) => () => {
        ficheId = null;
        f();
        basculer(fiche, false, false);
        if (!ecranLarge.matches) basculer(carnet, false, false);
      };
      if (actions.relier) {
        const premiere = paire[0];
        const b = bouton(`ui-bouton ui-bouton-indice${tutoElement === 'relier' ? ' ui-brille' : ''}`, [premiere ? T.fiche.relierA(premiere.titre) : T.fiche.relier]);
        b.addEventListener('click', agir(actions.relier));
        rangee.append(b);
      }
      if (actions.retenir) {
        const b = bouton(`ui-bouton ui-bouton-indice${tutoElement === 'relier' ? ' ui-brille' : ''}`, [T.fiche.relier]);
        b.addEventListener('click', agir(actions.retenir));
        rangee.append(b);
      }
      if (rangee.childElementCount) contenu.push(rangee);

      fiche.corps.replaceChildren(...contenu);
      fiche.corps.scrollTop = 0;
      basculer(fiche, true);
    },

    fermerFiche() {
      ficheId = null;
      basculer(fiche, false);
    },

    /** Partout, panneau d'ordinateur compris : après un lien, le joueur doit voir l'animation. */
    fermerCarnet() {
      basculer(carnet, false, false);
    },

    majCarnet(sections, idRetenue) {
      dernierCarnet = [sections, idRetenue];
      for (const sec of sections) for (const o of [...sec.fantomes, ...sec.trouvees, ...sec.ombres]) oeuvres.set(o.id, o);
      const total = sections.reduce((n, sec) => n + sec.trouvees.length, 0);
      nbCarnet.textContent = String(total);
      for (const b of onglets) b.setAttribute('aria-selected', String(b.dataset.onglet === ongletCarnet));
      // Les thèmes partagés avec l'œuvre retenue passent en bleu, avec un repère pour le lecteur d'écran.
      const themesRetenue = new Set(idRetenue ? (oeuvres.get(idRetenue)?.etiquettes ?? []) : []);
      const themes = (o: Oeuvre): HTMLElement =>
        el(
          'span',
          { class: 'ui-carnet-etiquettes' },
          el('span', { class: 'ui-sr' }, T.carnet.etiquettes),
          ...o.etiquettes.flatMap((id, i) => {
            const commun = o.id !== idRetenue && themesRetenue.has(id);
            const libelle = libelleEtiquette(id);
            return [...(i > 0 ? [' · '] : []), commun ? el('span', { class: 'ui-theme-commun' }, libelle, el('span', { class: 'ui-sr' }, fr(T.carnet.themeCommun))) : libelle];
          }),
        );
      /** Une ligne du carnet : grisée « déjà essayé » si l'œuvre a déjà été reliée à la première de la paire. */
      const ligne = (classe: string, o: Oeuvre, contenu: Node[], attrs: Record<string, string> = {}, aDroite: Node | null = null): HTMLElement => {
        const deja = dejaEssayes.has(o.id);
        const b = bouton(`ui-carnet-item ${classe}${deja ? ' est-deja' : ''}`, [...contenu, ...(deja ? [e('span', { class: 'ui-carnet-deja' }, T.carnet.dejaEssaye)] : [])], { ...attrs, 'data-id': o.id });
        b.addEventListener('click', () => {
          // Sur téléphone, le carnet se ferme pour que l'œuvre se voie en 3D au-dessus de sa fiche (le panneau d'ordinateur reste).
          if (!ecranLarge.matches) basculer(carnet, false, false);
          rappels.selection(o.id);
        });
        return el('li', { class: aDroite ? 'ui-carnet-ligne avec-paire' : 'ui-carnet-ligne' }, b, aDroite);
      };
      const ligneFantome = (o: Oeuvre): HTMLElement =>
        ligne('ui-carnet-item-fantome', o, [
          vignette(o, 'carnet', 'floue'),
          el(
            'span',
            { class: 'ui-carnet-texte' },
            el('span', { class: 'ui-carnet-nom' }, el('span', { class: 'ui-masque', 'aria-hidden': 'true' }, o.titre.split(' ').map(masquer).join(' ')), el('span', { class: 'ui-sr' }, T.carnet.flou)),
            el('span', { class: 'ui-carnet-annee' }, String(o.annee)),
            themes(o),
          ),
        ]);
      /** Les deux œuvres qui ont fait revenir un souvenir, en petites vignettes à droite ; leur titre au survol et au focus. */
      const colonnePaire = (paireDe: [Oeuvre, Oeuvre]): HTMLElement =>
        el(
          'span',
          { class: 'ui-carnet-reliees', role: 'group', 'aria-label': fr(T.carnet.reliees) },
          ...paireDe.flatMap((x, i) => [
            ...(i > 0 ? [el('span', { class: 'ui-carnet-reliees-plus', 'aria-hidden': 'true' }, '+')] : []),
            el('span', { class: 'ui-carnet-reliee', role: 'img', tabindex: '0', 'aria-label': fr(x.titre), 'data-titre': fr(x.titre) }, vignette(x, 'petite')),
          ]),
        );
      const ligneTrouvee = (o: Oeuvre, paireDe?: [Oeuvre, Oeuvre]): HTMLElement => {
        const estRetenue = o.id === idRetenue;
        return ligne(
          `ui-carnet-item-${o.nature}${estRetenue ? ' est-retenue' : ''}`,
          o,
          [
            vignette(o, 'carnet'),
            el(
              'span',
              { class: 'ui-carnet-texte' },
              e('span', { class: 'ui-carnet-nom' }, o.titre, ...(estRetenue ? [el('span', { class: 'ui-sr' }, T.carnet.retenue)] : [])),
              el('span', { class: 'ui-carnet-annee' }, String(o.annee)),
              themes(o),
            ),
          ],
          estRetenue ? { 'aria-current': 'true' } : {},
          paireDe ? colonnePaire(paireDe) : null,
        );
      };
      /** Une œuvre dans l'ombre : titre caché, vignette éteinte qui scintille lentement, année visible. */
      const ligneOmbre = (o: Oeuvre): HTMLElement =>
        ligne('ui-carnet-item-ombre', o, [
          vignette(o, 'carnet', 'eteinte'),
          el(
            'span',
            { class: 'ui-carnet-texte' },
            el('span', { class: 'ui-carnet-nom' }, el('span', { 'aria-hidden': 'true' }, fr(T.carnet.ombre)), el('span', { class: 'ui-sr' }, T.carnet.ombreAria)),
            el('span', { class: 'ui-carnet-annee' }, String(o.annee)),
          ),
        ]);
      const blocs = sections.flatMap((sec) => {
        const lignes =
          ongletCarnet === 'aRetrouver'
            ? [...sec.fantomes.map(ligneFantome), ...sec.ombres.map(ligneOmbre)]
            : [...sec.fantomes.map(ligneFantome), ...sec.trouvees.map((o) => ligneTrouvee(o, sec.paires[o.id])), ...sec.ombres.map(ligneOmbre)];
        if (!lignes.length && ongletCarnet !== 'tout') return [];
        const id = `ui-carnet-salle-${sec.salle.id}`;
        const ici = planCourant?.salle === sec.salle.id;
        const titre = bouton(
          `ui-carnet-salle${ici ? ' est-courante' : ''}`,
          [
            el(
              'span',
              { class: 'ui-carnet-salle-texte' },
              e('span', { class: 'ui-carnet-salle-nom' }, sec.salle.nom),
              ...(sec.ouvertePar ? [e('span', { class: 'ui-carnet-salle-par' }, T.carnet.ouvertePar(sec.ouvertePar.titre))] : []),
            ),
            ici ? e('span', { class: 'ui-carnet-ici' }, T.carnet.ici) : el('span', { class: 'ui-carnet-aller' }, icone('aller'), el('span', { class: 'ui-sr' }, T.carnet.yAller)),
          ],
          { id },
        );
        titre.addEventListener('click', () => {
          rappels.allerSalle(sec.salle.id);
          if (!ecranLarge.matches) basculer(carnet, false, false);
        });
        return [
          el(
            'section',
            { class: `ui-carnet-section${ici ? ' est-courante' : ''}`, 'aria-labelledby': id },
            el('h3', { class: 'ui-carnet-salle-titre' }, titre),
            lignes.length ? el('ul', { class: 'ui-carnet-liste' }, ...lignes) : e('p', { class: 'ui-carnet-vide' }, T.carnet.vide),
          ),
        ];
      });
      const actif = document.activeElement;
      const focusAvant = actif instanceof HTMLElement && carnetContenu.contains(actif) ? actif.id || actif.textContent : null;
      carnetContenu.replaceChildren(...blocs);
      if (focusAvant) {
        const meme = [...carnetContenu.querySelectorAll<HTMLElement>('button')].find((n) => n.id === focusAvant || n.textContent === focusAvant);
        meme?.focus({ preventScroll: true });
      }
      majARetrouver();
      // Le carnet se redessine : les repères du tutoriel se reposent sur les nouveaux éléments.
      cleReperes = '';
      briller(tutoElement ?? null);
    },

    majPaire(premiere, seconde, essayes) {
      paire = [premiere, seconde];
      dejaEssayes = new Set(premiere ? essayes : []);
      // Vide : la barre disparaît tout de suite.
      blocPaire.hidden = !premiere && !seconde;
      remplirCase(0, premiere ?? seconde);
      // Jamais une œuvre seule : avec une seule œuvre, « + » et le cadre qui attend la seconde.
      remplirCase(1, premiere ? seconde : null, !premiere !== !seconde);
      if (dernierCarnet) ui.majCarnet(...dernierCarnet);
    },

    annoncer(annonce: Annonce) {
      switch (annonce.genre) {
        case 'salle': {
          const salle = annonce.salle.id;
          toast('salle', T.annonces.salle, [el('strong', {}, annonce.salle.nom), T.annonces.salleTexte(annonce.ouvertePar.titre)], {
            duree: null,
            consigne: true,
            action: { libelle: T.annonces.yAller, f: () => rappels.allerSalle(salle) },
          });
          dire(T.annonces.salleDire(annonce.salle.nom, annonce.ouvertePar.titre));
          break;
        }
        case 'indice': {
          nouveauLien();
          const texte = textePiste(annonce.piste);
          const salle = annonce.piste.salle.id;
          toast('indice', T.annonces.indice, [texte], { duree: null, consigne: true, action: { libelle: T.annonces.allerA(annonce.piste.salle.nom), f: () => rappels.allerSalle(salle) } });
          clignote = annonce.fantome.id;
          majPlans();
          dire(texte);
          break;
        }
        case 'decouverte':
          toast('decouverte', T.annonces.decouverte, [vignette(annonce.oeuvre, 'petite'), T.annonces.decouverteTexte(annonce.oeuvre.titre)], { duree: 4000 });
          dire(T.annonces.decouverteTexte(annonce.oeuvre.titre));
          break;
        case 'info':
          if (annonce.persistante) toast('info', T.annonces.aide, [annonce.texte], { duree: null, consigne: true });
          else toast('note', null, [annonce.texte], { duree: 6000 });
          dire(annonce.texte);
          break;
      }
    },

    afficherSouvenirRetrouve(souvenir) {
      return new Promise((resoudre) => {
        finSouvenir?.();
        nouveauLien();
        majPlans();
        ficheId = null;
        fiche.noeud.dataset.nature = 'retrouve';
        fiche.surtitre.textContent = fr(T.souvenirRetrouve.surtitre(souvenir.annee));
        fiche.surtitre.hidden = false;
        fiche.fermer.hidden = true;
        fiche.titre.textContent = fr(souvenir.titre);
        const continuer = bouton('ui-bouton ui-bouton-or ui-souvenir-continuer', [T.continuer]);
        fiche.corps.replaceChildren(...(souvenir.nature === 'souvenir' ? [e('blockquote', { class: 'ui-souvenir-recit' }, souvenir.recit)] : []), el('div', { class: 'ui-fiche-actions' }, continuer));
        fiche.corps.scrollTop = 0;
        fiche.noeud.classList.remove('joue');
        void fiche.noeud.offsetWidth;
        fiche.noeud.classList.add('joue');
        const fin = (): void => {
          if (finSouvenir !== fin) return;
          finSouvenir = null;
          fiche.noeud.classList.remove('joue');
          fiche.fermer.hidden = false;
          basculer(fiche, false);
          resoudre();
        };
        finSouvenir = fin;
        continuer.addEventListener('click', fin);
        if (!ecranLarge.matches) basculer(carnet, false, false);
        if (fiche.ouverte) signalerFeuilleBasse();
        basculer(fiche, true, false);
        continuer.focus({ preventScroll: true });
        dire(T.souvenirRetrouve.annonce(souvenir.titre, souvenir.annee));
      });
    },

    majPlan(plan, salleCourante, etats) {
      const changement = planCourant?.salle !== salleCourante;
      planCourant = { plan, salle: salleCourante, etats };
      majPlans();
      if (changement && dernierCarnet) ui.majCarnet(...dernierCarnet);
      else majARetrouver();
    },

    majPosition(position) {
      miniPlan.position(position);
      grandPlan.position(position);
      planPage?.position(position);
    },

    majProgression(retrouves, nomMusee) {
      // Le compte reste toujours ; l'objectif et sa jauge, tant qu'il n'est pas atteint ; puis le nom du musée s'y ajoute.
      const avecObjectif = retrouves < SOUVENIRS_POUR_INAUGURER;
      compte.replaceChildren(
        avecObjectif
          ? el('strong', {}, String(retrouves), el('span', { class: 'ui-compte-sep' }, '/'), String(SOUVENIRS_POUR_INAUGURER))
          : el('strong', {}, String(retrouves)),
        ` ${retrouves > 1 || avecObjectif ? T.objectif.compte : T.objectif.compteUn}`,
      );
      objectif.setAttribute('aria-label', avecObjectif ? T.objectif.aria(retrouves, SOUVENIRS_POUR_INAUGURER) : T.objectif.ariaSans(retrouves));
      blocJauge.hidden = !avecObjectif;
      jauge.style.transform = `scaleX(${Math.min(retrouves, SOUVENIRS_POUR_INAUGURER) / SOUVENIRS_POUR_INAUGURER})`;
      boutonNom.hidden = nomMusee === null;
      if (nomMusee !== null) {
        boutonNom.textContent = fr(nomMusee);
        boutonNom.setAttribute('aria-label', fr(T.objectif.nomAria(nomMusee)));
      }
    },

    tutoriel(etape: EtapeTutoriel | null) {
      tutoLigne = etape?.ligne ?? null;
      briller(etape?.element ?? null);
      placerReperes(etape);
      tutoListe = etape?.element === 'a-retrouver';
      if (!etape) {
        if (!tutoBulle.hidden) {
          tutoBulle.hidden = true;
          majEmplacement();
        }
        tutoCle = '';
        return;
      }
      const cle = `${etape.texte}|${etape.finale}|${etape.suivant ?? false}`;
      if (cle === tutoCle && !tutoBulle.hidden) return;
      tutoBulle.hidden = false;
      tutoCle = cle;
      tutoTexte.textContent = fr(etape.texte);
      tutoCompris.hidden = !etape.finale;
      tutoSuivant.hidden = etape.finale || !etape.suivant;
      tutoPasser.hidden = etape.finale;
      tutoBulle.classList.remove('entre');
      void tutoBulle.offsetWidth;
      tutoBulle.classList.add('entre');
      majEmplacement();
      dire(etape.texte);
      if (etape.finale) tutoCompris.focus({ preventScroll: true });
      else if (etape.suivant) tutoSuivant.focus({ preventScroll: true });
    },

    definirSon(actif) {
      sonActif = actif;
      boutonSon.setAttribute('aria-pressed', String(actif));
      boutonSon.dataset.actif = actif ? 'oui' : 'non';
    },

    demanderNom() {
      return new Promise((resoudre) => {
        const { dialog, corps, fermer } = fenetre('ui-fenetre-nom', T.nom.titre);
        const champ = el('input', { class: 'ui-champ', id: 'ui-nom', type: 'text', maxlength: LONGUEUR_NOM, autocomplete: 'off', required: true, 'aria-describedby': 'ui-nom-compte' });
        const compteur = el('span', { class: 'ui-champ-compte', id: 'ui-nom-compte' }, fr(T.nom.compte(0, LONGUEUR_NOM)));
        const annuler = bouton('ui-bouton', [T.annuler]);
        const valider = e('button', { type: 'submit', class: 'ui-bouton ui-bouton-or', disabled: true }, T.nom.valider);
        const formulaire = el(
          'form',
          { class: 'ui-formulaire', method: 'dialog' },
          e('p', { class: 'ui-fenetre-texte' }, T.nom.texte),
          e('label', { class: 'ui-champ-etiquette', for: 'ui-nom' }, T.nom.etiquette),
          champ,
          compteur,
          el('div', { class: 'ui-fenetre-actions' }, annuler, valider),
        );
        corps.append(formulaire);
        champ.addEventListener('input', () => {
          compteur.textContent = fr(T.nom.compte([...champ.value].length, LONGUEUR_NOM));
          valider.disabled = champ.value.trim() === '';
        });
        let nom: string | null = null;
        formulaire.addEventListener('submit', (ev) => {
          ev.preventDefault();
          const v = champ.value.trim().slice(0, LONGUEUR_NOM);
          if (!v) return;
          nom = v;
          fermer();
        });
        annuler.addEventListener('click', fermer);
        dialog.addEventListener('close', () => resoudre(nom));
        ouvrirFenetre(dialog);
        champ.focus();
      });
    },

    afficherPageMusee(page: PageMusee) {
      racine.querySelector<HTMLDialogElement>('dialog.ui-fenetre-page[open]')?.close();
      const P = T.pageMusee;
      const { dialog, corps, fermer } = fenetre('ui-fenetre-page', page.nom);
      dialog.querySelector('.ui-fenetre-titre')?.before(e('p', { class: 'ui-surtitre ui-page-surtitre' }, page.complet ? P.complet : P.surtitre));
      if (page.complet) dialog.classList.add('est-complet');
      // Ce plan ne sert pas à se déplacer : ses points disent leur nom au survol, au focus et au toucher.
      const nomPage = el('p', { class: 'ui-plan-nom', 'aria-hidden': 'true', hidden: true });
      const connus = new Map(page.souvenirsRetrouves.map((o) => [o.id, o]));
      planPage = creerPlan('apercu', undefined, undefined, {
        nommer: (id, genre) => (genre === 'fantome' ? T.plan.nomFlou : genre === 'ombre' ? T.plan.nomOmbre : ((connus.get(id) ?? oeuvres.get(id))?.titre ?? T.plan.legende[genre])),
        montrer: (nom, point) => {
          nomPage.hidden = !nom;
          if (!nom) return;
          nomPage.textContent = fr(nom);
          const r = point.getBoundingClientRect();
          const c = cadre.getBoundingClientRect();
          nomPage.style.left = `${r.left + r.width / 2 - c.left}px`;
          nomPage.style.top = `${r.top - c.top}px`;
        },
      });
      planPage.maj(page.plan, planCourant?.salle ?? '', page.etats, null);
      const cadre = el('div', { class: 'ui-page-plan' }, planPage.svg, nomPage);
      cadre.style.setProperty('--ratio-plan', String(planPage.ratio));
      const chiffre = (valeur: string, libelle: string): HTMLElement => el('div', { class: 'ui-page-chiffre' }, el('dt', {}, fr(libelle)), el('dd', {}, fr(valeur)));
      const champ = el('input', { class: 'ui-champ ui-champ-url', id: 'ui-url', type: 'text', readonly: true, value: page.invitation });
      const etat = el('p', { class: 'ui-copie-etat', role: 'status' });
      const copier = bouton('ui-bouton ui-bouton-or', [icone('copier'), P.copier]);
      const actions = el('div', { class: 'ui-fenetre-actions' }, copier);
      copier.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(page.invitation);
          etat.textContent = fr(P.copie);
        } catch {
          champ.focus();
          champ.select();
          let ok = false;
          try {
            ok = document.execCommand('copy');
          } catch {
            ok = false;
          }
          etat.textContent = fr(ok ? P.copie : P.selection);
        }
      });
      if (typeof navigator.share === 'function') {
        const partager = bouton('ui-bouton', [icone('partager'), P.partager]);
        partager.addEventListener('click', () => {
          navigator.share({ title: T.titrePage, text: page.plaque, url: page.invitation }).catch(() => {});
        });
        actions.append(partager);
      }
      const continuer = bouton('ui-bouton ui-bouton-or ui-page-continuer', [P.continuer]);
      continuer.addEventListener('click', fermer);
      champ.addEventListener('focus', () => champ.select());
      dialog.addEventListener('close', () => {
        planPage = null;
      });
      const fondateur = page.fondateur;
      // Accordéon : chaque souvenir se déplie pour lire son récit, un seul ouvert à la fois, le premier ouvert d'emblée.
      const ordre = [...(fondateur && page.souvenirsRetrouves.some((o) => o.id === fondateur.id) ? [fondateur] : []), ...page.souvenirsRetrouves.filter((o) => o.id !== fondateur?.id)];
      const plis: { bouton: HTMLButtonElement; recit: HTMLElement }[] = [];
      const deplier = (ouvert: number | null): void =>
        plis.forEach(({ bouton: b, recit }, k) => {
          b.setAttribute('aria-expanded', String(k === ouvert));
          recit.dataset.ouvert = k === ouvert ? 'oui' : 'non';
          recit.inert = k !== ouvert;
        });
      const listeSouvenirs = el(
        'ul',
        { class: 'ui-page-souvenirs' },
        ...ordre.map((o, k) => {
          const idRecit = `ui-page-recit-${k}`;
          const b = bouton('ui-page-souvenir', [
            vignette(o, 'moyenne'),
            el(
              'span',
              { class: 'ui-page-souvenir-texte' },
              ...(o.id === fondateur?.id ? [e('span', { class: 'ui-surtitre' }, P.fondateur)] : []),
              e('span', { class: 'ui-page-souvenir-titre' }, o.titre),
              el('span', { class: 'ui-carnet-annee' }, String(o.annee)),
            ),
            icone('aller'),
          ], { 'aria-controls': idRecit });
          const recit = el('div', { class: 'ui-page-recit', id: idRecit }, el('div', {}, ...(o.nature === 'souvenir' ? [e('blockquote', { class: 'ui-souvenir-recit' }, o.recit)] : [])));
          b.addEventListener('click', () => deplier(b.getAttribute('aria-expanded') === 'true' ? null : k));
          plis.push({ bouton: b, recit });
          return el('li', {}, b, recit);
        }),
      );
      deplier(plis.length ? 0 : null);
      const colonneTexte = el(
        'div',
        { class: 'ui-page-texte' },
        el(
          'dl',
          { class: 'ui-page-chiffres' },
          chiffre(formaterDuree(page.duree), P.duree),
          chiffre(String(page.souvenirsRetrouves.length), P.souvenirs),
          chiffre(String(page.reussitesDecouvertes), P.reussites),
        ),
        e('p', { class: 'ui-page-restants' }, P.restants(page.restants.souvenirs, page.restants.reussites)),
        e('label', { class: 'ui-champ-etiquette', for: 'ui-url' }, P.invitation),
        champ,
        actions,
        etat,
        // Dernier bloc : une ligne par souvenir retrouvé (il peut y en avoir 46), le premier en tête.
        e('h3', { class: 'ui-page-titre' }, P.souvenirs),
        listeSouvenirs,
      );
      const colonnePlan = el('div', { class: 'ui-page-colonne-plan' }, e('h3', { class: 'ui-page-titre' }, P.plan), cadre, legende());
      corps.append(el('div', { class: 'ui-page-grille' }, colonneTexte, colonnePlan));
      // « Continuer la visite » reste en bas de l'écran, hors de ce qui défile.
      dialog.append(el('div', { class: 'ui-fenetre-pied ui-page-pied' }, continuer));
      ouvrirFenetre(dialog);
      continuer.focus({ preventScroll: true });
    },

    modeVisite(nomMusee) {
      enVisite = true;
      progression.hidden = true;
      bandeau.hidden = false;
      bandeau.replaceChildren(e('span', { class: 'ui-surtitre' }, T.objectif.visite), e('span', { class: 'ui-bandeau-nom' }, `« ${nomMusee} »`));
      boutonCreer.hidden = false;
      itemRecommencer.hidden = true;
      itemRevoir.hidden = true;
      dire(T.objectif.visiteAnnonce(nomMusee));
    },

    surSelectionCarnet: (r) => void (rappels.selection = r),
    surOuvrirCase: (r) => void (rappels.ouvrirCase = r),
    surViderCase: (r) => void (rappels.viderCase = r),
    surAllerSalle: (r) => void (rappels.allerSalle = r),
    surAllerOeuvre: (r) => void (rappels.allerOeuvre = r),
    surFeuilleBasse: (r) => void (rappels.feuilleBasse = r),
    surCreerMonMusee: (r) => void (rappels.creer = r),
    surRecommencer: (r) => void (rappels.recommencer = r),
    surFermetureFiche: (r) => void (rappels.fermetureFiche = r),
    surFinTutoriel: (r) => void (rappels.finTutoriel = r),
    surSuivantTutoriel: (r) => void (rappels.suivantTutoriel = r),
    surPasserTutoriel: (r) => void (rappels.passerTutoriel = r),
    surRevoirIntro: (r) => void (rappels.revoirIntro = r),
    surOuvrirPageMusee: (r) => void (rappels.ouvrirPageMusee = r),
    surSon: (r) => void (rappels.son = r),
  };

  ui.majProgression(0, null);
  ui.majCarnet([], null);
  ui.definirSon(true);
  return ui;
};
