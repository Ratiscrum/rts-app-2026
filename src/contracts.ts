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
  /** Nom de la salle qu'il fait naître, quand la règle automatique (« Le … » → « Salle du … ») sonne faux. */
  salle?: string;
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

/** Contenu du hall d'entrée : 3 réussites trouvées d'office et un fantôme qu'une recette entre deux d'entre elles fait retrouver. */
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

export const TAILLE_CELLULE = 6;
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
  /** Affiché au joueur : « Salle du traducteur universel ». */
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
  /** Donné à l'inauguration. */
  nom: string | null;
}

/** État d'une œuvre placée dans le musée, tel que le joueur le voit. */
export type EtatVisuel = 'trouvee' | 'ombre' | 'fantome';

export type ResultatLien =
  | { genre: 'retrouve'; souvenir: Id; nouvelleSalle: Salle }
  /** `proche` : l'une des deux œuvres reliées sert à une recette du fantôme désigné (« vous brûlez »). */
  | { genre: 'indice'; fantome: Id; salle: string; mot: string | null; etiquettesCommunes: Etiquette[]; proche: boolean }
  | { genre: 'deja-retrouve'; souvenir: Id }
  | { genre: 'refuse'; raison: 'hors-carnet' | 'meme-oeuvre' | 'musee-complet' };

export interface Partie {
  readonly donnees: JeuDeDonnees;
  etat(): Readonly<EtatPartie>;
  plan(): Readonly<Plan>;
  oeuvre(id: Id): Oeuvre;
  /** null : l'œuvre n'est encore dans aucune salle. */
  etatVisuel(id: Id): EtatVisuel | null;
  /** Réussite dans l'ombre approchée par le joueur : elle rejoint le carnet. Renvoie true si elle est nouvelle. */
  decouvrir(id: Id): boolean;
  lier(a: Id, b: Id, depuisSalle: string): ResultatLien;
  /** Mots du cartel d'un fantôme, null pour un mot encore masqué. */
  motsVisibles(fantome: Id): (string | null)[];
  peutInaugurer(): boolean;
  /** Fixe le nom du musée et renvoie l'invitation : le fragment d'URL, sans '#'. */
  inaugurer(nom: string): string;
  /** Texte de la plaque d'entrée, rédigé à partir de modèles de phrases (nom, souvenirs retrouvés, premier souvenir…). */
  plaque(): string;
}

export const SOUVENIRS_POUR_INAUGURER = 5;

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
  /** Change l'état d'une œuvre ; anime fantôme → trouvée (matérialisation) et ombre → trouvée (allumage). */
  majOeuvre(id: Id, etat: EtatVisuel, anime: boolean): Promise<void>;
  /** Fil de lumière entre deux œuvres ; `reussi` règle la fin de l'animation (fusion ou dissipation). */
  filDeLumiere(a: Id, b: Id, reussi: boolean): Promise<void>;
  /** Indice : le fantôme grésille et brille quelques secondes. */
  signaler(id: Id): void;
  /** Surbrillance de l'œuvre retenue (null : aucune). */
  definirRetenue(id: Id | null): void;
  allerA(pointDeVue: string): Promise<void>;
  /** Point de vue devant le socle de l'œuvre, s'il existe. */
  pointDeVueDe(id: Id): string | null;
  salleCourante(): string;
  surSelection(rappel: (id: Id) => void): void;
  /** Une réussite dans l'ombre entre dans le champ de vision proche du joueur. */
  surApproche(rappel: (id: Id) => void): void;
  surChangementDeSalle(rappel: (salle: string) => void): void;
  detruire(): void;
}

/** src/scene/index.ts */
export type CreerScene = (conteneur: HTMLElement, options: OptionsScene) => Scene3D;

// ───────────────────────────── Interface 2D ─────────────────────────────

export type Annonce =
  | { genre: 'retrouve'; oeuvre: Oeuvre; salle: Salle }
  | { genre: 'indice'; fantome: Oeuvre; salle: Salle; etiquettes: Etiquette[]; proche: boolean }
  | { genre: 'decouverte'; oeuvre: Oeuvre }
  /** `persistante` : reste affichée jusqu'à l'annonce suivante (ligne d'aide) ; sinon s'efface après quelques secondes. */
  | { genre: 'info'; texte: string; persistante?: boolean };

export interface ActionsCartel {
  retenir?: () => void;
  relier?: () => void;
  aller?: () => void;
}

export interface Interface2D {
  /** Vocabulaire des étiquettes, pour afficher leurs libellés accentués. */
  definirEtiquettes(etiquettes: Etiquette[]): void;
  /** Flash « 2046 → 2026 », 5 s au plus, passable au clic ou au clavier. */
  intro(): Promise<void>;
  afficherCartel(oeuvre: Oeuvre, etat: EtatVisuel, mots: (string | null)[] | null, actions: ActionsCartel): void;
  fermerCartel(): void;
  /**
   * `oeuvres` : les œuvres trouvées. `fantomes` : les souvenirs effacés présents dans le musée, affichés masqués
   * dans une section « À retrouver » ; les toucher ouvre leur cartel, ce qui rend le jeu jouable sans viser en 3D.
   */
  majCarnet(oeuvres: Oeuvre[], retenue: Id | null, fantomes: Oeuvre[]): void;
  majRetenue(oeuvre: Oeuvre | null): void;
  annoncer(annonce: Annonce): void;
  majPlan(plan: Readonly<Plan>, salleCourante: string, fantomes: Id[]): void;
  majProgression(retrouves: number, total: number, peutInaugurer: boolean): void;
  /** Demande le nom du musée ; null si le joueur annule. */
  demanderNom(): Promise<string | null>;
  afficherInvitation(url: string, plaque: string): void;
  /** Bandeau du mode visite. */
  modeVisite(nomMusee: string): void;
  surSelectionCarnet(rappel: (id: Id) => void): void;
  surLacher(rappel: () => void): void;
  surAllerSalle(rappel: (salle: string) => void): void;
  surInaugurer(rappel: () => void): void;
  surCreerMonMusee(rappel: () => void): void;
  /** Le joueur confirme vouloir recommencer une partie (la confirmation se fait dans l'interface). */
  surRecommencer(rappel: () => void): void;
}

/** src/ui/index.ts */
export type CreerInterface = (conteneur: HTMLElement) => Interface2D;
