import './style.css';
import type { ActionsFiche, EtapeTutoriel, EtatVisuel, Id, Oeuvre, PageMusee, Partie, Plan, SectionCarnet } from './contracts';
import { lireInvitation, nouvellePartie, reprendrePartie } from './core';
import { DONNEES } from './data';
import { chargerSauvegarde, ecrirePreference, effacerSauvegarde, lirePreference, sauvegarder } from './sauvegarde';
import { creerScene } from './scene';
import { fabriquerSculpture } from './sculptures';
import { creerSon } from './son';
import { TEXTES_JEU } from './textes';
import { creerInterface } from './ui';

/** Un joueur sans souvenir retrouvé depuis ce délai, ou après autant de liens ratés d'affilée, est guidé au sol. */
const DELAI_AVANT_GUIDE = 60;
const RATES_AVANT_GUIDE = 3;
/** Millisecondes pendant lesquelles l'œuvre du tutoriel doit rester dans le champ, ou hors champ, avant que le texte change. */
const DELAI_HORS_CHAMP = 800;
/** Angle (radians) dont le joueur doit tourner la tête pour que le tutoriel passe à l'étape suivante. */
const ANGLE_POUR_AVOIR_TOURNE = Math.PI / 4;
/** Préférence : la graine de la partie dont le joueur a passé le tutoriel. */
const TUTORIEL_PASSE = 'tutoriel-passe';

function montrerErreur(message: string, action?: { libelle: string; faire: () => void }): void {
  const boite = document.createElement('div');
  boite.id = 'erreur';
  boite.setAttribute('role', 'alert');
  const texte = document.createElement('p');
  texte.textContent = message;
  boite.append(texte);
  if (action) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.textContent = action.libelle;
    bouton.addEventListener('click', action.faire);
    boite.append(bouton);
  }
  document.body.append(boite);
  boite.querySelector('button')?.focus();
}

/** Invitation dans l'adresse, sinon partie sauvegardée, sinon nouvelle partie. */
function ouvrirPartie(): { partie: Partie; visite: boolean; invitationIllisible: boolean } {
  const fragment = location.hash.slice(1);
  if (fragment) {
    const etat = lireInvitation(DONNEES, fragment);
    if (etat) {
      try {
        return { partie: reprendrePartie(DONNEES, etat), visite: true, invitationIllisible: false };
      } catch {
        // Invitation d'une ancienne version du jeu : traitée comme illisible ci-dessous.
      }
    }
    // Le joueur ouvre son propre musée ; l'adresse perd l'invitation pour qu'un rechargement ne la relise pas.
    history.replaceState(null, '', sansFragment());
  }
  const invitationIllisible = fragment !== '';
  const sauvegarde = chargerSauvegarde();
  if (sauvegarde) {
    try {
      return { partie: reprendrePartie(DONNEES, sauvegarde), visite: false, invitationIllisible };
    } catch {
      effacerSauvegarde();
    }
  }
  return { partie: nouvellePartie(DONNEES), visite: false, invitationIllisible };
}

function sansFragment(): string {
  return `${location.origin}${location.pathname}${location.search}`;
}

/** Adresse publique du jeu : une invitation y mène, d'où qu'elle soit créée (sauf en développement, pour tester en local). */
const ADRESSE_PUBLIQUE = 'https://ratiscope.ratiscrum.fr/';
const adresseDInvitation = (): string => (import.meta.env.DEV ? sansFragment() : ADRESSE_PUBLIQUE);

async function demarrer(): Promise<void> {
  const racine = document.querySelector<HTMLDivElement>('#app');
  if (!racine) return;
  const conteneurScene = document.createElement('div');
  conteneurScene.id = 'scene';
  const conteneurUi = document.createElement('div');
  conteneurUi.id = 'ui';
  racine.append(conteneurScene, conteneurUi);

  const { partie, visite, invitationIllisible } = ouvrirPartie();
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = creerScene(conteneurScene, {
    mobile,
    mouvementReduit,
    fabriqueSculpture: (oeuvre) => fabriquerSculpture(oeuvre, mobile),
  });
  const ui = creerInterface(conteneurUi);
  ui.definirEtiquettes(DONNEES.etiquettes);
  scene.surPerteDefinitive(() => {
    if (!visite) sauvegarder(partie.etat());
    montrerErreur(TEXTES_JEU.affichagePerdu, { libelle: TEXTES_JEU.recharger, faire: () => location.reload() });
  });

  // ───────── Son : coupé ou non selon la préférence, activé au premier geste (règle des navigateurs) ─────────
  const son = creerSon();
  ui.definirSon(lirePreference('son') !== 'coupe');
  son.couper(lirePreference('son') === 'coupe');
  const activerSon = () => son.activer();
  addEventListener('pointerdown', activerSon, { once: true });
  addEventListener('keydown', activerSon, { once: true });
  ui.surSon((actif) => {
    ecrirePreference('son', actif ? null : 'coupe');
    son.couper(!actif);
    if (actif) son.activer();
    ui.definirSon(actif);
  });

  const oeuvre = (id: Id) => partie.oeuvre(id);
  const etatVisuel = (id: Id) => partie.etatVisuel(id);
  const salle = (id: string) => {
    const trouvee = partie.plan().salles.find((s) => s.id === id);
    if (!trouvee) throw new Error(`Salle inconnue : ${id}`);
    return trouvee;
  };
  const dansLeCarnet = (id: Id) => partie.etat().carnet.includes(id);
  const salleDe = (id: Id) => partie.plan().salles.find((s) => s.socles.some((x) => x.oeuvre === id))?.id ?? null;
  const estScellee = (id: Id) => salleScellee !== null && salleDe(id) === salleScellee;
  /** Le plan tel que le joueur le connaît : sans la salle scellée. */
  const planVisible = (): Plan => ({ salles: partie.plan().salles.filter((s) => s.id !== salleScellee) });

  /** La paire : la première œuvre (gardée après un lien raté) et la seconde, choisie en ouvrant sa fiche. */
  let retenue: Id | null = null;
  let seconde: Id | null = null;
  let occupe = false;
  let ficheOuverte: Id | null = null;
  // État du tutoriel et du guidage, déclaré avant tout rappel : un toucher peut arriver pendant le chargement.
  const hall = partie.hall();
  const [premiere, secondeDuHall] = premiereRecette(hall.fantome, hall.reussites);
  let tutorielEnCours = false;
  let fantomeVu = false;
  /** Secondes de jeu, page visible, depuis la dernière avancée du joueur. */
  let secondesSansAvancee = 0;
  let ratesDAffilee = 0;
  let cibleDuGuide: Id | null = null;
  /** Le joueur piétine : le chemin de lumière le mène aux deux œuvres d'un lien qui marche, jusqu'au prochain souvenir. */
  let guideActif = false;
  /** Œuvre retenue dont on a déjà dit qu'elle ne va avec rien, pour ne pas le répéter. */
  let sansLienSignale: Id | null = null;
  /** Salle née du dernier souvenir, scellée jusqu'au bris de son sceau : elle n'existe pas encore pour le joueur. */
  let salleScellee: string | null = null;
  let positionJoueur = { x: 0, z: 0, cap: 0 };
  /** Souvenir qui revient : sa vignette nette attend que la scène l'ait matérialisé. */
  let retour: { id: Id; fini: Promise<void>; finir: () => void } | null = null;

  const enregistrer = () => {
    if (!visite) sauvegarder(partie.etat());
  };

  const etats = (): Record<Id, EtatVisuel> => {
    const resultat: Record<Id, EtatVisuel> = {};
    for (const s of planVisible().salles) {
      for (const socle of s.socles) {
        const etat = partie.etatVisuel(socle.oeuvre);
        if (etat) resultat[socle.oeuvre] = etat;
      }
    }
    return resultat;
  };

  const paireDe = (souvenir: Id): [Oeuvre, Oeuvre] | undefined => {
    const p = partie.etat().retrouves.find((r) => r.souvenir === souvenir)?.paire;
    return p ? [oeuvre(p[0]), oeuvre(p[1])] : undefined;
  };
  const sections = (): SectionCarnet[] => {
    const paires: Record<Id, [Oeuvre, Oeuvre]> = {};
    for (const r of partie.etat().retrouves) if (r.paire) paires[r.souvenir] = [oeuvre(r.paire[0]), oeuvre(r.paire[1])];
    return planVisible().salles.map((s) => {
      const de = (etat: EtatVisuel) => s.socles.filter((x) => partie.etatVisuel(x.oeuvre) === etat).map((x) => oeuvre(x.oeuvre));
      return {
        salle: s,
        ouvertePar: s.souvenir ? oeuvre(s.souvenir) : null,
        fantomes: de('fantome'),
        trouvees: s.socles.filter((x) => partie.etatVisuel(x.oeuvre) === 'trouvee' && dansLeCarnet(x.oeuvre)).map((x) => oeuvre(x.oeuvre)),
        ombres: de('ombre'),
        paires,
      };
    });
  };

  const majProgression = () => ui.majProgression(partie.etat().retrouves.length, partie.etat().nom);

  const rafraichir = () => {
    ui.majCarnet(sections(), retenue);
    const essayes = retenue ? partie.etat().carnet.filter((id) => id !== retenue && partie.dejaEssaye(retenue as Id, id)) : [];
    ui.majPaire(retenue ? oeuvre(retenue) : null, seconde ? oeuvre(seconde) : null, essayes);
    majProgression();
    ui.majPlan(planVisible(), scene.salleCourante(), etats());
    scene.definirRetenue(retenue);
    majGuide();
  };

  // ───────── Chemin de lumière : quand le joueur piétine, il mène aux deux œuvres d'un lien qui marche ─────────
  const guider = (id: Id | null) => {
    if (id === cibleDuGuide) return;
    cibleDuGuide = id;
    scene.guider(id);
  };
  /** La première œuvre d'un lien qui marche, puis, une fois celle-ci retenue, la seconde ; rien tant qu'une fiche est ouverte. */
  const majGuide = () => {
    if (!guideActif || visite || occupe || tutorielEnCours || ficheOuverte) {
      guider(null);
      return;
    }
    let cible: Id | null;
    if (retenue) {
      const lien = partie.lienPossible(retenue);
      cible = lien ? lien[1] : null;
      if (!lien && sansLienSignale !== retenue) {
        // Aucun chemin possible avec cette œuvre : on invite à en essayer une autre.
        sansLienSignale = retenue;
        ui.annoncer({ genre: 'info', texte: TEXTES_JEU.rienAvec(oeuvre(retenue).titre), persistante: true });
      }
    } else {
      cible = partie.lienPossible(null)?.[0] ?? null;
    }
    guider(cible && !estScellee(cible) && scene.pointDeVueDe(cible) ? cible : null);
  };
  const progresser = () => {
    secondesSansAvancee = 0;
    ratesDAffilee = 0;
    guideActif = false;
    sansLienSignale = null;
    guider(null);
  };
  const verifierSiBloque = () => {
    if (!guideActif && (secondesSansAvancee > DELAI_AVANT_GUIDE || ratesDAffilee >= RATES_AVANT_GUIDE)) guideActif = true;
    majGuide();
  };

  // ───────── Page du musée ─────────
  const pageDuMusee = (): PageMusee | null => {
    const etat = partie.etat();
    const fragment = partie.invitation();
    if (!etat.nom || !fragment) return null;
    const souvenirs = DONNEES.oeuvres.filter((o) => o.nature === 'souvenir').length;
    const reussites = DONNEES.oeuvres.length - souvenirs;
    const decouvertes = etat.carnet.filter((id) => oeuvre(id).nature === 'reussite').length;
    return {
      nom: etat.nom,
      plan: partie.plan(),
      etats: etats(),
      duree: etat.duree,
      souvenirsRetrouves: etat.retrouves.map((r) => oeuvre(r.souvenir)),
      reussitesDecouvertes: decouvertes,
      restants: { souvenirs: souvenirs - etat.retrouves.length, reussites: reussites - decouvertes },
      plaque: partie.plaque(),
      invitation: `${adresseDInvitation()}#${fragment}`,
      fondateur: etat.retrouves[0] ? oeuvre(etat.retrouves[0].souvenir) : null,
      complet: etat.retrouves.length === souvenirs,
    };
  };
  const ouvrirPageDuMusee = () => {
    const page = pageDuMusee();
    if (page) ui.afficherPageMusee(page);
  };
  const inaugurer = async () => {
    const nom = await ui.demanderNom();
    if (!nom) return;
    partie.inaugurer(nom);
    enregistrer();
    rafraichir();
    ouvrirPageDuMusee();
  };

  async function relier(a: Id, b: Id): Promise<void> {
    if (occupe) {
      ui.annoncer({ genre: 'info', texte: TEXTES_JEU.unInstant });
      return;
    }
    occupe = true;
    ui.fermerFiche();
    ui.fermerCarnet();
    ficheOuverte = null;
    rafraichir();
    try {
      const resultat = partie.lier(a, b);
      // Sauvegarde immédiate : un rechargement ou une mise en veille pendant l'animation ne perd rien.
      enregistrer();
      // Un lien réussi vide la paire et scelle la salle qui naît ; sinon on garde la première œuvre pour en essayer une autre.
      if (resultat.genre === 'retrouve') {
        retenue = null;
        salleScellee = resultat.nouvelleSalle.id;
        let finir = () => {};
        const fini = new Promise<void>((resoudre) => (finir = resoudre));
        retour = { id: resultat.souvenir, fini, finir };
      }
      seconde = null;
      rafraichir();
      switch (resultat.genre) {
        case 'retrouve': {
          progresser();
          const souvenir = oeuvre(resultat.souvenir);
          const pointDeVueSouvenir = scene.pointDeVueDe(resultat.souvenir);
          son.jouer('lien-reussi');
          await scene.filDeLumiere(a, b, true);
          if (pointDeVueSouvenir) {
            // Le joueur est mené au souvenir qui revient, où qu'il soit (fondu s'il est dans une autre salle).
            await scene.allerA(pointDeVueSouvenir);
            son.jouer('materialisation');
            await scene.majOeuvre(resultat.souvenir, 'trouvee', true);
          }
          retour?.finir();
          // Le souvenir d'abord ; « Continuer » mène ensuite à la porte qu'il déverrouille.
          await ui.afficherSouvenirRetrouve(souvenir);
          son.jouer('salle');
          await scene.montrerNouvelleSalle(resultat.nouvelleSalle, etatVisuel, oeuvre);
          salleScellee = null;
          // Pendant le tutoriel, c'est sa bulle qui dit que la salle s'ouvre : une seule consigne à la fois.
          if (!tutorielEnCours) ui.annoncer({ genre: 'salle', salle: resultat.nouvelleSalle, ouvertePar: souvenir });
          break;
        }
        case 'indice': {
          ratesDAffilee++;
          ui.signalerErreur();
          son.jouer('lien-rate');
          await scene.filDeLumiere(a, b, false);
          son.jouer('indice');
          scene.signaler(resultat.fantome);
          const piste = resultat.piste;
          ui.annoncer({
            genre: 'indice',
            fantome: oeuvre(resultat.fantome),
            piste: { salle: salle(piste.salle), etiquette: piste.etiquette, precision: piste.precision, eteinte: piste.eteinte, garder: piste.garder ? oeuvre(piste.garder) : null },
          });
          break;
        }
        case 'deja-retrouve':
          ui.signalerErreur();
          ui.annoncer({ genre: 'info', texte: TEXTES_JEU.dejaRetrouve(oeuvre(resultat.souvenir).titre) });
          break;
        case 'refuse':
          ui.signalerErreur();
          son.jouer('lien-rate');
          ui.annoncer({ genre: 'info', texte: TEXTES_JEU.refus[resultat.raison] });
          break;
      }
    } finally {
      occupe = false;
      salleScellee = null;
      retour?.finir();
      retour = null;
      rafraichir();
    }
    // L'inauguration se propose d'elle-même une fois la porte ouverte ; le dernier souvenir ouvre la page « Musée complet ».
    const etat = partie.etat();
    // Fermée sans nom, la fenêtre revient au souvenir suivant : il n'y a pas de bouton « Inaugurer ».
    if (!visite && etat.nom === null && partie.peutInaugurer()) await inaugurer();
    else if (!visite && etat.nom !== null && pageDuMusee()?.complet) ouvrirPageDuMusee();
  }

  function ouvrirFiche(id: Id): void {
    const etat = partie.etatVisuel(id);
    if (!etat || estScellee(id)) return;
    seconde = null;
    const actions: ActionsFiche = {};
    if (!visite && etat === 'trouvee' && dansLeCarnet(id) && !occupe) {
      if (retenue && retenue !== id) {
        // Ouvrir la fiche d'une autre œuvre la place dans la paire, à côté de la première.
        seconde = id;
        const a = retenue;
        actions.relier = () => void relier(a, id);
      }
      // Avec une première œuvre en main, on ne la remplace pas d'ici : sa croix, dans la paire, la retire.
      if (!retenue) {
        actions.retenir = () => {
          retenue = id;
          seconde = null;
          ui.fermerFiche();
          ficheOuverte = null;
          rafraichir();
          void scene.prendreDuRecul(id);
        };
      }
    }
    ficheOuverte = id;
    rafraichir();
    ui.afficherFiche(oeuvre(id), etat, etat === 'fantome' ? partie.motsVisibles(id) : null, actions, paireDe(id));
  }

  /** Une réussite dans l'ombre que le joueur est allé voir s'allume et rejoint le carnet. */
  function decouvrir(id: Id): void {
    if (visite || estScellee(id) || !partie.decouvrir(id)) return;
    son.jouer('decouverte');
    void scene.majOeuvre(id, 'trouvee', true);
    ui.annoncer({ genre: 'decouverte', oeuvre: oeuvre(id) });
    enregistrer();
    rafraichir();
  }

  /** Toucher une œuvre, où que ce soit : une réussite dans l'ombre se découvre, puis sa fiche s'ouvre. On relie depuis la fiche. */
  function ouvrir(id: Id): void {
    if (partie.etatVisuel(id) === 'ombre') decouvrir(id);
    ouvrirFiche(id);
  }

  const allerEtOuvrir = async (id: Id) => {
    if (estScellee(id)) return;
    const pointDeVue = scene.pointDeVueDe(id);
    if (pointDeVue) await scene.allerA(pointDeVue);
    ouvrir(id);
  };

  scene.surSelection(ouvrir);
  ui.surSelectionCarnet((id) => void allerEtOuvrir(id));
  ui.surAllerOeuvre((id) => void allerEtOuvrir(id));
  ui.surFermetureFiche((id) => {
    ficheOuverte = null;
    // La seconde œuvre n'est dans la paire que le temps de sa fiche.
    seconde = null;
    rafraichir();
    void scene.prendreDuRecul(id);
  });
  ui.surOuvrirCase((id) => void allerEtOuvrir(id));
  ui.surViderCase((indexCase) => {
    if (indexCase === 0) {
      // Sans la première, la seconde prend sa place ; sa fiche se rouvre avec les gestes qui conviennent.
      retenue = seconde;
      seconde = null;
      if (ficheOuverte) ouvrirFiche(ficheOuverte);
      else rafraichir();
      return;
    }
    // Vider la seconde, c'est refermer sa fiche.
    const fermee = ficheOuverte;
    seconde = null;
    ui.fermerFiche();
    ficheOuverte = null;
    rafraichir();
    if (fermee) void scene.prendreDuRecul(fermee);
  });
  ui.definirVignettes(async (id) => {
    if (retour?.id === id) await retour.fini;
    return scene.vignette(id);
  });
  scene.surApproche(decouvrir);
  scene.surChangementDeSalle(() => rafraichir());
  scene.surDeplacement((position) => {
    positionJoueur = position;
    // Un quart de tour suffit à montrer que le joueur sait regarder autour.
    if (tutorielEnCours && !aTourne && Math.abs(Math.atan2(Math.sin(position.cap - capDepart), Math.cos(position.cap - capDepart))) > ANGLE_POUR_AVOIR_TOURNE) aTourne = true;
    ui.majPosition(position);
  });
  // Une fiche ouverte en bas : la scène recentre l'œuvre dans la part visible au-dessus.
  ui.surFeuilleBasse((fraction) => scene.reserverBas(Math.min(0.7, fraction)));
  ui.surAllerSalle((id) => {
    if (id !== salleScellee) void scene.entrerDans(id);
  });
  ui.surOuvrirPageMusee(ouvrirPageDuMusee);
  ui.surCreerMonMusee(() => {
    location.assign(sansFragment());
  });
  ui.surRecommencer(() => {
    effacerSauvegarde();
    ecrirePreference(TUTORIEL_PASSE, null);
    location.assign(sansFragment());
  });
  addEventListener('hashchange', () => location.reload());

  // ───────── Temps de visite (page visible, sauvegardé toutes les 10 s) et surveillance du blocage ─────────
  if (!visite) {
    let secondes = 0;
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      partie.compterTemps(1);
      secondesSansAvancee++;
      if (++secondes % 10 === 0) enregistrer();
      if (secondes % 5 === 0) verifierSiBloque();
    }, 1000);
  }

  // Les cartels 3D sont dessinés sur canvas : leurs polices doivent être chargées avant (1,5 s au plus).
  await Promise.race([
    Promise.all([document.fonts.load('700 32px "Fraunces Variable"'), document.fonts.load('400 16px "Atkinson Hyperlegible"')]),
    new Promise((resoudre) => setTimeout(resoudre, 1500)),
  ]).catch(() => undefined);
  scene.monter(partie.plan(), etatVisuel, oeuvre);
  rafraichir();

  // ───────── Tutoriel : à chaque nouvelle partie ; « Passer le tutoriel » vaut pour cette partie seulement ─────────
  const t = TEXTES_JEU.tutoriel;
  const titreCourt = (id: Id) => oeuvre(id).titre.replace(/^(L’|Le |La |Les )/u, (article) => article.toLowerCase());
  // La caméra ne tourne jamais seule : si l'œuvre à toucher est hors champ, on invite à regarder autour.
  // L'invitation ne change qu'après un état stable, sinon la bulle se réannonce à chaque passage du bord de l'écran.
  let horsChamp = { id: null as Id | null, valeur: false, depuis: 0 };
  /** Côté vers lequel tourner pour voir l'œuvre : le cap regarde vers (sin cap, cos cap), et tourner à gauche l'augmente. */
  const cote = (id: Id): 'gauche' | 'droite' => {
    const socle = partie.plan().salles.flatMap((s) => s.socles).find((x) => x.oeuvre === id);
    if (!socle) return 'droite';
    const vise = Math.atan2(socle.position[0] - positionJoueur.x, socle.position[2] - positionJoueur.z);
    const ecart = Math.atan2(Math.sin(vise - positionJoueur.cap), Math.cos(vise - positionJoueur.cap));
    return ecart > 0 ? 'gauche' : 'droite';
  };
  const vers = (id: Id, texte: string): EtapeTutoriel => {
    const cible = scene.positionEcran(id);
    const maintenant = performance.now();
    if (horsChamp.id !== id) horsChamp = { id, valeur: cible === null, depuis: 0 };
    else if ((cible === null) === horsChamp.valeur) horsChamp.depuis = 0;
    else if (!horsChamp.depuis) horsChamp.depuis = maintenant;
    else if (maintenant - horsChamp.depuis > DELAI_HORS_CHAMP) horsChamp = { id, valeur: cible === null, depuis: 0 };
    const etape: EtapeTutoriel = { texte: horsChamp.valeur ? `${texte} ${t.regarderAutour}` : texte, cible, finale: false };
    if (!cible) etape.direction = cote(id);
    return etape;
  };
  const etapeTutoriel = (): EtapeTutoriel | null => {
    if (occupe) return null;
    // Après le premier souvenir : une bulle qui explique (« Suivant »), puis la liste des souvenirs à retrouver.
    if (partie.etat().retrouves.length > 0) {
      return finLue ? { texte: t.aRetrouver, cible: null, finale: true, element: 'a-retrouver' } : { texte: t.fin, cible: null, finale: false, suivant: true };
    }
    if (ficheOuverte === hall.fantome) {
      fantomeVu = true;
      return { texte: t.etiquettes(titreCourt(premiere)), cible: null, finale: false, element: 'fermer' };
    }
    if (retenue) {
      const autre = retenue === premiere ? secondeDuHall : premiere;
      // La seconde œuvre se choisit dans le carnet, pour le faire connaître.
      return ficheOuverte === autre ? { texte: t.relierA, cible: null, finale: false, element: 'relier' } : { texte: t.carnet(titreCourt(autre)), cible: null, finale: false, ligne: autre };
    }
    if (ficheOuverte) return { texte: t.retenir, cible: null, finale: false, element: 'relier' };
    // D'abord apprendre à regarder autour : la caméra ne tourne jamais seule.
    if (!fantomeVu && !aTourne) {
      return { texte: matchMedia('(pointer: coarse)').matches ? t.regarder.doigt : t.regarder.souris, cible: null, finale: false, geste: 'glisser' };
    }
    if (!fantomeVu) return vers(hall.fantome, t.fantome);
    return vers(premiere, t.premiere(titreCourt(premiere)));
  };
  /** L'œuvre que l'étape demande de toucher, pour son halo en 3D ; aucune pour la seconde, qu'on choisit dans le carnet. */
  const oeuvreDeLEtape = (): Id | null => {
    if (occupe || partie.etat().retrouves.length > 0 || ficheOuverte || retenue || (!fantomeVu && !aTourne)) return null;
    return fantomeVu ? premiere : hall.fantome;
  };
  let finLue = false;
  /** Le joueur a tourné la tête au moins une fois depuis le début du tutoriel : il sait regarder autour. */
  let aTourne = false;
  let capDepart = 0;
  let haloCourant: Id | null = null;
  const animerTutoriel = () => {
    if (!tutorielEnCours) return;
    ui.tutoriel(etapeTutoriel());
    const halo = oeuvreDeLEtape();
    if (halo !== haloCourant) scene.mettreEnValeur((haloCourant = halo));
    requestAnimationFrame(animerTutoriel);
  };
  const arreterTutoriel = () => {
    tutorielEnCours = false;
    ui.tutoriel(null);
    scene.mettreEnValeur((haloCourant = null));
    secondesSansAvancee = 0;
  };
  const lancerTutoriel = () => {
    fantomeVu = false;
    finLue = false;
    aTourne = false;
    capDepart = positionJoueur.cap;
    tutorielEnCours = true;
    animerTutoriel();
  };
  ui.surSuivantTutoriel(() => {
    finLue = true;
  });
  ui.surFinTutoriel(arreterTutoriel);
  ui.surPasserTutoriel(() => {
    arreterTutoriel();
    ecrirePreference(TUTORIEL_PASSE, String(partie.etat().graine));
    ui.annoncer({ genre: 'info', texte: TEXTES_JEU.aidePremierLien, persistante: true });
  });
  ui.surRevoirIntro(async () => {
    arreterTutoriel();
    ecrirePreference(TUTORIEL_PASSE, null);
    await ui.intro();
    if (partie.etat().retrouves.length === 0) lancerTutoriel();
  });

  const signalerInvitationIllisible = () => {
    if (invitationIllisible) ui.annoncer({ genre: 'info', texte: TEXTES_JEU.invitationIllisible, persistante: true });
  };
  if (visite) {
    ui.modeVisite(partie.etat().nom ?? TEXTES_JEU.nomParDefaut);
    return;
  }
  // Une partie déjà commencée, ou dont le tutoriel a été passé, reprend sans l'intro.
  if (partie.etat().retrouves.length > 0 || lirePreference(TUTORIEL_PASSE) === String(partie.etat().graine)) {
    signalerInvitationIllisible();
    // Une partie reprise avec assez de souvenirs mais sans nom repropose l'inauguration.
    if (partie.etat().nom === null && partie.peutInaugurer()) await inaugurer();
    return;
  }
  await ui.intro();
  signalerInvitationIllisible();
  lancerTutoriel();
}

/** Les deux réussites du hall dont le lien fait retrouver son fantôme : c'est le premier lien guidé. */
function premiereRecette(fantome: Id, reussites: readonly Id[]): [Id, Id] {
  const recette = DONNEES.recettes.find((r) => r.donne === fantome && reussites.includes(r.a) && reussites.includes(r.b));
  if (!recette) throw new Error('Le hall n’a pas de recette pour son fantôme');
  return [recette.a, recette.b];
}

demarrer().catch((erreur: unknown) => {
  console.error(erreur);
  montrerErreur(TEXTES_JEU.erreurOuverture);
});
