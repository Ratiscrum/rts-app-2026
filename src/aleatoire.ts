/** Générateur pseudo-aléatoire à graine (mulberry32). Seule source d'aléatoire de core, plan et sculptures. */
export type Aleatoire = () => number;

export function aleatoire(graine: number): Aleatoire {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Graine dérivée stable : même graine et mêmes clés donnent toujours le même résultat. */
export function deriver(graine: number, ...cles: (string | number)[]): number {
  let h = (graine ^ 0x811c9dc5) >>> 0;
  for (const c of cles.join('\u0000')) {
    h ^= c.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Entier dans [0, n). */
export function entier(rng: Aleatoire, n: number): number {
  return Math.floor(rng() * n);
}

export function choisir<T>(rng: Aleatoire, liste: readonly T[]): T {
  if (liste.length === 0) throw new Error('choisir : liste vide');
  return liste[entier(rng, liste.length)] as T;
}

/** Copie mélangée (Fisher-Yates). */
export function melanger<T>(rng: Aleatoire, liste: readonly T[]): T[] {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = entier(rng, i + 1);
    [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
  }
  return copie;
}

/** Nouvelle graine pour une partie. */
export function nouvelleGraine(): number {
  const tampon = new Uint32Array(1);
  crypto.getRandomValues(tampon);
  return tampon[0] ?? 1;
}
