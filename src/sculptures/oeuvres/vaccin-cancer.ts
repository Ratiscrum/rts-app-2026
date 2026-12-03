/** Le vaccin sur mesure contre le cancer : une seringue d'ARN, et des cellules immunitaires qui encerclent une tumeur marquée d'anticorps. */
import { CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const vaccinCancer: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const verre = matiere(PALETTE.texte, { transparent: true, opacity: 0.3, roughness: 0.1, emissive: PALETTE.texte, emissiveIntensity: 0.15 });
  const arn = lueur(PALETTE.souvenir, 1);
  const peint = matiere('#ffffff', { vertexColors: true });

  maillage(new CylinderGeometry(0.48, 0.52, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);

  // La seringue debout, aiguille vers le bas, sur un petit support.
  const n = segments(c, 12, 6);
  const seringue = new Group();
  seringue.position.set(-0.24, 0.07, 0);
  racine.add(seringue);
  maillage(new CylinderGeometry(0.035, 0.06, 0.08, n), socle, seringue, 0, 0.04, 0);
  tige(new Vector3(0, 0.06, 0), new Vector3(0, 0.26, 0), 0.008, socle, seringue, 4);
  maillage(new CylinderGeometry(0.03, 0.05, 0.05, n), verre, seringue, 0, 0.285, 0);
  maillage(new CylinderGeometry(0.11, 0.11, 0.62, n, 1, true), verre, seringue, 0, 0.62, 0);
  const liquide = maillage(new CylinderGeometry(0.095, 0.095, 1, n), arn, seringue, 0, 0.31, 0);
  for (let i = 1; i < 6; i++) maillage(new CylinderGeometry(0.112, 0.112, 0.008, n, 1, true), socle, seringue, 0, 0.33 + i * 0.09, 0);
  maillage(new CylinderGeometry(0.17, 0.17, 0.02, n), socle, seringue, 0, 0.94, 0);
  const piston = new Group();
  seringue.add(piston);
  maillage(new CylinderGeometry(0.094, 0.094, 0.04, n), socle, piston, 0, 0, 0);
  tige(new Vector3(0, 0.02, 0), new Vector3(0, 0.62, 0), 0.025, socle, piston, 4);
  maillage(new CylinderGeometry(0.12, 0.12, 0.025, n), socle, piston, 0, 0.62, 0);

  // La tumeur, bosselée, couverte d'anticorps en Y.
  const tumeur = new Group();
  tumeur.position.set(0.22, 0.6, 0.05);
  racine.add(tumeur);
  const corps = new IcosahedronGeometry(0.17, 1);
  const pos = corps.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const v = new Vector3().fromBufferAttribute(pos, i);
    const k = 1 + Math.sin(v.x * 40) * Math.cos(v.y * 37) * 0.08;
    pos.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  corps.computeVertexNormals();
  maillage(peindre(corps, NUANCIER_SCULPTURES[5]), peint, tumeur);
  const anticorps = 6;
  for (let i = 0; i < anticorps; i++) {
    const d = new Vector3(c.aleatoire() - 0.5, c.aleatoire() - 0.5, c.aleatoire() * 0.6 + 0.2).normalize();
    const y = new Group();
    y.position.copy(d).multiplyScalar(0.16);
    y.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d);
    tumeur.add(y);
    const pied = tige(new Vector3(0, 0, 0), new Vector3(0, 0.06, 0), 0.008, peint, y, 3);
    peindre(pied.geometry, PALETTE.indice);
    for (const s of [-1, 1]) peindre(tige(new Vector3(0, 0.06, 0), new Vector3(s * 0.035, 0.1, 0), 0.008, peint, y, 3).geometry, PALETTE.indice);
  }

  // Les cellules immunitaires, éduquées par le vaccin, qui tournent autour.
  const cellule = new OctahedronGeometry(0.04, 0);
  const gardes = [0, 1, 2, 3].map((i) => ({ m: maillage(cellule, arn, racine), phase: (i / 4) * Math.PI * 2 }));

  animer(racine, (s) => {
    const k = 0.5 + 0.5 * Math.sin(s * 0.8);
    const h = 0.2 + k * 0.34;
    piston.position.y = 0.32 + h;
    liquide.scale.y = h;
    liquide.position.y = 0.31 + h / 2;
    tumeur.scale.setScalar(0.94 + 0.06 * Math.cos(s * 0.8));
    for (const g of gardes) {
      const a = s * 0.9 + g.phase;
      g.m.position.set(0.22 + Math.cos(a) * 0.27, 0.6 + Math.sin(a * 2) * 0.08, 0.05 + Math.sin(a) * 0.27);
      g.m.rotation.y = s * 2;
    }
  });
  return racine;
};

export default vaccinCancer;
