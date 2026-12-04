/**
 * Plan du musée en SVG, en mètres du monde (x → droite, z → bas) : salles, portes, œuvres en points
 * colorés selon leur état, joueur et son cap. Deux formats : le mini-plan qui suit le joueur, et le
 * grand plan qui montre tout le musée et dont les salles se touchent pour y aller ; l'aperçu (page du
 * musée) montre tout le musée sans rien de touchable.
 */
import { TAILLE_CELLULE } from '../contracts';
import type { Direction, EtatVisuel, Id, Plan, Salle } from '../contracts';
import { TEXTES_UI } from '../textes';
import { svg } from './dom';

const TP = TEXTES_UI.plan;

const T = TAILLE_CELLULE;
const RETRAIT = 0.35;
const MARGE = 3;
/** Champ du mini-plan, en mètres (largeur × hauteur). */
const CHAMP_MINI: [number, number] = [30, 24];

export interface PositionJoueur {
  x: number;
  z: number;
  cap: number;
}

export interface VuePlan {
  svg: SVGSVGElement;
  maj(plan: Readonly<Plan>, courante: string, etats: Readonly<Record<Id, EtatVisuel>>, clignote: Id | null): void;
  /** Largeur sur hauteur du grand plan, pour cadrer le panneau sur son contenu. */
  ratio: number;
  /** Plus petit écart entre deux points d'œuvre, en mètres (Infinity s'il y en a moins de deux). */
  ecartMin: number;
  /** Pixels d'écran par mètre, à l'échelle affichée (0 tant que le plan n'est pas affiché). */
  echelle(): number;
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

/** Grand plan : nommer un point d'œuvre, et montrer ou cacher ce nom au survol et au focus. */
export interface NomsPlan {
  nommer: (id: Id, genre: 'reussite' | 'souvenir' | 'ombre' | 'fantome') => string;
  montrer: (nom: string | null, point: SVGElement) => void;
}

export function creerPlan(
  mode: 'mini' | 'grand' | 'apercu',
  aller: (salle: string) => void = () => {},
  allerOeuvre: (id: Id) => void = () => {},
  noms?: NomsPlan,
): VuePlan {
  const grand = mode !== 'mini';
  const touchable = mode === 'grand';
  /** Points nommés au survol, au focus et au toucher : le grand plan, et l'aperçu de la page du musée s'il reçoit des noms. */
  const pointsNommes = touchable || (mode === 'apercu' && !!noms);
  const racine = svg('svg', {
    class: `ui-plan ui-plan-${mode}`,
    preserveAspectRatio: 'xMidYMid meet',
    ...(touchable ? { role: 'group', 'aria-label': TP.groupe } : pointsNommes ? { role: 'group', 'aria-label': TP.titre } : { 'aria-hidden': 'true', focusable: 'false' }),
  });
  const calqueSalles = svg('g');
  const calquePoints = svg('g', { class: 'ui-plan-points' });
  const joueur = svg(
    'g',
    { class: 'ui-plan-joueur' },
    svg('path', { class: 'ui-plan-regard', d: 'M0 0 L-2.6 5.2 A5.8 5.8 0 0 0 2.6 5.2 Z' }),
    svg('circle', { r: grand ? 0.9 : 1.1 }),
  );
  racine.append(calqueSalles, calquePoints, joueur);

  /** Points d'œuvre du grand plan : leur position en mètres, leur nom et leur cible focalisable au clavier. */
  let points: { id: Id; x: number; z: number; nom: string; cible: SVGCircleElement }[] = [];
  /** Rayon de toucher garanti : 22 px d'écran (une zone de 44 × 44 px), quelle que soit l'échelle du plan. */
  const RAYON_ECRAN = 22;

  /** Le point le plus proche du pointeur, s'il est à moins de 22 px d'écran : le plus proche gagne, jamais le dernier dessiné. */
  function pointSous(e: MouseEvent): (typeof points)[number] | null {
    const ctm = racine.getScreenCTM();
    if (!ctm || !points.length) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const seuil = RAYON_ECRAN / ctm.a;
    let meilleur: (typeof points)[number] | null = null;
    let dMin = seuil;
    for (const pt of points) {
      const d = Math.hypot(pt.x - p.x, pt.z - p.y);
      if (d <= dMin) {
        dMin = d;
        meilleur = pt;
      }
    }
    return meilleur;
  }

  if (mode === 'apercu' && noms) {
    // Aperçu : on ne s'y déplace pas ; toucher ou survoler un point montre son nom.
    const montrerSous = (e: PointerEvent): void => {
      const pt = pointSous(e);
      if (pt) noms.montrer(pt.nom, pt.cible);
      else if (points[0]) noms.montrer(null, points[0].cible);
    };
    racine.addEventListener('pointerdown', montrerSous);
    racine.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && montrerSous(e));
    racine.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && points[0] && noms.montrer(null, points[0].cible));
  }

  if (touchable) {
    // Un seul écouteur pour tous les points, avant ceux des salles : le toucher d'un point ne descend pas à sa salle.
    racine.addEventListener(
      'click',
      (e) => {
        const pt = pointSous(e);
        if (!pt) return;
        e.stopPropagation();
        allerOeuvre(pt.id);
      },
      true,
    );
    racine.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const pt = pointSous(e);
      racine.style.cursor = pt ? 'pointer' : '';
      if (pt) noms?.montrer(pt.nom, pt.cible);
      else if (points[0]) noms?.montrer(null, points[0].cible);
    });
    racine.addEventListener('pointerleave', () => points[0] && noms?.montrer(null, points[0].cible));
  }
  let dernier: PositionJoueur | null = null;
  let centreSalle: [number, number] = [T, T];
  let aPosition = false;
  /** Centre affiché du mini-plan : il rejoint la cible en douceur au lieu de sauter à chaque position. */
  let vue: [number, number] | null = null;
  let suivi = 0;

  function cadrerMini(): void {
    const cible: [number, number] = dernier ? [dernier.x, dernier.z] : centreSalle;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!vue || reduit || Math.hypot(cible[0] - vue[0], cible[1] - vue[1]) > 40) vue = [...cible];
    const pas = (): void => {
      if (!vue) return;
      vue[0] += (cible[0] - vue[0]) * 0.25;
      vue[1] += (cible[1] - vue[1]) * 0.25;
      if (Math.hypot(cible[0] - vue[0], cible[1] - vue[1]) < 0.02) vue = [...cible];
      racine.setAttribute('viewBox', `${(vue[0] - CHAMP_MINI[0] / 2).toFixed(2)} ${(vue[1] - CHAMP_MINI[1] / 2).toFixed(2)} ${CHAMP_MINI[0]} ${CHAMP_MINI[1]}`);
      suivi = vue[0] === cible[0] && vue[1] === cible[1] ? 0 : requestAnimationFrame(pas);
    };
    cancelAnimationFrame(suivi);
    pas();
  }

  const vuePlan: VuePlan = {
    svg: racine,
    ratio: 4 / 3,
    ecartMin: Infinity,
    echelle: () => racine.getScreenCTM()?.a ?? 0,

    maj(plan, courante, etats, clignote) {
      calqueSalles.replaceChildren();
      calquePoints.replaceChildren();
      points = [];
      if (!plan.salles.length) return;
      const boites = plan.salles.map(boite);
      const portes = svg('g', { class: 'ui-plan-portes' });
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
            ? svg('ellipse', { class: 'ui-plan-forme', cx, cy: cz, rx: w / 2, ry: h / 2 })
            : svg('rect', { class: 'ui-plan-forme', x: b.x0 + RETRAIT, y: b.z0 + RETRAIT, width: w, height: h, rx: 0.3 });
        const g = svg('g', {
          class: `ui-plan-salle${estCourante ? ' est-courante' : ''}`,
          ...(touchable
            ? {
                role: 'button',
                tabindex: '0',
                'aria-label': `${salle.nom}${estCourante ? TP.ici : ''}${nbFantomes ? TP.flous(nbFantomes) : ''}`,
              }
            : {}),
        });
        g.append(forme);
        if (grand) {
          // Le numéro d'une rotonde se pose en haut du cercle, celui d'une salle droite dans son coin.
          const numero =
            salle.forme === 'rotonde'
              ? { x: cx, y: b.z0 + RETRAIT + 1.6, 'text-anchor': 'middle' }
              : { x: b.x0 + RETRAIT + 1.1, y: b.z0 + RETRAIT + 1.3 };
          g.append(svg('text', { class: 'ui-plan-numero', 'aria-hidden': 'true', ...numero, 'dominant-baseline': 'central' }, repere(salle)));
        }
        if (touchable) {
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
          if (s.oeuvre === clignote) calquePoints.append(svg('circle', { class: 'ui-plan-onde', cx: x, cy: z, r }));
          calquePoints.append(svg('circle', { class: `ui-plan-point ui-plan-point-${genre}${s.oeuvre === clignote ? ' clignote' : ''}`, cx: x, cy: z, r }));
          if (pointsNommes) {
            // Cible du clavier et du lecteur d'écran ; au doigt et à la souris, c'est `pointSous` qui choisit le point.
            const id = s.oeuvre;
            const nom = noms?.nommer(id, genre) ?? '';
            const cible = svg('circle', { class: 'ui-plan-cible', cx: x, cy: z, r: 1.2, role: touchable ? 'button' : 'img', tabindex: '0', 'aria-label': nom });
            cible.addEventListener('keydown', (e) => {
              if (touchable && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                allerOeuvre(id);
              }
            });
            cible.addEventListener('focus', () => noms?.montrer(nom, cible));
            cible.addEventListener('blur', () => noms?.montrer(null, cible));
            calquePoints.append(cible);
            points.push({ id, x, z, nom, cible });
          }
        }
      });
      calqueSalles.append(portes);
      let ecart = Infinity;
      for (let i = 0; i < points.length; i++)
        for (let j = i + 1; j < points.length; j++) ecart = Math.min(ecart, Math.hypot(points[i]!.x - points[j]!.x, points[i]!.z - points[j]!.z));
      vuePlan.ecartMin = ecart;
      if (grand) {
        const x0 = Math.min(...boites.map((b) => b.x0)) - MARGE;
        const z0 = Math.min(...boites.map((b) => b.z0)) - MARGE;
        const x1 = Math.max(...boites.map((b) => b.x1)) + MARGE;
        const z1 = Math.max(...boites.map((b) => b.z1)) + MARGE;
        racine.setAttribute('viewBox', `${x0} ${z0} ${x1 - x0} ${z1 - z0}`);
        vuePlan.ratio = (x1 - x0) / (z1 - z0);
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
  return vuePlan;
}
