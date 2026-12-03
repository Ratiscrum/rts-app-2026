/**
 * Interface 2D posée sur la scène 3D. La racine laisse passer les touchers ; seuls les contrôles,
 * les feuilles et les fenêtres les reçoivent.
 */
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import './ui.css';
import type { ActionsCartel, Annonce, CreerInterface, EtatVisuel, Id, Interface2D, Oeuvre, Plan, Salle } from '../contracts';
import { PALETTE } from '../palette';
import { el, icone, masquer, mouvementReduit } from './dom';
import { dessinerPlan } from './plan';

const LONGUEUR_NOM = 40;

/** Espaces insécables de la typographie française : avant « : ; ? ! » et à l'intérieur des guillemets. */
function fr(texte: string): string {
  return texte.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}

/** « Salle du traducteur universel » → « la salle du traducteur universel ». */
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

export const creerInterface: CreerInterface = (conteneur) => {
  // ───────── État et rappels ─────────
  let retenue: Oeuvre | null = null;
  let enVisite = false;
  let planCourant: { plan: Readonly<Plan>; salle: string; fantomes: Id[] } | null = null;
  /** Libellés accentués des étiquettes, donnés par `definirEtiquettes` ou appris des annonces d'indice. */
  const libelles = new Map<string, string>();
  const rappels = {
    selection: (_id: Id) => {},
    lacher: () => {},
    allerSalle: (_salle: string) => {},
    inaugurer: () => {},
    creer: () => {},
    recommencer: () => {},
  };

  const racine = el('div', { class: 'ui', lang: 'fr' });
  for (const [cle, valeur] of Object.entries(PALETTE)) racine.style.setProperty(`--${cle}`, valeur);
  if (mouvementReduit()) racine.classList.add('mouvement-reduit');
  conteneur.append(racine);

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

  // ───────── Barre haute ─────────
  const compte = el('span', { class: 'ui-compte' });
  const jauge = el('span', { class: 'ui-jauge-remplie' });
  const progression = el(
    'div',
    { class: 'ui-progression', role: 'group' },
    el('span', { class: 'ui-surtitre' }, 'Souvenirs'),
    compte,
    el('span', { class: 'ui-jauge', 'aria-hidden': 'true' }, jauge),
  );
  const bandeau = el('div', { class: 'ui-bandeau', hidden: true });
  const boutonPlan = bouton('ui-bouton-icone', [icone('plan')], { 'aria-label': 'Plan du musée', 'aria-haspopup': 'dialog' });
  const boutonMenu = bouton('ui-bouton-icone', [icone('menu')], { 'aria-label': 'Menu', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'ui-menu' });
  const itemRecommencer = bouton('ui-menu-item', [icone('recommencer'), 'Recommencer une partie'], { role: 'menuitem' });
  const itemAide = bouton('ui-menu-item', [icone('aide'), 'Comment jouer'], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const itemAPropos = bouton('ui-menu-item', [icone('apropos'), 'À propos'], { role: 'menuitem', 'aria-haspopup': 'dialog' });
  const menu = el('div', { class: 'ui-menu', id: 'ui-menu', role: 'menu', 'aria-label': 'Menu', hidden: true }, itemAide, itemAPropos, itemRecommencer);
  const barre = el(
    'header',
    { class: 'ui-barre' },
    progression,
    bandeau,
    el('div', { class: 'ui-barre-actions' }, boutonPlan, el('div', { class: 'ui-menu-ancre' }, boutonMenu, menu)),
  );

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
  itemAide.addEventListener('click', () => {
    ouvrirMenu(false);
    fenetreTexte('ui-fenetre-aide', 'Comment jouer', [
      el(
        'ol',
        { class: 'ui-aide-liste' },
        el('li', {}, fr('Touchez une œuvre pour la retenir, puis une autre pour les relier. Le carnet permet les mêmes gestes sans viser.')),
        el('li', {}, fr('Une bonne paire fait retrouver un fantôme : le souvenir se matérialise et une salle naît.')),
        el('li', {}, fr('Les étiquettes d’un fantôme disent quelles œuvres chercher. Une paire sans lien donne un indice : un fantôme grésille, un mot de son cartel se révèle, et « Vous brûlez » signale que l’une des deux œuvres est la bonne.')),
        el('li', {}, fr('Dès 5 souvenirs retrouvés, inaugurez votre musée et partagez l’invitation.')),
      ),
      el('p', { class: 'ui-fenetre-texte' }, fr('Glissez pour regarder autour de vous, touchez le sol ou une porte pour avancer. Au clavier : les flèches.')),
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
  const retenueCorps = bouton('ui-retenue-corps', [retenueEmoji, el('span', { class: 'ui-retenue-texte' }, el('span', { class: 'ui-surtitre' }, 'Œuvre retenue'), retenueTitre, el('span', { class: 'ui-sr' }, '. Ouvrir son cartel'))]);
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

  // ───────── Feuilles (carnet, cartel) ─────────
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
    fermer.addEventListener('click', () => basculer(f, false));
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

  const carnet = creerFeuille('ui-carnet', 'ui-feuille-carnet', 'le carnet');
  carnet.titre.textContent = 'Carnet';
  boutonCarnet.addEventListener('click', () => basculer(carnet, !carnet.ouverte));

  const cartel = creerFeuille('ui-cartel', 'ui-feuille-cartel', 'le cartel');

  // ───────── Annonces ─────────
  const annonces = el('div', { class: 'ui-annonces', 'aria-hidden': 'true' });
  const moment = el('div', { class: 'ui-moment', 'aria-hidden': 'true', hidden: true });
  let minuterieMoment = 0;

  function toast(genre: string, surtitre: string, texte: (Node | string)[], duree: number | null): void {
    for (const ancien of annonces.querySelectorAll('.ui-toast-info')) retirerToast(ancien as HTMLElement);
    const t = el('div', { class: `ui-toast ui-toast-${genre}` }, el('span', { class: 'ui-surtitre' }, surtitre));
    const p = el('p', { class: 'ui-toast-texte' });
    p.append(...texte.map((t) => (typeof t === 'string' ? fr(t) : t)));
    t.append(p);
    annonces.prepend(t);
    const enTrop = [...annonces.children].slice(3);
    enTrop.forEach((n) => retirerToast(n as HTMLElement));
    if (duree !== null) window.setTimeout(() => retirerToast(t), duree);
  }

  function retirerToast(t: HTMLElement): void {
    if (t.dataset.sortie) return;
    t.dataset.sortie = 'oui';
    window.setTimeout(() => t.remove(), mouvementReduit() ? 0 : 220);
  }

  function montrerMoment(oeuvre: Oeuvre, salle: Salle): void {
    moment.replaceChildren(
      el('div', { class: 'ui-moment-voile' }),
      el(
        'div',
        { class: 'ui-moment-contenu' },
        el('p', { class: 'ui-moment-surtitre' }, 'Souvenir retrouvé'),
        el('div', { class: 'ui-moment-emoji' }, oeuvre.emoji),
        el('span', { class: 'ui-moment-filet' }),
        el('h2', { class: 'ui-moment-titre' }, oeuvre.titre),
        el('p', { class: 'ui-moment-annee' }, String(oeuvre.annee)),
        el('p', { class: 'ui-moment-salle' }, fr('Une salle est née : '), el('em', {}, salle.nom)),
      ),
    );
    moment.hidden = false;
    moment.classList.remove('joue');
    void moment.offsetWidth;
    moment.classList.add('joue');
    window.clearTimeout(minuterieMoment);
    minuterieMoment = window.setTimeout(cacherMoment, 5200);
  }

  function cacherMoment(): void {
    moment.hidden = true;
    moment.classList.remove('joue');
  }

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

  // ───────── Plan ─────────
  let dialogPlan: HTMLDialogElement | null = null;

  function remplirPlan(corps: HTMLElement): void {
    corps.replaceChildren();
    if (!planCourant) {
      corps.append(el('p', { class: 'ui-fenetre-texte' }, 'Le plan n’est pas encore prêt.'));
      return;
    }
    const { plan, salle: courante, fantomes } = planCourant;
    const ensembleFantomes = new Set(fantomes);
    const gresillent = new Set(plan.salles.filter((s) => s.socles.some((so) => so.role === 'fantome' && ensembleFantomes.has(so.oeuvre))).map((s) => s.id));
    const numeros = new Map(plan.salles.map((s, i) => [s.id, i + 1]));
    const aller = (id: string): void => {
      dialogPlan?.close();
      rappels.allerSalle(id);
    };
    const carte = dessinerPlan(plan, courante, gresillent, (id) => numeros.get(id) ?? 0, aller);
    const liste = el('ol', { class: 'ui-plan-liste' });
    for (const s of plan.salles) {
      const etats: string[] = [];
      if (s.id === courante) etats.push('vous êtes ici');
      if (gresillent.has(s.id)) etats.push('un fantôme grésille');
      const b = bouton(
        `ui-plan-item${s.id === courante ? ' est-courante' : ''}${gresillent.has(s.id) ? ' a-fantome' : ''}`,
        [
          el('span', { class: 'ui-plan-item-numero', 'aria-hidden': 'true' }, String(numeros.get(s.id))),
          el('span', { class: 'ui-plan-item-nom' }, s.nom),
          ...(etats.length ? [el('span', { class: 'ui-plan-item-etat' }, etats.join(' · '))] : []),
        ],
        s.id === courante ? { 'aria-current': 'location' } : {},
      );
      b.addEventListener('click', () => aller(s.id));
      liste.append(el('li', {}, b));
    }
    const legende = el(
      'p',
      { class: 'ui-plan-legende' },
      el('span', { class: 'ui-plan-legende-ici' }),
      'Vous êtes ici',
      el('span', { class: 'ui-plan-legende-fantome' }),
      'Un fantôme grésille',
    );
    corps.append(el('div', { class: 'ui-plan-cadre' }, carte), legende, liste);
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

  function ouvrirPlan(): void {
    if (dialogPlan) return;
    const { dialog, corps } = fenetre('ui-fenetre-plan', 'Plan du musée');
    const fermer = bouton('ui-bouton-icone ui-fenetre-fermer', [icone('fermer')], { 'aria-label': 'Fermer le plan' });
    fermer.addEventListener('click', () => dialog.close());
    dialog.prepend(fermer);
    dialogPlan = dialog;
    dialog.addEventListener('close', () => {
      dialogPlan = null;
      boutonPlan.focus({ preventScroll: true });
    });
    remplirPlan(corps);
    ouvrirFenetre(dialog);
    dialog.querySelector<HTMLElement>('.ui-fenetre-titre')?.focus({ preventScroll: true });
  }
  boutonPlan.addEventListener('click', ouvrirPlan);

  // ───────── Clavier global ─────────
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (racine.querySelector('dialog[open]')) return;
    if (!menu.hidden) return ouvrirMenu(false);
    if (!moment.hidden) return cacherMoment();
    if (cartel.ouverte) return basculer(cartel, false);
    if (carnet.ouverte) basculer(carnet, false);
  });

  racine.append(el('h1', { class: 'ui-sr' }, 'Le musée des souvenirs'), barre, annonces, moment, bas, carnet.noeud, cartel.noeud, direct);

  function etroit(): boolean {
    return !window.matchMedia('(min-width: 900px), (orientation: landscape) and (max-height: 520px)').matches;
  }

  function libelleEtiquette(id: string): string {
    return libelles.get(id) ?? id.replace(/-/g, ' ');
  }

  // ───────── Interface2D ─────────
  const ui: Interface2D = {
    definirEtiquettes(etiquettes) {
      etiquettes.forEach((e) => libelles.set(e.id, e.libelle));
    },

    intro() {
      return new Promise((resoudre) => {
        const reduit = mouvementReduit();
        const date = el('p', { class: 'ui-intro-date' }, '4 décembre 2046');
        const passer = bouton('ui-intro-passer', ['Passer']);
        const intro = el('div', { class: `ui-intro${reduit ? ' reduit' : ''}`, role: 'presentation' }, el('div', { class: 'ui-intro-flash' }), date, passer);
        racine.append(intro);
        passer.focus({ preventScroll: true });
        const minuteries: number[] = [];
        const plus = (ms: number, f: () => void): void => void minuteries.push(window.setTimeout(f, ms));
        let fini = false;
        const finir = (): void => {
          if (fini) return;
          fini = true;
          minuteries.forEach(window.clearTimeout);
          intro.classList.add('sortie');
          window.setTimeout(() => {
            intro.remove();
            resoudre();
          }, reduit ? 200 : 350);
        };
        intro.addEventListener('pointerdown', finir);
        intro.addEventListener('keydown', (e) => {
          e.preventDefault();
          finir();
        });
        if (reduit) {
          plus(1500, () => intro.classList.add('fondu'));
          plus(2000, () => {
            date.textContent = '3 décembre 2026';
            intro.classList.remove('fondu');
            intro.classList.add('arrivee');
          });
          plus(3800, finir);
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
        plus(4300, finir);
      });
    },

    afficherCartel(oeuvre, etat, mots, actions: ActionsCartel) {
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
        if (i > 0) texte.append(/^[:;?!»]/.test(motsCartel[i] ?? '') ? '\u00a0' : ' ');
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
      if (!fantome && oeuvre.nature === 'reussite') {
        contenu.push(el('ul', { class: 'ui-etiquettes', 'aria-label': 'Étiquettes' }, ...oeuvre.etiquettes.map((id) => el('li', {}, libelleEtiquette(id)))));
        const sources = el('p', { class: 'ui-sources' });
        oeuvre.sources.forEach((url, i) => {
          const a = el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, oeuvre.sources.length > 1 ? `Source ${i + 1}` : 'Source', icone('externe'), el('span', { class: 'ui-sr' }, ' (nouvel onglet)'));
          sources.append(a);
        });
        contenu.push(sources);
      } else if (!fantome && etat === 'trouvee') {
        contenu.push(el('ul', { class: 'ui-etiquettes', 'aria-label': 'Étiquettes' }, ...oeuvre.etiquettes.map((id) => el('li', {}, libelleEtiquette(id)))));
      }

      const rangee = el('div', { class: 'ui-cartel-actions' });
      const agir = (f: () => void) => () => {
        f();
        basculer(cartel, false, false);
        if (etroit()) basculer(carnet, false, false);
      };
      if (actions.relier) {
        const b = bouton('ui-bouton ui-bouton-indice', [retenue ? fr(`Relier avec « ${retenue.titre} »`) : 'Relier']);
        b.addEventListener('click', agir(actions.relier));
        rangee.append(b);
      }
      if (actions.retenir) {
        const b = bouton(`ui-bouton ${actions.relier ? '' : 'ui-bouton-plein'}`, [actions.relier ? 'Retenir à la place' : 'Retenir']);
        b.addEventListener('click', agir(actions.retenir));
        rangee.append(b);
      }
      if (actions.aller) {
        const b = bouton('ui-bouton', ['Voir dans le musée']);
        b.addEventListener('click', agir(actions.aller));
        rangee.append(b);
      }
      if (rangee.childElementCount) contenu.push(rangee);

      cartel.corps.replaceChildren(...contenu);
      cartel.corps.scrollTop = 0;
      basculer(cartel, true);
    },

    fermerCartel() {
      basculer(cartel, false);
    },

    majCarnet(oeuvres, idRetenue, fantomes) {
      nbCarnet.textContent = String(oeuvres.length);
      // Les étiquettes que portent les fantômes présents ressortent sur les autres lignes : ce sont des pistes.
      const pistes = new Set(fantomes.flatMap((f) => f.etiquettes));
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
      const groupe = (nature: Oeuvre['nature'], titre: string): HTMLElement | null => {
        const liste = oeuvres.filter((o) => o.nature === nature);
        if (!liste.length) return null;
        const id = `ui-carnet-${nature}`;
        return el(
          'section',
          { class: `ui-carnet-groupe ui-carnet-${nature}`, 'aria-labelledby': id },
          el('h3', { class: 'ui-carnet-titre', id }, titre, el('span', { class: 'ui-carnet-nombre' }, String(liste.length))),
          el(
            'ul',
            { class: 'ui-carnet-liste' },
            ...liste.map((o) => {
              const estRetenue = o.id === idRetenue;
              const b = bouton(
                `ui-carnet-item${estRetenue ? ' est-retenue' : ''}`,
                [
                  el('span', { class: 'ui-carnet-emoji', 'aria-hidden': 'true' }, o.emoji),
                  el('span', { class: 'ui-carnet-texte' }, el('span', { class: 'ui-carnet-nom' }, o.titre), el('span', { class: 'ui-carnet-annee' }, String(o.annee)), ligneEtiquettes(o, true)),
                  ...(estRetenue ? [el('span', { class: 'ui-carnet-marque' }, 'Retenue')] : []),
                ],
                estRetenue ? { 'aria-current': 'true' } : {},
              );
              b.addEventListener('click', () => rappels.selection(o.id));
              return el('li', {}, b);
            }),
          ),
        );
      };
      const aRetrouver = fantomes.length
        ? el(
            'section',
            { class: 'ui-carnet-groupe ui-carnet-fantome', 'aria-labelledby': 'ui-carnet-fantome' },
            el('h3', { class: 'ui-carnet-titre', id: 'ui-carnet-fantome' }, 'À retrouver', el('span', { class: 'ui-carnet-nombre' }, String(fantomes.length))),
            el(
              'ul',
              { class: 'ui-carnet-liste' },
              ...fantomes.map((o) => {
                const b = bouton('ui-carnet-item', [
                  el('span', { class: 'ui-carnet-emoji', 'aria-hidden': 'true' }, '?'),
                  el(
                    'span',
                    { class: 'ui-carnet-texte' },
                    el('span', { class: 'ui-carnet-nom' }, el('span', { class: 'ui-masque', 'aria-hidden': 'true' }, o.titre.split(' ').map(masquer).join(' ')), el('span', { class: 'ui-sr' }, 'Fantôme, titre effacé')),
                    el('span', { class: 'ui-carnet-annee' }, String(o.annee)),
                    ligneEtiquettes(o, false),
                  ),
                ]);
                b.addEventListener('click', () => rappels.selection(o.id));
                return el('li', {}, b);
              }),
            ),
          )
        : null;
      const groupes = [aRetrouver, groupe('souvenir', 'Souvenirs'), groupe('reussite', 'Réussites')].filter((g): g is HTMLElement => g !== null);
      const aide = enVisite ? null : el('p', { class: 'ui-carnet-aide' }, 'Choisissez une œuvre pour la retenir, puis une autre pour les relier.');
      const focusAvant = carnet.corps.contains(document.activeElement) ? (document.activeElement as HTMLElement).textContent : null;
      carnet.corps.replaceChildren(...(aide ? [aide] : []), ...groupes);
      if (focusAvant) {
        const meme = [...carnet.corps.querySelectorAll<HTMLElement>('.ui-carnet-item')].find((n) => n.textContent === focusAvant);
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
          for (const ancien of annonces.querySelectorAll('.ui-toast-info')) retirerToast(ancien as HTMLElement);
          montrerMoment(annonce.oeuvre, annonce.salle);
          dire(`Souvenir retrouvé : ${annonce.oeuvre.titre}, ${annonce.oeuvre.annee}. Une salle est née : ${annonce.salle.nom}.`);
          break;
        case 'indice': {
          annonce.etiquettes.forEach((e) => libelles.set(e.id, e.libelle));
          const mots = annonce.etiquettes.map((e) => `« ${e.libelle} »`).join(', ');
          const ou = `un fantôme grésille ${dansLaSalle(annonce.salle)}.`;
          const texte = annonce.proche
            ? `Vous brûlez : l’une de ces deux œuvres appartient au fantôme qui grésille ${dansLaSalle(annonce.salle)}.`
            : mots
              ? `Ces œuvres évoquent ${mots}… ${ou}`
              : `Ces œuvres ne se répondent pas… mais ${ou}`;
          if (annonce.proche) toast('indice ui-toast-brule', 'Indice', [texte], 8000);
          else toast('indice', 'Indice', [texte], 6500);
          dire(texte);
          break;
        }
        case 'decouverte': {
          const texte = `${annonce.oeuvre.titre} rejoint votre carnet.`;
          toast('decouverte', 'Réussite découverte', [el('span', { class: 'ui-toast-emoji' }, annonce.oeuvre.emoji), ' ', el('strong', {}, annonce.oeuvre.titre), ' rejoint votre carnet.'], 4000);
          dire(texte);
          break;
        }
        case 'info':
          toast('info', annonce.persistante ? 'Aide' : 'Info', [annonce.texte], annonce.persistante ? null : 6000);
          dire(annonce.texte);
          break;
      }
    },

    majPlan(plan, salleCourante, fantomes) {
      planCourant = { plan, salle: salleCourante, fantomes };
      const corps = dialogPlan?.querySelector<HTMLElement>('.ui-fenetre-corps');
      if (corps) remplirPlan(corps);
    },

    majProgression(retrouves, total, peutInaugurer) {
      compte.replaceChildren(el('strong', {}, String(retrouves)), ` / ${total}`);
      progression.setAttribute('aria-label', `Souvenirs retrouvés : ${retrouves} sur ${total}`);
      jauge.style.transform = `scaleX(${total > 0 ? Math.min(1, retrouves / total) : 0})`;
      const apparait = peutInaugurer && !enVisite && boutonInaugurer.hidden;
      boutonInaugurer.hidden = !peutInaugurer || enVisite;
      if (apparait) dire('Vous pouvez inaugurer votre musée.');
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
          el('p', { class: 'ui-fenetre-texte' }, 'Donnez un nom à votre musée : il sera gravé sur la plaque d’entrée.'),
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
          etat.textContent = ok ? 'Adresse copiée.' : 'Adresse sélectionnée : copiez-la avec votre clavier ou un appui long.';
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
      racine.classList.add('en-visite');
      dire(`Vous visitez « ${nomMusee} ».`);
    },

    surSelectionCarnet: (r) => void (rappels.selection = r),
    surLacher: (r) => void (rappels.lacher = r),
    surAllerSalle: (r) => void (rappels.allerSalle = r),
    surInaugurer: (r) => void (rappels.inaugurer = r),
    surCreerMonMusee: (r) => void (rappels.creer = r),
    surRecommencer: (r) => void (rappels.recommencer = r),
  };

  ui.majProgression(0, 0, false);
  ui.majCarnet([], null, []);
  return ui;
};
