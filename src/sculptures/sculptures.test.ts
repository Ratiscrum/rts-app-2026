import { Box3, Mesh, MeshStandardMaterial, Object3D, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { FabriqueSculpture, Oeuvre } from '../contracts';
import { DONNEES } from '../data';
import { NUANCIER_SCULPTURES, PALETTE } from '../palette';
import { contexteSculpture, FABRIQUES, fabriqueGenerique, fabriquerSculpture } from './index';
import { compterTriangles, materiaux } from './outils';

const BUDGET = 4000;
const TOLERANCE = 1e-3;
const COULEURS = new Set([...Object.values(PALETTE), ...NUANCIER_SCULPTURES, '#000000', '#ffffff'].map((c) => c.toLowerCase()));

function construire(fabrique: FabriqueSculpture, oeuvre: Oeuvre, leger: boolean): Object3D {
  return fabrique(contexteSculpture(oeuvre, leger));
}

/** Empreinte de la sculpture : structure, transformations, géométries et couleurs. */
function empreinte(objet: Object3D): string {
  const lignes: string[] = [];
  objet.updateMatrixWorld(true);
  objet.traverse((o) => {
    const ligne = [o.type, ...o.matrixWorld.elements.map((e) => e.toFixed(5))];
    if (o instanceof Mesh) {
      const g = o.geometry as BufferGeometry;
      const positions = g.getAttribute('position').array as ArrayLike<number>;
      let somme = 0;
      for (let i = 0; i < positions.length; i++) somme += positions[i]! * ((i % 7) + 1);
      ligne.push(g.type, String(positions.length), somme.toFixed(4));
      const m = o.material as MeshStandardMaterial;
      ligne.push(m.color?.getHexString() ?? '', m.emissive?.getHexString() ?? '');
    }
    lignes.push(ligne.join(' '));
  });
  return lignes.join('\n');
}

function tientDansLEncombrement(objet: Object3D): void {
  objet.updateMatrixWorld(true);
  const boite = new Box3().setFromObject(objet, true);
  expect(boite.min.x).toBeGreaterThanOrEqual(-0.6 - TOLERANCE);
  expect(boite.max.x).toBeLessThanOrEqual(0.6 + TOLERANCE);
  expect(boite.min.z).toBeGreaterThanOrEqual(-0.6 - TOLERANCE);
  expect(boite.max.z).toBeLessThanOrEqual(0.6 + TOLERANCE);
  expect(boite.min.y).toBeGreaterThanOrEqual(-TOLERANCE);
  expect(boite.max.y).toBeLessThanOrEqual(1.6 + TOLERANCE);
}

const cas: [string, FabriqueSculpture, Oeuvre][] = [
  ...DONNEES.oeuvres.filter((o) => FABRIQUES[o.id]).map((o): [string, FabriqueSculpture, Oeuvre] => [`${o.id} (à la main)`, FABRIQUES[o.id]!, o]),
  ...DONNEES.oeuvres.map((o): [string, FabriqueSculpture, Oeuvre] => [`${o.id} (générique)`, fabriqueGenerique, o]),
];

describe('sculptures', () => {
  it('chaque fabrique du registre correspond à une œuvre du jeu de données', () => {
    const ids = new Set(DONNEES.oeuvres.map((o) => o.id));
    expect(Object.keys(FABRIQUES).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('fabriquerSculpture prend la fabrique à la main si elle existe', () => {
    for (const oeuvre of DONNEES.oeuvres) {
      const attendue = construire(FABRIQUES[oeuvre.id] ?? fabriqueGenerique, oeuvre, false);
      expect(empreinte(fabriquerSculpture(oeuvre, false))).toBe(empreinte(attendue));
    }
  });

  describe.each(cas)('%s', (_nom, fabrique, oeuvre) => {
    it('tient dans l’encombrement, y compris pendant l’animation', () => {
      const objet = construire(fabrique, oeuvre, false);
      expect(objet).toBeInstanceOf(Object3D);
      tientDansLEncombrement(objet);
      const animer = objet.userData.animer as ((s: number) => void) | undefined;
      for (const s of [0.3, 1.7, 4.2, 9.9]) {
        animer?.(s);
        tientDansLEncombrement(objet);
      }
    });

    it('respecte le budget de triangles (moitié en mode léger)', () => {
      expect(compterTriangles(construire(fabrique, oeuvre, false))).toBeLessThanOrEqual(BUDGET);
      expect(compterTriangles(construire(fabrique, oeuvre, true))).toBeLessThanOrEqual(BUDGET / 2);
    });

    it('utilise 4 matériaux au plus, aux couleurs de la palette', () => {
      const liste = [...materiaux(construire(fabrique, oeuvre, false))];
      expect(liste.length).toBeLessThanOrEqual(4);
      for (const m of liste as MeshStandardMaterial[]) {
        if (m.color) expect(COULEURS).toContain(`#${m.color.getHexString()}`);
        if (m.emissive) expect(COULEURS).toContain(`#${m.emissive.getHexString()}`);
      }
    });

    it('est déterministe', () => {
      expect(empreinte(construire(fabrique, oeuvre, false))).toBe(empreinte(construire(fabrique, oeuvre, false)));
    });
  });
});
