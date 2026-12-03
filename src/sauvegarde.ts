import type { EtatPartie } from './contracts';

const PREFIXE = 'musee-des-souvenirs:';
const CLE = `${PREFIXE}partie`;

/** Partie sauvegardée dans ce navigateur, ou null (aucune, illisible, stockage bloqué). */
export function chargerSauvegarde(): EtatPartie | null {
  try {
    const texte = localStorage.getItem(CLE);
    if (!texte) return null;
    const etat = JSON.parse(texte) as Partial<EtatPartie> | null;
    return etat && etat.version === 1 ? (etat as EtatPartie) : null;
  } catch {
    return null;
  }
}

export function sauvegarder(etat: Readonly<EtatPartie>): void {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
  } catch {
    // Stockage plein ou bloqué (navigation privée) : la partie continue sans sauvegarde.
  }
}

export function effacerSauvegarde(): void {
  try {
    localStorage.removeItem(CLE);
  } catch {
    // Rien à effacer si le stockage est bloqué.
  }
}

/** Préférence durable du joueur (son coupé, tutoriel masqué) ; null si absente ou stockage bloqué. */
export function lirePreference(nom: string): string | null {
  try {
    return localStorage.getItem(`${PREFIXE}${nom}`);
  } catch {
    return null;
  }
}

/** `valeur` null efface la préférence. */
export function ecrirePreference(nom: string, valeur: string | null): void {
  try {
    if (valeur === null) localStorage.removeItem(`${PREFIXE}${nom}`);
    else localStorage.setItem(`${PREFIXE}${nom}`, valeur);
  } catch {
    // Préférence perdue si le stockage est bloqué : le jeu garde son comportement par défaut.
  }
}

/** Valeur gardée le temps de la visite (onglet), par exemple « tutoriel déjà vu ». */
export function lireSession(nom: string): string | null {
  try {
    return sessionStorage.getItem(`${PREFIXE}${nom}`);
  } catch {
    return null;
  }
}

export function ecrireSession(nom: string, valeur: string): void {
  try {
    sessionStorage.setItem(`${PREFIXE}${nom}`, valeur);
  } catch {
    // Sans stockage de session, le tutoriel peut se rejouer après « Recommencer » : sans gravité.
  }
}
