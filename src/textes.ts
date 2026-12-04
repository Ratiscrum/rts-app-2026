/**
 * Tous les textes que le joueur lit, au même endroit, pour qu'ils restent dans le lore et dans le même ton :
 * revenu du monde de 2046 avec des souvenirs flous, le joueur bâtit ce musée pour montrer aux Nuitudiants
 * le futur qu'il a vu. Phrases simples et claires, compréhensibles sans connaître le sujet ; jamais d'urgence
 * ni de peur d'oublier. Vocabulaire : GLOSSARY.md (« fiche », jamais « cartel »).
 */
import { SOUVENIRS_POUR_INAUGURER } from './contracts';

/** Textes du déroulé, utilisés par `src/main.ts`. */
export const TEXTES_JEU = {
  aidePremierLien: 'Pour retrouver un souvenir flou du futur, reliez deux réussites d’aujourd’hui qui vont ensemble : touchez-en une, puis « Relier », puis l’autre, puis « Relier à… ».',
  unInstant: 'Un instant, un souvenir revient.',
  dejaRetrouve: (titre: string) => `Ces deux œuvres mènent à un souvenir déjà retrouvé : « ${titre} ».`,
  refus: {
    'hors-carnet': 'Ces deux œuvres doivent d’abord être dans votre carnet.',
    'meme-oeuvre': 'Choisissez une autre œuvre.',
    'musee-complet': 'Tous vos souvenirs sont revenus. Votre musée est complet !',
    'deja-essaye': 'Vous avez déjà essayé ces deux œuvres ensemble. Essayez-en une autre.',
  },
  erreurOuverture: 'Le musée ne s’ouvre pas sur cet appareil. Essayez un navigateur récent, avec WebGL activé.',
  affichagePerdu: 'L’affichage du musée s’est arrêté. Rechargez la page : votre partie est gardée.',
  recharger: 'Recharger',
  rienAvec: (titre: string) => `« ${titre} » ne va avec aucune œuvre pour l’instant. Touchez sa croix, en bas, et essayez-en une autre.`,
  invitationIllisible: 'Cette invitation ne s’ouvre pas : le lien est peut-être incomplet. Voici votre propre musée.',
  nomParDefaut: 'Musée sans nom',
  tutoriel: {
    fantome: 'Voici un souvenir flou du futur, vu en 2046. Touchez-le pour lire ses thèmes.',
    etiquettes: (premiere: string) => `Deux réussites d’aujourd’hui de ces thèmes le font revenir. Fermez la fiche et touchez ${premiere}.`,
    retenir: 'C’est une réussite d’aujourd’hui, bien réelle. Touchez « Relier » pour la garder en main.',
    carnet: (titre: string) => `Il faut une deuxième réussite qui va avec. Ouvrez le carnet et touchez ${titre}.`,
    relierA: 'Ces deux réussites vont ensemble. Touchez « Relier à… » pour faire revenir le souvenir.',
    premiere: (titre: string) => `Touchez ${titre}, qui brille : une réussite d’aujourd’hui.`,
    regarderAutour: 'Glissez pour regarder autour de vous.',
    regarder: {
      doigt: 'Regardez autour de vous : faites glisser votre doigt sur l’écran.',
      souris: 'Regardez autour de vous : faites glisser la souris, ou utilisez les flèches du clavier.',
    },
    fin: 'Ces deux réussites d’aujourd’hui ont fait revenir un souvenir du futur. Une salle s’ouvre avec lui.',
    aRetrouver: `Voici les souvenirs flous qui restent. Avec ${SOUVENIRS_POUR_INAUGURER} souvenirs revenus, vous ouvrez votre musée. Touchez-en un pour lire ses thèmes.`,
  },
} as const;

/** Textes de la scène 3D : panneaux peints dans le musée et description du canvas pour les lecteurs d'écran. */
export const TEXTES_SCENE = {
  canvas: 'Musée en 3D. Flèches pour regarder autour. Le carnet et le plan permettent de tout faire sans viser.',
  ouvertePar: (titre: string) => `ouverte par « ${titre} »`,
  enseigne: 'Ratiscope',
} as const;

/**
 * Textes de l'interface, utilisés par `src/ui`. Les phrases seules : la typographie (espaces fines, guillemets)
 * et la mise en forme restent dans `src/ui`.
 */
export const TEXTES_UI = {
  titrePage: 'Ratiscope',
  embleme: 'Ratiscope',
  intro: {
    phrases: [
      'Cette nuit, vous avez voyagé jusqu’en 2046. Vous y avez vu des inventions qui changent la vie.',
      'De retour en 2026, vos souvenirs de ce futur sont flous.',
      'Vous bâtissez un musée pour montrer aux Nuitudiants ce que vous avez vu.',
    ],
    dateFutur: '4 décembre 2046',
    datePresent: '3 décembre 2026',
    date: (jour: number, annee: number) => `${jour} décembre ${annee}`,
    suivant: 'Continuer',
    passer: 'Passer',
    compte: (n: number, total: number) => `${n} / ${total}`,
  },
  objectif: {
    compte: 'souvenirs',
    compteUn: 'souvenir',
    ariaSans: (n: number) => `${n} souvenir${n > 1 ? 's' : ''} retrouvé${n > 1 ? 's' : ''}`,
    aria: (n: number, total: number) => `Objectif : ${n} souvenir${n > 1 ? 's' : ''} retrouvé${n > 1 ? 's' : ''} sur ${total}. Ensuite, inaugurez votre musée pour les Nuitudiants`,
    nomAria: (nom: string) => `${nom} : ouvrir la page du musée`,
    batir: 'Bâtir votre musée',
    visite: 'Vous visitez',
    visiteAnnonce: (nom: string) => `Vous visitez « ${nom} ».`,
  },
  options: {
    groupe: 'Options',
    son: 'Son',
    pleinEcran: 'Plein écran',
    quitterPleinEcran: 'Quitter le plein écran',
    menu: 'Menu',
    aide: 'Comment jouer',
    revoirIntro: 'Revoir l’intro et le tutoriel',
    aPropos: 'À propos',
    recommencer: 'Recommencer une partie',
  },
  aide: {
    titre: 'Comment jouer',
    etapes: [
      'Touchez une œuvre, puis « Relier ». Touchez une autre œuvre, puis « Relier à… » dans sa fiche. Si elles vont ensemble, un souvenir revient.',
      'Le souvenir apparaît sur son socle. Une nouvelle salle s’ouvre.',
      'Les thèmes d’un souvenir flou disent quelles œuvres relier. Si deux œuvres ne vont pas ensemble, vous recevez un indice.',
      (n: number) => `Après ${n} souvenirs retrouvés, inaugurez votre musée. Partagez l’invitation pour le montrer aux Nuitudiants.`,
    ],
    gestes: 'Glissez pour regarder autour de vous. Touchez le sol ou une porte pour avancer. Touchez une salle du plan pour y aller. Au clavier : les flèches.',
  },
  aPropos: {
    titre: 'À propos',
    origine: ' a été créé par l’équipe Ratiscrum pendant La Nuit de l’Info 2026, sur le sujet « le musée des réussites de l’Humanité ».',
    faits: 'Les réussites de 2006 à 2026 sont des faits réels. Chaque fiche a son lien « Source ». Les souvenirs de 2027 à 2046 sont imaginés : un futur possible, et optimiste.',
    donnees: 'Aucune donnée ne quitte votre appareil. Votre partie reste dans ce navigateur. L’invitation contient tout le musée.',
    credits: 'Crédits',
    licences: 'Polices Fraunces et Atkinson Hyperlegible (SIL Open Font License) ; three.js (licence MIT).',
    equipe: 'L’équipe Ratiscrum',
    equipeAdresse: 'https://ratiscrum.fr',
  },
  recommencer: {
    titre: 'Recommencer une partie ?',
    texte: 'Votre musée sera supprimé de ce navigateur. Vous ne pourrez pas le récupérer.',
    valider: 'Recommencer',
  },
  fermer: 'Fermer',
  annuler: 'Annuler',
  continuer: 'Continuer',
  paire: {
    groupe: 'Les deux œuvres à relier',
    choisir: 'Choisissez une deuxième œuvre',
    ouvrir: (titre: string) => `Ouvrir la fiche de « ${titre} »`,
    vider: (titre: string) => `Retirer « ${titre} »`,
  },
  aRetrouver: {
    titre: 'À retrouver',
    toutVoir: 'Tout voir',
    souvenir: (annee: number, themes: string) => `Souvenir flou de ${annee} : ${themes}. Y aller`,
  },
  fiche: {
    fermer: 'Fermer la fiche',
    nature: { fantome: 'Souvenir flou', ombre: 'Dans l’ombre', reussite: 'Réussite', souvenir: 'Souvenir' },
    titreEfface: 'Titre encore flou',
    motEfface: '(mot flou)',
    evoque: 'Ce souvenir parle de : ',
    recit: 'Votre souvenir',
    etiquettes: 'Thèmes',
    source: 'Source',
    sourceN: (n: number) => `Source ${n}`,
    nouvelOnglet: ' (nouvel onglet)',
    relier: 'Relier',
    relierA: (titre: string) => `Relier à « ${titre} »`,
    retrouveAvec: (a: string, b: string) => `Retrouvé en reliant « ${a} » et « ${b} »`,
  },
  souvenirRetrouve: {
    surtitre: (annee: number) => `Souvenir retrouvé · ${annee}`,
    annonce: (titre: string, annee: number) => `Souvenir retrouvé : « ${titre} », ${annee}.`,
  },
  carnet: {
    titre: 'Carnet',
    bouton: 'Carnet',
    fermer: 'Fermer le carnet',
    ouvertePar: (titre: string) => `ouverte par « ${titre} »`,
    ici: 'Vous êtes ici',
    yAller: ', y aller',
    vide: 'Aucune œuvre dans cette salle pour l’instant.',
    flou: 'Souvenir flou, titre encore inconnu, ',
    ombre: 'Œuvre dans l’ombre',
    ombreAria: 'Œuvre dans l’ombre, allez la voir, ',
    etiquettes: 'Thèmes : ',
    retenue: ', dans la paire',
    dejaEssaye: 'déjà essayé',
    onglets: { groupe: 'Que montrer', tout: 'Tout voir', aRetrouver: 'À retrouver' },
    themeCommun: ' (en commun avec l’œuvre retenue)',
    reliees: 'Retrouvé en reliant',
  },
  plan: {
    titre: 'Plan',
    agrandir: 'Agrandir le plan',
    infobulle: 'Plan',
    fermer: 'Fermer le plan',
    aide: 'Touchez une salle pour y aller, ou une œuvre pour la voir.',
    groupe: 'Plan du musée : touchez une salle pour y aller, ou une œuvre pour la voir',
    ici: ', vous êtes ici',
    flous: (n: number) => `, ${n} souvenir${n > 1 ? 's' : ''} flou${n > 1 ? 's' : ''}`,
    nomFlou: 'Souvenir flou',
    nomOmbre: 'Œuvre dans l’ombre',
    legende: { joueur: 'Vous', reussite: 'Réussite', souvenir: 'Souvenir', ombre: 'Dans l’ombre', fantome: 'Souvenir flou', indice: 'Indice' },
  },
  annonces: {
    salle: 'Une salle s’ouvre',
    salleTexte: (titre: string) => ` · ouverte par « ${titre} »`,
    salleDire: (nom: string, titre: string) => `Une salle s’ouvre : ${nom}, ouverte par « ${titre} ».`,
    yAller: 'Y aller',
    allerA: (nom: string) => `Aller : ${nom}`,
    indice: 'Indice',
    decouverte: 'Réussite découverte',
    decouverteTexte: (titre: string) => ` « ${titre} » rejoint votre carnet.`,
    aide: 'Premier lien',
    fermer: (quoi: string) => `Fermer : ${quoi}`,
    fermerAnnonce: 'Fermer l’annonce',
    compris: 'Compris',
  },
  indice: {
    theme: (etiquette: string) => `qui parle ${/^[aeiouyhâàéèêîïôûœ]/i.test(etiquette) ? `d’${etiquette}` : `de ${etiquette}`}`,
    manque: (theme: string) => `Il vous manque une œuvre ${theme}.`,
    cherchez: (dansLaSalle: string) => `Cherchez ${dansLaSalle}.`,
    oeuvre: (ombre: boolean, deLaSalle: string, theme: string) => `Une œuvre ${ombre ? 'encore dans l’ombre ' : ''}${deLaSalle}, ${theme}.`,
    gardez: (titre: string, phrase: string) => `Gardez « ${titre} » : ${phrase}`,
  },
  tutoriel: {
    surtitre: 'Premier lien',
    compris: 'Compris',
    suivant: 'Suivant',
    passer: 'Passer le tutoriel',
    passerCourt: 'Passer',
    ici: 'touchez ici',
    confirmerTitre: 'Passer le tutoriel ?',
    confirmerTexte: 'Vous pourrez le revoir quand vous voulez, depuis le menu.',
    confirmerValider: 'Passer',
  },
  nom: {
    titre: 'Inaugurer votre musée',
    texte: 'Donnez un nom à votre musée. Il sera écrit sur la plaque d’entrée.',
    etiquette: 'Nom du musée',
    compte: (n: number, max: number) => `${n} / ${max}`,
    valider: 'Inaugurer',
  },
  pageMusee: {
    surtitre: 'Votre musée',
    complet: 'Musée complet',
    fondateur: 'Le premier souvenir',
    plan: 'Le plan',
    duree: 'Temps de visite',
    souvenirs: 'Souvenirs retrouvés',
    reussites: 'Réussites découvertes',
    restants: (souvenirs: number, reussites: number) =>
      souvenirs + reussites === 0
        ? 'Tout est retrouvé. Votre musée est complet !'
        : `Il reste ${souvenirs} souvenir${souvenirs > 1 ? 's' : ''} et ${reussites} réussite${reussites > 1 ? 's' : ''} à trouver.`,
    invitation: 'Invitation à partager',
    copier: 'Copier',
    copie: 'Adresse copiée.',
    selection: 'Adresse sélectionnée : copiez-la avec votre clavier ou un appui long.',
    partager: 'Partager',
    continuer: 'Continuer la visite',
  },
} as const;
