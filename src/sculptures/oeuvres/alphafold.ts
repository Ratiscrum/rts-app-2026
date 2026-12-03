/** AlphaFold plie les protéines : une chaîne d'acides aminés repliée en hélices dorées et boucles cyan, qui tourne sur elle-même. */
import { CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const HELICE = new Color(PALETTE.reussite);
const BOUCLE = new Color(PALETTE.souvenir);
const BOUT = new Color('#ff8a5c');

/** Centres des hélices alpha, de bas en haut. */
const CENTRES = [
  new Vector3(-0.14, 0.55, 0.1),
  new Vector3(0.15, 0.62, -0.08),
  new Vector3(0.02, 0.82, 0.18),
  new Vector3(-0.17, 0.95, -0.1),
  new Vector3(0.17, 1.05, 0.06),
  new Vector3(-0.02, 1.22, -0.02),
];

const alphafold: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const chaine = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.4, metalness: 0.25 });
  const eclat = lueur(PALETTE.reussite, 1.1);

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.36, 0), 0.025, socle, racine);

  // Le squelette de la protéine : une hélice par centre, reliées par des boucles.
  const points: Vector3[] = [new Vector3(0, 0.36, 0)];
  for (const centre of CENTRES) {
    const axe = new Vector3(c.aleatoire() - 0.5, (c.aleatoire() - 0.5) * 0.6, c.aleatoire() - 0.5).normalize();
    const u = new Vector3(0, 1, 0).cross(axe).normalize();
    const v = new Vector3().crossVectors(axe, u);
    const pas = 18;
    for (let k = 0; k <= pas; k++) {
      const t = k / pas;
      const a = t * Math.PI * 2 * 2.5;
      points.push(
        centre
          .clone()
          .addScaledVector(axe, (t - 0.5) * 0.24)
          .addScaledVector(u, Math.cos(a) * 0.08)
          .addScaledVector(v, Math.sin(a) * 0.08),
      );
    }
  }
  points.push(new Vector3(-0.05, 1.38, -0.05));
  const courbe = new CatmullRomCurve3(points);
  const anneaux = segments(c, 240, 110);
  const cotes = segments(c, 5, 3);
  const geo = new TubeGeometry(courbe, anneaux, 0.03, cotes);

  // Couleurs : dorées dans les hélices, cyan dans les boucles, orange aux deux bouts.
  const couleurs: number[] = [];
  for (let i = 0; i <= anneaux; i++) {
    const t = i / anneaux;
    const p = courbe.getPointAt(t);
    const dansHelice = CENTRES.some((centre) => centre.distanceTo(p) < 0.16);
    const teinte = t < 0.04 || t > 0.96 ? BOUT : dansHelice ? HELICE : BOUCLE;
    for (let j = 0; j <= cotes; j++) couleurs.push(teinte.r, teinte.g, teinte.b);
  }
  geo.setAttribute('color', new Float32BufferAttribute(couleurs, 3));

  const proteine = new Group();
  racine.add(proteine);
  maillage(geo, chaine, proteine);
  for (const p of [points[0]!, points[points.length - 1]!]) maillage(new IcosahedronGeometry(0.04, 0), eclat, proteine, p.x, p.y, p.z);

  // Un anneau de lumière qui balaie la protéine, comme une prédiction en cours.
  const balayage = maillage(new TorusGeometry(0.42, 0.008, 3, segments(c, 40, 16)), eclat, racine, 0, 0.8, 0);
  balayage.rotation.x = Math.PI / 2;

  animer(racine, (s) => {
    proteine.rotation.y = s * 0.35;
    balayage.position.y = 0.85 + Math.sin(s * 0.9) * 0.45;
  });
  return racine;
};

export default alphafold;
