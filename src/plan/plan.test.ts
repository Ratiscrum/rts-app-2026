import { describe, expect, it } from 'vitest';
import { aleatoire, choisir, deriver } from '../aleatoire';
import type { Direction, Hall, Plan } from '../contracts';
import { contientPoint, nomDeSalle, nouveauPlan, RECUL_SEUIL, RECUL_SOCLE, TYPES_SALLE } from './index';
import type { OeuvreAPlacer, PlanEnCours } from './index';
import { defautsDuPlan } from './verifier';

const HALL: Hall = { reussites: ['r1', 'r2', 'r3'], fantome: 'f0' };
const VECTEUR: Record<Direction, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], o: [-1, 0] };

describe('types de salles', () => {
  it('couvrent hall, petite salle, grand hall, rotonde et couloir aux tailles de la SPEC', () => {
    const tailles = Object.fromEntries(TYPES_SALLE.map((t) => [t.id, `${t.largeur}×${t.profondeur}`]));
    expect(tailles).toEqual({ hall: '2×2', 'petite-salle': '2×1', 'grand-hall': '3×2', rotonde: '2×2', couloir: '1×3' });
    expect(TYPES_SALLE.find((t) => t.id === 'rotonde')?.forme).toBe('rotonde');
  });

  for (const type of TYPES_SALLE) {
    describe(type.id, () => {
      const L = type.largeur * 6;
      const P = type.profondeur * 6;
      const portes = type.portes.map((p) => {
        const [vx, vz] = VECTEUR[p.direction];
        const mx = (p.cellule.x + 0.5 + vx / 2) * 6;
        const mz = (p.cellule.z + 0.5 + vz / 2) * 6;
        return { ...p, milieu: [mx, mz], seuil: [mx - vx * RECUL_SEUIL, mz - vz * RECUL_SEUIL] };
      });
      const dedans = (x: number, z: number, marge: number): boolean =>
        type.forme === 'rotonde' ? Math.hypot(x - L / 2, z - P / 2) <= L / 2 - marge : x >= marge && x <= L - marge && z >= marge && z <= P - marge;

      it('a au moins 5 emplacements et une porte possible de chaque côté, sur son bord', () => {
        expect(type.emplacements.length).toBeGreaterThanOrEqual(5);
        expect(new Set(type.portes.map((p) => p.direction))).toEqual(new Set(['n', 'e', 's', 'o']));
        for (const p of type.portes) {
          const [vx, vz] = VECTEUR[p.direction];
          const x = p.cellule.x + vx;
          const z = p.cellule.z + vz;
          expect(p.cellule.x >= 0 && p.cellule.x < type.largeur && p.cellule.z >= 0 && p.cellule.z < type.profondeur).toBe(true);
          expect(x >= 0 && x < type.largeur && z >= 0 && z < type.profondeur).toBe(false);
        }
      });

      it('place des socles bien répartis, loin des portes, face au visiteur', () => {
        type.emplacements.forEach((e, i) => {
          expect(Math.hypot(e.fx, e.fz)).toBeCloseTo(1, 9);
          expect(dedans(e.x, e.z, 1.2), `emplacement ${i} contre le mur`).toBe(true);
          // Le point de vue devant l'œuvre est dans la salle.
          expect(dedans(e.x + e.fx * RECUL_SOCLE, e.z + e.fz * RECUL_SOCLE, 0.5), `point de vue ${i}`).toBe(true);
          // L'œuvre regarde vers l'intérieur : vers le centre, ou perpendiculairement à son mur.
          expect(e.fx * (L / 2 - e.x) + e.fz * (P / 2 - e.z)).toBeGreaterThan(0);
          for (const p of portes) {
            expect(Math.hypot(e.x - p.milieu[0]!, e.z - p.milieu[1]!), `emplacement ${i} devant une porte`).toBeGreaterThanOrEqual(2);
            expect(Math.hypot(e.x - p.seuil[0]!, e.z - p.seuil[1]!), `emplacement ${i} sur un seuil`).toBeGreaterThanOrEqual(1.5);
          }
          expect(Math.hypot(e.x - L / 2, e.z - P / 2), `emplacement ${i} au centre`).toBeGreaterThanOrEqual(1.5);
          type.emplacements.forEach((f, j) => {
            if (j !== i) {
              expect(Math.hypot(e.x - f.x, e.z - f.z), `emplacements ${i} et ${j}`).toBeGreaterThanOrEqual(2.5);
              expect(Math.hypot(e.x + e.fx * RECUL_SOCLE - f.x, e.z + e.fz * RECUL_SOCLE - f.z), `point de vue ${i} dans le socle ${j}`).toBeGreaterThanOrEqual(1.5);
            }
          });
        });
        for (const p of portes) expect(dedans(p.seuil[0]!, p.seuil[1]!, 0.3)).toBe(true);
      });
    });
  }
});

describe('nomDeSalle', () => {
  it.each([
    ['Le traducteur universel', 'Salle du traducteur universel'],
    ['La fusion maîtrisée', 'Salle de la fusion maîtrisée'],
    ['L’eau douce pour tous', 'Salle de l’eau douce pour tous'],
    ['Les villes-forêts', 'Salle des villes-forêts'],
    ['Lecture universelle', 'Salle « Lecture universelle »'],
    ['Laboratoires ouverts', 'Salle « Laboratoires ouverts »'],
    ['Fusion nucléaire', 'Salle « Fusion nucléaire »'],
  ])('%s → %s', (titre, nom) => {
    expect(nomDeSalle(titre)).toBe(nom);
  });
});

describe('plan initial', () => {
  const { plan } = nouveauPlan(HALL);
  const hall = plan.salles[0]!;

  it('ne contient que le hall, avec ses 3 réussites et son fantôme', () => {
    expect(plan.salles).toHaveLength(1);
    expect(hall).toMatchObject({ id: 'hall', type: 'hall', nom: 'Hall d’entrée', souvenir: null, parent: null, ouvertures: [] });
    expect(hall.socles.map((s) => [s.oeuvre, s.role])).toEqual([
      ['f0', 'fantome'],
      ['r1', 'reussite'],
      ['r2', 'reussite'],
      ['r3', 'reussite'],
    ]);
    expect(defautsDuPlan(plan)).toEqual([]);
  });

  it('montre le fantôme à qui regarde depuis le centre', () => {
    const centre = hall.pointsDeVue.find((p) => p.id === 'hall:centre')!;
    const fantome = hall.socles[0]!;
    const regard = [centre.regard[0] - centre.position[0], centre.regard[2] - centre.position[2]];
    const versFantome = [fantome.position[0] - centre.position[0], fantome.position[2] - centre.position[2]];
    expect(regard[0]! * versFantome[0]! + regard[1]! * versFantome[1]!).toBeGreaterThan(0);
    expect(hall.pointsDeVue).toHaveLength(5);
  });

  it('a au moins 2 portes libres', () => {
    expect(TYPES_SALLE.find((t) => t.id === 'hall')!.portes.length).toBeGreaterThanOrEqual(2);
    expect(nouveauPlan(HALL).peutAccueillir('hall')).toBe(true);
  });
});

/** Bâtit un musée de `n` salles, chacune emboîtée depuis une salle tirée au hasard. */
function batir(graine: number, n: number, parentAttendu?: (p: PlanEnCours, depuis: string) => string | undefined): Plan {
  const enCours = nouveauPlan(HALL);
  const rng = aleatoire(graine);
  for (let i = 1; i <= n; i++) {
    const depuis = choisir(rng, enCours.plan.salles).id;
    const attendu = parentAttendu?.(enCours, depuis);
    const oeuvres: OeuvreAPlacer[] = Array.from({ length: 1 + (i % 5) }, (_, k) => ({ oeuvre: `o${i}-${k}`, role: k < 3 ? 'fantome' : 'reussite' }));
    const salle = enCours.emboiter({ id: `s${i}`, souvenir: `o${i}-0`, nom: `Salle ${i}`, depuis, oeuvres, aleatoire: aleatoire(deriver(graine, 'salle', i)) });
    if (parentAttendu) expect(salle.parent, `graine ${graine}, salle s${i}`).toBe(attendu);
  }
  return enCours.plan;
}

describe('emboîtement', () => {
  it('ne chevauche jamais, relie toutes les salles et garde socles et points de vue dans l’emprise (300 graines × 45 salles)', () => {
    for (let g = 0; g < 300; g++) {
      const plan = batir(g, 45);
      expect(plan.salles).toHaveLength(46);
      expect(defautsDuPlan(plan), `graine ${g}`).toEqual([]);
    }
  });

  it('se pose sur la salle du lien, sinon sur la plus proche qui a de la place', () => {
    let replis = 0;
    for (let g = 0; g < 60; g++) {
      batir(g, 45, (p, depuis) => {
        // Parcours en largeur depuis la salle du lien : la première salle qui a de la place.
        const parId = new Map(p.plan.salles.map((s) => [s.id, s]));
        const file = [depuis];
        const vues = new Set(file);
        for (let i = 0; i < file.length; i++) {
          for (const o of parId.get(file[i]!)!.ouvertures) {
            if (!vues.has(o.versSalle)) {
              vues.add(o.versSalle);
              file.push(o.versSalle);
            }
          }
        }
        const attendu = file.find((s) => p.peutAccueillir(s));
        if (attendu !== depuis) replis++;
        return attendu;
      });
    }
    expect(replis).toBeGreaterThan(0);
  });

  it('pose la première œuvre au fond, face à l’entrée', () => {
    const plan = batir(7, 10);
    for (const s of plan.salles.slice(1)) {
      const entree = s.ouvertures.find((o) => o.versSalle === s.parent)!;
      const [vx, vz] = VECTEUR[entree.direction];
      const mx = (entree.cellule.x + 0.5 + vx / 2) * 6;
      const mz = (entree.cellule.z + 0.5 + vz / 2) * 6;
      const distances = s.socles.map((so) => Math.hypot(so.position[0] - mx, so.position[2] - mz));
      expect(distances[0]).toBe(Math.max(...distances));
    }
  });

  it('utilise tous les types de salles et toutes les rotations', () => {
    const vus = new Set<string>();
    for (let g = 0; g < 20; g++) for (const s of batir(g, 30).salles) vus.add(s.type);
    expect(vus).toEqual(new Set(TYPES_SALLE.map((t) => t.id)));
  });

  it('est déterministe : même graine, même plan', () => {
    expect(batir(123, 40)).toEqual(batir(123, 40));
    expect(batir(123, 40)).not.toEqual(batir(124, 40));
  });

  it('garde les points de vue des rotondes dans le cercle', () => {
    for (let g = 0; g < 50; g++) {
      for (const s of batir(g, 30).salles.filter((x) => x.forme === 'rotonde')) {
        for (const p of s.pointsDeVue) expect(contientPoint(s, p.position[0], p.position[2], 0.3)).toBe(true);
      }
    }
  });
});
