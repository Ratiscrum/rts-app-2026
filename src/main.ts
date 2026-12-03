import './style.css';
import type { ActionsCartel, Id, Partie } from './contracts';
import { lireInvitation, nouvellePartie, reprendrePartie } from './core';
import { DONNEES } from './data';
import { chargerSauvegarde, effacerSauvegarde, sauvegarder } from './sauvegarde';
import { creerScene } from './scene';
import { fabriquerSculpture } from './sculptures';
import { creerInterface } from './ui';

const AIDE_PREMIER_LIEN = 'Touchez une œuvre pour la retenir, puis une autre pour les relier.';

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
  const totalSouvenirs = DONNEES.oeuvres.filter((o) => o.nature === 'souvenir').length;

  const scene = creerScene(conteneurScene, {
    mobile,
    mouvementReduit,
    fabriqueSculpture: (oeuvre) => fabriquerSculpture(oeuvre, mobile),
  });
  const ui = creerInterface(conteneurUi);
  ui.definirEtiquettes(DONNEES.etiquettes);

  const oeuvre = (id: Id) => partie.oeuvre(id);
  const etatVisuel = (id: Id) => partie.etatVisuel(id);
  const salle = (id: string) => {
    const trouvee = partie.plan().salles.find((s) => s.id === id);
    if (!trouvee) throw new Error(`Salle inconnue : ${id}`);
    return trouvee;
  };

  const salleDe = (id: Id): string | null => partie.plan().salles.find((s) => s.socles.some((socle) => socle.oeuvre === id))?.id ?? null;

  let retenue: Id | null = null;
  let occupe = false;
  let aideVisible = !visite && partie.etat().retrouves.length === 0;

  const enregistrer = () => {
    if (!visite) sauvegarder(partie.etat());
  };

  const fantomes = (): Id[] =>
    partie.plan().salles.flatMap((s) => s.socles.map((socle) => socle.oeuvre)).filter((id) => partie.etatVisuel(id) === 'fantome');

  const rafraichir = () => {
    ui.majCarnet(partie.etat().carnet.map(oeuvre), retenue, fantomes().map(oeuvre));
    ui.majRetenue(retenue ? oeuvre(retenue) : null);
    ui.majProgression(partie.etat().retrouves.length, totalSouvenirs, !visite && partie.peutInaugurer());
    ui.majPlan(partie.plan(), scene.salleCourante(), fantomes());
    scene.definirRetenue(retenue);
  };

  async function relier(a: Id, b: Id): Promise<void> {
    if (occupe) {
      ui.annoncer({ genre: 'info', texte: 'Un instant : un souvenir se recompose.' });
      return;
    }
    occupe = true;
    ui.fermerCartel();
    retenue = null;
    rafraichir();
    try {
      const resultat = partie.lier(a, b, scene.salleCourante());
      // Sauvegarde immédiate : un rechargement ou une mise en veille pendant l'animation ne perd rien.
      enregistrer();
      switch (resultat.genre) {
        case 'retrouve': {
          if (aideVisible) aideVisible = false;
          const ici = scene.salleCourante();
          const nouvelle = resultat.nouvelleSalle;
          const pointDeVueSouvenir = scene.pointDeVueDe(resultat.souvenir);
          await scene.filDeLumiere(a, b, true);
          if (pointDeVueSouvenir) {
            // La caméra ne se déplace que dans la salle courante, pour ne jamais traverser un mur.
            if (salleDe(resultat.souvenir) === ici) await scene.allerA(pointDeVueSouvenir);
            await scene.majOeuvre(resultat.souvenir, 'trouvee', true);
          }
          ui.annoncer({ genre: 'retrouve', oeuvre: oeuvre(resultat.souvenir), salle: nouvelle });
          const naissance = scene.ajouterSalle(nouvelle, etatVisuel, oeuvre);
          if (nouvelle.parent === ici) void scene.allerA(`${ici}:porte:${nouvelle.id}`);
          await naissance;
          break;
        }
        case 'indice': {
          await scene.filDeLumiere(a, b, false);
          scene.signaler(resultat.fantome);
          ui.annoncer({ genre: 'indice', fantome: oeuvre(resultat.fantome), salle: salle(resultat.salle), etiquettes: resultat.etiquettesCommunes, proche: resultat.proche });
          break;
        }
        case 'deja-retrouve':
          ui.annoncer({ genre: 'info', texte: `Ce lien mène à un souvenir déjà retrouvé : ${oeuvre(resultat.souvenir).titre}.` });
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
    if (!visite && etat === 'trouvee' && partie.etat().carnet.includes(id)) {
      if (retenue === null || retenue === id) {
        actions.retenir = () => {
          retenue = id;
          ui.fermerCartel();
          rafraichir();
        };
      } else if (!occupe) {
        const a = retenue;
        actions.relier = () => void relier(a, id);
      }
    }
    const pointDeVue = scene.pointDeVueDe(id);
    if (pointDeVue) {
      actions.aller = () => {
        ui.fermerCartel();
        void scene.allerA(pointDeVue);
      };
    }
    ui.afficherCartel(oeuvre(id), etat, etat === 'fantome' ? partie.motsVisibles(id) : null, actions);
  }

  scene.surSelection(ouvrirCartel);
  ui.surSelectionCarnet(ouvrirCartel);
  ui.surLacher(() => {
    retenue = null;
    rafraichir();
  });
  scene.surApproche((id) => {
    if (visite || !partie.decouvrir(id)) return;
    void scene.majOeuvre(id, 'trouvee', true);
    ui.annoncer({ genre: 'decouverte', oeuvre: oeuvre(id) });
    enregistrer();
    rafraichir();
  });
  scene.surChangementDeSalle(() => rafraichir());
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

  // Les cartels 3D sont dessinés sur canvas : leurs polices doivent être chargées avant (1,5 s au plus).
  await Promise.race([
    Promise.all([document.fonts.load('700 32px "Fraunces Variable"'), document.fonts.load('400 16px "Atkinson Hyperlegible"')]),
    new Promise((resoudre) => setTimeout(resoudre, 1500)),
  ]).catch(() => undefined);
  scene.monter(partie.plan(), etatVisuel, oeuvre);
  rafraichir();

  if (visite) {
    ui.modeVisite(partie.etat().nom ?? 'Musée sans nom');
  } else if (aideVisible) {
    await ui.intro();
    await faireLeTourDuHall(scene, DONNEES.hall.reussites);
    ui.annoncer({ genre: 'info', texte: AIDE_PREMIER_LIEN, persistante: true });
  }
}

/** Premier regard : la caméra passe devant chaque réussite du hall puis revient face au fantôme. Un toucher l'interrompt. */
async function faireLeTourDuHall(scene: ReturnType<typeof creerScene>, reussites: readonly Id[]): Promise<void> {
  let interrompu = false;
  const interrompre = () => {
    interrompu = true;
  };
  addEventListener('pointerdown', interrompre, { once: true });
  addEventListener('keydown', interrompre, { once: true });
  for (const id of reussites) {
    const pointDeVue = scene.pointDeVueDe(id);
    if (interrompu || !pointDeVue) break;
    await scene.allerA(pointDeVue);
    await new Promise((resoudre) => setTimeout(resoudre, 700));
  }
  if (!interrompu) await scene.allerA('hall:centre');
  removeEventListener('pointerdown', interrompre);
  removeEventListener('keydown', interrompre);
}

demarrer().catch((erreur: unknown) => {
  console.error(erreur);
  montrerErreur('Le musée n’a pas pu s’ouvrir sur cet appareil. Essayez un navigateur récent, avec WebGL activé.');
});
