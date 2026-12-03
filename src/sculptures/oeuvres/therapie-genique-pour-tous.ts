/** La thérapie génique pour tous : une double hélice d'ADN qui tourne, dont un barreau corrigé s'allume, sur un socle d'hôpital. */
import { CylinderGeometry, Group, IcosahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { FabriqueSculpture } from '../../contracts';
import { PALETTE } from '../../palette';
import { animer, lueur, maillage, matiere, metal, segments, tige } from '../outils';

const therapieGeniquePourTous: FabriqueSculpture = (c) => {
  const racine = new Group();
  const socle = metal(PALETTE.socle);
  const brin = matiere(PALETTE.souvenir, { emissive: PALETTE.souvenir, emissiveIntensity: 0.2 });
  const barreau = metal(PALETTE.texte, { metalness: 0.3 });
  const corrige = lueur('#ff9de2', 1.1);

  maillage(new CylinderGeometry(0.36, 0.42, 0.07, segments(c, 16, 6)), socle, racine, 0, 0.035, 0);
  const anneau = maillage(new TorusGeometry(0.34, 0.015, 3, segments(c, 32, 12)), corrige, racine, 0, 0.075, 0);
  anneau.rotation.x = Math.PI / 2;

  // Double hélice : deux brins et leurs barreaux.
  const helice = new Group();
  racine.add(helice);
  const n = segments(c, 22, 11);
  const bas = 0.16;
  const haut = 1.42;
  const R = 0.2;
  const tours = 1.6;
  const point = (i: number, phase: number): Vector3 => {
    const t = i / n;
    const a = t * tours * Math.PI * 2 + phase;
    return new Vector3(Math.cos(a) * R, bas + t * (haut - bas), Math.sin(a) * R);
  };
  const noeud = new IcosahedronGeometry(0.035, 0);
  // Le barreau corrigé est tiré au hasard dans le tiers central.
  const elu = Math.floor(n * (0.35 + c.aleatoire() * 0.3));
  for (let i = 0; i <= n; i++) {
    const a = point(i, 0);
    const b = point(i, Math.PI);
    const estCorrige = i === elu;
    for (const p of [a, b]) maillage(noeud, estCorrige ? corrige : brin, helice, p.x, p.y, p.z).scale.setScalar(estCorrige ? 1.8 : 1);
    if (i < n) {
      tige(a, point(i + 1, 0), 0.022, brin, helice, 5);
      tige(b, point(i + 1, Math.PI), 0.022, brin, helice, 5);
    }
    if (i % 2 === 0 || estCorrige) tige(a, b, estCorrige ? 0.035 : 0.014, estCorrige ? corrige : barreau, helice, 5);
  }

  animer(racine, (s) => {
    helice.rotation.y = s * 0.5;
    corrige.emissiveIntensity = 0.9 + Math.sin(s * 3) * 0.4;
  });
  return racine;
};

export default therapieGeniquePourTous;
