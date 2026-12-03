/**
 * Interface 2D posée sur la scène 3D. La racine laisse passer les touchers ; seuls les contrôles,
 * les feuilles, le plan et les fenêtres les reçoivent.
 */
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import './ui.css';
import type { ActionsCartel, Annonce, CreerInterface, EtapeTutoriel, EtatVisuel, Id, Interface2D, Oeuvre, Plan, Salle, SectionCarnet } from '../contracts';
import { PALETTE } from '../palette';
import { el, icone, masquer, mouvementReduit } from './dom';
import { creerCarte } from './plan';

const LONGUEUR_NOM = 40;

const PHRASES_INTRO = [
  '2046. Vous avez vu le monde de demain, et il a tenu.',
  'De retour en 2026, vos souvenirs s’effacent déjà.',
  'Bâtissez le musée de ces innovations avant de les oublier : reliez ce que vous savez pour vous souvenir du reste.',
];

/** Espaces insécables de la typographie française : avant « : ; ? ! » et à l'intérieur des guillemets. */
function fr(texte: string): string {
  return texte.replace(/ ([:;?!»])/g, ' $1').replace(/« /g, '« ');
}

/** « Salle du traducteur universel » → « dans la salle du traducteur universel ». */
function dansLaSalle(salle: Salle): string {
  const nom = salle.nom;
  if (/^Salle\b/.test(nom)) return `dans la s${nom.slice(1)}`;
  if (/^Hall\b/.test(nom)) return `dans le h${nom.slice(1)}`;
  return `dans « ${nom} »`;
}

function libelleEtat(oeuvre: Oeuvre, etat: EtatVisuel): string {
  if (etat === 'fantome') return 'Fantôme';
  if (etat === 'ombre') return 'Dans l’ombre';
  return oeuvre.nature === 'reussite' ? 'Réussite' : 'Souvenir';
}

/** 432 → « 7 min 12 s ». */
function duree(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m) return `${m} min ${String(s % 60).padStart(2, '0')} s`;
  return `${s} s`;
}

export const creerInterface: CreerInterface = (conteneur) => {
  // ───────── État et rappels ─────────
  let retenue: Oeuvre | null = null;
  let enVisite = false;
  let planCourant: { plan: Readonly<Plan>; salle: string; etats: Readonly<Record<Id, EtatVisuel>> } | null = null;
  /** Fantôme désigné par le dernier indice : il clignote sur le plan jusqu'au lien suivant. */
  let clignote: Id | null = null;
  let cartelId: Id | null = null;
  let dernierCarnet: [SectionCarnet[], Id | null] | null = null;
  let sonActif = true;
  let tutorielActif = true;
  /** Libellés accentués des étiquettes, donnés par `definirEtiquettes` ou appris des annonces d'indice. */
  const libelles = new Map<string, string>();
  const rappels = {
    selection: (_id: Id) => {},
    lacher: () => {},
    allerSalle: (_salle: string) => {},
    inaugurer: () => {},
    creer: () => {},
    recommencer: () => {},
    fermetureCartel: (_id: Id) => {},
    finTutoriel: () => {},
    tutoriel: (_actif: boolean) => {},
    son: (_actif: boolean) => {},
  };

  const racine = el('div', { class: 'ui', lang: 'fr' });
  for (const [cle, valeur] of Object.entries(PALETTE)) racine.style.setProperty(`--${cle}`, valeur);
  if (mouvementReduit()) racine.classList.add('mouvement-reduit');
  conteneur.append(racine);

  /** Grand écran : le plan et le carnet vivent dans un panneau à droite. */
  const ecranLarge = window.matchMedia('(min-width: 900px)');

  const direct = el('div', { class: 'ui-sr', 'aria-live': 'polite', 'aria-atomic': 'true' });
  let minuterieDirect = 0;
  function dire(texte: string): void {
    direct.textContent = '';
    window.clearTimeout(minuterieDirect);
    minuterieDirect = window.setTimeout(() => (direct.textContent = texte), 60);
  }

  function bouton(classe: string, contenu: (Node | string)[], attrs: Record<string, string | boolean> = {}): HTMLButtonElement {
    const b = el('button', { type: 'button', class: classe, ...attrs });
    b.append(...contenu);
    return b;
  }

  function libelleEtiquette(id: string): string {
    return libelles.get(id) ?? id.replace(/-/g, ' ');
  }

  // ───────── Barre haute ─────────
  const compte = el('span', { class: 'ui-compte' });
  const jauge = el('span', { class: 'ui-jauge-remplie' });
  const temps = el('span', { class: 'ui-temps' });
  const progression = el(
    'div',
    { class: 'ui-progression', role: 'group' },
    el('span', { class: 'ui-surtitre' }, 'Souvenirs'),
    compte,
    el('span', { class: 'ui-jauge', 'aria-hidden': 'true' }, jauge),
    temps,
  );
  const bandeau = el('div', { class: 'ui-bandeau', hidden: true });
  const boutonSon = bouton('ui-bouton-icone ui-bouton-son', [icone('son'), icone('muet')], { 'aria-label': 'Son', 'aria-pressed': 'true' });
  const boutonMenu = bouton('ui-bouton-icone', [icone('menu')], { 'aria-label': 'Menu', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'ui-menu' });
  const itemAide = bouton('ui-menu-item', [icone('aide'), 'Comment jouer'], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const itemTutoriel = bouton('ui-menu-item ui-menu-interrupteur', [el('span', { class: 'ui-interrupteur', 'aria-hidden': 'true' }), 'Afficher le tutoriel'], { role: 'menuitemcheckbox', 'aria-checked': 'true' });
  const itemAPropos = bouton('ui-menu-item', [icone('apropos'), 'À propos'], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const itemRecommencer = bouton('ui-menu-item', [icone('recommencer'), 'Recommencer une partie'], { role: 'menuitem' });
  const menu = el('div', { class: 'ui-menu', id: 'ui-menu', role: 'menu', 'aria-label': 'Menu', hidden: true }, itemAide, itemTutoriel, itemAPropos, itemRecommencer);
  const barre = el(
    'header',
    { class: 'ui-barre' },
    progression,
    bandeau,
    el('div', { class: 'ui-barre-actions' }, boutonSon, el('div', { class: 'ui-menu-ancre' }, boutonMenu, menu)),
  );

  boutonSon.addEventListener('click', () => {
    ui.definirSon(!sonActif);
    rappels.son(sonActif);
  });

  function ouvrirMenu(ouvert: boolean): void {
    menu.hidden = !ouvert;
    boutonMenu.setAttribute('aria-expanded', String(ouvert));
    if (ouvert) itemAide.focus();
  }
  boutonMenu.addEventListener('click', () => ouvrirMenu(menu.hidden !== false));
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const items = [...menu.querySelectorAll<HTMLElement>('.ui-menu-item:not([hidden])')];
      const i = items.indexOf(document.activeElement as HTMLElement);
      const n = items.length;
      const cible = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      items[cible]?.focus();
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      ouvrirMenu(false);
      boutonMenu.focus();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && !(e.target instanceof Node && (menu.contains(e.target) || boutonMenu.contains(e.target)))) ouvrirMenu(false);
  });
  itemTutoriel.addEventListener('click', () => {
    ui.definirTutoriel(!tutorielActif);
    rappels.tutoriel(tutorielActif);
  });
  itemAide.addEventListener('click', () => {
    ouvrirMenu(false);
    fenetreTexte('ui-fenetre-aide', 'Comment jouer', [
      el(
        'ol',
        { class: 'ui-aide-liste' },
        el('li', {}, fr('Touchez une œuvre puis « Relier… », et touchez-en une autre : le lien se fait aussitôt. Le carnet permet les mêmes gestes sans viser.')),
        el('li', {}, fr('Une bonne paire fait retrouver un fantôme : le souvenir se matérialise et une salle naît.')),
        el('li', {}, fr('Les étiquettes d’un fantôme disent quelles œuvres chercher. Une paire sans lien donne un indice : un fantôme grésille, un mot de son cartel se révèle, et « Vous brûlez » signale que l’une des deux œuvres est la bonne.')),
        el('li', {}, fr('Dès 5 souvenirs retrouvés, inaugurez votre musée et partagez l’invitation.')),
      ),
      el('p', { class: 'ui-fenetre-texte' }, fr('Glissez pour regarder autour de vous, touchez le sol ou une porte pour avancer, ou une salle du plan pour y aller. Au clavier : les flèches.')),
    ]);
  });
  itemAPropos.addEventListener('click', () => {
    ouvrirMenu(false);
    fenetreTexte('ui-fenetre-apropos', 'À propos', [
      el('p', {}, el('em', { class: 'ui-apropos-titre' }, 'Le musée des souvenirs'), fr(' a été créé pendant La Nuit de l’Info 2026, sur le sujet « le musée des réussites de l’Humanité ».')),
      el('p', {}, fr('Les réussites de 2006 à 2026 sont des faits réels et sourcés : chaque cartel a son lien « Source ». Les souvenirs de 2027 à 2046 sont une fiction optimiste.')),
      el('p', {}, fr('Aucune donnée ne quitte votre appareil : la partie est gardée dans ce navigateur, et l’invitation contient tout le musée.')),
      el('h3', { class: 'ui-apropos-sous-titre' }, 'Crédits'),
      el('p', { class: 'ui-fenetre-texte' }, fr('Polices Fraunces et Atkinson Hyperlegible (SIL Open Font License) ; three.js (licence MIT).')),
    ]);
  });
  itemRecommencer.addEventListener('click', async () => {
    ouvrirMenu(false);
    const ok = await confirmer('Recommencer une partie ?', 'Votre musée actuel sera effacé de ce navigateur. Cette action ne peut pas être annulée.', 'Recommencer');
    if (ok) rappels.recommencer();
    else boutonMenu.focus({ preventScroll: true });
  });

  // ───────── Bas de l'écran ─────────
  const retenueEmoji = el('span', { class: 'ui-retenue-emoji', 'aria-hidden': 'true' });
  const retenueTitre = el('span', { class: 'ui-retenue-titre' });
  const retenueCorps = bouton('ui-retenue-corps', [
    retenueEmoji,
    el('span', { class: 'ui-retenue-texte' }, el('span', { class: 'ui-surtitre' }, 'À relier avec…'), retenueTitre, el('span', { class: 'ui-sr' }, '. Ouvrir son cartel')),
  ]);
  const retenueLacher = bouton('ui-bouton-icone ui-retenue-lacher', [icone('fermer')]);
  const blocRetenue = el('div', { class: 'ui-retenue', hidden: true }, retenueCorps, retenueLacher);
  retenueCorps.addEventListener('click', () => retenue && rappels.selection(retenue.id));
  retenueLacher.addEventListener('click', () => rappels.lacher());

  const nbCarnet = el('span', { class: 'ui-pastille' }, '0');
  const boutonCarnet = bouton('ui-bouton ui-bouton-carnet', [icone('carnet'), el('span', {}, 'Carnet'), nbCarnet], { 'aria-expanded': 'false', 'aria-controls': 'ui-carnet' });
  const boutonInaugurer = bouton('ui-bouton ui-bouton-or', ['Inaugurer'], { hidden: true });
  const boutonCreer = bouton('ui-bouton ui-bouton-or', ['Créer mon propre musée'], { hidden: true });
  boutonInaugurer.addEventListener('click', () => rappels.inaugurer());
  boutonCreer.addEventListener('click', () => rappels.creer());
  const bas = el('div', { class: 'ui-bas' }, blocRetenue, el('div', { class: 'ui-bas-rangee' }, boutonCarnet, el('span', { class: 'ui-espace' }), boutonInaugurer, boutonCreer));

  // ───────── Feuilles (carnet sur téléphone, cartel) ─────────
  interface Feuille {
    noeud: HTMLElement;
    corps: HTMLElement;
    titre: HTMLHeadingElement;
    ouverte: boolean;
    retour: HTMLElement | null;
  }

  function creerFeuille(id: string, classe: string, etiquette: string): Feuille {
    const titre = el('h2', { class: 'ui-feuille-titre', id: `${id}-titre`, tabindex: '-1' });
    const fermer = bouton('ui-bouton-icone ui-feuille-fermer', [icone('fermer')], { 'aria-label': `Fermer ${etiquette}` });
    const corps = el('div', { class: 'ui-feuille-corps' });
    const noeud = el(
      'section',
      { class: `ui-feuille ${classe}`, id, role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': `${id}-titre`, 'data-ouverte': 'non' },
      el('div', { class: 'ui-feuille-tete' }, titre, fermer),
      corps,
    );
    const f: Feuille = { noeud, corps, titre, ouverte: false, retour: null };
    fermer.addEventListener('click', () => fermerParLeJoueur(f));
    return f;
  }

  function basculer(f: Feuille, ouvrir: boolean, focus = true): void {
    if (f.ouverte === ouvrir) {
      if (ouvrir && focus) f.titre.focus({ preventScroll: true });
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
  }

  function fermerParLeJoueur(f: Feuille): void {
    basculer(f, false);
    if (f === cartel && cartelId) {
      const id = cartelId;
      cartelId = null;
      rappels.fermetureCartel(id);
    }
  }

  const carnet = creerFeuille('ui-carnet', 'ui-feuille-carnet', 'le carnet');
  carnet.titre.textContent = 'Carnet';
  const cartel = creerFeuille('ui-cartel', 'ui-feuille-cartel', 'le cartel');
  /** Contenu du carnet : dans la feuille sur téléphone, sous le plan sur grand écran. */
  const carnetContenu = el('div', { class: 'ui-carnet-contenu' });

  // ───────── Plan : mini-carte et panneau ─────────
  const carteMini = creerCarte('mini');
  const carteGrande = creerCarte('grand', (salle) => {
    rappels.allerSalle(salle);
    if (!ecranLarge.matches) ouvrirPanneau(false);
  });
  const miniCarte = bouton('ui-minicarte', [carteMini.svg, el('span', { class: 'ui-minicarte-etiquette', 'aria-hidden': 'true' }, 'Plan')], {
    'aria-label': 'Agrandir le plan',
    'aria-expanded': 'false',
    'aria-controls': 'ui-panneau',
  });
  const panneauTitre = el('h2', { class: 'ui-panneau-titre', id: 'ui-panneau-titre', tabindex: '-1' }, 'Plan');
  const boutonReplier = bouton('ui-bouton-icone ui-panneau-replier', [icone('fermer'), icone('replier')], { 'aria-label': 'Fermer le plan' });
  const carnetTitreLarge = el('h2', { class: 'ui-panneau-titre', id: 'ui-panneau-carnet', tabindex: '-1' }, 'Carnet');
  const nbCarnetLarge = el('span', { class: 'ui-pastille' }, '0');
  const zoneCarnetLarge = el('section', { class: 'ui-panneau-carnet', 'aria-labelledby': 'ui-panneau-carnet' }, el('div', { class: 'ui-panneau-tete' }, carnetTitreLarge, nbCarnetLarge));
  const legende = el(
    'p',
    { class: 'ui-carte-legende' },
    el('span', { class: 'ui-legende ui-legende-joueur' }, 'Vous'),
    el('span', { class: 'ui-legende ui-legende-reussite' }, 'Réussite'),
    el('span', { class: 'ui-legende ui-legende-souvenir' }, 'Souvenir'),
    el('span', { class: 'ui-legende ui-legende-ombre' }, 'Dans l’ombre'),
    el('span', { class: 'ui-legende ui-legende-fantome' }, 'Fantôme'),
  );
  const panneau = el(
    'aside',
    { class: 'ui-panneau', id: 'ui-panneau', 'aria-labelledby': 'ui-panneau-titre', 'data-ouvert': 'non' },
    el('div', { class: 'ui-panneau-plan' }, el('div', { class: 'ui-panneau-tete' }, panneauTitre, boutonReplier), el('div', { class: 'ui-panneau-carte' }, carteGrande.svg), legende),
    zoneCarnetLarge,
  );
  const onglet = bouton('ui-onglet', [icone('deplier'), 'Plan et carnet'], { 'aria-expanded': 'false', 'aria-controls': 'ui-panneau' });

  /** Téléphone : le panneau du plan s'ouvre depuis la mini-carte. Grand écran : il est ouvert par défaut et se replie. */
  let panneauMobile = false;
  let panneauReplie = false;

  function panneauVisible(): boolean {
    return ecranLarge.matches ? !panneauReplie : panneauMobile;
  }

  function majPanneau(): void {
    const visible = panneauVisible();
    panneau.dataset.ouvert = visible ? 'oui' : 'non';
    racine.dataset.panneau = visible ? 'ouvert' : 'ferme';
    racine.dataset.ecran = ecranLarge.matches ? 'large' : 'etroit';
    miniCarte.setAttribute('aria-expanded', String(visible));
    onglet.setAttribute('aria-expanded', String(visible));
    boutonReplier.setAttribute('aria-label', ecranLarge.matches ? 'Replier le plan et le carnet' : 'Fermer le plan');
  }

  function ouvrirPanneau(ouvrir: boolean, focus = true): void {
    const etait = panneauVisible();
    if (ecranLarge.matches) panneauReplie = !ouvrir;
    else {
      panneauMobile = ouvrir;
      if (ouvrir) basculer(carnet, false, false);
    }
    majPanneau();
    if (!focus || etait === ouvrir) return;
    if (ouvrir) panneauTitre.focus({ preventScroll: true });
    else if (panneau.contains(document.activeElement) || document.activeElement === document.body) (ecranLarge.matches ? onglet : miniCarte).focus({ preventScroll: true });
  }

  miniCarte.addEventListener('click', () => ouvrirPanneau(true));
  onglet.addEventListener('click', () => ouvrirPanneau(true));
  boutonReplier.addEventListener('click', () => ouvrirPanneau(false));

  function placerCarnet(): void {
    if (ecranLarge.matches) {
      basculer(carnet, false, false);
      zoneCarnetLarge.append(carnetContenu);
    } else {
      carnet.corps.append(carnetContenu);
    }
    majPanneau();
  }
  ecranLarge.addEventListener('change', placerCarnet);

  boutonCarnet.addEventListener('click', () => {
    if (ecranLarge.matches) {
      ouvrirPanneau(true, false);
      carnetTitreLarge.focus({ preventScroll: true });
      zoneCarnetLarge.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (!carnet.ouverte) ouvrirPanneau(false, false);
    basculer(carnet, !carnet.ouverte);
  });

  function majCartes(): void {
    if (!planCourant) return;
    carteMini.maj(planCourant.plan, planCourant.salle, planCourant.etats, clignote);
    carteGrande.maj(planCourant.plan, planCourant.salle, planCourant.etats, clignote);
  }

  // ───────── Annonces ─────────
  const annonces = el('div', { class: 'ui-annonces' });

  function toast(genre: string, surtitre: string, texte: (Node | string)[], duree: number | null, refermable = false): HTMLElement {
    for (const ancien of annonces.querySelectorAll('.ui-toast-info')) retirerToast(ancien as HTMLElement);
    const t = el('div', { class: `ui-toast ui-toast-${genre}` }, el('span', { class: 'ui-surtitre' }, surtitre));
    const p = el('p', { class: 'ui-toast-texte' });
    p.append(...texte.map((x) => (typeof x === 'string' ? fr(x) : x)));
    t.append(p);
    if (refermable) {
      const fermer = bouton('ui-bouton-icone ui-toast-fermer', [icone('fermer')], { 'aria-label': `Fermer : ${surtitre.toLowerCase()}` });
      fermer.addEventListener('click', () => retirerToast(t));
      t.append(fermer);
    }
    annonces.prepend(t);
    [...annonces.children].slice(3).forEach((n) => retirerToast(n as HTMLElement));
    if (duree !== null) window.setTimeout(() => retirerToast(t), duree);
    return t;
  }

  function retirerToast(t: HTMLElement): void {
    if (t.dataset.sortie) return;
    t.dataset.sortie = 'oui';
    window.setTimeout(() => t.remove(), mouvementReduit() ? 0 : 220);
  }

  /** Un nouveau lien efface l'indice précédent et arrête le clignotement de son fantôme. */
  function nouveauLien(): void {
    for (const ancien of annonces.querySelectorAll('.ui-toast-indice, .ui-toast-info')) retirerToast(ancien as HTMLElement);
    clignote = null;
  }

  // ───────── Souvenir retrouvé : un moment qui attend « Continuer » ─────────
  let moment: HTMLDialogElement | null = null;

  function montrerMoment(oeuvre: Oeuvre, salle: Salle): void {
    moment?.close();
    const continuer = bouton('ui-bouton ui-bouton-plein ui-moment-continuer', ['Continuer']);
    const d = el(
      'dialog',
      { class: 'ui-moment', 'aria-labelledby': 'ui-moment-titre', 'aria-describedby': 'ui-moment-recit' },
      el('div', { class: 'ui-moment-voile' }),
      el(
        'div',
        { class: 'ui-moment-contenu' },
        el('p', { class: 'ui-moment-surtitre' }, 'Souvenir retrouvé'),
        el('div', { class: 'ui-moment-emoji', 'aria-hidden': 'true' }, oeuvre.emoji),
        el('span', { class: 'ui-moment-filet' }),
        el('h2', { class: 'ui-moment-titre', id: 'ui-moment-titre' }, oeuvre.titre),
        el('p', { class: 'ui-moment-annee' }, String(oeuvre.annee)),
        ...(oeuvre.nature === 'souvenir' ? [el('p', { class: 'ui-moment-recit', id: 'ui-moment-recit' }, fr(oeuvre.recit))] : []),
        el('p', { class: 'ui-moment-salle' }, fr('Une salle est née : '), el('em', {}, salle.nom)),
        continuer,
      ),
    );
    racine.append(d);
    pieger(d);
    continuer.addEventListener('click', () => d.close());
    d.addEventListener('close', () => {
      if (moment === d) moment = null;
      window.setTimeout(() => d.remove(), 0);
    });
    moment = d;
    d.showModal();
    d.classList.add('joue');
    continuer.focus({ preventScroll: true });
  }

  // ───────── Tutoriel ─────────
  const tutoTexte = el('p', { class: 'ui-tuto-texte' });
  const tutoCompris = bouton('ui-bouton ui-bouton-plein', ['Compris']);
  const tutoJamais = bouton('ui-bouton ui-bouton-lien', ['Ne plus afficher le tutoriel']);
  const tutoActions = el('div', { class: 'ui-tuto-actions', hidden: true }, tutoCompris, tutoJamais);
  const tutoBulle = el('div', { class: 'ui-tuto-bulle' }, el('span', { class: 'ui-tuto-fleche', 'aria-hidden': 'true' }), el('span', { class: 'ui-surtitre' }, 'Premier lien'), tutoTexte, tutoActions);
  const tutoAnneau = el('div', { class: 'ui-tuto-anneau', 'aria-hidden': 'true' });
  const tuto = el('div', { class: 'ui-tuto', hidden: true }, tutoAnneau, tutoBulle);
  let tutoCle = '';
  let tutoPlace = '';
  tutoCompris.addEventListener('click', () => {
    tuto.hidden = true;
    rappels.finTutoriel();
  });
  tutoJamais.addEventListener('click', () => {
    tuto.hidden = true;
    ui.definirTutoriel(false);
    rappels.tutoriel(false);
  });

  // ───────── Fenêtres ─────────
  let nbFenetres = 0;
  function fenetre(classe: string, titre: string): { dialog: HTMLDialogElement; corps: HTMLElement } {
    const id = `ui-fenetre-${++nbFenetres}`;
    const corps = el('div', { class: 'ui-fenetre-corps' });
    const dialog = el('dialog', { class: `ui-fenetre ${classe}`, 'aria-labelledby': id }, el('h2', { class: 'ui-fenetre-titre', id, tabindex: '-1' }, fr(titre)), corps);
    racine.append(dialog);
    dialog.addEventListener('close', () => window.setTimeout(() => dialog.remove(), 0));
    // Toucher hors de la boîte visible la ferme ; un clic arrivé juste après l'ouverture (double toucher) est ignoré.
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog || performance.now() - Number(dialog.dataset.ouverture ?? 0) < 300) return;
      const r = dialog.getBoundingClientRect();
      const dedans = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!dedans) dialog.close();
    });
    pieger(dialog);
    return { dialog, corps };
  }

  function ouvrirFenetre(dialog: HTMLDialogElement): void {
    dialog.dataset.ouverture = String(performance.now());
    dialog.showModal();
  }

  /** Garde le focus dans la fenêtre (le dialogue natif laisse sinon filer vers le navigateur). */
  function pieger(conteneurFocus: HTMLElement): void {
    conteneurFocus.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusables = [...conteneurFocus.querySelectorAll<HTMLElement>('button:not([hidden]), a[href], input, [tabindex="0"]')].filter((n) => !n.closest('[hidden]'));
      const premier = focusables[0];
      const dernier = focusables[focusables.length - 1];
      if (!premier || !dernier) return;
      if (e.shiftKey && document.activeElement === premier) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus();
      }
    });
  }

  function confirmer(titre: string, texte: string, valider: string): Promise<boolean> {
    return new Promise((resoudre) => {
      const { dialog, corps } = fenetre('ui-fenetre-confirmation', titre);
      const annuler = bouton('ui-bouton', ['Annuler']);
      const ok = bouton('ui-bouton ui-bouton-danger', [valider]);
      corps.append(el('p', { class: 'ui-fenetre-texte' }, fr(texte)), el('div', { class: 'ui-fenetre-actions' }, annuler, ok));
      let reponse = false;
      annuler.addEventListener('click', () => dialog.close());
      ok.addEventListener('click', () => {
        reponse = true;
        dialog.close();
      });
      dialog.addEventListener('close', () => resoudre(reponse));
      ouvrirFenetre(dialog);
      annuler.focus();
    });
  }

  /** Fenêtre de lecture (aide, à propos) : contenu libre, une croix et un bouton « Fermer ». */
  function fenetreTexte(classe: string, titre: string, contenu: Node[]): void {
    const { dialog, corps } = fenetre(`ui-fenetre-lecture ${classe}`, titre);
    const croix = bouton('ui-bouton-icone ui-fenetre-fermer', [icone('fermer')], { 'aria-label': 'Fermer' });
    const fermer = bouton('ui-bouton ui-bouton-plein', ['Fermer']);
    croix.addEventListener('click', () => dialog.close());
    fermer.addEventListener('click', () => dialog.close());
    dialog.prepend(croix);
    corps.append(...contenu, el('div', { class: 'ui-fenetre-actions' }, fermer));
    dialog.addEventListener('close', () => boutonMenu.focus({ preventScroll: true }));
    ouvrirFenetre(dialog);
    fermer.focus({ preventScroll: true });
  }

  // ───────── Clavier global ─────────
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (racine.querySelector('dialog[open]')) return;
    if (!menu.hidden) return ouvrirMenu(false);
    if (cartel.ouverte) return fermerParLeJoueur(cartel);
    if (carnet.ouverte) return basculer(carnet, false);
    if (!ecranLarge.matches && panneauMobile) ouvrirPanneau(false);
  });

  racine.append(
    el('h1', { class: 'ui-sr' }, 'Le musée des souvenirs'),
    barre,
    miniCarte,
    annonces,
    bas,
    panneau,
    onglet,
    carnet.noeud,
    cartel.noeud,
    tuto,
    direct,
  );
  placerCarnet();

  // ───────── Interface2D ─────────
  const ui: Interface2D = {
    definirEtiquettes(etiquettes) {
      etiquettes.forEach((e) => libelles.set(e.id, e.libelle));
    },

    intro() {
      return new Promise((resoudre) => {
        const reduit = mouvementReduit();
        const date = el('p', { class: 'ui-intro-date' }, '4 décembre 2046');
        const phrase = el('p', { class: 'ui-intro-phrase', 'aria-live': 'polite' });
        const suite = el('p', { class: 'ui-intro-suite', 'aria-hidden': 'true' });
        const passer = bouton('ui-intro-passer', ['Passer l’intro']);
        const intro = el('div', { class: `ui-intro${reduit ? ' reduit' : ''}`, role: 'presentation' }, el('div', { class: 'ui-intro-flash' }), date, phrase, suite, passer);
        racine.append(intro);
        passer.focus({ preventScroll: true });
        const minuteries: number[] = [];
        const plus = (ms: number, f: () => void): void => void minuteries.push(window.setTimeout(f, ms));
        const annuler = (): void => {
          minuteries.forEach(window.clearTimeout);
          minuteries.length = 0;
        };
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
        /** Phrase suivante ; après la dernière, l'intro se termine. */
        const avancer = (): void => {
          annuler();
          etape++;
          const texte = PHRASES_INTRO[etape];
          if (texte === undefined) return finir();
          intro.classList.remove('glitch', 'flash');
          intro.classList.add('phrases');
          phrase.textContent = fr(texte);
          phrase.classList.remove('entre');
          void phrase.offsetWidth;
          phrase.classList.add('entre');
          suite.textContent = `${etape + 1} / ${PHRASES_INTRO.length} · Toucher pour continuer`;
          plus(2600 + texte.length * 45, avancer);
        };
        intro.addEventListener('pointerdown', (e) => {
          if (e.target !== passer) avancer();
        });
        passer.addEventListener('click', finir);
        intro.addEventListener('keydown', (e) => {
          if (e.key === 'Tab') return e.preventDefault();
          if (e.key === 'Escape') return finir();
          if ((e.key === 'Enter' || e.key === ' ') && e.target === passer) return;
          e.preventDefault();
          avancer();
        });
        if (reduit) {
          plus(1300, () => intro.classList.add('fondu'));
          plus(1700, () => {
            date.textContent = '3 décembre 2026';
            intro.classList.remove('fondu');
            intro.classList.add('arrivee');
          });
          plus(3200, avancer);
          return;
        }
        intro.classList.add('glitch');
        // L'année remonte le temps, de plus en plus vite puis de plus en plus lentement.
        let t = 1100;
        for (let annee = 2045; annee >= 2026; annee--) {
          const n = 2045 - annee;
          t += 30 + Math.max(0, n - 12) * 9;
          const a = annee;
          plus(t, () => {
            date.textContent = `${a > 2026 ? 4 : 3} décembre ${a}`;
          });
        }
        plus(t + 60, () => {
          intro.classList.remove('glitch');
          intro.classList.add('flash', 'arrivee');
        });
        plus(4000, avancer);
      });
    },

    afficherCartel(oeuvre, etat, mots, actions: ActionsCartel) {
      cartelId = oeuvre.id;
      const fantome = etat === 'fantome';
      const motsCartel = oeuvre.cartel.split(' ');
      const visibles = fantome ? (mots ?? motsCartel.map(() => null)) : motsCartel;
      cartel.noeud.dataset.nature = fantome ? 'fantome' : etat === 'ombre' ? 'ombre' : oeuvre.nature;

      cartel.titre.replaceChildren();
      if (fantome) {
        cartel.titre.append(el('span', { class: 'ui-masque', 'aria-hidden': 'true' }, oeuvre.titre.split(' ').map(masquer).join(' ')), el('span', { class: 'ui-sr' }, 'Titre effacé'));
      } else {
        cartel.titre.textContent = oeuvre.titre;
      }

      const texte = el('p', { class: 'ui-cartel-texte' });
      visibles.forEach((mot, i) => {
        if (i > 0) texte.append(/^[:;?!»]/.test(motsCartel[i] ?? '') ? ' ' : ' ');
        if (mot !== null) texte.append(mot);
        else texte.append(el('span', { class: 'ui-masque', 'aria-hidden': 'true' }, masquer(motsCartel[i] ?? '')), el('span', { class: 'ui-sr' }, '(mot effacé)'));
      });
      const nbMasques = visibles.filter((m) => m === null).length;

      const contenu: Node[] = [
        el(
          'div',
          { class: 'ui-cartel-entete' },
          el('span', { class: 'ui-cartel-emoji', 'aria-hidden': 'true' }, fantome ? '?' : oeuvre.emoji),
          el('p', { class: 'ui-cartel-nature' }, el('span', {}, libelleEtat(oeuvre, etat)), el('span', { class: 'ui-cartel-annee' }, String(oeuvre.annee))),
        ),
      ];
      if (fantome) {
        contenu.push(
          el(
            'p',
            { class: 'ui-cartel-evoque' },
            el('span', { class: 'ui-cartel-evoque-intro' }, fr('Ce souvenir évoque : ')),
            ...oeuvre.etiquettes.flatMap((id, i) => [...(i > 0 ? [' · '] : []), el('strong', {}, libelleEtiquette(id))]),
          ),
        );
      }
      contenu.push(texte);
      if (fantome && nbMasques > 0) {
        contenu.push(el('p', { class: 'ui-cartel-aide' }, `${nbMasques} mot${nbMasques > 1 ? 's' : ''} encore effacé${nbMasques > 1 ? 's' : ''}. Reliez deux œuvres qui partagent ces thèmes pour le retrouver ou en révéler.`));
      }
      if (!fantome && oeuvre.nature === 'souvenir' && etat === 'trouvee') {
        contenu.push(el('figure', { class: 'ui-cartel-recit' }, el('figcaption', { class: 'ui-surtitre' }, 'Votre souvenir'), el('blockquote', {}, fr(oeuvre.recit))));
      }
      if (!fantome && etat === 'trouvee') {
        contenu.push(el('ul', { class: 'ui-etiquettes', 'aria-label': 'Étiquettes' }, ...oeuvre.etiquettes.map((id) => el('li', {}, libelleEtiquette(id)))));
      }
      if (!fantome && oeuvre.nature === 'reussite') {
        const sources = el('p', { class: 'ui-sources' });
        oeuvre.sources.forEach((url, i) => {
          sources.append(el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, oeuvre.sources.length > 1 ? `Source ${i + 1}` : 'Source', icone('externe'), el('span', { class: 'ui-sr' }, ' (nouvel onglet)')));
        });
        contenu.push(sources);
      }

      const rangee = el('div', { class: 'ui-cartel-actions' });
      const agir = (f: () => void) => () => {
        cartelId = null;
        f();
        basculer(cartel, false, false);
        if (!ecranLarge.matches) basculer(carnet, false, false);
      };
      if (actions.relier) {
        const b = bouton('ui-bouton ui-bouton-indice', [retenue ? fr(`Relier avec « ${retenue.titre} »`) : 'Relier']);
        b.addEventListener('click', agir(actions.relier));
        rangee.append(b);
      }
      if (actions.retenir) {
        const b = bouton(`ui-bouton ${actions.relier ? '' : 'ui-bouton-plein'}`, [actions.relier ? 'Relier… avec une autre' : 'Relier…']);
        b.addEventListener('click', agir(actions.retenir));
        rangee.append(b);
      }
      if (rangee.childElementCount) contenu.push(rangee);

      cartel.corps.replaceChildren(...contenu);
      cartel.corps.scrollTop = 0;
      basculer(cartel, true);
    },

    fermerCartel() {
      cartelId = null;
      basculer(cartel, false);
    },

    fermerCarnet() {
      if (!ecranLarge.matches) basculer(carnet, false, false);
    },

    majCarnet(sections, idRetenue) {
      dernierCarnet = [sections, idRetenue];
      const total = sections.reduce((n, s) => n + s.trouvees.length, 0);
      nbCarnet.textContent = String(total);
      nbCarnetLarge.textContent = String(total);
      // Les étiquettes que portent les fantômes présents ressortent sur les œuvres trouvées : ce sont des pistes.
      const pistes = new Set(sections.flatMap((s) => s.fantomes.flatMap((f) => f.etiquettes)));
      const ligneEtiquettes = (o: Oeuvre, surligner: boolean): HTMLElement =>
        el(
          'span',
          { class: 'ui-carnet-etiquettes' },
          el('span', { class: 'ui-sr' }, 'Étiquettes : '),
          ...o.etiquettes.flatMap((id, i) => {
            const piste = surligner && pistes.has(id);
            return [...(i > 0 ? [' · '] : []), piste ? el('strong', { class: 'ui-carnet-piste' }, libelleEtiquette(id), el('span', { class: 'ui-sr' }, ' (piste)')) : libelleEtiquette(id)];
          }),
        );
      const ligneFantome = (o: Oeuvre): HTMLElement => {
        const b = bouton('ui-carnet-item ui-carnet-item-fantome', [
          el('span', { class: 'ui-carnet-emoji', 'aria-hidden': 'true' }, '?'),
          el(
            'span',
            { class: 'ui-carnet-texte' },
            el('span', { class: 'ui-carnet-nom' }, el('span', { class: 'ui-masque', 'aria-hidden': 'true' }, o.titre.split(' ').map(masquer).join(' ')), el('span', { class: 'ui-sr' }, 'Fantôme, titre effacé, ')),
            el('span', { class: 'ui-carnet-annee' }, String(o.annee)),
            ligneEtiquettes(o, false),
          ),
        ]);
        b.addEventListener('click', () => rappels.selection(o.id));
        return el('li', {}, b);
      };
      const ligneTrouvee = (o: Oeuvre): HTMLElement => {
        const estRetenue = o.id === idRetenue;
        const b = bouton(
          `ui-carnet-item ui-carnet-item-${o.nature}${estRetenue ? ' est-retenue' : ''}`,
          [
            el('span', { class: 'ui-carnet-emoji', 'aria-hidden': 'true' }, o.emoji),
            el('span', { class: 'ui-carnet-texte' }, el('span', { class: 'ui-carnet-nom' }, o.titre), el('span', { class: 'ui-carnet-annee' }, String(o.annee)), ligneEtiquettes(o, true)),
            ...(estRetenue ? [el('span', { class: 'ui-carnet-marque' }, 'Retenue')] : []),
          ],
          estRetenue ? { 'aria-current': 'true' } : {},
        );
        b.addEventListener('click', () => rappels.selection(o.id));
        return el('li', {}, b);
      };
      const blocs = sections.map((s) => {
        const id = `ui-carnet-salle-${s.salle.id}`;
        const ici = planCourant?.salle === s.salle.id;
        const nom = s.salle.nom;
        const titre = bouton(
          `ui-carnet-salle${ici ? ' est-courante' : ''}`,
          [
            el('span', { class: 'ui-carnet-salle-texte' }, el('span', { class: 'ui-carnet-salle-nom' }, nom), ...(s.ouvertePar ? [el('span', { class: 'ui-carnet-salle-par' }, `ouverte par ${s.ouvertePar.titre}`)] : [])),
            ici ? el('span', { class: 'ui-carnet-ici' }, 'Vous êtes ici') : el('span', { class: 'ui-carnet-aller' }, icone('aller'), el('span', { class: 'ui-sr' }, ', y aller')),
          ],
          { id },
        );
        titre.addEventListener('click', () => {
          rappels.allerSalle(s.salle.id);
          if (!ecranLarge.matches) basculer(carnet, false, false);
        });
        return el(
          'section',
          { class: 'ui-carnet-section', 'aria-labelledby': id },
          el('h3', { class: 'ui-carnet-salle-titre' }, titre),
          ...(s.fantomes.length || s.trouvees.length ? [el('ul', { class: 'ui-carnet-liste' }, ...s.fantomes.map(ligneFantome), ...s.trouvees.map(ligneTrouvee))] : [el('p', { class: 'ui-carnet-vide' }, 'Rien à voir ici pour l’instant.')]),
        );
      });
      const aide = enVisite ? null : el('p', { class: 'ui-carnet-aide' }, 'Touchez une œuvre puis « Relier… » ; le titre d’une salle vous y emmène.');
      const actif = document.activeElement;
      const focusAvant = actif instanceof HTMLElement && carnetContenu.contains(actif) ? (actif.id || actif.textContent) : null;
      carnetContenu.replaceChildren(...(aide ? [aide] : []), ...blocs);
      if (focusAvant) {
        const meme = [...carnetContenu.querySelectorAll<HTMLElement>('button')].find((n) => n.id === focusAvant || n.textContent === focusAvant);
        meme?.focus({ preventScroll: true });
      }
    },

    majRetenue(oeuvre) {
      retenue = oeuvre;
      blocRetenue.hidden = !oeuvre;
      if (!oeuvre) return;
      blocRetenue.dataset.nature = oeuvre.nature;
      retenueEmoji.textContent = oeuvre.emoji;
      retenueTitre.textContent = oeuvre.titre;
      retenueLacher.setAttribute('aria-label', `Lâcher « ${oeuvre.titre} »`);
    },

    annoncer(annonce: Annonce) {
      switch (annonce.genre) {
        case 'retrouve':
          nouveauLien();
          majCartes();
          montrerMoment(annonce.oeuvre, annonce.salle);
          break;
        case 'indice': {
          nouveauLien();
          annonce.etiquettes.forEach((e) => libelles.set(e.id, e.libelle));
          const mots = annonce.etiquettes.map((e) => `« ${e.libelle} »`).join(', ');
          const ou = `un fantôme grésille ${dansLaSalle(annonce.salle)}.`;
          const texte = annonce.proche
            ? `Vous brûlez : l’une de ces deux œuvres appartient au fantôme qui grésille ${dansLaSalle(annonce.salle)}.`
            : mots
              ? `Ces œuvres évoquent ${mots}… ${ou}`
              : `Ces œuvres ne se répondent pas… mais ${ou}`;
          toast(annonce.proche ? 'indice ui-toast-brule' : 'indice', 'Indice', [texte], null, true);
          clignote = annonce.fantome.id;
          majCartes();
          dire(texte);
          break;
        }
        case 'decouverte': {
          toast('decouverte', 'Réussite découverte', [el('span', { class: 'ui-toast-emoji' }, annonce.oeuvre.emoji), ' ', el('strong', {}, annonce.oeuvre.titre), ' rejoint votre carnet.'], 4000);
          dire(`${annonce.oeuvre.titre} rejoint votre carnet.`);
          break;
        }
        case 'info':
          toast(annonce.persistante ? 'info' : 'note', annonce.persistante ? 'Aide' : 'Info', [annonce.texte], annonce.persistante ? null : 6000);
          dire(annonce.texte);
          break;
      }
    },

    majPlan(plan, salleCourante, etats) {
      const changement = planCourant?.salle !== salleCourante;
      planCourant = { plan, salle: salleCourante, etats };
      majCartes();
      if (changement && dernierCarnet) ui.majCarnet(...dernierCarnet);
    },

    majPosition(position) {
      carteMini.position(position);
      carteGrande.position(position);
    },

    majProgression(retrouves, total, peutInaugurer) {
      compte.replaceChildren(el('strong', {}, String(retrouves)), ` / ${total}`);
      progression.setAttribute('aria-label', `Souvenirs retrouvés : ${retrouves} sur ${total}`);
      jauge.style.transform = `scaleX(${total > 0 ? Math.min(1, retrouves / total) : 0})`;
      const apparait = peutInaugurer && !enVisite && boutonInaugurer.hidden;
      boutonInaugurer.hidden = !peutInaugurer || enVisite;
      if (apparait) dire('Vous pouvez inaugurer votre musée.');
    },

    majTemps(secondes) {
      const texte = duree(secondes);
      if (temps.textContent !== texte) temps.textContent = texte;
    },

    tutoriel(etape: EtapeTutoriel | null) {
      if (!etape) {
        tuto.hidden = true;
        tutoCle = '';
        return;
      }
      tuto.hidden = false;
      const cle = `${etape.texte}|${etape.finale}`;
      if (cle !== tutoCle) {
        tutoCle = cle;
        tutoTexte.textContent = fr(etape.texte);
        tutoActions.hidden = !etape.finale;
        tutoPlace = '';
        dire(etape.texte);
        if (etape.finale) tutoCompris.focus({ preventScroll: true });
      }
      const cible = etape.cible;
      tuto.dataset.cible = cible ? 'oui' : 'non';
      if (!cible) {
        tutoBulle.style.transform = '';
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const bw = tutoBulle.offsetWidth;
      const bh = tutoBulle.offsetHeight;
      const dessous = cible.y < vh * 0.45;
      const gauche = Math.round(Math.min(Math.max(cible.x - bw / 2, 12), Math.max(12, vw - 12 - bw)));
      const haut = Math.round(dessous ? cible.y + 46 : cible.y - 46 - bh);
      const fleche = Math.round(Math.min(Math.max(cible.x - gauche, 20), bw - 20));
      const place = `${Math.round(cible.x)},${Math.round(cible.y)},${gauche},${haut},${fleche}`;
      if (place === tutoPlace) return;
      tutoPlace = place;
      tutoAnneau.style.transform = `translate3d(${Math.round(cible.x)}px, ${Math.round(cible.y)}px, 0)`;
      tutoBulle.style.transform = `translate3d(${gauche}px, ${haut}px, 0)`;
      tutoBulle.style.setProperty('--fleche', `${fleche}px`);
      tutoBulle.dataset.cote = dessous ? 'dessous' : 'dessus';
    },

    definirTutoriel(actif) {
      tutorielActif = actif;
      itemTutoriel.setAttribute('aria-checked', String(actif));
    },

    definirSon(actif) {
      sonActif = actif;
      boutonSon.setAttribute('aria-pressed', String(actif));
      boutonSon.dataset.actif = actif ? 'oui' : 'non';
    },

    demanderNom() {
      return new Promise((resoudre) => {
        const { dialog, corps } = fenetre('ui-fenetre-nom', 'Inaugurer votre musée');
        const champ = el('input', { class: 'ui-champ', id: 'ui-nom', type: 'text', maxlength: LONGUEUR_NOM, autocomplete: 'off', required: true, 'aria-describedby': 'ui-nom-compte' });
        const compteur = el('span', { class: 'ui-champ-compte', id: 'ui-nom-compte' }, `0 / ${LONGUEUR_NOM}`);
        const annuler = bouton('ui-bouton', ['Annuler']);
        const valider = el('button', { type: 'submit', class: 'ui-bouton ui-bouton-or', disabled: true }, 'Inaugurer');
        const formulaire = el(
          'form',
          { class: 'ui-formulaire', method: 'dialog' },
          el('p', { class: 'ui-fenetre-texte' }, fr('Donnez un nom à votre musée : il sera gravé sur la plaque d’entrée.')),
          el('label', { class: 'ui-champ-etiquette', for: 'ui-nom' }, 'Nom du musée'),
          champ,
          compteur,
          el('div', { class: 'ui-fenetre-actions' }, annuler, valider),
        );
        corps.append(formulaire);
        champ.addEventListener('input', () => {
          compteur.textContent = `${[...champ.value].length} / ${LONGUEUR_NOM}`;
          valider.disabled = champ.value.trim() === '';
        });
        let nom: string | null = null;
        formulaire.addEventListener('submit', (e) => {
          e.preventDefault();
          const v = champ.value.trim().slice(0, LONGUEUR_NOM);
          if (!v) return;
          nom = v;
          dialog.close();
        });
        annuler.addEventListener('click', () => dialog.close());
        dialog.addEventListener('close', () => resoudre(nom));
        ouvrirFenetre(dialog);
        champ.focus();
      });
    },

    afficherInvitation(url, plaque) {
      const { dialog, corps } = fenetre('ui-fenetre-invitation', 'Votre musée est inauguré');
      const champ = el('input', { class: 'ui-champ ui-champ-url', id: 'ui-url', type: 'text', readonly: true, value: url });
      const etat = el('p', { class: 'ui-copie-etat', role: 'status' });
      const copier = bouton('ui-bouton ui-bouton-plein', [icone('copier'), 'Copier']);
      const actions = el('div', { class: 'ui-fenetre-actions' }, copier);
      copier.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url);
          etat.textContent = 'Adresse copiée.';
        } catch {
          champ.focus();
          champ.select();
          let ok = false;
          try {
            ok = document.execCommand('copy');
          } catch {
            ok = false;
          }
          etat.textContent = ok ? 'Adresse copiée.' : fr('Adresse sélectionnée : copiez-la avec votre clavier ou un appui long.');
        }
      });
      if (typeof navigator.share === 'function') {
        const partager = bouton('ui-bouton', [icone('partager'), 'Partager']);
        partager.addEventListener('click', () => {
          navigator.share({ title: 'Le musée des souvenirs', text: plaque, url }).catch(() => {});
        });
        actions.append(partager);
      }
      const continuer = bouton('ui-bouton ui-bouton-lien', ['Continuer la visite']);
      continuer.addEventListener('click', () => dialog.close());
      champ.addEventListener('focus', () => champ.select());
      corps.append(
        el('figure', { class: 'ui-plaque' }, el('blockquote', { class: 'ui-plaque-texte' }, plaque)),
        el('label', { class: 'ui-champ-etiquette', for: 'ui-url' }, 'Invitation à partager'),
        champ,
        actions,
        etat,
        el('div', { class: 'ui-fenetre-pied' }, continuer),
      );
      ouvrirFenetre(dialog);
      copier.focus();
    },

    modeVisite(nomMusee) {
      enVisite = true;
      progression.hidden = true;
      bandeau.hidden = false;
      bandeau.replaceChildren(el('span', { class: 'ui-surtitre' }, 'Vous visitez'), el('span', { class: 'ui-bandeau-nom' }, fr(`« ${nomMusee} »`)));
      boutonInaugurer.hidden = true;
      boutonCreer.hidden = false;
      itemRecommencer.hidden = true;
      itemTutoriel.hidden = true;
      racine.classList.add('en-visite');
      dire(`Vous visitez « ${nomMusee} ».`);
    },

    surSelectionCarnet: (r) => void (rappels.selection = r),
    surLacher: (r) => void (rappels.lacher = r),
    surAllerSalle: (r) => void (rappels.allerSalle = r),
    surInaugurer: (r) => void (rappels.inaugurer = r),
    surCreerMonMusee: (r) => void (rappels.creer = r),
    surRecommencer: (r) => void (rappels.recommencer = r),
    surFermetureCartel: (r) => void (rappels.fermetureCartel = r),
    surFinTutoriel: (r) => void (rappels.finTutoriel = r),
    surTutoriel: (r) => void (rappels.tutoriel = r),
    surSon: (r) => void (rappels.son = r),
  };

  ui.majProgression(0, 0, false);
  ui.majCarnet([], null);
  ui.definirSon(true);
  return ui;
};
