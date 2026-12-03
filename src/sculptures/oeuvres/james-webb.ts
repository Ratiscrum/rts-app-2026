/** Le télescope James-Webb : son miroir de dix-huit hexagones d'or, dressé sur son pare-soleil à cinq voiles, face aux galaxies lointaines. */
import { CylinderGeometry, DoubleSide, Group, OctahedronGeometry, Shape, ShapeGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const HEX = 0.085;

function voile(echelle: number): Shape {
  const f = new Shape();
  const x = 0.56 * echelle;
  const z = 0.36 * echelle;
  f.moveTo(-x, 0);
  f.lineTo(-x * 0.45, z);
  f.lineTo(x * 0.45, z);
  f.lineTo(x, 0);
  f.lineTo(x * 0.45, -z);
  f.lineTo(-x * 0.45, -z);
  f.closePath();
  return f;
}

const jamesWebb: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle, { metalness: 0.5, roughness: 0.4 });
  const or = metal(PALETTE.reussite, { metalness: 0.4, roughness: 0.3, emissive: PALETTE.reussite, emissiveIntensity: 0.15 });
  const kapton = matiere('#c9b3ff', { side: DoubleSide, metalness: 0.3, roughness: 0.35 });
  const etoile = lueur(PALETTE.souvenir, 1.4);

  maillage(new CylinderGeometry(0.3, 0.36, 0.07, segments(c, 18, 8)), socle, racine, 0, 0.035, 0);
  tige(new Vector3(0, 0.07, 0), new Vector3(0, 0.2, 0), 0.03, socle, racine);

  // Le pare-soleil : cinq voiles empilées.
  for (let i = 0; i < 5; i++) {
    const v = maillage(new ShapeGeometry(voile(1 - i * 0.06)), kapton, racine, 0, 0.2 + i * 0.045, 0);
    v.rotation.x = -Math.PI / 2;
  }
  tige(new Vector3(0, 0.2, 0), new Vector3(0, 0.62, -0.04), 0.035, socle, racine);

  // Le miroir primaire : deux couronnes d'hexagones autour d'un centre vide.
  const miroir = new Group();
  miroir.position.set(0, 0.96, 0);
  miroir.rotation.x = -0.18;
  racine.add(miroir);
  const segment = new CylinderGeometry(HEX * 0.94, HEX * 0.94, 0.03, 6);
  segment.rotateX(Math.PI / 2);
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (d === 0 || d > 2) continue;
      maillage(segment, or, miroir, HEX * Math.sqrt(3) * (q + r / 2), HEX * 1.5 * r, 0);
    }
  }

  // Le miroir secondaire au bout de son trépied.
  const secondaire = new Vector3(0, 0.02, 0.36);
  for (const a of [Math.PI / 2, Math.PI * (7 / 6), Math.PI * (11 / 6)]) {
    tige(new Vector3(Math.cos(a) * 0.36, Math.sin(a) * 0.3, 0), secondaire, 0.008, socle, miroir, 4);
  }
  maillage(new CylinderGeometry(0.04, 0.04, 0.02, 6), or, miroir, secondaire.x, secondaire.y, secondaire.z).rotation.x = Math.PI / 2;

  // Les galaxies lointaines qui scintillent devant le télescope.
  const astres = Array.from({ length: segments(c, 6, 4) }, (_, i) => {
    const a = (i / 5) * Math.PI - Math.PI * 0.1 + c.aleatoire() * 0.3;
    const m = maillage(new OctahedronGeometry(0.025 + c.aleatoire() * 0.02, 0), etoile, racine, Math.cos(a) * 0.45, 1.42 + c.aleatoire() * 0.12, 0.15 + c.aleatoire() * 0.3);
    return m;
  });

  animer(racine, (s) => {
    miroir.rotation.x = -0.18 + Math.sin(s * 0.5) * 0.06;
    astres.forEach((m, i) => {
      m.scale.setScalar(0.7 + Math.max(0, Math.sin(s * 2 + i * 1.7)) * 0.7);
      m.rotation.y = s + i;
    });
  });
  return racine;
};

export default jamesWebb;
