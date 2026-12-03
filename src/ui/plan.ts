/** Dessin SVG du plan du musée : une salle par rectangle (ou rotonde) de cellules, une unité par cellule. */
import type { Direction, Plan, Salle } from '../contracts';
import { svg } from './dom';

const MARGE = 0.6;
const RETRAIT = 0.07;

interface Boite {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

function boite(salle: Salle): Boite {
  const xs = salle.cellules.map((c) => c.x);
  const zs = salle.cellules.map((c) => c.z);
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs) + 1, z1: Math.max(...zs) + 1 };
}

function milieuPorte(x: number, z: number, d: Direction): [number, number, boolean] {
  switch (d) {
    case 'n':
      return [x + 0.5, z, true];
    case 's':
      return [x + 0.5, z + 1, true];
    case 'e':
      return [x + 1, z + 0.5, false];
    case 'o':
      return [x, z + 0.5, false];
  }
}

export function dessinerPlan(
  plan: Readonly<Plan>,
  courante: string,
  gresillent: Set<string>,
  numero: (salle: string) => number,
  aller: (salle: string) => void,
): SVGSVGElement {
  const boites = plan.salles.map(boite);
  const tout = boites.reduce(
    (a, b) => ({ x0: Math.min(a.x0, b.x0), z0: Math.min(a.z0, b.z0), x1: Math.max(a.x1, b.x1), z1: Math.max(a.z1, b.z1) }),
    { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity },
  );
  const largeur = tout.x1 - tout.x0 + MARGE * 2;
  const hauteur = tout.z1 - tout.z0 + MARGE * 2;
  const racine = svg('svg', {
    class: 'ui-plan-carte',
    viewBox: `${tout.x0 - MARGE} ${tout.z0 - MARGE} ${largeur} ${hauteur}`,
    'aria-hidden': 'true',
    preserveAspectRatio: 'xMidYMid meet',
  });

  const salles = svg('g');
  const portes = svg('g', { class: 'ui-plan-portes' });
  plan.salles.forEach((salle, i) => {
    const b = boites[i]!;
    const classes = ['ui-plan-salle'];
    if (salle.id === courante) classes.push('est-courante');
    if (gresillent.has(salle.id)) classes.push('a-fantome');
    const g = svg('g', { class: classes.join(' '), 'data-salle': salle.id });
    const w = b.x1 - b.x0 - RETRAIT * 2;
    const h = b.z1 - b.z0 - RETRAIT * 2;
    const forme =
      salle.forme === 'rotonde'
        ? svg('ellipse', { class: 'ui-plan-forme', cx: (b.x0 + b.x1) / 2, cy: (b.z0 + b.z1) / 2, rx: w / 2, ry: h / 2 })
        : svg('rect', { class: 'ui-plan-forme', x: b.x0 + RETRAIT, y: b.z0 + RETRAIT, width: w, height: h, rx: 0.04 });
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    g.append(forme, svg('text', { class: 'ui-plan-numero', x: cx, y: cz, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, String(numero(salle.id))));
    if (salle.id === courante) {
      g.append(svg('circle', { class: 'ui-plan-ici', cx, cy: cz + 0.36, r: 0.07 }));
    }
    if (gresillent.has(salle.id)) {
      const fx = b.x1 - RETRAIT - 0.22;
      const fz = b.z0 + RETRAIT + 0.22;
      g.append(svg('circle', { class: 'ui-plan-fantome-onde', cx: fx, cy: fz, r: 0.1 }), svg('circle', { class: 'ui-plan-fantome', cx: fx, cy: fz, r: 0.09 }));
    }
    g.addEventListener('click', () => aller(salle.id));
    salles.append(g);
    for (const o of salle.ouvertures) {
      const [px, pz, horizontale] = milieuPorte(o.cellule.x, o.cellule.z, o.direction);
      portes.append(
        svg('rect', {
          x: px - (horizontale ? 0.17 : 0.1),
          y: pz - (horizontale ? 0.1 : 0.17),
          width: horizontale ? 0.34 : 0.2,
          height: horizontale ? 0.2 : 0.34,
        }),
      );
    }
  });
  racine.append(salles, portes);
  return racine;
}
