/** Les navettes sans chauffeur : une navette électrique arrondie, sans volant ni conducteur, qui s'arrête devant un arrêt affichant « 5 min ». */
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, rectangleArrondi, segments, tige } from '../outils';

const navettesAutonomes: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const coque = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.12, metalness: 0.3, roughness: 0.3 });
  const vitre = metal(PALETTE.texte, { metalness: 0.6, roughness: 0.15 });
  const signal = lueur('#9be38f', 1);

  maillage(new CylinderGeometry(0.5, 0.55, 0.07, segments(c, 18, 6)), socle, racine, 0, 0.035, 0);
  // Route : une bande claire et ses pointillés lumineux.
  for (let i = 0; i < 4; i++) maillage(new BoxGeometry(0.12, 0.006, 0.025), signal, racine, -0.36 + i * 0.24, 0.073, 0.32);

  // La navette, de profil, face au visiteur.
  const navette = new Group();
  navette.position.set(-0.04, 0.07, 0.02);
  racine.add(navette);
  const corps = new ExtrudeGeometry(rectangleArrondi(0.82, 0.5, 0.14), {
    depth: 0.42,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 1,
    curveSegments: segments(c, 4, 2),
  });
  corps.translate(0, 0, -0.21);
  maillage(corps, coque, navette, 0, 0.37, 0);
  // Grandes vitres sur le flanc et à l'avant (aucun conducteur).
  for (let i = 0; i < 3; i++) maillage(new BoxGeometry(0.2, 0.18, 0.01), vitre, navette, -0.25 + i * 0.25, 0.46, 0.236);
  maillage(new BoxGeometry(0.01, 0.18, 0.32), vitre, navette, 0.436, 0.46, 0);
  // Bandeau lumineux et capteur de toit qui tourne.
  maillage(new BoxGeometry(0.7, 0.025, 0.01), signal, navette, 0, 0.3, 0.237);
  maillage(new CylinderGeometry(0.05, 0.06, 0.05, segments(c, 8, 5)), vitre, navette, 0.1, 0.655, 0);
  const capteur = maillage(new BoxGeometry(0.1, 0.035, 0.035), signal, navette, 0.1, 0.7, 0);
  // Roues.
  const roues: ReturnType<typeof maillage>[] = [];
  for (const x of [-0.26, 0.26]) {
    for (const z of [-0.2, 0.2]) {
      const r = maillage(new TorusGeometry(0.075, 0.035, 4, segments(c, 10, 6)), socle, navette, x, 0.11, z);
      roues.push(r);
    }
  }

  // L'arrêt : un mât et un panneau « 5 min ».
  tige(new Vector3(0.44, 0.07, -0.34), new Vector3(0.44, 1.12, -0.34), 0.018, vitre, racine);
  maillage(new BoxGeometry(0.22, 0.16, 0.03), vitre, racine, 0.44, 1.12, -0.34);
  const chiffre = maillage(new BoxGeometry(0.16, 0.08, 0.01), signal, racine, 0.44, 1.12, -0.32);

  animer(racine, (s) => {
    capteur.rotation.y = s * 3;
    navette.position.y = 0.07 + Math.abs(Math.sin(s * 3)) * 0.008;
    for (const r of roues) r.rotation.z = -s * 1.5;
    chiffre.scale.x = 0.85 + Math.sin(s * 2) * 0.15;
  });
  return racine;
};

export default navettesAutonomes;
