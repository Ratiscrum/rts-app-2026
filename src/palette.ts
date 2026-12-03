/** Palette « musée de nuit », partagée par la scène, les sculptures et l'interface. */
export const PALETTE = {
  /** Fond, brouillard, ciel. */
  nuit: '#070b1a',
  /** Murs. */
  pierre: '#1b2342',
  /** Sol. */
  sol: '#0f1530',
  /** Lumière chaude des socles. */
  lumiere: '#ffd58a',
  /** Réussites : le passé réel, doré. */
  reussite: '#ffc861',
  /** Souvenirs : le futur, cyan. */
  souvenir: '#7ee8ff',
  /** Fantômes : bleu pâle, translucide. */
  fantome: '#8aa4ff',
  /** Indices et fil de lumière. */
  indice: '#ff9de2',
  /** Socles. */
  socle: '#2a3360',
  texte: '#eef1ff',
  texteDoux: '#a9b3d9',
} as const;

/** Couleurs secondaires autorisées pour les sculptures (en plus de reussite / souvenir / socle). */
export const NUANCIER_SCULPTURES = ['#ffc861', '#7ee8ff', '#ff9de2', '#9be38f', '#c9b3ff', '#ff8a5c', '#eef1ff', '#2a3360'] as const;
