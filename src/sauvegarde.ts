import type { EtatPartie } from './contracts';

const CLE = 'musee-des-souvenirs:partie';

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
