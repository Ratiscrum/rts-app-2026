/** DART dévie un astéroïde : la sonde fonce sur Dimorphos, petite lune de Didymos, et le percute dans un panache de débris. */
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, TetrahedronGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const DIDYMOS = new Vector3(-0.12, 0.76, 0);
const ORBITE = 0.4;
const DIMORPHOS = new Vector3(DIDYMOS.x + ORBITE, DIDYMOS.y, 0);
const DEPART = new Vector3(-0.38, 1.44, 0.3);

/** Cabosse un polyèdre : chaque sommet (repéré par sa position) reçoit le même décalage aléatoire. */
function cabosser<G extends BufferGeometry>(geo: G, aleatoire: () => number, ampleur: number): G {
  const pos = geo.getAttribute('position');
  const decalages = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const cle = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let d = decalages.get(cle);
    if (d === undefined) {
      d = 1 + (aleatoire() - 0.5) * ampleur;
      decalages.set(cle, d);
    }
    pos.setXYZ(i, pos.getX(i) * d, pos.getY(i) * d, pos.getZ(i) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

const dart: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const roche = matiere(PALETTE.texteDoux, { roughness: 0.8 });
  const or = metal(PALETTE.reussite, { metalness: 0.55 });
  const impact = lueur('#ff8a5c', 1.2);

  maillage(new CylinderGeometry(0.42, 0.48, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(DIDYMOS.x, 0.07, 0), new Vector3(DIDYMOS.x, DIDYMOS.y - 0.2, 0), 0.03, socle, racine);

  // Didymos, son orbite et sa petite lune Dimorphos.
  maillage(cabosser(new IcosahedronGeometry(0.22, c.leger ? 1 : 2), c.aleatoire, 0.18), roche, racine, DIDYMOS.x, DIDYMOS.y, 0);
  const orbite = maillage(new TorusGeometry(ORBITE, 0.007, 3, segments(c, 48, 16)), or, racine, DIDYMOS.x, DIDYMOS.y, 0);
  orbite.rotation.x = Math.PI / 2 - 0.3;
  maillage(cabosser(new IcosahedronGeometry(0.07, 1), c.aleatoire, 0.25), roche, racine, DIMORPHOS.x, DIMORPHOS.y, 0);
  const cible = maillage(new TorusGeometry(0.11, 0.006, 3, segments(c, 24, 10)), impact, racine, DIMORPHOS.x, DIMORPHOS.y, 0.02);

  // La trajectoire en pointillés et la sonde, panneaux solaires déroulés.
  const dir = new Vector3().subVectors(DIMORPHOS, DEPART);
  const pointilles = segments(c, 9, 5);
  for (let i = 1; i < pointilles; i++) {
    const p = DEPART.clone().addScaledVector(dir, (i / pointilles) * 0.85);
    maillage(new BoxGeometry(0.014, 0.014, 0.014), impact, racine, p.x, p.y, p.z);
  }
  const sonde = new Group();
  racine.add(sonde);
  const corps = new Group();
  sonde.add(corps);
  corps.lookAt(dir);
  maillage(new BoxGeometry(0.07, 0.07, 0.09), or, corps);
  maillage(new BoxGeometry(0.3, 0.004, 0.045), impact, corps, 0, 0, -0.01);
  maillage(new CylinderGeometry(0.02, 0.02, 0.01, 8), socle, corps, 0, 0.04, 0);

  // Le panache de débris, projeté vers l'arrière.
  const panache = new Group();
  panache.position.copy(DIMORPHOS);
  racine.add(panache);
  const recul = dir.clone().normalize().negate();
  const eclat = new TetrahedronGeometry(0.018, 0);
  for (let i = 0; i < segments(c, 24, 12); i++) {
    const d = recul
      .clone()
      .add(new Vector3(c.aleatoire() - 0.5, c.aleatoire() - 0.5, c.aleatoire() - 0.5).multiplyScalar(1.1))
      .normalize()
      .multiplyScalar(0.06 + c.aleatoire() * 0.2);
    maillage(eclat, i % 3 === 0 ? impact : roche, panache, d.x, d.y, d.z);
  }

  animer(racine, (s) => {
    const k = (s * 0.2) % 1;
    const avance = Math.min(k / 0.7, 1);
    sonde.position.copy(DEPART).addScaledVector(dir, avance * 0.97);
    sonde.visible = k < 0.7;
    panache.visible = k >= 0.7;
    panache.scale.setScalar(k < 0.7 ? 0.01 : 0.2 + ((k - 0.7) / 0.3) * 0.8);
    cible.scale.setScalar(1 + Math.sin(s * 3) * 0.12);
  });
  return racine;
};

export default dart;
