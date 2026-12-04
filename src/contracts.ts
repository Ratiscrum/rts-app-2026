/**
 * Contrat partagé entre les modules. Seul l'orchestrateur le modifie : un changement ici casse
 * le travail des autres chantiers. Vocabulaire : GLOSSARY.md. Règles du jeu : docs/SPEC.md.
 *
 * Repère du monde : 1 unité = 1 mètre, y vers le haut, sol à y = 0.
 * Directions : n = -z, s = +z, e = +x, o = -x.
 * La cellule (x, z) de la grille couvre [x·TAILLE_CELLULE, (x+1)·TAILLE_CELLULE] × [z·TAILLE_CELLULE, (z+1)·TAILLE_CELLULE].
 */
import type { Object3D } from 'three';

// ───────────────────────────── Jeu de données ─────────────────────────────

/** Identifiant d'œuvre : kebab-case ASCII, unique parmi toutes les œuvres. */
export type Id = string;

interface OeuvreCommune {
  id: Id;
  /** 40 caractères au plus (lisible sur mobile). */
  titre: string;
  annee: number;
  /** Une ou deux phrases, 220 caractères au plus. */
  cartel: string;
  /** 2 à 5 identifiants d'étiquettes du vocabulaire. */
  etiquettes: string[];
  /** Un seul emoji : carnet, cartel et sculpture générique. */
  emoji: string;
}

/** Fait réel, 2006 à 2026. */
export interface Reussite extends OeuvreCommune {
  nature: 'reussite';
  /** Au moins une URL https qui prouve le fait. */
  sources: string[];
}

/** Avancée imaginée, 2027 à 2046. */
export interface Souvenir extends OeuvreCommune {
  nature: 'souvenir';
  /** Ce dont le joueur se souvient en le retrouvant : 2 à 3 phrases à la première personne, 80 à 420 caractères. */
  recit: string;
}

export type Oeuvre = Reussite | Souvenir;

/** Une paire d'œuvres (non ordonnée) dont le lien fait retrouver le souvenir `donne`. */
export interface Recette {
  a: Id;
  b: Id;
  donne: Id;
}

export interface Etiquette {
  /** kebab-case ASCII */
  id: string;
  /** Forme affichée au joueur, accentuée, en minuscules : « énergie ». */
  libelle: string;
}

/**
 * Contenu du hall d'entrée : 3 réussites trouvées d'office et un fantôme qu'une recette entre deux d'entre elles fait
 * retrouver. Chaque nouvelle partie tire le sien ; celui du jeu de données ne sert qu'aux sauvegardes anciennes.
 */
export interface Hall {
  reussites: [Id, Id, Id];
  fantome: Id;
}

export interface JeuDeDonnees {
  oeuvres: Oeuvre[];
  recettes: Recette[];
  etiquettes: Etiquette[];
  hall: Hall;
}

// ───────────────────────────── Plan du musée ─────────────────────────────

export const TAILLE_CELLULE = 7.5;
export const HAUTEUR_PLAFOND = 4.5;
export const HAUTEUR_YEUX = 1.6;

export type Direction = 'n' | 'e' | 's' | 'o';

export interface Cellule {
  x: number;
  z: number;
}

/** Porte ouverte entre deux salles, au milieu du bord `direction` de la cellule `cellule` (coordonnées du monde). */
export interface Ouverture {
  cellule: Cellule;
  direction: Direction;
  versSalle: string;
}

export type RoleSocle = 'fantome' | 'reussite';

export interface Socle {
  /** `${salle}:${index}` */
  id: string;
  /** Position du pied du socle, monde. */
  position: [number, number, number];
  /** Angle (radians, autour de y) vers lequel l'œuvre fait face ; 0 = regarde vers +z. */
  orientation: number;
  oeuvre: Id;
  role: RoleSocle;
}

export interface PointDeVue {
  /** `${salle}:centre`, `${salle}:socle:${index}` ou `${salle}:porte:${autreSalle}` */
  id: string;
  salle: string;
  /** Position de l'œil, monde (y = HAUTEUR_YEUX). */
  position: [number, number, number];
  /** Point regardé, monde. */
  regard: [number, number, number];
  /** Présent pour un point de vue devant un socle. */
  socle?: string;
  /** Présent pour un point de vue sur le seuil d'une porte : la salle de l'autre côté. */
  versSalle?: string;
}

export interface Salle {
  /** 'hall', puis 's1', 's2'… dans l'ordre de création. */
  id: string;
  /** Identifiant du type de salle. */
  type: string;
  forme: 'rect' | 'rotonde';
  /** Affiché au joueur : « Hall d’entrée », puis « Salle 1 », « Salle 2 »… dans l'ordre d'ouverture. */
  nom: string;
  /** Souvenir qui a fait naître la salle ; null pour le hall. */
  souvenir: Id | null;
  /** Salle sur laquelle elle s'emboîte ; null pour le hall. */
  parent: string | null;
  /** Emprise dans la grille du monde. */
  cellules: Cellule[];
  ouvertures: Ouverture[];
  socles: Socle[];
  pointsDeVue: PointDeVue[];
}

export interface Plan {
  salles: Salle[];
}

// ───────────────────────────── Partie ─────────────────────────────

export interface Retrouve {
  souvenir: Id;
  /** Salle où se tenait le joueur quand il a fait le lien. */
  depuis: string;
  /** Les deux œuvres reliées (absent des parties anciennes). */
  paire?: [Id, Id];
}

/** Tout l'état sauvegardé d'une partie. Avec le jeu de données, `graine` + `retrouves` reconstruisent le plan à l'identique. */
export interface EtatPartie {
  version: 1;
  /** Entier non signé 32 bits. */
  graine: number;
  /** Ordre chronologique. */
  retrouves: Retrouve[];
  /** Œuvres trouvées, ordre de découverte (réussites découvertes + souvenirs retrouvés). */
  carnet: Id[];
  /** Fantôme → nombre de mots de son cartel révélés par des indices. */
  revelations: Record<Id, number>;
  /** Fantôme → nombre d'indices reçus ; règle la précision des pistes (absent des sauvegardes anciennes : {}). */
  indices: Record<Id, number>;
  /** Donné à l'inauguration. */
  nom: string | null;
  /** Temps de visite cumulé, en secondes (absent des sauvegardes anciennes : compter 0). */
  duree: number;
  /** Hall tiré au début de la partie (absent des sauvegardes anciennes : celui du jeu de données). */
  hall?: Hall;
  /** Paires déjà essayées sans recette (absent des sauvegardes anciennes : aucune). */
  essais?: [Id, Id][];
}

/**
 * Ce que dit un indice : une œuvre qui manque au fantôme désigné, jamais nommée au joueur, décrite par son thème
 * puis par sa salle, de plus en plus précisément au fil des liens ratés sur ce fantôme.
 */
export interface Piste {
  /** L'œuvre qui manque (sert au calcul, jamais affichée). */
  oeuvre: Id;
  /** Salle où elle se trouve. */
  salle: string;
  /** Une de ses étiquettes, de préférence partagée avec le fantôme. */
  etiquette: Etiquette;
  /** 1 : le thème seulement ; 2 : la salle seulement ; 3 : les deux, et si elle est encore éteinte. */
  precision: 1 | 2 | 3;
  /** L'œuvre est encore dans l'ombre. */
  eteinte: boolean;
  /** L'œuvre du lien raté qui sert vraiment au fantôme (« Gardez … »), sinon null. */
  garder: Id | null;
}

/** État d'une œuvre placée dans le musée, tel que le joueur le voit. */
export type EtatVisuel = 'trouvee' | 'ombre' | 'fantome';

export type ResultatLien =
  | { genre: 'retrouve'; souvenir: Id; nouvelleSalle: Salle }
  /** `proche` : l'une des deux œuvres reliées sert à une recette du fantôme désigné (« vous brûlez »). */
  | { genre: 'indice'; fantome: Id; salle: string; mot: string | null; etiquettesCommunes: Etiquette[]; proche: boolean; piste: Piste }
  | { genre: 'deja-retrouve'; souvenir: Id }
  | { genre: 'refuse'; raison: 'hors-carnet' | 'meme-oeuvre' | 'musee-complet' | 'deja-essaye' };

export interface Partie {
  readonly donnees: JeuDeDonnees;
  etat(): Readonly<EtatPartie>;
  plan(): Readonly<Plan>;
  oeuvre(id: Id): Oeuvre;
  /** null : l'œuvre n'est encore dans aucune salle. */
  etatVisuel(id: Id): EtatVisuel | null;
  /** Réussite dans l'ombre approchée par le joueur : elle rejoint le carnet. Renvoie true si elle est nouvelle. */
  decouvrir(id: Id): boolean;
  /** Un souvenir retrouvé ouvre sa salle à partir de la salle où se trouvait son fantôme (elle s'y emboîte, ou au plus près). */
  lier(a: Id, b: Id): ResultatLien;
  /** Mots du cartel d'un fantôme, null pour un mot encore masqué. */
  motsVisibles(fantome: Id): (string | null)[];
  peutInaugurer(): boolean;
  /** Fixe le nom du musée et renvoie l'invitation : le fragment d'URL, sans '#'. */
  inaugurer(nom: string): string;
  /** Texte de la plaque d'entrée, rédigé à partir de modèles de phrases (nom, souvenirs retrouvés, premier souvenir, temps de visite…). */
  plaque(): string;
  /** Ajoute du temps de visite (secondes, page visible). */
  compterTemps(secondes: number): void;
  /** Le hall de cette partie. */
  hall(): Hall;
  /** Invitation à jour (fragment d'URL sans '#') si le musée est inauguré : elle suit la progression ; sinon null. */
  invitation(): string | null;
  /** Piste vers une œuvre à aller voir, pour guider un joueur bloqué (sans compter d'indice) ; null si le musée est complet. */
  suggestion(): Piste | null;
  /**
   * Un lien qui fait retrouver un fantôme présent, avec deux œuvres posées dans le musée (trouvées ou dans l'ombre), pour le
   * chemin de lumière. `avec` : le lien doit contenir cette œuvre, renvoyée en premier ; null s'il n'y en a aucun.
   */
  lienPossible(avec: Id | null): [Id, Id] | null;
  /** Cette paire a déjà été essayée sans recette (un nouveau lien serait refusé « déjà essayé »). */
  dejaEssaye(a: Id, b: Id): boolean;
}

/** Ce que montre la page du musée, après l'inauguration. */
export interface PageMusee {
  nom: string;
  plan: Readonly<Plan>;
  etats: Readonly<Record<Id, EtatVisuel>>;
  /** Temps de visite, en secondes. */
  duree: number;
  souvenirsRetrouves: Oeuvre[];
  reussitesDecouvertes: number;
  /** Ce qui reste à trouver, en nombre seulement (rien n'est dévoilé). */
  restants: { souvenirs: number; reussites: number };
  /** Texte de la plaque (pour le partage) ; la page ne l'affiche pas. */
  plaque: string;
  /** Adresse complète de l'invitation, à jour. */
  invitation: string;
  /** Le premier souvenir retrouvé : la page montre son récit. */
  fondateur: Oeuvre | null;
  /** Tous les souvenirs sont retrouvés : moment « Musée complet ». */
  complet: boolean;
}

export const SOUVENIRS_POUR_INAUGURER = 4;

/** src/core/index.ts */
export type NouvellePartie = (donnees: JeuDeDonnees, graine?: number) => Partie;
export type ReprendrePartie = (donnees: JeuDeDonnees, etat: EtatPartie) => Partie;
/** Lit un fragment d'URL (sans '#') ; null s'il n'est pas une invitation valide pour ce jeu de données. */
export type LireInvitation = (donnees: JeuDeDonnees, fragment: string) => EtatPartie | null;

// ───────────────────────────── Sculptures ─────────────────────────────

export interface ContexteSculpture {
  oeuvre: Oeuvre;
  /** Générateur pseudo-aléatoire déterministe propre à l'œuvre, valeurs dans [0, 1). */
  aleatoire: () => number;
  /** true sur mobile : viser la moitié du budget de triangles. */
  leger: boolean;
}

/**
 * Construit la sculpture d'une œuvre : posée sur y = 0, centrée en x/z, tenant dans une boîte
 * 1,2 × 1,6 × 1,2 m (le socle n'en fait pas partie, la scène l'ajoute). Budget : 4 000 triangles
 * (8 000 pour une pièce phare), 4 matériaux au plus, couleurs tirées de palette.ts.
 * Animation facultative : `racine.userData.animer = (secondes: number) => void`.
 */
export type FabriqueSculpture = (contexte: ContexteSculpture) => Object3D;

/** src/sculptures/index.ts : la fabrique de l'œuvre si elle existe, sinon la fabrique générique. */
export type FabriquerSculpture = (oeuvre: Oeuvre, leger: boolean) => Object3D;

// ───────────────────────────── Scène 3D ─────────────────────────────

export interface OptionsScene {
  mobile: boolean;
  mouvementReduit: boolean;
  fabriqueSculpture: (oeuvre: Oeuvre) => Object3D;
}

export interface Scene3D {
  /** Construit tout le musée d'un coup (début, reprise, visite). */
  monter(plan: Readonly<Plan>, etatVisuel: (id: Id) => EtatVisuel | null, oeuvre: (id: Id) => Oeuvre): void;
  /** Fait apparaître une nouvelle salle et sa porte, avec animation. */
  ajouterSalle(salle: Salle, etatVisuel: (id: Id) => EtatVisuel | null, oeuvre: (id: Id) => Oeuvre): Promise<void>;
  /**
   * Après « Continuer » sur un souvenir retrouvé : la caméra se place face à la porte de la salle parente qui mène à
   * `salle`, puis la porte se déverrouille sous les yeux du joueur (environ 2 s). La caméra s'arrête là ; le joueur entre.
   */
  montrerNouvelleSalle(salle: Salle, etatVisuel: (id: Id) => EtatVisuel | null, oeuvre: (id: Id) => Oeuvre): Promise<void>;
  /** Va au seuil de la salle, face à une œuvre, jamais face à un mur ; fondu si la salle n'est pas voisine. */
  entrerDans(salle: string): Promise<void>;
  /** Chemin de lumière discret au sol, de la position du joueur vers l'œuvre (en passant par les portes) ; null l'éteint. */
  guider(id: Id | null): void;
  /** Tutoriel : un halo qui pulse toutes les 5 s environ autour de l'œuvre à toucher ; null l'éteint. */
  mettreEnValeur(id: Id | null): void;
  /** Vignette de la sculpture de l'œuvre (image PNG en data URL, environ 128 px, fond transparent), calculée une fois puis gardée. */
  vignette(id: Id): Promise<string>;
  /** Change l'état d'une œuvre ; anime fantôme → trouvée (matérialisation) et ombre → trouvée (allumage). */
  majOeuvre(id: Id, etat: EtatVisuel, anime: boolean): Promise<void>;
  /** Fil de lumière entre deux œuvres ; `reussi` règle la fin de l'animation (fusion ou dissipation). */
  filDeLumiere(a: Id, b: Id, reussi: boolean): Promise<void>;
  /** Indice : le fantôme grésille et brille quelques secondes. */
  signaler(id: Id): void;
  /** Surbrillance de l'œuvre retenue (null : aucune). */
  definirRetenue(id: Id | null): void;
  /** Va à un point de vue. Vers une salle qui n'est pas voisine de la salle courante : fondu au noir, jamais à travers un mur. */
  allerA(pointDeVue: string): Promise<void>;
  /** Retour au point de vue central de la salle courante, regard tourné vers `regarder` s'il est dans cette salle. */
  revenirAuCentre(regarder: Id | null): Promise<void>; // null : garde la direction du regard (la caméra ne tourne jamais seule)
  /**
   * Après la fiche d'une œuvre : la caméra recule face à elle, dans l'axe où elle fait face, à distance confortable pour la
   * voir en entier, sans jamais finir contre un mur ni sur le côté (au plus près de cet axe si la salle est étroite) ; elle la
   * regarde toujours. Sans effet si l'œuvre n'est pas dans la salle courante.
   */
  prendreDuRecul(id: Id): Promise<void>;
  /**
   * Une feuille couvre la part basse de l'écran (0 à 0,7 de sa hauteur) : la scène recentre son image dans la part
   * visible au-dessus, sans bouger la caméra, pour que l'œuvre reste en vue. 0 rend tout l'écran.
   */
  reserverBas(fraction: number): void;
  /** Point de vue devant le socle de l'œuvre, s'il existe. */
  pointDeVueDe(id: Id): string | null;
  /** Position à l'écran (pixels CSS depuis le coin haut gauche de la fenêtre) du haut de l'œuvre ; null si elle n'est pas visible. */
  positionEcran(id: Id): { x: number; y: number } | null;
  salleCourante(): string;
  /** Toucher une œuvre, ou l'anneau au sol devant elle (la caméra s'en approche). */
  surSelection(rappel: (id: Id) => void): void;
  /** Le joueur arrive devant une réussite dans l'ombre (jamais en entrant simplement dans une salle). */
  surApproche(rappel: (id: Id) => void): void;
  surChangementDeSalle(rappel: (salle: string) => void): void;
  /** Le contexte WebGL est perdu et ne revient pas (après quelques secondes) : la scène ne peut plus s'afficher. */
  surPerteDefinitive(rappel: () => void): void;
  /** Position du joueur au sol (mètres, monde) et cap (radians, 0 = regarde vers +z), 10 fois par seconde au plus. */
  surDeplacement(rappel: (position: { x: number; z: number; cap: number }) => void): void;
  detruire(): void;
}

/** src/scene/index.ts */
export type CreerScene = (conteneur: HTMLElement, options: OptionsScene) => Scene3D;

// ───────────────────────────── Interface 2D ─────────────────────────────

export type Annonce =
  /** Après « Continuer » sur un souvenir retrouvé : une salle est née. */
  | { genre: 'salle'; salle: Salle; ouvertePar: Oeuvre }
  /** Une piste vers une œuvre qui manque (voir `Piste`) ; toucher l'annonce appelle `surAllerSalle(piste.salle.id)`. */
  | {
      genre: 'indice';
      fantome: Oeuvre;
      piste: { salle: Salle; etiquette: Etiquette; precision: 1 | 2 | 3; eteinte: boolean; garder: Oeuvre | null };
    }
  | { genre: 'decouverte'; oeuvre: Oeuvre }
  /** `persistante` : reste affichée jusqu'à l'annonce suivante (ligne d'aide) ; sinon s'efface après quelques secondes. */
  | { genre: 'info'; texte: string; persistante?: boolean };

export interface ActionsFiche {
  /** Bouton « Relier » : l'œuvre devient l'œuvre retenue, le joueur choisit ensuite la deuxième. */
  retenir?: () => void;
  /** Bouton « Relier à « … » » (l'œuvre retenue). */
  relier?: () => void;
}

/** Une section du carnet : une salle, ses fantômes, ses œuvres trouvées et ses œuvres encore dans l'ombre. */
export interface SectionCarnet {
  salle: Salle;
  /** Le souvenir qui a ouvert la salle (« ouverte par … ») ; null pour le hall. */
  ouvertePar: Oeuvre | null;
  fantomes: Oeuvre[];
  trouvees: Oeuvre[];
  /** Réussites encore dans l'ombre : listées comme les autres, titre caché, avec une animation qui invite à aller les voir. */
  ombres: Oeuvre[];
  /** Souvenir retrouvé → les deux œuvres qui l'ont fait revenir (onglet « Collection »). */
  paires: Record<Id, [Oeuvre, Oeuvre]>;
}

/**
 * Une étape du premier lien guidé. Chaque geste demandé a un repère qui y mène : `cible` (œuvre en 3D), `direction`
 * (œuvre hors du champ), `ligne` (œuvre du carnet) ou `element` (bouton de l'interface).
 */
export interface EtapeTutoriel {
  texte: string;
  /** Où est l'œuvre à toucher à l'écran (pixels CSS) : un repère y pulse ; la bulle, elle, reste à sa place. */
  cible: { x: number; y: number } | null;
  /** L'œuvre à toucher est hors du champ : de quel côté tourner (une flèche au bord de l'écran). */
  direction?: 'gauche' | 'droite';
  /** Geste à montrer : une main qui glisse de gauche à droite au milieu de l'écran, pour apprendre à regarder autour (fixe en mouvement réduit). */
  geste?: 'glisser';
  /** L'œuvre à toucher dans le carnet : le bouton Carnet brille tant qu'il est fermé, puis sa ligne (onglet « Tout voir », ligne amenée à l'écran). */
  ligne?: Id;
  /** Dernière étape : bouton « Compris » (`surFinTutoriel`). */
  finale: boolean;
  /** Étape qui ne fait qu'expliquer : bouton « Suivant » (`surSuivantTutoriel`). Les autres avancent avec le geste demandé. */
  suivant?: boolean;
  /** Élément de l'interface à faire briller à cette étape (halo qui pulse toutes les 5 s environ). */
  element?: 'carnet' | 'relier' | 'paire' | 'a-retrouver' | 'fermer';
}

export interface Interface2D {
  /** Vocabulaire des étiquettes, pour afficher leurs libellés accentués. */
  definirEtiquettes(etiquettes: Etiquette[]): void;
  /** Source des vignettes 3D des œuvres (elles remplacent les emojis partout dans l'interface). */
  definirVignettes(source: (id: Id) => Promise<string>): void;
  /** Erreur (lien raté, paire déjà essayée, action refusée) : liseré rouge et court tremblement de l'écran ; liseré seul en mouvement réduit. */
  signalerErreur(): void;
  /** Carte de titre puis phrases de contexte. Rien n'avance seul : chaque carte attend une flèche « → » ou un toucher ; « Passer » saute tout. */
  intro(): Promise<void>;
  /** La fiche d'une œuvre (« fiche » pour le joueur ; jamais « cartel »). */
  /** `paire` : pour un souvenir retrouvé, les deux œuvres qui l'ont fait revenir. */
  afficherFiche(oeuvre: Oeuvre, etat: EtatVisuel, mots: (string | null)[] | null, actions: ActionsFiche, paire?: [Oeuvre, Oeuvre]): void;
  fermerFiche(): void;
  /** Referme la feuille du carnet sur téléphone, pour que l'animation d'un lien reste visible ; le panneau d'ordinateur reste. */
  fermerCarnet(): void;
  /** Carnet rangé par salle, dans l'ordre d'ouverture ; toucher le titre d'une section appelle `surAllerSalle`. */
  majCarnet(sections: SectionCarnet[], retenue: Id | null): void;
  /**
   * La paire en bas de l'écran, compacte : la vignette et le titre de la première œuvre, « + », puis la seconde quand il y en a
   * une (sa fiche est ouverte) ; sans seconde, un cadre de vignette vide, sans texte. Pas de bouton : on relie depuis la fiche.
   * Rien quand les deux sont vides. Jamais « A + B » écrit : on nomme les œuvres. `dejaEssayes` : œuvres déjà essayées avec la première (grisées dans le carnet).
   */
  majPaire(premiere: Oeuvre | null, seconde: Oeuvre | null, dejaEssayes: Id[]): void;
  /** Un indice reste affiché jusqu'à l'annonce suivante d'un lien ; il fait clignoter son fantôme sur le plan. */
  annoncer(annonce: Annonce): void;
  /** Plan de navigation en direct : salles, œuvres placées (points colorés selon `etats`), sans action sur les œuvres. */
  majPlan(plan: Readonly<Plan>, salleCourante: string, etats: Readonly<Record<Id, EtatVisuel>>): void;
  /** Position et cap du joueur sur le plan (voir `Scene3D.surDeplacement`). */
  majPosition(position: { x: number; z: number; cap: number }): void;
  /**
   * En haut à gauche, le compte de souvenirs retrouvés, toujours : avec l'objectif tant qu'il n'est pas atteint
   * (« 3 / 4 souvenirs »), puis sans objectif (« 7 souvenirs »). Sans bouton : la fenêtre d'inauguration s'ouvre d'elle-même.
   * Après l'inauguration, le nom du musée s'y ajoute, en bouton qui appelle `surOuvrirPageMusee`.
   */
  majProgression(retrouves: number, nomMusee: string | null): void;
  /** Souvenir retrouvé, montré sur l'œuvre : « Souvenir retrouvé » et récit dans la fiche ; résolue sur « Continuer ». */
  afficherSouvenirRetrouve(souvenir: Oeuvre): Promise<void>;
  /** Bulle du premier lien guidé, fixe en bas de l'écran ; seul l'anneau suit `cible`. null la retire. Appelée à chaque image. */
  tutoriel(etape: EtapeTutoriel | null): void;
  /** État du bouton son. */
  definirSon(actif: boolean): void;
  /** Demande le nom du musée ; null si le joueur annule. */
  demanderNom(): Promise<string | null>;
  /** Page du musée : récapitulatif après l'inauguration, rouvrable à tout moment ; « Continuer la visite » la ferme. */
  afficherPageMusee(page: PageMusee): void;
  /** Bandeau du mode visite. */
  modeVisite(nomMusee: string): void;
  surSelectionCarnet(rappel: (id: Id) => void): void;
  /** Toucher une case de la paire : rouvrir la fiche de son œuvre. */
  surOuvrirCase(rappel: (id: Id) => void): void;
  /** La croix d'une case : la vider (0 la première, 1 la seconde). */
  surViderCase(rappel: (indexCase: 0 | 1) => void): void;
  surAllerSalle(rappel: (salle: string) => void): void;
  /** Toucher le point d'une œuvre sur le plan : aller devant elle et l'ouvrir (jamais de lien depuis le plan). */
  surAllerOeuvre(rappel: (id: Id) => void): void;
  /** Part basse de l'écran (0 à 1) couverte par une feuille (fiche, souvenir retrouvé), à chaque ouverture, fermeture ou redimensionnement. */
  surFeuilleBasse(rappel: (fraction: number) => void): void;
  surCreerMonMusee(rappel: () => void): void;
  /** Le joueur confirme vouloir recommencer une partie (la confirmation se fait dans l'interface). */
  surRecommencer(rappel: () => void): void;
  /** La fiche ouverte pour `id` vient d'être fermée par le joueur (croix, Échap, toucher dehors). */
  surFermetureFiche(rappel: (id: Id) => void): void;
  /** « Compris » sur la dernière bulle du tutoriel. */
  surFinTutoriel(rappel: () => void): void;
  /** « Suivant » sur une bulle du tutoriel qui ne fait qu'expliquer. */
  surSuivantTutoriel(rappel: () => void): void;
  /** « Passer le tutoriel », après confirmation dans l'interface : pour cette partie seulement. */
  surPasserTutoriel(rappel: () => void): void;
  /** Menu « Revoir l'intro et le tutoriel ». */
  surRevoirIntro(rappel: () => void): void;
  /** Toucher le nom du musée en haut à gauche, après l'inauguration. */
  surOuvrirPageMusee(rappel: () => void): void;
  surSon(rappel: (actif: boolean) => void): void;
}

// ───────────────────────────── Son ─────────────────────────────

export type EvenementSonore = 'lien-reussi' | 'lien-rate' | 'materialisation' | 'salle' | 'decouverte' | 'indice';

/** Son entièrement généré (Web Audio) : une nappe d'ambiance et des effets, sans fichier audio. */
export interface Son {
  /** À appeler pendant un geste du joueur (règle des navigateurs) ; démarre l'ambiance si le son n'est pas coupé. */
  activer(): void;
  couper(coupe: boolean): void;
  jouer(evenement: EvenementSonore): void;
  detruire(): void;
}

/** src/son/index.ts */
export type CreerSon = () => Son;

/** src/ui/index.ts */
export type CreerInterface = (conteneur: HTMLElement) => Interface2D;
