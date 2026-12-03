/** L'IA qui tient dans une pile : une grosse pile debout qui porte une puce lumineuse, rechargée par un petit panneau solaire. */
import { BoxGeometry, CylinderGeometry, Group, OctahedronGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments, tige } from '../outils';

const iaSobre: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = metal('#ffffff', { vertexColors: true, metalness: 0.35 });
  const cellule = matiere(PALETTE.socle, { emissive: PALETTE.souvenir, emissiveIntensity: 0.25, metalness: 0.6, roughness: 0.25 });
  const lumiere = lueur(PALETTE.souvenir, 1.2);

  maillage(new CylinderGeometry(0.4, 0.46, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);

  // La pile : corps cyan, bande claire, borne +.
  const n = segments(c, 16, 8);
  maillage(peindre(new CylinderGeometry(0.22, 0.22, 0.62, n), PALETTE.souvenir), peint, racine, 0, 0.38, 0);
  maillage(peindre(new CylinderGeometry(0.222, 0.222, 0.2, n), PALETTE.texte), peint, racine, 0, 0.79, 0);
  maillage(peindre(new CylinderGeometry(0.07, 0.07, 0.05, segments(c, 10, 6)), PALETTE.texte), peint, racine, 0, 0.915, 0);
  // Le signe + sur la bande claire.
  maillage(peindre(new BoxGeometry(0.08, 0.022, 0.02), PALETTE.socle), peint, racine, 0, 0.79, 0.222);
  maillage(peindre(new BoxGeometry(0.022, 0.08, 0.02), PALETTE.socle), peint, racine, 0, 0.79, 0.222);

  // La puce d'IA collée sur la pile, avec ses broches.
  const puce = new Group();
  puce.position.set(0, 0.42, 0.22);
  racine.add(puce);
  maillage(peindre(new BoxGeometry(0.22, 0.22, 0.04), PALETTE.socle), peint, puce, 0, 0, 0.01);
  const coeur = maillage(new BoxGeometry(0.1, 0.1, 0.02), lumiere, puce, 0, 0, 0.035);
  const broche = peindre(new BoxGeometry(0.02, 0.05, 0.015), PALETTE.texte);
  for (let i = 0; i < 4; i++) {
    const t = -0.075 + i * 0.05;
    for (const s of [-1, 1]) {
      maillage(broche, peint, puce, t, s * 0.13, 0.01);
      maillage(broche, peint, puce, s * 0.13, t, 0.01).rotation.z = Math.PI / 2;
    }
  }

  // Le petit panneau solaire au-dessus, relié à la borne.
  tige(new Vector3(0, 0.94, 0), new Vector3(0, 1.3, -0.05), 0.012, socle, racine, 5);
  const panneau = maillage(new BoxGeometry(0.5, 0.025, 0.3), cellule, racine, 0, 1.33, -0.05);
  panneau.rotation.x = 0.5;
  for (let i = 1; i < 4; i++) maillage(new BoxGeometry(0.008, 0.03, 0.3), lumiere, panneau, -0.25 + i * 0.125, 0, 0);

  // Des étincelles d'énergie qui descendent le long du fil.
  const etincelle = new OctahedronGeometry(0.022, 0);
  const etincelles = [0, 1, 2].map(() => maillage(etincelle, lumiere, racine));

  animer(racine, (s) => {
    etincelles.forEach((e, i) => {
      const k = (s * 0.5 + i / 3) % 1;
      e.position.set(0.03, 1.28 - k * 0.34, -0.05 + k * 0.05);
      e.rotation.y = s * 3;
    });
    coeur.scale.setScalar(1 + Math.sin(s * 3) * 0.15);
  });
  return racine;
};

export default iaSobre;
