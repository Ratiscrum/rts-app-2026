/**
 * Plan du musée en SVG, en mètres du monde (x → droite, z → bas) : salles, portes, œuvres en points
 * colorés selon leur état, joueur et son cap. Deux formats : la mini-carte qui suit le joueur, et le
 * grand plan qui montre tout le musée et dont les salles se touchent pour y aller.
 */
import { TAILLE_CELLULE } from '../contracts';
import type { Direction, EtatVisuel, Id, Plan, Salle } from '../contracts';
import { svg } from './dom';

const T = TAILLE_CELLULE;
const RETRAIT = 0.35;
const MARGE = 3;
/** Champ de la mini-carte, en mètres (largeur × hauteur). */
const CHAMP_MINI: [number, number] = [30, 24];

export interface PositionJoueur {
  x: number;
  z: number;
  cap: number;
}

export interface Carte {
  svg: SVGSVGElement;
  maj(plan: Readonly<Plan>, courante: string, etats: Readonly<Record<Id, EtatVisuel>>, clignote: Id | null): void;
  position(p: PositionJoueur): void;
}

interface Boite {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

function boite(salle: Salle): Boite {
  const xs = salle.cellules.map((c) => c.x);
  const zs = salle.cellules.map((c) => c.z);
  return { x0: Math.min(...xs) * T, z0: Math.min(...zs) * T, x1: (Math.max(...xs) + 1) * T, z1: (Math.max(...zs) + 1) * T };
}

function milieuPorte(x: number, z: number, d: Direction): [number, number, boolean] {
  switch (d) {
    case 'n':
      return [(x + 0.5) * T, z * T, true];
    case 's':
      return [(x + 0.5) * T, (z + 1) * T, true];
    case 'e':
      return [(x + 1) * T, (z + 0.5) * T, false];
    case 'o':
      return [x * T, (z + 0.5) * T, false];
  }
}

/** Repère d'une salle sur le plan : « 2 » pour « Salle 2 », « H » pour le hall. */
function repere(salle: Salle): string {
  const numero = /(\d+)\s*$/.exec(salle.nom);
  return numero?.[1] ?? salle.nom.charAt(0);
}

export function creerCarte(mode: 'mini' | 'grand', aller: (salle: string) => void = () => {}, allerOeuvre: (id: Id) => void = () => {}): Carte {
  const grand = mode === 'grand';
  const racine = svg('svg', {
    class: `ui-carte ui-carte-${mode}`,
    preserveAspectRatio: 'xMidYMid meet',
    ...(grand ? { role: 'group', 'aria-label': 'Plan du musée : touchez une salle pour y aller, ou une œuvre pour la voir' } : { 'aria-hidden': 'true', focusable: 'false' }),
  });
  const calqueSalles = svg('g');
  const calquePoints = svg('g', { class: 'ui-carte-points' });
  const joueur = svg(
    'g',
    { class: 'ui-carte-joueur' },
    svg('path', { class: 'ui-carte-regard', d: 'M0 0 L-2.6 5.2 A5.8 5.8 0 0 0 2.6 5.2 Z' }),
    svg('circle', { r: grand ? 0.9 : 1.1 }),
  );
  racine.append(calqueSalles, calquePoints, joueur);
  let dernier: PositionJoueur | null = null;
  let centreSalle: [number, number] = [T, T];
  let aPosition = false;

  function cadrerMini(): void {
    const [cx, cz] = dernier ? [dernier.x, dernier.z] : centreSalle;
    racine.setAttribute('viewBox', `${cx - CHAMP_MINI[0] / 2} ${cz - CHAMP_MINI[1] / 2} ${CHAMP_MINI[0]} ${CHAMP_MINI[1]}`);
  }

  return {
    svg: racine,

    maj(plan, courante, etats, clignote) {
      calqueSalles.replaceChildren();
      calquePoints.replaceChildren();
      if (!plan.salles.length) return;
      const boites = plan.salles.map(boite);
      const portes = svg('g', { class: 'ui-carte-portes' });
      plan.salles.forEach((salle, i) => {
        const b = boites[i]!;
        const estCourante = salle.id === courante;
        const nbFantomes = salle.socles.filter((s) => (etats[s.oeuvre] ?? (s.role === 'fantome' ? 'fantome' : 'ombre')) === 'fantome').length;
        const w = b.x1 - b.x0 - RETRAIT * 2;
        const h = b.z1 - b.z0 - RETRAIT * 2;
        const cx = (b.x0 + b.x1) / 2;
        const cz = (b.z0 + b.z1) / 2;
        if (estCourante) centreSalle = [cx, cz];
        const forme =
          salle.forme === 'rotonde'
            ? svg('ellipse', { class: 'ui-carte-forme', cx, cy: cz, rx: w / 2, ry: h / 2 })
            : svg('rect', { class: 'ui-carte-forme', x: b.x0 + RETRAIT, y: b.z0 + RETRAIT, width: w, height: h, rx: 0.3 });
        const g = svg('g', {
          class: `ui-carte-salle${estCourante ? ' est-courante' : ''}`,
          ...(grand
            ? {
                role: 'button',
                tabindex: '0',
                'aria-label': `${salle.nom}${estCourante ? ', vous êtes ici' : ''}${nbFantomes ? `, ${nbFantomes} fantôme${nbFantomes > 1 ? 's' : ''}` : ''}`,
              }
            : {}),
        });
        g.append(forme);
        if (grand) {
          g.append(svg('text', { class: 'ui-carte-numero', 'aria-hidden': 'true', x: b.x0 + RETRAIT + 1.1, y: b.z0 + RETRAIT + 1.3, 'dominant-baseline': 'central' }, repere(salle)));
          g.addEventListener('click', () => aller(salle.id));
          g.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              aller(salle.id);
            }
          });
        }
        calqueSalles.append(g);
        for (const o of salle.ouvertures) {
          const [px, pz, horizontale] = milieuPorte(o.cellule.x, o.cellule.z, o.direction);
          const l = 1.8;
          const e = RETRAIT * 2 + 0.4;
          portes.append(svg('rect', { x: px - (horizontale ? l / 2 : e / 2), y: pz - (horizontale ? e / 2 : l / 2), width: horizontale ? l : e, height: horizontale ? e : l }));
        }
        for (const s of salle.socles) {
          const etat = etats[s.oeuvre] ?? (s.role === 'fantome' ? 'fantome' : 'ombre');
          const genre = etat === 'trouvee' ? (s.role === 'fantome' ? 'souvenir' : 'reussite') : etat;
          const r = grand ? 0.6 : 0.75;
          const [x, , z] = s.position;
          if (s.oeuvre === clignote) calquePoints.append(svg('circle', { class: 'ui-carte-onde', cx: x, cy: z, r }));
          calquePoints.append(svg('circle', { class: `ui-carte-point ui-carte-point-${genre}${s.oeuvre === clignote ? ' clignote' : ''}`, cx: x, cy: z, r }));
          if (grand) {
            // Zone de toucher généreuse autour du point : aller devant l'œuvre (le carnet offre le même geste au clavier).
            const cible = svg('circle', { class: 'ui-carte-cible', cx: x, cy: z, r: 2.2 });
            const id = s.oeuvre;
            cible.addEventListener('click', () => allerOeuvre(id));
            calquePoints.append(cible);
          }
        }
      });
      calqueSalles.append(portes);
      if (grand) {
        const x0 = Math.min(...boites.map((b) => b.x0)) - MARGE;
        const z0 = Math.min(...boites.map((b) => b.z0)) - MARGE;
        const x1 = Math.max(...boites.map((b) => b.x1)) + MARGE;
        const z1 = Math.max(...boites.map((b) => b.z1)) + MARGE;
        racine.setAttribute('viewBox', `${x0} ${z0} ${x1 - x0} ${z1 - z0}`);
      } else {
        cadrerMini();
      }
      joueur.style.display = aPosition ? '' : 'none';
    },

    position(p) {
      dernier = p;
      aPosition = true;
      joueur.style.display = '';
      joueur.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.z.toFixed(2)}) rotate(${((-p.cap * 180) / Math.PI).toFixed(1)})`);
      if (!grand) cadrerMini();
    },
  };
}
