/**
 * Outils de modélisation partagés par les sculptures : matériaux de la palette, maillages,
 * tiges, segments allégés et mesures (triangles, matériaux) pour les tests et la galerie.
 */
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Shape,
  Sprite,
  Vector3,
  type MeshStandardMaterialParameters,
} from 'three';
import type { ContexteSculpture } from '../contracts';
import { PALETTE } from '../palette';

/** Couleur de la nature de l'œuvre : dorée pour une réussite, cyan pour un souvenir. */
export function couleurNature(contexte: ContexteSculpture): string {
  return contexte.oeuvre.nature === 'reussite' ? PALETTE.reussite : PALETTE.souvenir;
}

/** Matériau mat low-poly. */
export function matiere(couleur: string, options: MeshStandardMaterialParameters = {}): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: couleur, roughness: 0.5, metalness: 0.15, flatShading: true, ...options });
}

/** Matériau métallique (cadres, tiges, coques). */
export function metal(couleur: string, options: MeshStandardMaterialParameters = {}): MeshStandardMaterial {
  return matiere(couleur, { metalness: 0.45, roughness: 0.35, ...options });
}

/** Accent lumineux : la couleur sert aussi d'émission. */
export function lueur(couleur: string, intensite = 0.6, options: MeshStandardMaterialParameters = {}): MeshStandardMaterial {
  return matiere(couleur, { emissive: couleur, emissiveIntensity: intensite, roughness: 0.4, metalness: 0, ...options });
}

/** Nombre de segments, divisé par deux en mode léger. */
export function segments(contexte: ContexteSculpture, n: number, minimum = 3): number {
  return contexte.leger ? Math.max(minimum, Math.round(n / 2)) : n;
}

export function maillage(
  geometrie: BufferGeometry,
  materiau: Material,
  parent: Object3D,
  x = 0,
  y = 0,
  z = 0,
): Mesh {
  const m = new Mesh(geometrie, materiau);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const HAUT = new Vector3(0, 1, 0);

/** Tige cylindrique entre deux points. */
export function tige(a: Vector3, b: Vector3, rayon: number, materiau: Material, parent: Object3D, faces = 6): Mesh {
  const d = new Vector3().subVectors(b, a);
  const m = maillage(new CylinderGeometry(rayon, rayon, d.length(), faces, 1), materiau, parent);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.copy(new Quaternion().setFromUnitVectors(HAUT, d.normalize()));
  return m;
}

/** Rectangle aux coins arrondis centré sur l'origine, dans le plan xy. */
export function rectangleArrondi(largeur: number, hauteur: number, rayon: number): Shape {
  const x = largeur / 2;
  const y = hauteur / 2;
  const f = new Shape();
  f.moveTo(-x + rayon, -y);
  f.lineTo(x - rayon, -y);
  f.quadraticCurveTo(x, -y, x, -y + rayon);
  f.lineTo(x, y - rayon);
  f.quadraticCurveTo(x, y, x - rayon, y);
  f.lineTo(-x + rayon, y);
  f.quadraticCurveTo(-x, y, -x, y - rayon);
  f.lineTo(-x, -y + rayon);
  f.quadraticCurveTo(-x, -y, -x + rayon, -y);
  return f;
}

/** Peint une géométrie d'une couleur uniforme (pour un matériau `vertexColors`). */
export function peindre<G extends BufferGeometry>(geometrie: G, couleur: string): G {
  const c = new Color(couleur);
  const n = geometrie.getAttribute('position').count;
  const tableau = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tableau.set([c.r, c.g, c.b], i * 3);
  geometrie.setAttribute('color', new Float32BufferAttribute(tableau, 3));
  return geometrie;
}

/** Enregistre l'animation de la sculpture et la place à l'instant 0. */
export function animer(objet: Object3D, animation: (secondes: number) => void): void {
  objet.userData.animer = animation;
  animation(0);
}

// ───────────────────────────── Mesures ─────────────────────────────

export function compterTriangles(objet: Object3D): number {
  let total = 0;
  objet.traverse((o) => {
    if (o instanceof Sprite) {
      total += 2;
      return;
    }
    if (!(o instanceof Mesh)) return;
    const g = o.geometry as BufferGeometry;
    const n = g.index ? g.index.count : g.getAttribute('position').count;
    total += n / 3;
  });
  return Math.round(total);
}

export function materiaux(objet: Object3D): Set<Material> {
  const ensemble = new Set<Material>();
  objet.traverse((o) => {
    const m = (o as Mesh).material as Material | Material[] | undefined;
    if (!m) return;
    for (const x of Array.isArray(m) ? m : [m]) ensemble.add(x);
  });
  return ensemble;
}
