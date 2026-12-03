/**
 * Sculpture générique : une forme abstraite tirée d'une famille selon la graine de l'œuvre,
 * dorée pour une réussite, cyan pour un souvenir, avec l'emoji de l'œuvre en hologramme.
 */
import {
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  OctahedronGeometry,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import type { ContexteSculpture, FabriqueSculpture } from '../contracts';
import { choisir } from '../aleatoire';
import { NUANCIER_SCULPTURES, PALETTE } from '../palette';
import { animer, couleurNature, lueur, maillage, metal, segments, tige } from './outils';

const FAMILLES = ['obelisque', 'anneaux', 'orbes', 'helice', 'cristal'] as const;
export type FamilleGenerique = (typeof FAMILLES)[number];

interface Materiaux {
  corps: Material;
  accent: Material;
}

/** Fabrique une famille : ajoute ses pièces à `tournant` (qui tourne lentement) et renvoie son animation propre. */
type Famille = (c: ContexteSculpture, m: Materiaux, tournant: Group) => (s: number) => void;

const obelisque: Famille = (c, m, g) => {
  maillage(new CylinderGeometry(0.07, 0.17, 1.0, 4), m.corps, g, 0, 0.6, 0).rotation.y = Math.PI / 4;
  const pointe = maillage(new OctahedronGeometry(0.1, 0), m.accent, g, 0, 1.22, 0);
  const anneaux = [0, 1].map((i) => {
    const a = maillage(new TorusGeometry(0.3 - i * 0.08, 0.012, 4, segments(c, 32)), m.accent, g, 0, 0.55 + i * 0.3, 0);
    a.rotation.x = Math.PI / 2 + (c.aleatoire() - 0.5) * 0.6;
    return a;
  });
  return (s) => {
    pointe.position.y = 1.22 + Math.sin(s * 1.6) * 0.03;
    pointe.rotation.y = s;
    anneaux.forEach((a, i) => (a.rotation.z = s * (i ? -0.7 : 0.5)));
  };
};

const anneaux: Famille = (c, m, g) => {
  const coeur = maillage(new IcosahedronGeometry(0.12, 0), m.accent, g, 0, 0.75, 0);
  tige(new Vector3(0, 0.08, 0), new Vector3(0, 0.66, 0), 0.025, m.corps, g);
  const cercles = [0.46, 0.36, 0.26].map((r, i) => {
    const a = maillage(new TorusGeometry(r, 0.028, 4, segments(c, 36)), m.corps, g, 0, 0.75, 0);
    a.rotation.set(c.aleatoire() * Math.PI, c.aleatoire() * Math.PI, i);
    return { a, x: a.rotation.x };
  });
  return (s) => {
    coeur.rotation.y = s * 1.2;
    cercles.forEach(({ a, x }, i) => {
      a.rotation.x = x + s * 0.25 * (i + 1);
      a.rotation.y = s * (0.3 + i * 0.2);
    });
  };
};

const orbes: Famille = (c, m, g) => {
  tige(new Vector3(0, 0.08, 0), new Vector3(0, 0.7, 0), 0.03, m.corps, g);
  const n = 7 + Math.floor(c.aleatoire() * 5);
  const boules: Object3D[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + c.aleatoire() * 0.5;
    const r = 0.12 + c.aleatoire() * 0.22;
    const y = 0.55 + c.aleatoire() * 0.55;
    const taille = 0.06 + c.aleatoire() * 0.08;
    const b = maillage(new IcosahedronGeometry(taille, c.leger ? 0 : 1), i % 3 ? m.corps : m.accent, g, Math.cos(a) * r, y, Math.sin(a) * r);
    tige(new Vector3(0, 0.7, 0), b.position, 0.008, m.corps, g, 4);
    boules.push(b);
  }
  return (s) => boules.forEach((b, i) => b.scale.setScalar(1 + Math.sin(s * 2 + i) * 0.08));
};

const helice: Famille = (c, m, g) => {
  const n = segments(c, 16, 8);
  const brins: Object3D[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 0.55;
    const y = 0.16 + (i / (n - 1)) * 0.95;
    const p = new Vector3(Math.cos(a) * 0.26, y, Math.sin(a) * 0.26);
    const q = new Vector3(-p.x, y, -p.z);
    brins.push(maillage(new OctahedronGeometry(0.05, 0), m.accent, g, p.x, p.y, p.z));
    brins.push(maillage(new OctahedronGeometry(0.05, 0), m.corps, g, q.x, q.y, q.z));
    tige(p, q, 0.012, m.corps, g, 4);
  }
  tige(new Vector3(0, 0.08, 0), new Vector3(0, 1.15, 0), 0.02, m.corps, g);
  return (s) => brins.forEach((b) => (b.rotation.y = s * 2));
};

const cristal: Famille = (c, m, g) => {
  const centre = maillage(new OctahedronGeometry(0.16, 0), m.accent, g, 0, 0.62, 0);
  centre.scale.set(1, 3.2, 1);
  const n = 5 + Math.floor(c.aleatoire() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + c.aleatoire() * 0.4;
    const h = 0.35 + c.aleatoire() * 0.35;
    const k = maillage(new ConeGeometry(0.08, h, 5), m.corps, g, Math.cos(a) * 0.16, 0.08 + h / 2, Math.sin(a) * 0.16);
    k.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
  }
  return (s) => {
    centre.rotation.y = s * 0.6;
  };
};

const FABRIQUES_FAMILLE: Record<FamilleGenerique, Famille> = { obelisque, anneaux, orbes, helice, cristal };

/** Famille de la sculpture générique d'une œuvre ; elle dépend seulement de la graine. */
export function familleGenerique(contexte: ContexteSculpture): FamilleGenerique {
  return choisir(contexte.aleatoire, FAMILLES);
}

/** Hologramme de l'emoji ; null sans DOM (tests sous Node). */
function hologramme(emoji: string): Sprite | null {
  if (typeof document === 'undefined') return null;
  const toile = document.createElement('canvas');
  toile.width = toile.height = 128;
  const ctx = toile.getContext('2d');
  if (!ctx) return null;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '96px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText(emoji, 64, 70);
  const texture = new CanvasTexture(toile);
  texture.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(new SpriteMaterial({ map: texture, color: PALETTE.texte, transparent: true, opacity: 0.85, depthWrite: false }));
  sprite.scale.setScalar(0.3);
  return sprite;
}

const generique: FabriqueSculpture = (contexte) => {
  const racine = new Group();
  racine.name = `sculpture:${contexte.oeuvre.id}`;
  const famille = familleGenerique(contexte);
  const couleur = couleurNature(contexte);
  const autres = NUANCIER_SCULPTURES.filter((x) => x !== couleur && x !== PALETTE.socle && x !== PALETTE.texte);
  const m: Materiaux = {
    corps: metal(couleur),
    accent: lueur(choisir(contexte.aleatoire, autres)),
  };
  const base = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  maillage(new CylinderGeometry(0.3, 0.38, 0.08, segments(contexte, 12)), base, racine, 0, 0.04, 0);

  const tournant = new Group();
  racine.add(tournant);
  const animerFamille = FABRIQUES_FAMILLE[famille](contexte, m, tournant);

  const holo = hologramme(contexte.oeuvre.emoji);
  if (holo) {
    holo.position.set(0, 1.42, 0);
    racine.add(holo);
  }
  animer(racine, (s) => {
    tournant.rotation.y = s * 0.25;
    animerFamille(s);
    if (holo) holo.position.y = 1.42 + Math.sin(s * 1.3) * 0.02;
  });
  return racine;
};

export default generique;
