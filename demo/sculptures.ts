/**
 * Galerie de développement : toutes les œuvres du jeu de données sur un socle, qui tournent.
 * Un seul rendu WebGL, une scène par case dessinée dans son rectangle (scissor).
 * Paramètres d'URL : `leger` (budget mobile), `ids=a,b` (filtre), `generique` (force la fabrique générique),
 * `fixe` (vue de face, sans rotation).
 */
import {
  ACESFilmicToneMapping,
  Color,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { DONNEES } from '../src/data';
import { PALETTE } from '../src/palette';
import { contexteSculpture, FABRIQUES, fabriqueGenerique, fabriquerSculpture } from '../src/sculptures';
import { compterTriangles, materiaux } from '../src/sculptures/outils';

const parametres = new URLSearchParams(location.search);
const leger = parametres.has('leger');
const forcerGenerique = parametres.has('generique');
const fixe = parametres.has('fixe');
const filtre = parametres.get('ids')?.split(',');

const toile = document.querySelector<HTMLCanvasElement>('#toile')!;
const galerie = document.querySelector<HTMLElement>('#galerie')!;
const rendu = new WebGLRenderer({ canvas: toile, antialias: true });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
rendu.toneMapping = ACESFilmicToneMapping;
rendu.setScissorTest(true);

const socleGeo = new CylinderGeometry(0.42, 0.46, 0.5, 24);
const socleMat = new MeshStandardMaterial({ color: PALETTE.socle, roughness: 0.6, metalness: 0.3 });

interface Case {
  element: HTMLElement;
  scene: Scene;
  camera: PerspectiveCamera;
  sculpture: Object3D;
}

const cases: Case[] = [];
for (const oeuvre of DONNEES.oeuvres.filter((o) => !filtre || filtre.includes(o.id))) {
  const aLaMain = Boolean(FABRIQUES[oeuvre.id]) && !forcerGenerique;
  const sculpture = forcerGenerique ? fabriqueGenerique(contexteSculpture(oeuvre, leger)) : fabriquerSculpture(oeuvre, leger);

  const element = document.createElement('div');
  element.className = aLaMain ? 'case' : 'case generique';
  element.innerHTML = `<span class="titre"></span><span class="mesure"></span>`;
  element.querySelector('.titre')!.textContent = `${oeuvre.emoji} ${oeuvre.titre}`;
  element.querySelector('.mesure')!.textContent = `${oeuvre.id} · ${compterTriangles(sculpture)} tri · ${materiaux(sculpture).size} mat.`;
  galerie.append(element);

  const scene = new Scene();
  scene.background = new Color(PALETTE.nuit);
  scene.add(new HemisphereLight('#8a8cff', PALETTE.sol, 1.6));
  const soleil = new DirectionalLight(PALETTE.lumiere, 2.2);
  soleil.position.set(2, 4, 3);
  scene.add(soleil);
  const douche = new PointLight(PALETTE.lumiere, 6, 4);
  douche.position.set(0, 2.6, 0.6);
  scene.add(douche);
  const socle = new Mesh(socleGeo, socleMat);
  socle.position.y = -0.25;
  scene.add(socle, sculpture);

  const camera = new PerspectiveCamera(32, 3 / 4, 0.1, 20);
  camera.position.set(0, 1.2, 3.9);
  camera.lookAt(0, 0.45, 0);
  cases.push({ element, scene, camera, sculpture });
}

function dessiner(ms: number): void {
  const s = ms / 1000;
  const largeur = toile.clientWidth;
  const hauteur = toile.clientHeight;
  if (toile.width !== Math.floor(largeur * rendu.getPixelRatio()) || toile.height !== Math.floor(hauteur * rendu.getPixelRatio())) {
    rendu.setSize(largeur, hauteur, false);
  }
  rendu.setScissor(0, 0, largeur, hauteur);
  rendu.setClearColor(PALETTE.nuit);
  rendu.clear();
  for (const c of cases) {
    const r = c.element.getBoundingClientRect();
    if (r.bottom < 0 || r.top > hauteur || r.right < 0 || r.left > largeur) continue;
    const bas = hauteur - r.bottom;
    rendu.setViewport(r.left, bas, r.width, r.height);
    rendu.setScissor(r.left, bas, r.width, r.height);
    c.camera.aspect = r.width / r.height;
    c.camera.updateProjectionMatrix();
    c.sculpture.rotation.y = fixe ? 0.35 : s * 0.4;
    (c.sculpture.userData.animer as ((s: number) => void) | undefined)?.(s);
    rendu.render(c.scene, c.camera);
  }
  requestAnimationFrame(dessiner);
}
requestAnimationFrame(dessiner);
