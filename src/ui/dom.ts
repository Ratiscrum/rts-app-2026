/** Petits outils DOM de l'interface. */

type Enfant = Node | string | null | undefined | false;
type Attributs = Record<string, string | number | boolean | undefined>;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attributs = {}, ...enfants: Enfant[]): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  for (const [cle, valeur] of Object.entries(attrs)) {
    if (valeur === undefined || valeur === false) continue;
    n.setAttribute(cle, valeur === true ? '' : String(valeur));
  }
  for (const e of enfants) if (e) n.append(e);
  return n;
}

const NS = 'http://www.w3.org/2000/svg';

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attributs = {}, ...enfants: Enfant[]): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag);
  for (const [cle, valeur] of Object.entries(attrs)) {
    if (valeur === undefined || valeur === false) continue;
    n.setAttribute(cle, valeur === true ? '' : String(valeur));
  }
  for (const e of enfants) if (e) n.append(e);
  return n;
}

const TRACES = {
  plan: 'M4 5.5 9 4l6 2 5-1.5v14L15 20l-6-2-5 1.5z M9 4v14 M15 6v14',
  menu: 'M5 12h.01 M12 12h.01 M19 12h.01',
  carnet: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z M5 19.5A1.5 1.5 0 0 0 6.5 21H19 M9 7.5h6',
  fermer: 'M6 6l12 12 M18 6 6 18',
  copier: 'M9 9h10v11H9z M5 15V4h10',
  partager: 'M12 3v12 M7.5 7.5 12 3l4.5 4.5 M5 13v7h14v-7',
  externe: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
  recommencer: 'M4 12a8 8 0 1 0 2.4-5.7 M4 4v4.5h4.5',
  aide: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6 M12 17h.01',
  son: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z M15.5 9a4 4 0 0 1 0 6 M18 6.5a7.5 7.5 0 0 1 0 11',
  muet: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z M16 9.5l5 5 M21 9.5l-5 5',
  replier: 'M9 6l6 6-6 6',
  deplier: 'M15 6l-6 6 6 6',
  plein: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5',
  sortir: 'M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5',
  aller: 'M5 12h13 M13 7l5 5-5 5',
  apropos: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v6 M12 7.5h.01',
} as const;

export type NomIcone = keyof typeof TRACES;

export function icone(nom: NomIcone): SVGSVGElement {
  const largeur = nom === 'menu' ? 3 : 1.6;
  return svg(
    'svg',
    { class: `ui-icone ui-icone-${nom}`, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: TRACES[nom], fill: 'none', stroke: 'currentColor', 'stroke-width': largeur, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
  );
}

/** Masque un mot par des ▒ de sa longueur (les signes de ponctuation finaux restent visibles). */
export function masquer(mot: string): string {
  return '▒'.repeat([...mot].length);
}

export function mouvementReduit(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
