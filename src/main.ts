import './style.css';
import type { ActionsFiche, EtapeTutoriel, EtatVisuel, Id, Oeuvre, PageMusee, Partie, SectionCarnet } from './contracts';
import { SOUVENIRS_POUR_INAUGURER } from './contracts';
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
  let dernierePiste: Id | null = null;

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

  const paireDe = (souvenir: Id): [Oeuvre, Oeuvre] | undefined => {
    const p = partie.etat().retrouves.find((r) => r.souvenir === souvenir)?.paire;
    return p ? [oeuvre(p[0]), oeuvre(p[1])] : undefined;
  };
  const sections = (): SectionCarnet[] => {
    const paires: Record<Id, [Oeuvre, Oeuvre]> = {};
    for (const r of partie.etat().retrouves) if (r.paire) paires[r.souvenir] = [oeuvre(r.paire[0]), oeuvre(r.paire[1])];
    return partie.plan().salles.map((s) => {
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

  const majProgression = () => ui.majProgression(partie.etat().retrouves.length, !visite && partie.peutInaugurer(), partie.etat().nom);

  const rafraichir = () => {
    ui.majCarnet(sections(), retenue);
    const essayes = retenue ? partie.etat().carnet.filter((id) => id !== retenue && partie.dejaEssaye(retenue as Id, id)) : [];
    ui.majPaire(retenue ? oeuvre(retenue) : null, seconde ? oeuvre(seconde) : null, essayes);
    majProgression();
    ui.majPlan(partie.plan(), scene.salleCourante(), etats());
    scene.definirRetenue(retenue);
  };

  // ───────── Guidage : un chemin de lumière vers une œuvre utile quand le joueur piétine ─────────
  const guider = (id: Id | null) => {
    cibleDuGuide = id;
    scene.guider(id);
  };
  const progresser = () => {
    secondesSansAvancee = 0;
    ratesDAffilee = 0;
    guider(null);
  };
  const verifierSiBloque = () => {
    if (visite || tutorielEnCours || occupe || cibleDuGuide) return;
    const bloque = secondesSansAvancee > DELAI_AVANT_GUIDE || ratesDAffilee >= RATES_AVANT_GUIDE;
    if (!bloque) return;
    const cible = dernierePiste && partie.etatVisuel(dernierePiste) ? dernierePiste : (partie.suggestion()?.oeuvre ?? null);
    if (cible) guider(cible);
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
      invitation: `${sansFragment()}#${fragment}`,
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
      const resultat = partie.lier(a, b, scene.salleCourante());
      // Sauvegarde immédiate : un rechargement ou une mise en veille pendant l'animation ne perd rien.
      enregistrer();
      majProgression();
      // Un lien réussi vide la paire ; sinon on garde la première œuvre pour en essayer une autre.
      if (resultat.genre === 'retrouve') retenue = null;
      seconde = null;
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
          // Le souvenir d'abord ; « Continuer » mène ensuite à la porte qu'il déverrouille.
          await ui.afficherSouvenirRetrouve(souvenir);
          son.jouer('salle');
          ui.annoncer({ genre: 'salle', salle: resultat.nouvelleSalle, ouvertePar: souvenir });
          await scene.montrerNouvelleSalle(resultat.nouvelleSalle, etatVisuel, oeuvre);
          break;
        }
        case 'indice': {
          ratesDAffilee++;
          dernierePiste = resultat.piste.oeuvre;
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
      rafraichir();
    }
    // L'inauguration se propose d'elle-même une fois la porte ouverte ; le dernier souvenir ouvre la page « Musée complet ».
    const etat = partie.etat();
    if (!visite && etat.nom === null && etat.retrouves.length === SOUVENIRS_POUR_INAUGURER) await inaugurer();
    else if (!visite && etat.nom !== null && pageDuMusee()?.complet) ouvrirPageDuMusee();
  }

  function ouvrirFiche(id: Id): void {
    const etat = partie.etatVisuel(id);
    if (!etat) return;
    const actions: ActionsFiche = {};
    if (!visite && etat === 'trouvee' && dansLeCarnet(id) && !occupe) {
      if (retenue && retenue !== id) {
        // Ouvrir la fiche d'une autre œuvre la place dans la paire, à côté de la première.
        seconde = id;
        const a = retenue;
        actions.relier = () => void relier(a, id);
      }
      if (retenue !== id) {
        actions.retenir = () => {
          retenue = id;
          seconde = null;
          ui.fermerFiche();
          ficheOuverte = null;
          rafraichir();
          void scene.revenirAuCentre(null);
        };
      }
    }
    ficheOuverte = id;
    if (id === cibleDuGuide) guider(null);
    rafraichir();
    ui.afficherFiche(oeuvre(id), etat, etat === 'fantome' ? partie.motsVisibles(id) : null, actions, paireDe(id));
  }

  /** Une réussite dans l'ombre que le joueur est allé voir s'allume et rejoint le carnet. */
  function decouvrir(id: Id): void {
    if (visite || !partie.decouvrir(id)) return;
    son.jouer('decouverte');
    void scene.majOeuvre(id, 'trouvee', true);
    ui.annoncer({ genre: 'decouverte', oeuvre: oeuvre(id) });
    if (id === cibleDuGuide) guider(null);
    enregistrer();
    rafraichir();
  }

  /** Toucher une œuvre, où que ce soit : une réussite dans l'ombre se découvre, puis sa fiche s'ouvre. On relie depuis la fiche. */
  function ouvrir(id: Id): void {
    if (partie.etatVisuel(id) === 'ombre') decouvrir(id);
    ouvrirFiche(id);
  }

  const allerEtOuvrir = async (id: Id) => {
    const pointDeVue = scene.pointDeVueDe(id);
    if (pointDeVue) await scene.allerA(pointDeVue);
    ouvrir(id);
  };

  scene.surSelection(ouvrir);
  ui.surSelectionCarnet((id) => void allerEtOuvrir(id));
  ui.surAllerOeuvre((id) => void allerEtOuvrir(id));
  ui.surFermetureFiche(() => {
    ficheOuverte = null;
    void scene.revenirAuCentre(null);
  });
  ui.surOuvrirCase((id) => void allerEtOuvrir(id));
  ui.surViderCase((indexCase) => {
    if (indexCase === 0) retenue = seconde;
    seconde = null;
    rafraichir();
  });
  ui.surRelierPaire(() => {
    if (retenue && seconde) void relier(retenue, seconde);
  });
  ui.definirVignettes((id) => scene.vignette(id));
  scene.surApproche(decouvrir);
  scene.surChangementDeSalle(() => rafraichir());
  scene.surDeplacement((position) => ui.majPosition(position));
  // Une fiche ouverte en bas : la scène recentre l'œuvre dans la part visible au-dessus.
  ui.surFeuilleBasse((fraction) => scene.reserverBas(Math.min(0.7, fraction)));
  ui.surAllerSalle((id) => void scene.entrerDans(id));
  ui.surInaugurer(() => void inaugurer());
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
  ui.majTemps(partie.etat().duree);
  if (!visite) {
    let secondes = 0;
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      partie.compterTemps(1);
      secondesSansAvancee++;
      ui.majTemps(partie.etat().duree);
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
  const vers = (id: Id, texte: string): EtapeTutoriel => {
    const cible = scene.positionEcran(id);
    const maintenant = performance.now();
    if (horsChamp.id !== id) horsChamp = { id, valeur: cible === null, depuis: 0 };
    else if ((cible === null) === horsChamp.valeur) horsChamp.depuis = 0;
    else if (!horsChamp.depuis) horsChamp.depuis = maintenant;
    else if (maintenant - horsChamp.depuis > DELAI_HORS_CHAMP) horsChamp = { id, valeur: cible === null, depuis: 0 };
    return { texte: horsChamp.valeur ? `${texte} ${t.regarderAutour}` : texte, cible, finale: false };
  };
  const etapeTutoriel = (): EtapeTutoriel | null => {
    if (occupe) return null;
    if (partie.etat().retrouves.length > 0) return { texte: t.fin, cible: null, finale: true };
    if (ficheOuverte === hall.fantome) {
      fantomeVu = true;
      return { texte: t.etiquettes(titreCourt(premiere)), cible: null, finale: false };
    }
    if (retenue) {
      const autre = retenue === premiere ? secondeDuHall : premiere;
      return ficheOuverte === autre ? { texte: t.seconde(titreCourt(autre)), cible: null, finale: false, element: 'relier' } : vers(autre, t.seconde(titreCourt(autre)));
    }
    if (ficheOuverte) return { texte: t.retenir, cible: null, finale: false, element: 'relier' };
    if (!fantomeVu) return vers(hall.fantome, t.fantome);
    // Juste après le fantôme : présenter le carnet, d'où l'on peut aussi ouvrir la première œuvre.
    return { ...vers(premiere, t.carnet(titreCourt(premiere))), element: 'carnet' };
  };
  /** L'œuvre que l'étape demande de toucher, pour son halo en 3D. */
  const oeuvreDeLEtape = (): Id | null => {
    if (occupe || partie.etat().retrouves.length > 0 || ficheOuverte) return null;
    if (retenue) return retenue === premiere ? secondeDuHall : premiere;
    return fantomeVu ? premiere : hall.fantome;
  };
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
    tutorielEnCours = true;
    animerTutoriel();
  };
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
