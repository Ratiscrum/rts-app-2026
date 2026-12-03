/** Be My Eyes : un téléphone doré dont l'écran montre un grand œil qui cligne, prêté pour lire l'étiquette d'un bocal. */
import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments } from '../outils';

const HAUTEUR = 0.92;

const beMyEyes: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.6, roughness: 0.3 });
  const clair = matiere(PALETTE.texte, { roughness: 0.35 });
  const ecran = lueur(PALETTE.souvenir, 0.45);
  const tour = segments(c, 16, 8);

  maillage(new CylinderGeometry(0.46, 0.52, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  maillage(new BoxGeometry(0.5, 0.06, 0.18), or, racine, 0.1, 0.1, 0.02);

  // Téléphone dressé.
  const telephone = new Group();
  telephone.position.set(0.1, 0.12 + HAUTEUR / 2, 0);
  telephone.rotation.x = -0.12;
  racine.add(telephone);
  maillage(new BoxGeometry(0.48, HAUTEUR, 0.05), or, telephone);
  maillage(new BoxGeometry(0.42, HAUTEUR - 0.08, 0.006), ecran, telephone, 0, 0, 0.026);

  // L'œil sur l'écran : blanc en amande, iris doré, pupille.
  const oeil = new Group();
  oeil.position.set(0, 0.12, 0.03);
  telephone.add(oeil);
  maillage(new SphereGeometry(0.17, tour, 6), clair, oeil).scale.set(1, 0.6, 0.12);
  const iris = new Group();
  oeil.add(iris);
  maillage(new CircleGeometry(0.075, tour), or, iris, 0, 0, 0.022);
  maillage(new CircleGeometry(0.035, tour), socle, iris, 0, 0, 0.024);

  // Bouton d'appel et lignes de l'étiquette lue.
  maillage(new CircleGeometry(0.045, tour), clair, telephone, 0, -0.33, 0.03);
  for (const [y, l] of [[-0.12, 0.3], [-0.17, 0.22], [-0.22, 0.26]] as const) maillage(new BoxGeometry(l, 0.02, 0.006), clair, telephone, 0, y, 0.03);

  // Bocal à étiqueter, à gauche.
  const bocal = new Group();
  bocal.position.set(-0.36, 0.07, 0.18);
  racine.add(bocal);
  maillage(new CylinderGeometry(0.1, 0.1, 0.26, tour), clair, bocal, 0, 0.13, 0);
  maillage(new CylinderGeometry(0.105, 0.105, 0.05, tour), or, bocal, 0, 0.285, 0);
  maillage(new CylinderGeometry(0.103, 0.103, 0.1, tour, 1, true), ecran, bocal, 0, 0.13, 0);

  // Ondes de l'appel vidéo.
  const ondes = [0, 1, 2].map((i) => {
    const arc = maillage(new TorusGeometry(0.1 + i * 0.07, 0.012, 3, segments(c, 12, 6), Math.PI / 2), ecran, racine, 0.1, 1.12, -0.05);
    arc.rotation.z = Math.PI / 4;
    return arc;
  });
  const phase = c.aleatoire() * 4;

  animer(racine, (s) => {
    const t = (s + phase) % 4;
    oeil.scale.y = t < 0.15 ? 0.15 : 1;
    iris.position.x = Math.sin(s * 0.7) * 0.05;
    ondes.forEach((arc, i) => (arc.visible = Math.floor(s * 2.5) % 4 >= i));
  });
  return racine;
};

export default beMyEyes;
