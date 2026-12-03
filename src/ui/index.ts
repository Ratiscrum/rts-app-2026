/**
 * Interface 2D posée sur la scène 3D. La racine laisse passer les touchers ; seuls les contrôles,
 * les feuilles, le plan et les fenêtres les reçoivent.
 */
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import './ui.css';
import { SOUVENIRS_POUR_INAUGURER } from '../contracts';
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

/** « énergie » → « d’énergie » ; « soleil » → « de soleil ». */
function de(mot: string): string {
  return /^[aeiouyhâàéèêîïôûœ]/i.test(mot) ? `d’${mot}` : `de ${mot}`;
}

/** « Le smartphone tactile » → « le smartphone tactile ». */
function minusculeInitiale(titre: string): string {
  return /^(Le|La|Les|L’|Un|Une|Des)\b/.test(titre) || titre.startsWith('L’') ? titre.charAt(0).toLowerCase() + titre.slice(1) : titre;
}

/** Texte d'une piste : jamais le nom de l'œuvre cherchée, seulement son thème, sa salle, ou les deux. */
function textePiste(piste: { salle: Salle; etiquette: { libelle: string }; precision: 1 | 2 | 3; eteinte: boolean; garder: Oeuvre | null }): string {
  const theme = `qui parle ${de(piste.etiquette.libelle)}`;
  const phrase =
    piste.precision === 1
      ? `Il vous manque une œuvre ${theme}.`
      : piste.precision === 2
        ? `Cherchez ${dansLaSalle(piste.salle)}.`
        : `Une œuvre ${piste.eteinte ? 'encore éteinte ' : ''}${dansLaSalle(piste.salle).replace(/^dans /, 'de ').replace(/^de le /, 'du ')}, ${theme}.`;
  if (!piste.garder) return phrase;
  return `Gardez ${minusculeInitiale(piste.garder.titre)} : ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`;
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
    allerOeuvre: (_id: Id) => {},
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

  // ───────── En haut à gauche : progression, temps, inauguration ─────────
  const compte = el('span', { class: 'ui-compte' });
  const jauge = el('span', { class: 'ui-jauge-remplie' });
  const blocJauge = el('span', { class: 'ui-jauge', 'aria-hidden': 'true' }, jauge);
  const temps = el('span', { class: 'ui-temps' });
  const progression = el('div', { class: 'ui-progression', role: 'group' }, compte, blocJauge, temps);
  const bandeau = el('div', { class: 'ui-bandeau', hidden: true });
  const boutonInaugurer = bouton('ui-bouton ui-bouton-or', ['Inaugurer'], { hidden: true });
  const boutonCreer = bouton('ui-bouton ui-bouton-or', ['Créer mon propre musée'], { hidden: true });
  boutonInaugurer.addEventListener('click', () => rappels.inaugurer());
  boutonCreer.addEventListener('click', () => rappels.creer());
  const barre = el('header', { class: 'ui-barre' }, progression, bandeau, boutonInaugurer, boutonCreer);

  // ───────── En bas à droite : options ─────────
  const boutonSon = bouton('ui-bouton-icone ui-bouton-son', [icone('son'), icone('muet')], { 'aria-label': 'Son', 'aria-pressed': 'true', 'data-infobulle': 'Son' });
  const boutonEcran = bouton('ui-bouton-icone ui-bouton-ecran', [icone('plein'), icone('sortir')], { 'aria-label': 'Plein écran', 'aria-pressed': 'false', 'data-infobulle': 'Plein écran' });
  const boutonMenu = bouton('ui-bouton-icone', [icone('menu')], { 'aria-label': 'Menu', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'ui-menu', 'data-infobulle': 'Menu' });
  const itemAide = bouton('ui-menu-item', [icone('aide'), 'Comment jouer'], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const itemTutoriel = bouton('ui-menu-item ui-menu-interrupteur', [el('span', { class: 'ui-interrupteur', 'aria-hidden': 'true' }), 'Afficher le tutoriel'], { role: 'menuitemcheckbox', 'aria-checked': 'true' });
  const itemAPropos = bouton('ui-menu-item', [icone('apropos'), 'À propos'], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const itemRecommencer = bouton('ui-menu-item', [icone('recommencer'), 'Recommencer une partie'], { role: 'menuitem' });
  const menu = el('div', { class: 'ui-menu', id: 'ui-menu', role: 'menu', 'aria-label': 'Menu', hidden: true }, itemAide, itemTutoriel, itemAPropos, itemRecommencer);
  if (!document.fullscreenEnabled) boutonEcran.hidden = true;
  const options = el('div', { class: 'ui-options', role: 'group', 'aria-label': 'Options' }, boutonSon, boutonEcran, el('div', { class: 'ui-menu-ancre' }, boutonMenu, menu));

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
    boutonEcran.dataset.infobulle = plein ? 'Quitter le plein écran' : 'Plein écran';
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
        el('li', {}, fr('Les étiquettes d’un fantôme disent quelles œuvres chercher. Une paire sans lien donne un indice : une piste vers l’œuvre qui vous manque.')),
        el('li', {}, fr(`Dès ${SOUVENIRS_POUR_INAUGURER} souvenirs retrouvés, inaugurez votre musée et partagez l’invitation.`)),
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

  // ───────── En bas au centre : l'œuvre retenue ─────────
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

  // ───────── Feuilles : carnet (grand panneau à droite) et cartel ─────────
  interface Feuille {
    noeud: HTMLElement;
    corps: HTMLElement;
    titre: HTMLHeadingElement;
    surtitre: HTMLElement;
    fermer: HTMLButtonElement;
    ouverte: boolean;
    retour: HTMLElement | null;
  }

  function creerFeuille(id: string, classe: string, etiquette: string): Feuille {
    const titre = el('h2', { class: 'ui-feuille-titre', id: `${id}-titre`, tabindex: '-1' });
    const surtitre = el('p', { class: 'ui-feuille-surtitre', hidden: true });
    const fermer = bouton('ui-bouton-icone ui-feuille-fermer', [icone('fermer')], { 'aria-label': `Fermer ${etiquette}` });
    const corps = el('div', { class: 'ui-feuille-corps' });
    const noeud = el(
      'section',
      { class: `ui-feuille ${classe}`, id, role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': `${id}-titre`, 'data-ouverte': 'non' },
      el('div', { class: 'ui-feuille-tete' }, el('div', { class: 'ui-feuille-titres' }, surtitre, titre), fermer),
      corps,
    );
    const f: Feuille = { noeud, corps, titre, surtitre, fermer, ouverte: false, retour: null };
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
    if (f === cartel && finSouvenir) return finSouvenir();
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
  const carnetContenu = el('div', { class: 'ui-carnet-contenu' });
  carnet.corps.append(carnetContenu);
  /** Souvenir retrouvé affiché dans le cartel : « Continuer » (ou Échap) appelle cette fonction. */
  let finSouvenir: (() => void) | null = null;

  // ───────── En haut à droite : mini-carte, plan et bouton carnet ─────────
  const carteMini = creerCarte('mini');
  const carteGrande = creerCarte(
    'grand',
    (salle) => {
      rappels.allerSalle(salle);
      if (!ecranLarge.matches) ouvrirPanneau(false, false);
    },
    (id) => {
      rappels.allerOeuvre(id);
      if (!ecranLarge.matches) ouvrirPanneau(false, false);
    },
  );
  const miniCarte = bouton('ui-minicarte', [carteMini.svg, el('span', { class: 'ui-minicarte-etiquette', 'aria-hidden': 'true' }, 'Plan')], {
    'aria-label': 'Agrandir le plan',
    'aria-expanded': 'false',
    'aria-controls': 'ui-panneau',
    'data-infobulle': 'Plan',
  });
  const nbCarnet = el('span', { class: 'ui-pastille' }, '0');
  const boutonCarnet = bouton('ui-bouton ui-bouton-carnet', [icone('carnet'), el('span', {}, 'Carnet'), nbCarnet], { 'aria-expanded': 'false', 'aria-controls': 'ui-carnet' });
  const droite = el('div', { class: 'ui-droite' }, miniCarte, boutonCarnet);

  const panneauTitre = el('h2', { class: 'ui-panneau-titre', id: 'ui-panneau-titre', tabindex: '-1' }, 'Plan');
  const boutonReplier = bouton('ui-bouton-icone ui-panneau-replier', [icone('fermer')], { 'aria-label': 'Fermer le plan' });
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
    el(
      'div',
      { class: 'ui-panneau-plan' },
      el('div', { class: 'ui-panneau-tete' }, panneauTitre, boutonReplier),
      el('p', { class: 'ui-panneau-aide' }, 'Touchez une salle pour y aller, ou une œuvre pour la voir.'),
      el('div', { class: 'ui-panneau-carte' }, carteGrande.svg),
      legende,
    ),
  );

  let panneauOuvert = false;

  function ouvrirPanneau(ouvrir: boolean, focus = true): void {
    if (panneauOuvert === ouvrir) return;
    panneauOuvert = ouvrir;
    panneau.dataset.ouvert = ouvrir ? 'oui' : 'non';
    miniCarte.setAttribute('aria-expanded', String(ouvrir));
    if (ouvrir) {
      basculer(carnet, false, false);
      if (focus) panneauTitre.focus({ preventScroll: true });
    } else if (panneau.contains(document.activeElement)) {
      miniCarte.focus({ preventScroll: true });
    }
  }

  miniCarte.addEventListener('click', () => ouvrirPanneau(!panneauOuvert));
  boutonReplier.addEventListener('click', () => ouvrirPanneau(false));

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

  function majCartes(): void {
    if (!planCourant) return;
    carteMini.maj(planCourant.plan, planCourant.salle, planCourant.etats, clignote);
    carteGrande.maj(planCourant.plan, planCourant.salle, planCourant.etats, clignote);
  }

  // ───────── Annonces ─────────
  const annonces = el('div', { class: 'ui-annonces' });

  interface OptionsToast {
    duree: number | null;
    refermable?: boolean;
    /** Toucher l'annonce déclenche cette action (aller dans une salle). */
    action?: { libelle: string; f: () => void };
  }

  function toast(genre: string, surtitre: string, texte: (Node | string)[], o: OptionsToast): HTMLElement {
    for (const ancien of annonces.querySelectorAll('.ui-toast-info')) retirerToast(ancien as HTMLElement);
    const contenuToast = [el('span', { class: 'ui-surtitre' }, surtitre), el('span', { class: 'ui-toast-texte' }, ...texte.map((x) => (typeof x === 'string' ? fr(x) : x)))];
    const corps = o.action ? bouton('ui-toast-corps ui-toast-action', [...contenuToast, el('span', { class: 'ui-sr' }, `. ${o.action.libelle}`)]) : el('div', { class: 'ui-toast-corps' }, ...contenuToast);
    const t = el('div', { class: `ui-toast ui-toast-${genre}` }, corps);
    if (o.action) {
      const f = o.action.f;
      corps.addEventListener('click', () => f());
    }
    if (o.refermable) {
      const fermer = bouton('ui-bouton-icone ui-toast-fermer', [icone('fermer')], { 'aria-label': `Fermer : ${surtitre.toLowerCase()}` });
      fermer.addEventListener('click', () => retirerToast(t));
      t.append(fermer);
    }
    annonces.prepend(t);
    [...annonces.children].slice(3).forEach((n) => retirerToast(n as HTMLElement));
    if (o.duree !== null) window.setTimeout(() => retirerToast(t), o.duree);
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

  // ───────── Tutoriel : bulle fixe en bas, anneau sur la cible ─────────
  const tutoTexte = el('p', { class: 'ui-tuto-texte' });
  const tutoCompris = bouton('ui-bouton ui-bouton-plein', ['Compris']);
  const tutoJamais = bouton('ui-bouton ui-bouton-lien', ['Ne plus afficher le tutoriel']);
  const tutoActions = el('div', { class: 'ui-tuto-actions', hidden: true }, tutoCompris, tutoJamais);
  const tutoBulle = el('div', { class: 'ui-tuto-bulle' }, el('span', { class: 'ui-surtitre' }, 'Premier lien'), tutoTexte, tutoActions);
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
    if (panneauOuvert) ouvrirPanneau(false);
  });

  /** Toucher ou cliquer ailleurs referme ce qui est ouvert : menu, plan, carnet, cartel. */
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (racine.querySelector('dialog[open]') || !(e.target instanceof Node)) return;
      const cible = e.target;
      const dans = (...noeuds: Node[]): boolean => noeuds.some((n) => n.contains(cible));
      if (!menu.hidden && !dans(menu, boutonMenu)) ouvrirMenu(false);
      if (panneauOuvert && !dans(panneau, miniCarte)) ouvrirPanneau(false, false);
      if (carnet.ouverte && !dans(carnet.noeud, boutonCarnet, cartel.noeud, tuto)) basculer(carnet, false, false);
      if (cartel.ouverte && !finSouvenir && !dans(cartel.noeud, carnet.noeud, blocRetenue, tuto)) fermerParLeJoueur(cartel);
    },
    true,
  );

  racine.append(
    el('h1', { class: 'ui-sr' }, 'Le musée des souvenirs'),
    barre,
    droite,
    annonces,
    blocRetenue,
    options,
    panneau,
    carnet.noeud,
    cartel.noeud,
    tuto,
    direct,
  );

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
      finSouvenir?.();
      cartelId = oeuvre.id;
      cartel.surtitre.hidden = true;
      cartel.fermer.hidden = false;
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
          { class: `ui-carnet-section${ici ? ' est-courante' : ''}`, 'aria-labelledby': id },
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
        case 'salle': {
          const texte = `${annonce.salle.nom} · ouverte par ${annonce.ouvertePar.titre}`;
          const salle = annonce.salle.id;
          toast('salle', 'Une salle est née', [el('strong', {}, annonce.salle.nom), ` · ouverte par ${annonce.ouvertePar.titre}`], {
            duree: 7000,
            refermable: true,
            action: { libelle: 'Y aller', f: () => rappels.allerSalle(salle) },
          });
          dire(`Une salle est née : ${texte}.`);
          break;
        }
        case 'indice': {
          nouveauLien();
          const texte = textePiste(annonce.piste);
          const salle = annonce.piste.salle.id;
          toast('indice', 'Indice', [texte], { duree: null, refermable: true, action: { libelle: `Aller : ${annonce.piste.salle.nom}`, f: () => rappels.allerSalle(salle) } });
          clignote = annonce.fantome.id;
          majCartes();
          dire(texte);
          break;
        }
        case 'decouverte': {
          toast('decouverte', 'Réussite découverte', [el('span', { class: 'ui-toast-emoji' }, annonce.oeuvre.emoji), ' ', el('strong', {}, annonce.oeuvre.titre), ' rejoint votre carnet.'], { duree: 4000 });
          dire(`${annonce.oeuvre.titre} rejoint votre carnet.`);
          break;
        }
        case 'info':
          toast(annonce.persistante ? 'info' : 'note', annonce.persistante ? 'Aide' : 'Info', [annonce.texte], { duree: annonce.persistante ? null : 6000 });
          dire(annonce.texte);
          break;
      }
    },

    afficherSouvenirRetrouve(souvenir) {
      return new Promise((resoudre) => {
        finSouvenir?.();
        nouveauLien();
        majCartes();
        cartelId = null;
        cartel.noeud.dataset.nature = 'retrouve';
        cartel.surtitre.textContent = 'Souvenir retrouvé';
        cartel.surtitre.hidden = false;
        cartel.fermer.hidden = true;
        cartel.titre.textContent = souvenir.titre;
        const continuer = bouton('ui-bouton ui-bouton-plein ui-souvenir-continuer', ['Continuer']);
        cartel.corps.replaceChildren(
          el(
            'div',
            { class: 'ui-cartel-entete' },
            el('span', { class: 'ui-cartel-emoji', 'aria-hidden': 'true' }, souvenir.emoji),
            el('p', { class: 'ui-cartel-nature' }, el('span', {}, 'Souvenir'), el('span', { class: 'ui-cartel-annee' }, String(souvenir.annee))),
          ),
          ...(souvenir.nature === 'souvenir' ? [el('blockquote', { class: 'ui-souvenir-recit' }, fr(souvenir.recit))] : []),
          el('div', { class: 'ui-cartel-actions' }, continuer),
        );
        cartel.corps.scrollTop = 0;
        cartel.noeud.classList.remove('joue');
        void cartel.noeud.offsetWidth;
        cartel.noeud.classList.add('joue');
        const fin = (): void => {
          if (finSouvenir !== fin) return;
          finSouvenir = null;
          cartel.noeud.classList.remove('joue');
          cartel.fermer.hidden = false;
          basculer(cartel, false);
          resoudre();
        };
        finSouvenir = fin;
        continuer.addEventListener('click', fin);
        if (!ecranLarge.matches) basculer(carnet, false, false);
        basculer(cartel, true, false);
        continuer.focus({ preventScroll: true });
        dire(`Souvenir retrouvé : ${souvenir.titre}, ${souvenir.annee}.`);
      });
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

    majProgression(retrouves, peutInaugurer, inaugure) {
      const s = retrouves > 1 ? 's' : '';
      if (inaugure) {
        compte.replaceChildren(el('strong', {}, String(retrouves)), ` souvenir${s} retrouvé${s}`);
        progression.setAttribute('aria-label', `${retrouves} souvenir${s} retrouvé${s}`);
        blocJauge.hidden = true;
      } else {
        compte.replaceChildren(el('strong', {}, `${Math.min(retrouves, SOUVENIRS_POUR_INAUGURER)} / ${SOUVENIRS_POUR_INAUGURER}`), ' souvenirs pour inaugurer');
        progression.setAttribute('aria-label', `${retrouves} souvenir${s} retrouvé${s} sur ${SOUVENIRS_POUR_INAUGURER} pour inaugurer`);
        blocJauge.hidden = false;
        jauge.style.transform = `scaleX(${Math.min(1, retrouves / SOUVENIRS_POUR_INAUGURER)})`;
      }
      const visible = peutInaugurer && !inaugure && !enVisite;
      const apparait = visible && boutonInaugurer.hidden;
      boutonInaugurer.hidden = !visible;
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
        dire(etape.texte);
        if (etape.finale) tutoCompris.focus({ preventScroll: true });
      }
      const cible = etape.cible;
      tuto.dataset.cible = cible ? 'oui' : 'non';
      if (!cible) return;
      const place = `${Math.round(cible.x)},${Math.round(cible.y)}`;
      if (place === tutoPlace) return;
      tutoPlace = place;
      tutoAnneau.style.transform = `translate3d(${Math.round(cible.x)}px, ${Math.round(cible.y)}px, 0)`;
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
    surAllerOeuvre: (r) => void (rappels.allerOeuvre = r),
  };

  ui.majProgression(0, false, false);
  ui.majCarnet([], null);
  ui.definirSon(true);
  return ui;
};
