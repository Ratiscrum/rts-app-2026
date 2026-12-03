import './style.css';
import type { ActionsCartel, EtapeTutoriel, EtatVisuel, Id, Partie, SectionCarnet } from './contracts';
import { lireInvitation, nouvellePartie, reprendrePartie } from './core';
import { DONNEES } from './data';
import { chargerSauvegarde, effacerSauvegarde, lirePreference, sauvegarder, ecrirePreference, lireSession, ecrireSession } from './sauvegarde';
import { creerScene } from './scene';
import { fabriquerSculpture } from './sculptures';
import { creerSon } from './son';
import { creerInterface } from './ui';

const AIDE_PREMIER_LIEN = 'Touchez une œuvre puis « Relier », puis une autre œuvre : si elles vont ensemble, un souvenir revient.';

function montrerErreur(message: string): void {
  const boite = document.createElement('div');
  boite.id = 'erreur';
  boite.setAttribute('role', 'alert');
  boite.textContent = message;
  document.body.append(boite);
}

/** Invitation dans l'adresse, sinon partie sauvegardée, sinon nouvelle partie. */
function ouvrirPartie(): { partie: Partie; visite: boolean } {
  const fragment = location.hash.slice(1);
  if (fragment) {
    const etat = lireInvitation(DONNEES, fragment);
    if (etat) {
      try {
        return { partie: reprendrePartie(DONNEES, etat), visite: true };
      } catch {
        // Invitation d'une ancienne version du jeu : on ouvre le musée du joueur à la place.
      }
    }
  }
  const sauvegarde = chargerSauvegarde();
  if (sauvegarde) {
    try {
      return { partie: reprendrePartie(DONNEES, sauvegarde), visite: false };
    } catch {
      effacerSauvegarde();
    }
  }
  return { partie: nouvellePartie(DONNEES), visite: false };
}

function sansFragment(): string {
  return `${location.origin}${location.pathname}${location.search}`;
}

async function demarrer(): Promise<void> {
  const racine = document.querySelector<HTMLDivElement>('#app');
  if (!racine) return;
  const conteneurScene = document.createElement('div');
  conteneurScene.id = 'scene';
  const conteneurUi = document.createElement('div');
  conteneurUi.id = 'ui';
  racine.append(conteneurScene, conteneurUi);

  const { partie, visite } = ouvrirPartie();
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = creerScene(conteneurScene, {
    mobile,
    mouvementReduit,
    fabriqueSculpture: (oeuvre) => fabriquerSculpture(oeuvre, mobile),
  });
  const ui = creerInterface(conteneurUi);
  ui.definirEtiquettes(DONNEES.etiquettes);

  // ───────── Son : coupé ou non selon la préférence, activé au premier geste (règle des navigateurs) ─────────
  const son = creerSon();
  let sonActif = lirePreference('son') !== 'coupe';
  ui.definirSon(sonActif);
  son.couper(!sonActif);
  const activerSon = () => son.activer();
  addEventListener('pointerdown', activerSon, { once: true });
  addEventListener('keydown', activerSon, { once: true });
  ui.surSon((actif) => {
    sonActif = actif;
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
  const salleDe = (id: Id): string | null => partie.plan().salles.find((s) => s.socles.some((socle) => socle.oeuvre === id))?.id ?? null;
  const dansLeCarnet = (id: Id) => partie.etat().carnet.includes(id);

  let retenue: Id | null = null;
  let occupe = false;
  let cartelOuvert: Id | null = null;
  // État du tutoriel, déclaré avant tout rappel : un toucher peut arriver pendant le chargement.
  const hall = DONNEES.hall;
  const [premiere, seconde] = premiereRecette(hall.fantome, hall.reussites);
  let tutorielEnCours = false;
  let fantomeVu = false;

  const enregistrer = () => {
    if (!visite) sauvegarder(partie.etat());
  };

  const etats = (): Record<Id, EtatVisuel> => {
    const resultat: Record<Id, EtatVisuel> = {};
    for (const s of partie.plan().salles) {
      for (const socle of s.socles) {
        const etat = partie.etatVisuel(socle.oeuvre);
        if (etat) resultat[socle.oeuvre] = etat;
      }
    }
    return resultat;
  };

  const sections = (): SectionCarnet[] =>
    partie.plan().salles.map((s) => ({
      salle: s,
      ouvertePar: s.souvenir ? oeuvre(s.souvenir) : null,
      fantomes: s.socles.filter((x) => partie.etatVisuel(x.oeuvre) === 'fantome').map((x) => oeuvre(x.oeuvre)),
      trouvees: s.socles.filter((x) => partie.etatVisuel(x.oeuvre) === 'trouvee' && dansLeCarnet(x.oeuvre)).map((x) => oeuvre(x.oeuvre)),
    }));

  const majProgression = () => ui.majProgression(partie.etat().retrouves.length, !visite && partie.peutInaugurer(), partie.etat().nom !== null);

  const rafraichir = () => {
    ui.majCarnet(sections(), retenue);
    ui.majRetenue(retenue ? oeuvre(retenue) : null);
    majProgression();
    ui.majPlan(partie.plan(), scene.salleCourante(), etats());
    scene.definirRetenue(retenue);
  };

  async function relier(a: Id, b: Id): Promise<void> {
    if (occupe) {
      ui.annoncer({ genre: 'info', texte: 'Un instant : un souvenir se recompose.' });
      return;
    }
    occupe = true;
    ui.fermerCartel();
    ui.fermerCarnet();
    cartelOuvert = null;
    retenue = null;
    rafraichir();
    try {
      const resultat = partie.lier(a, b, scene.salleCourante());
      // Sauvegarde immédiate : un rechargement ou une mise en veille pendant l'animation ne perd rien.
      enregistrer();
      majProgression();
      switch (resultat.genre) {
        case 'retrouve': {
          const ici = scene.salleCourante();
          const souvenir = oeuvre(resultat.souvenir);
          const pointDeVueSouvenir = scene.pointDeVueDe(resultat.souvenir);
          son.jouer('lien-reussi');
          await scene.filDeLumiere(a, b, true);
          if (pointDeVueSouvenir) {
            // Seul mouvement automatique : faire face au souvenir qui revient, et seulement dans la salle courante.
            if (salleDe(resultat.souvenir) === ici) await scene.allerA(pointDeVueSouvenir);
            son.jouer('materialisation');
            await scene.majOeuvre(resultat.souvenir, 'trouvee', true);
          }
          // Le souvenir d'abord ; la salle qu'il ouvre ensuite, après « Continuer ».
          await ui.afficherSouvenirRetrouve(souvenir);
          son.jouer('salle');
          ui.annoncer({ genre: 'salle', salle: resultat.nouvelleSalle, ouvertePar: souvenir });
          await scene.ajouterSalle(resultat.nouvelleSalle, etatVisuel, oeuvre);
          break;
        }
        case 'indice': {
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
          ui.annoncer({ genre: 'info', texte: `Ce lien mène à un souvenir déjà retrouvé : « ${oeuvre(resultat.souvenir).titre} ».` });
          break;
        case 'refuse': {
          const textes = {
            'hors-carnet': 'Ces deux œuvres doivent d’abord être dans votre carnet.',
            'meme-oeuvre': 'Choisissez une autre œuvre à relier.',
            'musee-complet': 'Tous les souvenirs sont retrouvés : votre musée est complet.',
          } as const;
          ui.annoncer({ genre: 'info', texte: textes[resultat.raison] });
          break;
        }
      }
    } finally {
      occupe = false;
      rafraichir();
    }
  }

  function ouvrirCartel(id: Id): void {
    const etat = partie.etatVisuel(id);
    if (!etat) return;
    const actions: ActionsCartel = {};
    if (!visite && etat === 'trouvee' && dansLeCarnet(id)) {
      if (retenue === null || retenue === id) {
        actions.retenir = () => {
          retenue = id;
          ui.fermerCartel();
          cartelOuvert = null;
          rafraichir();
          void scene.revenirAuCentre(null);
        };
      } else if (!occupe) {
        const a = retenue;
        actions.relier = () => void relier(a, id);
      }
    }
    cartelOuvert = id;
    ui.afficherCartel(oeuvre(id), etat, etat === 'fantome' ? partie.motsVisibles(id) : null, actions);
  }

  /** Une réussite dans l'ombre que le joueur est allé voir s'allume et rejoint le carnet. Renvoie true si elle est nouvelle. */
  function decouvrir(id: Id): boolean {
    if (visite || !partie.decouvrir(id)) return false;
    son.jouer('decouverte');
    void scene.majOeuvre(id, 'trouvee', true);
    ui.annoncer({ genre: 'decouverte', oeuvre: oeuvre(id) });
    enregistrer();
    rafraichir();
    return true;
  }

  /** Ouvrir une œuvre : une réussite dans l'ombre se découvre d'abord. Jamais de lien ici. */
  function ouvrir(id: Id): void {
    if (partie.etatVisuel(id) === 'ombre') decouvrir(id);
    ouvrirCartel(id);
  }

  /** Toucher une œuvre (en 3D ou dans le carnet) : avec une œuvre retenue, le lien se fait tout de suite. */
  function toucherOeuvre(id: Id): void {
    if (!visite && retenue && retenue !== id && partie.etatVisuel(id) === 'trouvee' && dansLeCarnet(id)) {
      void relier(retenue, id);
      return;
    }
    ouvrir(id);
  }

  scene.surSelection(toucherOeuvre);
  ui.surSelectionCarnet((id) => {
    const pointDeVue = scene.pointDeVueDe(id);
    if (pointDeVue) void scene.allerA(pointDeVue);
    toucherOeuvre(id);
  });
  ui.surAllerOeuvre(async (id) => {
    const pointDeVue = scene.pointDeVueDe(id);
    if (pointDeVue) await scene.allerA(pointDeVue);
    ouvrir(id);
  });
  ui.surFermetureCartel(() => {
    cartelOuvert = null;
    void scene.revenirAuCentre(null);
  });
  ui.surLacher(() => {
    retenue = null;
    rafraichir();
  });
  scene.surApproche((id) => void decouvrir(id));
  scene.surChangementDeSalle(() => rafraichir());
  scene.surDeplacement((position) => ui.majPosition(position));
  // Une feuille ouverte en bas : la scène recentre l'œuvre dans la part visible au-dessus.
  ui.surFeuilleBasse((fraction) => scene.reserverBas(Math.min(0.7, fraction)));
  ui.surAllerSalle((id) => void scene.allerA(`${id}:centre`));
  ui.surInaugurer(async () => {
    const nom = await ui.demanderNom();
    if (!nom) return;
    const fragment = partie.inaugurer(nom);
    enregistrer();
    ui.afficherInvitation(`${sansFragment()}#${fragment}`, partie.plaque());
  });
  ui.surCreerMonMusee(() => {
    location.assign(sansFragment());
  });
  ui.surRecommencer(() => {
    effacerSauvegarde();
    location.assign(sansFragment());
  });
  addEventListener('hashchange', () => location.reload());

  // ───────── Temps de visite : compté page visible, sauvegardé toutes les 10 s ─────────
  ui.majTemps(partie.etat().duree);
  if (!visite) {
    let secondes = 0;
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      partie.compterTemps(1);
      ui.majTemps(partie.etat().duree);
      if (++secondes % 10 === 0) enregistrer();
    }, 1000);
  }

  // Les cartels 3D sont dessinés sur canvas : leurs polices doivent être chargées avant (1,5 s au plus).
  await Promise.race([
    Promise.all([document.fonts.load('700 32px "Fraunces Variable"'), document.fonts.load('400 16px "Atkinson Hyperlegible"')]),
    new Promise((resoudre) => setTimeout(resoudre, 1500)),
  ]).catch(() => undefined);
  scene.monter(partie.plan(), etatVisuel, oeuvre);
  rafraichir();

  // ───────── Tutoriel : à chaque arrivée sur une nouvelle partie, sauf masqué explicitement ou après « Recommencer » ─────────
  const tutorielMasque = () => lirePreference('tutoriel') === 'masque';
  ui.definirTutoriel(!tutorielMasque());
  const arreterTutoriel = () => {
    tutorielEnCours = false;
    ui.tutoriel(null);
  };
  ui.surTutoriel((actif) => {
    ecrirePreference('tutoriel', actif ? null : 'masque');
    ui.definirTutoriel(actif);
    if (!actif) arreterTutoriel();
  });
  ui.surFinTutoriel(arreterTutoriel);

  const etapeTutoriel = (): EtapeTutoriel | null => {
    if (occupe) return null;
    if (partie.etat().retrouves.length > 0) {
      return { texte: 'Votre premier souvenir est revenu, et une salle avec lui. Les étiquettes des fantômes disent quoi relier ; le plan vous mène partout.', cible: null, finale: true };
    }
    if (cartelOuvert === hall.fantome) {
      fantomeVu = true;
      return { texte: `Ses étiquettes disent ce qu’il évoque. Fermez ce cartel et touchez ${titreCourt(premiere)} : il en parle.`, cible: null, finale: false };
    }
    if (cartelOuvert && cartelOuvert !== hall.fantome) return { texte: 'Touchez « Relier » pour retenir cette œuvre.', cible: null, finale: false };
    // La caméra ne tourne jamais seule : si l'œuvre à toucher est hors champ, on invite à regarder autour.
    const vers = (id: Id, texte: string): EtapeTutoriel => {
      const cible = scene.positionEcran(id);
      return { texte: cible ? texte : `${texte} Glissez pour regarder autour de vous.`, cible, finale: false };
    };
    if (retenue) {
      const autre = retenue === premiere ? seconde : premiere;
      return vers(autre, `Touchez maintenant ${titreCourt(autre)} : le lien se fait tout seul.`);
    }
    if (!fantomeVu) return vers(hall.fantome, 'Ce fantôme est un souvenir effacé. Touchez-le pour le découvrir.');
    return vers(premiere, `Touchez ${titreCourt(premiere)}, puis « Relier ».`);
  };
  const animerTutoriel = () => {
    if (!tutorielEnCours) return;
    ui.tutoriel(etapeTutoriel());
    requestAnimationFrame(animerTutoriel);
  };
  const titreCourt = (id: Id) => oeuvre(id).titre.replace(/^(L’|Le |La |Les )/u, (article) => article.toLowerCase());

  if (visite) {
    ui.modeVisite(partie.etat().nom ?? 'Musée sans nom');
    return;
  }
  if (partie.etat().retrouves.length > 0) return;
  const premiereArrivee = !lireSession('tutoriel-vu');
  if (premiereArrivee) await ui.intro();
  if (premiereArrivee && !tutorielMasque()) {
    ecrireSession('tutoriel-vu', '1');
    tutorielEnCours = true;
    animerTutoriel();
  } else {
    ui.annoncer({ genre: 'info', texte: AIDE_PREMIER_LIEN, persistante: true });
  }
}

/** Les deux réussites du hall dont le lien fait retrouver son fantôme : c'est le premier lien guidé. */
function premiereRecette(fantome: Id, reussites: readonly Id[]): [Id, Id] {
  const recette = DONNEES.recettes.find((r) => r.donne === fantome && reussites.includes(r.a) && reussites.includes(r.b));
  if (!recette) throw new Error('Le hall n’a pas de recette pour son fantôme');
  return [recette.a, recette.b];
}

demarrer().catch((erreur: unknown) => {
  console.error(erreur);
  montrerErreur('Le musée n’a pas pu s’ouvrir sur cet appareil. Essayez un navigateur récent, avec WebGL activé.');
});
