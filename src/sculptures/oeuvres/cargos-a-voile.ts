/** Le retour des cargos à voile : un porte-conteneurs aux deux grandes voiles rigides couvertes de cellules solaires, qui tangue sur les vagues. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, Shape } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { NUANCIER_SCULPTURES, PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, peindre, segments } from '../outils';

const CONTENEURS = [NUANCIER_SCULPTURES[5], NUANCIER_SCULPTURES[3], NUANCIER_SCULPTURES[2], PALETTE.reussite, NUANCIER_SCULPTURES[4]];

const cargosAVoile: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const peint = matiere('#ffffff', { vertexColors: true });
  const voile = metal(PALETTE.texte, { metalness: 0.3, roughness: 0.35 });
  const lumiere = lueur(PALETTE.souvenir, 1.1);

  maillage(new CylinderGeometry(0.5, 0.54, 0.07, segments(c, 20, 8)), socle, racine, 0, 0.035, 0);
  // Les vagues.
  const vagues = new Group();
  racine.add(vagues);
  const crete = new ConeGeometry(0.05, 0.08, 4);
  for (let i = 0; i < segments(c, 14, 8); i++) {
    const a = (i / segments(c, 14, 8)) * Math.PI * 2;
    maillage(crete, lumiere, vagues, Math.cos(a) * 0.44, 0.1, Math.sin(a) * 0.44).rotation.y = a;
  }

  const navire = new Group();
  navire.position.set(0, 0.1, 0);
  racine.add(navire);

  // La coque, vue de dessus, extrudée vers le haut, proue à droite.
  const forme = new Shape();
  forme.moveTo(-0.46, -0.12);
  forme.lineTo(0.3, -0.12);
  forme.quadraticCurveTo(0.44, -0.08, 0.5, 0);
  forme.quadraticCurveTo(0.44, 0.08, 0.3, 0.12);
  forme.lineTo(-0.46, 0.12);
  forme.lineTo(-0.46, -0.12);
  const coque = maillage(peindre(new ExtrudeGeometry(forme, { depth: 0.16, bevelEnabled: false, curveSegments: segments(c, 4, 2) }), PALETTE.souvenir), peint, navire);
  coque.rotation.x = -Math.PI / 2;
  maillage(peindre(new BoxGeometry(0.92, 0.02, 0.22), PALETTE.texte), peint, navire, -0.03, 0.17, 0);
  maillage(new BoxGeometry(0.9, 0.02, 0.005), lumiere, navire, 0.0, 0.07, 0.122);

  // Les conteneurs empilés.
  const boite = CONTENEURS.map((couleur) => peindre(new BoxGeometry(0.11, 0.07, 0.09), couleur));
  let k = 0;
  for (const x of [-0.38, -0.26, 0.06, 0.18]) {
    for (const z of [-0.05, 0.05]) {
      const h = 1 + Math.floor(c.aleatoire() * 2);
      for (let j = 0; j < h; j++) maillage(boite[k++ % boite.length]!, peint, navire, x, 0.215 + j * 0.07, z);
    }
  }
  // La passerelle à l'arrière.
  maillage(peindre(new BoxGeometry(0.08, 0.16, 0.18), PALETTE.texte), peint, navire, -0.42, 0.26, 0);

  // Les deux voiles rigides, couvertes de cellules lumineuses.
  const voiles = [-0.1, 0.32].map((x, i) => {
    const g = new Group();
    g.position.set(x, 0.18, 0);
    navire.add(g);
    maillage(new CylinderGeometry(0.015, 0.015, 1.1, 5), socle, g, 0, 0.55, 0);
    const h = i === 0 ? 1.08 : 0.9;
    maillage(new BoxGeometry(0.22, h, 0.03), voile, g, 0, 0.12 + h / 2, 0);
    for (let j = 1; j < 5; j++) maillage(new BoxGeometry(0.22, 0.012, 0.034), lumiere, g, 0, 0.12 + (j * h) / 5, 0);
    return g;
  });

  animer(racine, (s) => {
    navire.rotation.set(Math.sin(s * 1.1) * 0.04, 0, Math.sin(s * 0.8) * 0.03);
    navire.position.y = 0.1 + Math.sin(s * 1.6) * 0.012;
    voiles.forEach((v, i) => (v.rotation.y = 0.5 + Math.sin(s * 0.5 + i) * 0.1));
    vagues.rotation.y = s * 0.15;
  });
  return racine;
};

export default cargosAVoile;
