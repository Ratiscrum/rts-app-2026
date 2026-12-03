/** Le smartphone tactile : un téléphone dressé, sa grille d'applications, un doigt invisible qui touche l'écran et des ondes qui partent vers le monde. */
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, ShapeGeometry, TorusGeometry } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, rectangleArrondi, segments } from '../outils';

const LARGEUR = 0.56;
const HAUTEUR = 1.1;

const smartphone: FabriqueSculpture = (c) => {
  const racine = new Group();
  const coque = metal(PALETTE.texte, { metalness: 0.6, roughness: 0.3 });
  const ecran = matiere(PALETTE.nuit, { emissive: PALETTE.souvenir, emissiveIntensity: 0.4, roughness: 0.15, metalness: 0.2 });
  const accent = lueur(PALETTE.reussite, 1);
  const icones = matiere(PALETTE.texte, { vertexColors: true, roughness: 0.35, emissive: PALETTE.pierre, emissiveIntensity: 0.6 });
  const courbes = segments(c, 6, 2);

  maillage(new CylinderGeometry(0.34, 0.4, 0.06, segments(c, 16, 6)), coque, racine, 0, 0.03, 0);
  maillage(new BoxGeometry(0.66, 0.06, 0.2), coque, racine, 0, 0.09, 0.02);

  const telephone = new Group();
  telephone.position.set(0, 0.1 + HAUTEUR / 2, 0);
  telephone.rotation.x = -0.16;
  racine.add(telephone);

  const corps = new ExtrudeGeometry(rectangleArrondi(LARGEUR, HAUTEUR, 0.08), {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: c.leger ? 1 : 2,
    curveSegments: courbes,
  });
  maillage(corps, coque, telephone, 0, 0, -0.03);
  const vitre = new ShapeGeometry(rectangleArrondi(LARGEUR - 0.05, HAUTEUR - 0.05, 0.06), courbes);
  maillage(vitre, ecran, telephone, 0, 0, 0.0135);

  // Îlot de la caméra et barre d'accueil.
  maillage(new BoxGeometry(0.14, 0.03, 0.006), coque, telephone, 0, HAUTEUR / 2 - 0.06, 0.016);
  maillage(new BoxGeometry(0.16, 0.012, 0.006), accent, telephone, 0, -HAUTEUR / 2 + 0.05, 0.016);

  // Grille d'applications : 4 × 5 et un dock de 4.
  const couleurs = NUANCIER_SCULPTURES.filter((x) => x !== PALETTE.socle);
  const cote = 0.085;
  const pas = 0.12;
  const sauteuses: Group[] = [];
  for (let ligne = 0; ligne < 6; ligne++) {
    for (let col = 0; col < 4; col++) {
      if (ligne === 4) continue;
      const couleur = couleurs[Math.floor(c.aleatoire() * couleurs.length)] ?? PALETTE.reussite;
      const pivot = new Group();
      pivot.position.set((col - 1.5) * pas, HAUTEUR / 2 - 0.17 - ligne * pas * 1.05, 0.024);
      telephone.add(pivot);
      maillage(peindre(new BoxGeometry(cote, cote, 0.018), couleur), icones, pivot);
      if (ligne < 4 && c.aleatoire() < 0.18) sauteuses.push(pivot);
    }
  }

  // Ondes de toucher sur l'écran.
  const touche = { x: 0.08, y: -0.14 };
  const ondes = [0, 1].map(() => {
    const o = maillage(new TorusGeometry(0.09, 0.006, 3, segments(c, 24, 8)), accent, telephone, touche.x, touche.y, 0.036);
    return o;
  });

  // Ondes radio au-dessus du téléphone.
  const signaux = [0, 1, 2].map((i) => {
    const arc = maillage(new TorusGeometry(0.1 + i * 0.07, 0.012, 3, segments(c, 12, 6), Math.PI / 2), accent, racine, 0, HAUTEUR + 0.18, -0.08);
    arc.rotation.z = Math.PI / 4;
    return arc;
  });

  animer(racine, (s) => {
    ondes.forEach((o, i) => {
      const k = (s * 0.7 + i / 2) % 1;
      o.scale.setScalar(0.1 + k);
      o.visible = k < 0.9;
    });
    signaux.forEach((arc, i) => (arc.visible = Math.floor(s * 2.5) % 4 >= i));
    sauteuses.forEach((p, i) => (p.position.z = 0.024 + Math.max(0, Math.sin(s * 3 + i * 2)) * 0.03));
  });
  return racine;
};

export default smartphone;
