/** Aucune langue ne s'éteint : un bocal de réserve rempli de bulles de parole de toutes les couleurs, d'où s'échappe une grande bulle qui parle. */
import { CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, IcosahedronGeometry, Shape, TorusGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, maillage, matiere, metal, peindre, rectangleArrondi, segments } from '../outils';

const COULEURS = [PALETTE.souvenir, '#ff9de2', '#9be38f', '#c9b3ff', '#ff8a5c', PALETTE.reussite];

/** Bulle de parole : un rectangle arrondi et sa petite pointe. */
function bulleDeParole(largeur: number, hauteur: number, profondeur: number, courbes: number): ExtrudeGeometry {
  const forme = rectangleArrondi(largeur, hauteur, Math.min(largeur, hauteur) * 0.4);
  const pointe = new Shape();
  pointe.moveTo(-largeur * 0.25, -hauteur / 2 + 0.001);
  pointe.lineTo(-largeur * 0.35, -hauteur / 2 - hauteur * 0.4);
  pointe.lineTo(-largeur * 0.05, -hauteur / 2 + 0.001);
  const g = new ExtrudeGeometry([forme, pointe], { depth: profondeur, bevelEnabled: false, curveSegments: courbes });
  g.translate(0, 0, -profondeur / 2);
  return g;
}

const languesSauvees: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const verre = matiere(PALETTE.souvenir, {
    transparent: true,
    opacity: 0.3,
    emissive: PALETTE.souvenir,
    emissiveIntensity: 0.3,
    roughness: 0.05,
    side: DoubleSide,
    depthWrite: false,
  });
  const couleurs = matiere('#ffffff', { vertexColors: true });
  const couvercle = metal(PALETTE.reussite, { metalness: 0.6 });

  maillage(new CylinderGeometry(0.34, 0.4, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // Le bocal de la réserve.
  const tour = segments(c, 18, 8);
  const H = 0.72;
  maillage(new CylinderGeometry(0.27, 0.27, H, tour, 1, true), verre, racine, 0, 0.07 + H / 2, 0);
  maillage(new CylinderGeometry(0.27, 0.27, 0.02, tour), verre, racine, 0, 0.08, 0);
  maillage(new CylinderGeometry(0.29, 0.29, 0.06, tour), couvercle, racine, 0, 0.07 + H + 0.03, 0);
  const collier = maillage(new TorusGeometry(0.28, 0.015, 3, tour), couvercle, racine, 0, 0.07 + H - 0.04, 0);
  collier.rotation.x = Math.PI / 2;

  // Les petites bulles de toutes les langues, entassées comme des graines.
  const petite = segments(c, 28, 14);
  const bulles: { m: ReturnType<typeof maillage>; y: number; a: number }[] = [];
  for (let i = 0; i < petite; i++) {
    const g = c.aleatoire() < 0.5 ? new IcosahedronGeometry(0.045, 0) : bulleDeParole(0.09, 0.065, 0.03, 2);
    peindre(g, COULEURS[i % COULEURS.length]!);
    const a = c.aleatoire() * Math.PI * 2;
    const r = Math.sqrt(c.aleatoire()) * 0.18;
    const y = 0.15 + (i / petite) * 0.5 + c.aleatoire() * 0.04;
    const m = maillage(g, couleurs, racine, Math.cos(a) * r, y, Math.sin(a) * r);
    m.rotation.set(c.aleatoire() * 0.6, c.aleatoire() * Math.PI * 2, c.aleatoire() * 0.6);
    bulles.push({ m, y, a: c.aleatoire() * Math.PI * 2 });
  }

  // La grande bulle qui parle, au-dessus du bocal, avec ses trois points.
  const grande = new Group();
  racine.add(grande);
  maillage(peindre(bulleDeParole(0.5, 0.3, 0.08, segments(c, 6, 3)), PALETTE.souvenir), couleurs, grande);
  const points: ReturnType<typeof maillage>[] = [];
  for (let k = 0; k < 3; k++) {
    points.push(maillage(peindre(new IcosahedronGeometry(0.035, 0), PALETTE.texte), couleurs, grande, -0.11 + k * 0.11, 0, 0.05));
  }

  animer(racine, (s) => {
    for (const b of bulles) b.m.position.y = b.y + Math.sin(s * 1.3 + b.a) * 0.012;
    grande.position.set(0.04, 1.27 + Math.sin(s * 1.2) * 0.04, 0);
    grande.rotation.y = Math.sin(s * 0.5) * 0.35;
    points.forEach((p, k) => (p.position.y = Math.max(0, Math.sin(s * 4 - k * 0.8)) * 0.03));
  });
  return racine;
};

export default languesSauvees;
