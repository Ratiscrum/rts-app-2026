/** Rendu three.js du musée : architecture, œuvres et leurs états, effets, déplacement à la première personne. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { aleatoire } from '../aleatoire';
import { HAUTEUR_YEUX, TAILLE_CELLULE } from '../contracts';
import type { CreerScene, EtatVisuel, Id, Oeuvre, Ouverture, Plan, PointDeVue, Salle, Scene3D, Socle } from '../contracts';
import { PALETTE } from '../palette';
import { TEXTES_SCENE } from '../textes';
import { bordDe, construireArchitecture, empriseDe, EPAISSEUR, HAUTEUR_PORTE, LARGEUR_PORTE, type Architecture, type PorteLocale } from './architecture';
import { Etincelles } from './etincelles';
import { couleur, creerMateriaux, HAUT_CONE, HAUTEUR_SOCLE } from './materiaux';
import { peindreCartel, peindrePanneau, texteCartel } from './textes';
import emblemeSvg from '../../public/ratiscope-embleme.svg?raw';

type Rappel<T> = (valeur: T) => void;
type LireEtat = (id: Id) => EtatVisuel | null;
type LireOeuvre = (id: Id) => Oeuvre;

interface Exposition {
  id: Id;
  oeuvre: Oeuvre;
  socle: Socle;
  salle: string;
  groupe: THREE.Group;
  sculpture: THREE.Object3D;
  originaux: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
  /** Sprites, lignes et points de la sculpture : masqués hors de l'état trouvé. */
  masques: THREE.Object3D[];
  cone: THREE.Mesh;
  flaque: THREE.Mesh;
  /** Halo pâle qui pulse au sol sous une œuvre dans l'ombre : il reste quelque chose à découvrir ici. */
  veille: THREE.Mesh;
  /** Hauteur du sommet de la sculpture (monde), calculée une fois. */
  haut: number;
  cartel: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; materiau: THREE.MeshBasicMaterial };
  zone: THREE.Mesh;
  etat: EtatVisuel;
  /** Signal en cours : `annule` l'interrompt (une matérialisation l'emporte). */
  signal: { annule: boolean } | null;
  animer: ((secondes: number) => void) | null;
}

interface SalleRendue {
  salle: Salle;
  groupe: THREE.Group;
  archi: Architecture | null;
  expositions: Exposition[];
}

interface Porte {
  cle: string;
  a: string;
  b: string;
  centre: THREE.Vector3;
  /** Normale sortante depuis `a`. */
  n: THREE.Vector3;
  zone: THREE.Mesh;
  /** Panneaux « → Salle voisine » au-dessus de la porte, un de chaque côté (rangés dans la salle de leur côté). */
  panneaux: { mesh: THREE.Mesh; vers: string; liberer: () => void }[];
}

interface Pose {
  pos: THREE.Vector3;
  lacet: number;
  tangage: number;
}

interface Tache {
  t: number;
  duree: number;
  maj: (p: number, dt: number) => void;
  fin: () => void;
  /** La première image d'une tâche ne compte pas : une saccade au démarrage ne fait pas sauter l'animation. */
  demarree: boolean;
}

/** Nombre d'émissions de cette image pour un débit donné (par seconde), indépendant de la cadence de l'écran. */
function debit(reste: { n: number }, parSeconde: number, dt: number): number {
  reste.n += parSeconde * dt;
  const k = Math.floor(reste.n);
  reste.n -= k;
  return k;
}

const TANGAGE_MAX = THREE.MathUtils.degToRad(30);
const SEUIL_GLISSER_PX = 8;
const lisse = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const sortie = (t: number) => 1 - (1 - t) ** 3;
const angleCourt = (de: number, vers: number) => THREE.MathUtils.euclideanModulo(vers - de + Math.PI, Math.PI * 2) - Math.PI;

export const creerScene: CreerScene = (conteneur, options) => {
  const { mobile, mouvementReduit } = options;
  const duree = (s: number) => (mouvementReduit ? Math.min(s, 0.35) : s);
  const rng = aleatoire(2026);

  // ─────────────── Rendu ───────────────
  // Sur ordinateur, le composer fait déjà le MSAA : pas d'antialias du canvas.
  const renderer = new THREE.WebGLRenderer({ antialias: mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', touchAction: 'none', outline: 'none', cursor: 'grab' });
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', TEXTES_SCENE.canvas);
  if (getComputedStyle(conteneur).position === 'static') conteneur.style.position = 'relative';
  const voile = document.createElement('div');
  Object.assign(voile.style, { position: 'absolute', inset: '0', background: PALETTE.nuit, opacity: '0', pointerEvents: 'none' });
  conteneur.append(canvas, voile);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.nuit);
  scene.fog = new THREE.FogExp2(PALETTE.nuit, 0.042);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 220);
  camera.rotation.order = 'YXZ';

  // Reflets doux sur les sculptures, calculés une fois (et de nouveau si le contexte WebGL est perdu).
  function genererEnvironnement(): void {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const salleEnv = new RoomEnvironment();
    scene.environment?.dispose();
    scene.environment = pmrem.fromScene(salleEnv, 0.04).texture;
    salleEnv.dispose();
    pmrem.dispose();
  }
  genererEnvironnement();
  scene.environmentIntensity = 0.3;
  // Deux lumières réelles en tout ; les cônes et flaques de lumière sont des maillages additifs.
  scene.add(new THREE.HemisphereLight('#8492ff', '#120c22', 1.3));
  const soleil = new THREE.DirectionalLight('#ffe0b0', 1.4);
  soleil.position.set(4, 10, 6);
  scene.add(soleil);

  const mats = creerMateriaux(mobile ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const etincelles = new Etincelles(mobile ? 280 : 720, mats.halo);
  scene.add(etincelles.points);

  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (!mobile) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // Voûte étoilée : suit la caméra, comme un ciel à l'infini.
  const ciel = (() => {
    const n = mobile ? 420 : 900;
    const p = new Float32Array(n * 3);
    const phase = new Float32Array(n);
    const taille = new Float32Array(n);
    const bande = new THREE.Vector3(0.35, 0.25, 1).normalize();
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      do {
        v.set(rng() * 2 - 1, rng(), rng() * 2 - 1);
        // Une étoile sur deux se range près d'une voie lactée inclinée.
        if (i % 2 === 0) v.addScaledVector(bande, -v.dot(bande) * (0.75 + rng() * 0.25));
      } while (v.lengthSq() < 0.01 || v.y < 0.08);
      v.normalize().multiplyScalar(160).toArray(p, i * 3);
      phase[i] = rng();
      taille[i] = 1.2 + rng() ** 3 * 2.6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    g.setAttribute('aTaille', new THREE.BufferAttribute(taille, 1));
    const pts = new THREE.Points(g, mats.etoiles);
    pts.frustumCulled = false;
    pts.renderOrder = -1;
    scene.add(pts);
    return pts;
  })();

  // Marque de l'œuvre retenue : deux anneaux roses en gyroscope et un fin faisceau.
  const retenue = (() => {
    const g = new THREE.Group();
    const a1 = new THREE.Mesh(mats.geo.anneau, mats.lueur.indice);
    const a2 = new THREE.Mesh(mats.geo.anneau, mats.lueur.indice);
    a2.scale.setScalar(0.82);
    const faisceau = new THREE.Mesh(mats.geo.cone, mats.cone.indice);
    faisceau.scale.set(0.55, 1, 0.55);
    faisceau.position.y = HAUT_CONE - HAUTEUR_SOCLE;
    g.add(a1, a2, faisceau);
    g.position.y = HAUTEUR_SOCLE + 0.04;
    g.visible = false;
    g.userData.anneaux = [a1, a2];
    return g;
  })();
  let idRetenue: Id | null = null;

  // Emblème du Ratiscope pour l'enseigne du hall, inclus dans le bundle.
  const embleme = new Image();
  embleme.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(emblemeSvg)}`;

  // ─────────────── État ───────────────
  const salles = new Map<string, SalleRendue>();
  const expositions = new Map<Id, Exposition>();
  const portes = new Map<string, Porte>();
  const cellules = new Map<string, string>();
  const geoPorte = new THREE.BoxGeometry(LARGEUR_PORTE + 0.8, HAUTEUR_PORTE + 0.3, 1.2).translate(0, (HAUTEUR_PORTE + 0.3) / 2, 0);
  const taches: Tache[] = [];
  const rappels = {
    selection: [] as Rappel<Id>[],
    approche: [] as Rappel<Id>[],
    changement: [] as Rappel<string>[],
    deplacement: [] as Rappel<{ x: number; z: number; cap: number }>[],
    perte: [] as (() => void)[],
  };
  let lireOeuvre: LireOeuvre | null = null;
  let courante = '';
  let pvCourant = '';
  const pose: Pose = { pos: new THREE.Vector3(0, HAUTEUR_YEUX, 0), lacet: 0, tangage: 0 };
  let transition: { courbe: THREE.Curve<THREE.Vector3>; de: Pose; vers: Pose; t: number; duree: number; pv: PointDeVue; fin: () => void } | null = null;
  let temps = 0;
  let detruit = false;
  // Rendu à la demande : `sale` force la prochaine image ; sinon on ne rend que si quelque chose bouge.
  let sale = true;
  /** Contexte WebGL perdu : la boucle est arrêtée, les animations se terminent aussitôt. */
  let perdu = false;

  function anime(d: number, maj: (p: number, dt: number) => void): Promise<void> {
    if (d <= 0 || detruit || perdu) {
      maj(1, 0);
      return Promise.resolve();
    }
    return new Promise((fin) => taches.push({ t: 0, duree: d, maj, fin, demarree: false }));
  }

  // ─────────────── Œuvres ───────────────
  function appliquer(exp: Exposition, etat: EtatVisuel): void {
    sale = true;
    exp.etat = etat;
    const m = etat === 'fantome' ? (exp.signal ? mats.signal : mats.fantome) : etat === 'ombre' ? mats.ombre : null;
    for (const [mesh, orig] of exp.originaux) mesh.material = m ?? orig;
    for (const o of exp.masques) o.visible = etat === 'trouvee';
    exp.cone.visible = exp.flaque.visible = etat === 'trouvee';
    exp.veille.visible = etat === 'ombre';
    exp.cone.material = mats.cone[exp.oeuvre.nature];
    exp.cone.scale.set(1, 1, 1);
    exp.flaque.scale.set(1, 1, 1);
    peindreCartel(exp.cartel.canvas, exp.oeuvre, etat);
    exp.cartel.texture.needsUpdate = true;
  }

  function creerExposition(socle: Socle, salle: string, oeuvre: Oeuvre, etat: EtatVisuel): Exposition {
    const groupe = new THREE.Group();
    groupe.position.set(...socle.position);
    groupe.rotation.y = socle.orientation;
    const sculpture = options.fabriqueSculpture(oeuvre);
    sculpture.position.y = HAUTEUR_SOCLE;
    const originaux = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    const masques: THREE.Object3D[] = [];
    sculpture.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) originaux.set(o as THREE.Mesh, (o as THREE.Mesh).material);
      else if ((o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) masques.push(o);
    });
    const cone = new THREE.Mesh(mats.geo.cone, mats.cone[oeuvre.nature]);
    cone.position.y = HAUT_CONE;
    cone.renderOrder = 5;
    const flaque = new THREE.Mesh(mats.geo.flaque, mats.flaque[oeuvre.nature]);
    flaque.position.y = 0.014;
    flaque.renderOrder = 4;
    const veille = new THREE.Mesh(mats.geo.flaque, mats.veille);
    veille.position.y = 0.012;
    veille.scale.setScalar(0.85);
    veille.renderOrder = 4;
    const { canvas: cv, texture } = texteCartel();
    const materiau = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    const cartel = new THREE.Mesh(mats.geo.cartel, materiau);
    cartel.position.set(0, 0.42, 0.53);
    cartel.rotation.x = -0.38;
    const zone = new THREE.Mesh(mats.geo.zone, mats.invisible);
    zone.userData = { genre: 'oeuvre', id: oeuvre.id };
    groupe.add(new THREE.Mesh(mats.geo.socle, mats.socle), sculpture, cone, flaque, veille, cartel, zone);
    const animer = typeof sculpture.userData.animer === 'function' ? (sculpture.userData.animer as (s: number) => void) : null;
    const exp: Exposition = { id: oeuvre.id, oeuvre, socle, salle, groupe, sculpture, originaux, masques, cone, flaque, veille, haut: hautDe(sculpture), cartel: { canvas: cv, texture, materiau }, zone, etat, signal: null, animer };
    appliquer(exp, etat);
    void document.fonts?.ready.then(() => {
      if (detruit) return;
      peindreCartel(cv, oeuvre, exp.etat);
      texture.needsUpdate = true;
    });
    return exp;
  }

  function hautDe(sculpture: THREE.Object3D): number {
    const y = new THREE.Box3().setFromObject(sculpture).max.y;
    return Number.isFinite(y) ? y : HAUTEUR_SOCLE + 1.6;
  }

  function libererExposition(exp: Exposition): void {
    exp.cartel.texture.dispose();
    exp.cartel.materiau.dispose();
    for (const [mesh, orig] of exp.originaux) {
      mesh.geometry.dispose();
      for (const m of Array.isArray(orig) ? orig : [orig]) m.dispose();
    }
    for (const o of exp.masques) {
      const s = o as THREE.Sprite;
      s.geometry?.dispose();
      const m = s.material as THREE.SpriteMaterial | undefined;
      m?.map?.dispose();
      m?.dispose();
    }
    if (idRetenue === exp.id) retenue.removeFromParent();
    expositions.delete(exp.id);
  }

  function pointHaut(exp: Exposition): THREE.Vector3 {
    return exp.groupe.position.clone().setY(HAUTEUR_SOCLE + 0.9);
  }

  function rafale(p: THREE.Vector3, c: THREE.Color, n: number, vitesse = 1.6, vie = 1.1): void {
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(rng() * 2 - 1, rng() * 1.4 - 0.2, rng() * 2 - 1).normalize().multiplyScalar(vitesse * (0.4 + rng() * 0.6));
      etincelles.emettre(p, v, c, vie * (0.6 + rng() * 0.6));
    }
  }

  /** Fantôme → trouvée : un plan de coupe monte, l'œuvre réelle apparaît dessous, le fil de fer reste dessus. */
  async function materialiser(exp: Exposition): Promise<void> {
    if (exp.signal) {
      exp.signal.annule = true;
      exp.signal = null;
      exp.sculpture.position.set(0, HAUTEUR_SOCLE, 0);
    }
    exp.etat = 'trouvee';
    const boite = new THREE.Box3().setFromObject(exp.sculpture);
    const y0 = boite.min.y - 0.02;
    const y1 = boite.max.y + 0.02;
    const rayon = Math.max(0.35, Math.min(0.8, Math.max(boite.max.x - boite.min.x, boite.max.z - boite.min.z) / 2 + 0.12));
    const planReel = new THREE.Plane(new THREE.Vector3(0, -1, 0), y0);
    const planFantome = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y0);
    const clones: THREE.Material[] = [];
    const cloner = (m: THREE.Material) => {
      const c = m.clone();
      c.clippingPlanes = [planReel];
      clones.push(c);
      return c;
    };
    for (const [mesh, orig] of exp.originaux) mesh.material = Array.isArray(orig) ? orig.map(cloner) : cloner(orig);
    const matFantome = mats.clonerFantome();
    matFantome.clippingPlanes = [planFantome];
    clones.push(matFantome);
    const copie = exp.sculpture.clone();
    copie.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = matFantome;
      else if (o !== copie && !(o as THREE.Group).isGroup) o.visible = false;
    });
    exp.groupe.add(copie);
    const c = couleur(exp.oeuvre.nature === 'souvenir' ? PALETTE.souvenir : PALETTE.reussite, 1.8);
    const matAnneau = new THREE.MeshBasicMaterial({ color: c, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
    clones.push(matAnneau);
    const anneau = new THREE.Mesh(mats.geo.anneau, matAnneau);
    anneau.scale.setScalar(rayon / 0.72);
    exp.groupe.add(anneau);
    const p = new THREE.Vector3();
    const v = new THREE.Vector3();
    const base = exp.groupe.position;
    const reste = { n: 0 };
    await anime(duree(1.5), (t, dt) => {
      const h = y0 + (y1 - y0) * lisse(t);
      planReel.constant = h;
      planFantome.constant = -h;
      anneau.position.y = h - base.y;
      matAnneau.opacity = Math.sin(Math.PI * Math.min(1, t * 1.15));
      if (mouvementReduit) return;
      for (let i = debit(reste, mobile ? 120 : 240, dt); i > 0; i--) {
        const a = rng() * Math.PI * 2;
        p.set(base.x + Math.cos(a) * rayon, h, base.z + Math.sin(a) * rayon);
        v.set(Math.cos(a) * 0.5, 0.4 + rng() * 0.8, Math.sin(a) * 0.5);
        etincelles.emettre(p, v, c, 0.6 + rng() * 0.6);
      }
    });
    copie.removeFromParent();
    anneau.removeFromParent();
    for (const m of clones) m.dispose();
    appliquer(exp, 'trouvee');
    if (!mouvementReduit) rafale(pointHaut(exp), c, mobile ? 30 : 60, 2.2);
    exp.cone.scale.y = 0.001;
    await anime(duree(0.5), (t) => {
      exp.cone.scale.y = Math.max(0.001, sortie(t));
      exp.flaque.scale.setScalar(Math.max(0.001, t));
    });
  }

  /** Ombre → trouvée : la lumière se déverse du haut, puis l'œuvre s'éclaire dans une gerbe dorée. */
  async function allumer(exp: Exposition): Promise<void> {
    exp.etat = 'trouvee';
    exp.cone.visible = exp.flaque.visible = true;
    exp.cone.scale.y = 0.001;
    exp.flaque.scale.setScalar(0.001);
    let allumee = false;
    await anime(duree(0.8), (t) => {
      exp.cone.scale.y = Math.max(0.001, sortie(Math.min(1, t * 1.4)));
      exp.flaque.scale.setScalar(Math.max(0.001, sortie(t)));
      if (!allumee && t >= 0.4) {
        allumee = true;
        appliquer(exp, 'trouvee');
        exp.cone.scale.y = Math.max(0.001, sortie(Math.min(1, t * 1.4)));
        exp.flaque.scale.setScalar(sortie(t));
        if (!mouvementReduit) rafale(pointHaut(exp), couleur(PALETTE.lumiere, 1.6), mobile ? 24 : 48, 1.4);
      }
    });
  }

  // ─────────────── Salles et portes ───────────────
  function portesLocales(id: string): PorteLocale[] {
    const liste: PorteLocale[] = [];
    for (const p of portes.values()) {
      if (p.a === id) liste.push({ cle: p.cle, cx: p.centre.x, cz: p.centre.z, nx: p.n.x, nz: p.n.z });
      else if (p.b === id) liste.push({ cle: p.cle, cx: p.centre.x, cz: p.centre.z, nx: -p.n.x, nz: -p.n.z });
    }
    return liste;
  }

  function ajouterPorte(depuis: string, o: Ouverture, touchees: Set<string>): void {
    const b = bordDe(o);
    if (portes.has(b.cle) || !salles.has(o.versSalle) || !salles.has(depuis)) return;
    const zone = new THREE.Mesh(geoPorte, mats.invisible);
    zone.position.set(b.cx, 0, b.cz);
    zone.rotation.y = Math.atan2(-b.nx, -b.nz);
    zone.userData = { genre: 'porte', cle: b.cle };
    scene.add(zone);
    const porte: Porte = { cle: b.cle, a: depuis, b: o.versSalle, centre: new THREE.Vector3(b.cx, 0, b.cz), n: new THREE.Vector3(b.nx, 0, b.nz), zone, panneaux: [] };
    for (const [cote, vers] of [
      [depuis, o.versSalle],
      [o.versSalle, depuis],
    ] as const) {
      porte.panneaux.push(creerPanneau(porte, cote, vers));
    }
    portes.set(b.cle, porte);
    touchees.add(depuis).add(o.versSalle);
  }

  function creerPanneau(p: Porte, cote: string, vers: string): { mesh: THREE.Mesh; vers: string; liberer: () => void } {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const nom = salles.get(vers)?.salle.nom ?? vers;
    peindrePanneau(c, nom);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    void document.fonts?.ready.then(() => {
      peindrePanneau(c, nom);
      texture.needsUpdate = true;
    });
    const materiau = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(mats.geo.panneau, materiau);
    const dedans = p.n.clone().multiplyScalar(p.b === cote ? 1 : -1);
    let recul = EPAISSEUR + 0.04;
    // Côté rotonde, la porte est au bout d'un couloir : le panneau va sur le linteau, à l'entrée du cercle.
    const salleCote = salles.get(cote)?.salle;
    if (salleCote?.forme === 'rotonde') {
      const e = empriseDe(salleCote);
      const r = Math.min(e.x1 - e.x0, e.z1 - e.z0) / 2 - EPAISSEUR - 0.09;
      const ox = p.centre.x - (e.x0 + e.x1) / 2;
      const oz = p.centre.z - (e.z0 + e.z1) / 2;
      const b = ox * dedans.x + oz * dedans.z;
      const disc = b * b - (ox * ox + oz * oz - r * r);
      if (disc >= 0) recul = Math.max(recul, -b - Math.sqrt(disc));
    }
    mesh.position.copy(p.centre).addScaledVector(dedans, recul).setY(HAUTEUR_PORTE + 0.38);
    mesh.rotation.y = Math.atan2(dedans.x, dedans.z);
    salles.get(cote)?.groupe.add(mesh);
    return {
      mesh,
      vers,
      liberer() {
        mesh.removeFromParent();
        texture.dispose();
        materiau.dispose();
      },
    };
  }

  function relierPortes(touchees: Set<string>): void {
    for (const r of salles.values()) for (const o of r.salle.ouvertures) ajouterPorte(r.salle.id, o, touchees);
  }

  function inscrire(salle: Salle): SalleRendue {
    const r: SalleRendue = { salle, groupe: new THREE.Group(), archi: null, expositions: [] };
    r.groupe.name = `salle:${salle.id}`;
    scene.add(r.groupe);
    salles.set(salle.id, r);
    for (const c of salle.cellules) cellules.set(`${c.x}:${c.z}`, salle.id);
    return r;
  }

  function batir(r: SalleRendue): void {
    if (r.archi) {
      r.archi.liberer();
      r.archi.groupe.removeFromParent();
    }
    let sousTitre: string | null = null;
    if (r.salle.souvenir && lireOeuvre) {
      try {
        sousTitre = TEXTES_SCENE.ouvertePar(lireOeuvre(r.salle.souvenir).titre);
      } catch {
        sousTitre = null;
      }
    }
    r.archi = construireArchitecture(r.salle, portesLocales(r.salle.id), mats, mobile, sousTitre, embleme);
    r.groupe.add(r.archi.groupe);
    majAnneaux(r);
  }

  /** L'anneau du point de vue où l'on se tient disparaît, comme dans Street View. */
  const matriceAnneau = new THREE.Matrix4();
  function majAnneaux(r: SalleRendue): void {
    const a = r.archi;
    if (!a) return;
    a.idsAnneaux.forEach((id, i) => {
      const p = a.positionsAnneaux[i]!;
      matriceAnneau.makeTranslation(p.x, p.y, p.z);
      if (id === pvCourant) matriceAnneau.scale(new THREE.Vector3(0, 0, 0));
      a.anneaux.setMatrixAt(i, matriceAnneau);
    });
    a.anneaux.instanceMatrix.needsUpdate = true;
  }

  function exposer(r: SalleRendue, etatVisuel: LireEtat, oeuvre: LireOeuvre): void {
    for (const socle of r.salle.socles) {
      if (expositions.has(socle.oeuvre)) continue;
      const etat = etatVisuel(socle.oeuvre) ?? (socle.role === 'fantome' ? 'fantome' : 'ombre');
      const exp = creerExposition(socle, r.salle.id, oeuvre(socle.oeuvre), etat);
      r.expositions.push(exp);
      expositions.set(exp.id, exp);
      r.groupe.add(exp.groupe);
    }
  }

  function libererSalle(r: SalleRendue): void {
    r.archi?.liberer();
    for (const exp of r.expositions) libererExposition(exp);
    r.groupe.removeFromParent();
  }

  function voisins(id: string): string[] {
    const v: string[] = [];
    for (const p of portes.values()) {
      if (p.a === id) v.push(p.b);
      else if (p.b === id) v.push(p.a);
    }
    return v;
  }

  function porteEntre(a: string, b: string): Porte | null {
    for (const p of portes.values()) if ((p.a === a && p.b === b) || (p.a === b && p.b === a)) return p;
    return null;
  }

  const visibles = new Set<string>();
  /** Salles nées dont la porte n'est pas encore déverrouillée : entièrement cachées. */
  const cachees = new Set<string>();
  function majVisibilite(): void {
    sale = true;
    visibles.clear();
    visibles.add(courante);
    for (const v of voisins(courante)) visibles.add(v);
    if (transition) visibles.add(transition.pv.salle);
    for (const [id, r] of salles) r.groupe.visible = visibles.has(id) && !cachees.has(id);
    // Le panneau qui annonce une salle encore scellée n'apparaît qu'à l'ouverture.
    for (const p of portes.values()) for (const x of p.panneaux) x.mesh.visible = !cachees.has(x.vers);
  }

  function changerSalle(id: string): void {
    if (id === courante) return;
    courante = id;
    majVisibilite();
    queueMicrotask(() => {
      if (detruit) return;
      for (const f of rappels.changement) f(id);
    });
  }

  /** Fondu d'apparition : matériaux clonés le temps du fondu ; les effets additifs apparaissent à la fin. */
  async function fondu(objet: THREE.Object3D, d: number): Promise<void> {
    const remplaces: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    const caches: THREE.Object3D[] = [];
    const clones: THREE.Material[] = [];
    objet.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.material || !(mesh.isMesh || (o as THREE.Points).isPoints)) return;
      const liste = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (liste.some((m) => !m.visible)) return;
      if (liste.some((m) => (m as THREE.ShaderMaterial).isShaderMaterial || m.blending === THREE.AdditiveBlending)) {
        if (o.visible) {
          o.visible = false;
          caches.push(o);
        }
        return;
      }
      remplaces.push([mesh, mesh.material]);
      const c = liste.map((m) => {
        const k = m.clone();
        k.transparent = true;
        k.userData.opacite = m.opacity;
        k.opacity = 0;
        clones.push(k);
        return k;
      });
      mesh.material = Array.isArray(mesh.material) ? c : (c[0] as THREE.Material);
    });
    await anime(d, (t) => {
      for (const k of clones) k.opacity = (k.userData.opacite as number) * t;
    });
    for (const [mesh, m] of remplaces) mesh.material = m;
    for (const k of clones) k.dispose();
    for (const o of caches) o.visible = true;
  }

  // ─────────────── Caméra et déplacement ───────────────
  function trouverPv(id: string): PointDeVue | null {
    const salle = salles.get(id.split(':')[0] ?? '');
    return salle?.salle.pointsDeVue.find((p) => p.id === id) ?? null;
  }

  function centreDe(salle: string): string | null {
    const r = salles.get(salle);
    if (!r) return null;
    return (r.salle.pointsDeVue.find((p) => p.id === `${salle}:centre`) ?? r.salle.pointsDeVue[0])?.id ?? null;
  }

  /** Le point (x, z) est-il dans la salle, à au moins `marge` mètres de ses murs ? */
  function dansSalle(x: number, z: number, id: string, marge: number): boolean {
    for (const [dx, dz] of [[-marge, -marge], [marge, -marge], [-marge, marge], [marge, marge]] as const) {
      if (cellules.get(`${Math.floor((x + dx) / TAILLE_CELLULE)}:${Math.floor((z + dz) / TAILLE_CELLULE)}`) !== id) return false;
    }
    const s = salles.get(id)?.salle;
    if (s?.forme === 'rotonde') {
      const e = empriseDe(s);
      const r = Math.min(e.x1 - e.x0, e.z1 - e.z0) / 2 - EPAISSEUR - marge;
      if (Math.hypot(x - (e.x0 + e.x1) / 2, z - (e.z0 + e.z1) / 2) > r) return false;
    }
    return true;
  }

  function poseDe(pv: PointDeVue, regarder?: THREE.Vector3): Pose {
    const [px, py, pz] = pv.position;
    let [rx, ry, rz] = regarder ? regarder.toArray() : pv.regard;
    // Devant un socle, on vise le milieu de l'ensemble socle, cartel et sculpture.
    if (pv.socle && !regarder) ry = HAUTEUR_SOCLE + 0.45;
    if (Math.hypot(rx - px, rz - pz) < 1e-3) [rx, rz] = [px, pz - 1];
    const lacet = Math.atan2(-(rx - px), -(rz - pz));
    const distance = Math.hypot(rx - px, rz - pz);
    // Devant un socle, on recule pour cadrer la sculpture et le socle avec son cartel, sans sortir de la salle.
    let recul = 0;
    if (pv.socle && !regarder) {
      const demiV = THREE.MathUtils.degToRad(fovBase / 2);
      const demiH = Math.atan(Math.tan(demiV) * camera.aspect);
      const voulue = Math.max(1.0 / Math.tan(demiH * 0.8), 1.4 / Math.tan(demiV * 0.85));
      recul = THREE.MathUtils.clamp(voulue - distance, 0, 2.6);
      while (recul > 0 && !dansSalle(px + Math.sin(lacet) * recul, pz + Math.cos(lacet) * recul, pv.salle, 1.0)) recul -= 0.1;
      recul = Math.max(0, recul);
    }
    const pos = new THREE.Vector3(px + Math.sin(lacet) * recul, py, pz + Math.cos(lacet) * recul);
    const tangage = THREE.MathUtils.clamp(Math.atan2(ry - py, distance + recul), -TANGAGE_MAX, TANGAGE_MAX);
    return { pos, lacet, tangage };
  }

  function arriver(pv: PointDeVue): void {
    const ancien = pvCourant;
    pvCourant = pv.id;
    for (const id of new Set([ancien.split(':')[0] ?? '', pv.salle])) {
      const r = salles.get(id);
      if (r) majAnneaux(r);
    }
    changerSalle(pv.salle);
    // Arrêté devant une réussite dans l'ombre (son point de vue, ou à moins de 3 m du côté où elle fait face) :
    // elle est découverte. Jamais en entrant simplement dans une salle.
    const devant = pv.socle ? expositionDuSocle(pv.socle) : null;
    const decouvertes: Id[] = [];
    for (const e of salles.get(pv.salle)?.expositions ?? []) {
      if (e.etat !== 'ombre' || e.socle.role !== 'reussite') continue;
      const dx = pv.position[0] - e.groupe.position.x;
      const dz = pv.position[2] - e.groupe.position.z;
      const face = dx * Math.sin(e.socle.orientation) + dz * Math.cos(e.socle.orientation);
      if (e === devant || (Math.hypot(dx, dz) < 3 && face > 0)) decouvertes.push(e.id);
    }
    if (decouvertes.length) {
      queueMicrotask(() => {
        if (detruit) return;
        for (const id of decouvertes) for (const f of rappels.approche) f(id);
      });
    }
  }

  function expositionDuSocle(socle: string): Exposition | null {
    for (const e of expositions.values()) if (e.socle.id === socle) return e;
    return null;
  }

  function finirTransition(): void {
    if (!transition) return;
    const t = transition;
    transition = null;
    arriver(t.pv);
    t.fin();
  }

  function allerA(id: string, regarder?: THREE.Vector3): Promise<void> {
    const pv = trouverPv(id);
    if (!pv || detruit) return Promise.resolve();
    return deplacer(pv, () => poseDe(pv, regarder));
  }

  /**
   * Amène la caméra à `pv` (point de vue du plan ou pose calculée) : trajet par la porte vers une salle voisine,
   * fondu au noir vers une salle lointaine ou en mouvement réduit. `cible` est évaluée après l'arrêt du trajet en cours.
   */
  function deplacer(pv: PointDeVue, calculer: () => Pose): Promise<void> {
    if (detruit) return Promise.resolve();
    // Une transition en cours s'arrête où elle en est, la suivante part de là.
    if (transition) {
      const t = transition;
      transition = null;
      t.fin();
      // Arrêté en route : la salle courante est celle où se trouve la caméra, pas celle d'où elle partait.
      changerSalle(salleDuPoint(pose.pos.x, pose.pos.z));
    }
    const cible = calculer();
    if (perdu) {
      Object.assign(pose, cible);
      arriver(pv);
      return Promise.resolve();
    }
    const porte = pv.salle !== courante ? porteEntre(courante, pv.salle) : null;
    if (mouvementReduit || (pv.salle !== courante && !porte)) {
      return (async () => {
        await anime(0.15, (t) => (voile.style.opacity = String(t)));
        Object.assign(pose, cible);
        arriver(pv);
        await anime(0.22, (t) => (voile.style.opacity = String(1 - t)));
      })();
    }
    const points = [pose.pos.clone()];
    if (porte) {
      const n = porte.n.clone().multiplyScalar(porte.a === courante ? 1 : -1);
      const seuil = porte.centre.clone().setY(HAUTEUR_YEUX);
      points.push(seuil.clone().addScaledVector(n, -0.9), seuil.clone().addScaledVector(n, 0.9));
    }
    points.push(cible.pos);
    const courbe = points.length > 2 ? new THREE.CatmullRomCurve3(points, false, 'centripetal') : new THREE.LineCurve3(points[0]!, cible.pos);
    const d = porte ? 0.6 : Math.min(0.5, 0.25 + pose.pos.distanceTo(cible.pos) * 0.05);
    return new Promise((fin) => {
      transition = { courbe, de: { pos: pose.pos.clone(), lacet: pose.lacet, tangage: pose.tangage }, vers: cible, t: 0, duree: d, pv, fin };
      majVisibilite();
    });
  }

  function salleDuPoint(x: number, z: number): string {
    return cellules.get(`${Math.floor(x / TAILLE_CELLULE)}:${Math.floor(z / TAILLE_CELLULE)}`) ?? courante;
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function viser(x: number, y: number): THREE.Intersection | null {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const cibles: THREE.Object3D[] = [];
    for (const id of visibles) {
      const s = salles.get(id);
      if (!s?.archi) continue;
      cibles.push(s.archi.sol, s.archi.murs, ...s.archi.reperes);
      for (const e of s.expositions) cibles.push(e.zone);
    }
    return raycaster.intersectObjects(cibles, false)[0] ?? null;
  }

  function toucher(x: number, y: number): void {
    const h = viser(x, y);
    if (!h) return;
    const d = h.object.userData as { genre?: string; id?: string; cle?: string };
    if (d.genre === 'oeuvre' && d.id) {
      const id = d.id;
      for (const f of rappels.selection) f(id);
      const pv = scene3d.pointDeVueDe(id);
      if (pv && pv !== pvCourant) void allerA(pv);
      return;
    }
    if (d.genre === 'pv' && d.id) {
      // L'anneau devant une œuvre vaut un toucher de l'œuvre.
      const socle = trouverPv(d.id)?.socle;
      const exp = socle ? expositionDuSocle(socle) : null;
      if (exp) for (const f of rappels.selection) f(exp.id);
      if (d.id !== pvCourant) void allerA(d.id);
      return;
    }
    // Sol ou mur : on y va librement. Un point de mur est ramené au sol devant lui.
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
    const versMur = d.genre === 'mur' && n ? 0.5 : 0;
    void allerLibre(h.point.x + (n?.x ?? 0) * versMur, h.point.z + (n?.z ?? 0) * versMur);
  }

  // ─────────────── Déplacement libre ───────────────
  /** Point accessible le plus proche de (x, z) dans la salle : à 0,8 m des murs, hors des socles. */
  function pointAccessible(x: number, z: number, id: string): THREE.Vector2 | null {
    const r = salles.get(id);
    if (!r) return null;
    const e = empriseDe(r.salle);
    const cx = (e.x0 + e.x1) / 2;
    const cz = (e.z0 + e.z1) / 2;
    const p = new THREE.Vector2(x, z);
    for (let essai = 0; essai < 80; essai++) {
      let bouge = false;
      for (const exp of r.expositions) {
        const dx = p.x - exp.groupe.position.x;
        const dz = p.y - exp.groupe.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.25) {
          const k = dist > 1e-3 ? 1.3 / dist : 0;
          p.set(exp.groupe.position.x + (k ? dx * k : 1.3), exp.groupe.position.z + (k ? dz * k : 0));
          bouge = true;
        }
      }
      if (!bouge && dansSalle(p.x, p.y, id, 0.8 + EPAISSEUR)) return p;
      // Trop près d'un mur : on glisse vers le centre de la salle, par petits pas.
      p.x += (cx - p.x) * 0.08;
      p.y += (cz - p.y) * 0.08;
    }
    return null;
  }

  /** Cercle qui se trace à la destination, puis s'efface à l'arrivée. */
  const cercle = (() => {
    const segments = 64;
    const geo = new THREE.RingGeometry(0.3, 0.36, segments, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: couleur(PALETTE.souvenir, 1.3), transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    mesh.visible = false;
    scene.add(mesh);
    let jeton = 0;
    return {
      async montrer(x: number, z: number, arrivee: Promise<void>): Promise<void> {
        const moi = ++jeton;
        mesh.position.set(x, 0.022, z);
        mesh.visible = true;
        mat.opacity = 0.85;
        if (mouvementReduit) geo.setDrawRange(0, Infinity);
        else {
          geo.setDrawRange(0, 0);
          void anime(0.3, (t) => {
            if (moi === jeton) geo.setDrawRange(0, Math.ceil(sortie(t) * segments) * 6);
          });
        }
        await arrivee;
        if (moi !== jeton) return;
        await anime(duree(0.3), (t) => {
          if (moi === jeton) mat.opacity = 0.85 * (1 - t);
        });
        if (moi === jeton) mesh.visible = false;
      },
      liberer() {
        mesh.removeFromParent();
        geo.dispose();
        mat.dispose();
      },
    };
  })();

  /** Va librement au point du sol (x, z) : dans la salle courante, ou dans une salle voisine ouverte en passant la porte. */
  function allerLibre(x: number, z: number): Promise<void> {
    const id = salleDuPoint(x, z);
    if (cachees.has(id) || !salles.has(id) || (id !== courante && !porteEntre(courante, id))) return Promise.resolve();
    const p = pointAccessible(x, z, id);
    if (!p) return Promise.resolve();
    const pos = new THREE.Vector3(p.x, HAUTEUR_YEUX, p.y);
    const pv = pvSynthetique(`${id}:libre`, id, pos);
    // Le regard ne tourne pas : on avance dans la direction où l'on regarde déjà.
    const arrivee = deplacer(pv, () => ({ pos, lacet: pose.lacet, tangage: pose.tangage }));
    void cercle.montrer(p.x, p.y, arrivee);
    return arrivee;
  }

  // Gestes : un seul pointeur actif ; un appui qui bouge de moins de 8 px est un toucher, quelle que soit sa durée.
  let geste: { id: number; x0: number; y0: number; x: number; y: number; glisse: boolean } | null = null;
  let survol: { x: number; y: number } | null = null;
  const touches = new Set<string>();
  const ecoutes: [EventTarget, string, EventListener][] = [];
  function ecouter<K extends keyof HTMLElementEventMap>(cible: EventTarget, type: K | 'orientationchange' | 'visibilitychange' | 'webglcontextlost' | 'webglcontextrestored', f: (e: HTMLElementEventMap[K]) => void): void {
    cible.addEventListener(type, f as EventListener);
    ecoutes.push([cible, type, f as EventListener]);
  }
  // Un autre doigt qui se pose remplace le geste en cours : un geste dont le relâcher s'est perdu ne bloque jamais.
  ecouter(canvas, 'pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    geste = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, glisse: false };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Pointeur synthétique ou déjà relâché : le geste fonctionne sans capture.
    }
  });
  ecouter(canvas, 'pointermove', (e) => {
    if (!geste || e.pointerId !== geste.id) {
      if (!geste && e.pointerType === 'mouse') survol = { x: e.clientX, y: e.clientY };
      return;
    }
    const seuil = e.pointerType === 'mouse' ? 4 : SEUIL_GLISSER_PX;
    if (!geste.glisse && Math.hypot(e.clientX - geste.x0, e.clientY - geste.y0) > seuil) {
      geste.glisse = true;
      canvas.style.cursor = 'grabbing';
    }
    if (geste.glisse && !transition) {
      const k = THREE.MathUtils.degToRad(camera.fov) / Math.max(1, canvas.clientHeight);
      pose.lacet += (e.clientX - geste.x) * k;
      pose.tangage = THREE.MathUtils.clamp(pose.tangage + (e.clientY - geste.y) * k, -TANGAGE_MAX, TANGAGE_MAX);
    }
    geste.x = e.clientX;
    geste.y = e.clientY;
  });
  const lacher = (e: PointerEvent, valide: boolean) => {
    if (!geste || e.pointerId !== geste.id) return;
    const g = geste;
    geste = null;
    canvas.style.cursor = 'grab';
    if (valide && !g.glisse) toucher(e.clientX, e.clientY);
  };
  ecouter(canvas, 'pointerup', (e) => lacher(e, true));
  ecouter(canvas, 'pointercancel', (e) => lacher(e, false));
  ecouter(canvas, 'lostpointercapture', (e) => lacher(e, false));
  ecouter(document, 'visibilitychange', () => {
    if (!document.hidden) return;
    geste = null;
    touches.clear();
    canvas.style.cursor = 'grab';
  });
  ecouter(canvas, 'contextmenu', (e) => e.preventDefault());
  const FLECHES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
  ecouter(canvas, 'keydown', (e) => {
    if (!FLECHES.has(e.key)) return;
    e.preventDefault();
    // Haut et bas : un pas d'environ 1,5 m devant ou derrière soi ; gauche et droite : pivot continu.
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (transition) return;
      const s = e.key === 'ArrowUp' ? 1.5 : -1.5;
      void allerLibre(pose.pos.x - Math.sin(pose.lacet) * s, pose.pos.z - Math.cos(pose.lacet) * s);
      return;
    }
    touches.add(e.key);
  });
  ecouter(canvas, 'keyup', (e) => touches.delete(e.key));
  ecouter(canvas, 'blur', () => touches.clear());

  // ─────────────── Taille, contexte, boucle ───────────────
  const ecran = new THREE.Vector3();
  let rectCanvas = canvas.getBoundingClientRect();
  // Part du bas de l'écran couverte par une feuille de l'interface : le centre de l'image remonte au centre de la part visible.
  // Le champ s'élargit d'environ 1 / (part visible) pour que le cadrage prévu pour tout l'écran tienne dans la bande
  // entre la barre haute du jeu (12 %) et la feuille ; setViewOffset centre l'image sur cette bande.
  let basVoulu = 0;
  let basCourant = 0;
  let fovBase = 60;
  const BARRE_HAUTE = 0.12;
  // Plafond large : seule la bande du milieu reste visible, la déformation des bords est cachée par la feuille.
  const TAN_MAX = Math.tan(THREE.MathUtils.degToRad(55));
  function appliquerBas(): void {
    const l = rectCanvas.width || canvas.clientWidth || 1;
    const h = rectCanvas.height || canvas.clientHeight || 1;
    if (basCourant < 1e-4) {
      camera.fov = fovBase;
      camera.clearViewOffset();
      return;
    }
    const haut = Math.min(BARRE_HAUTE, basCourant * 0.24);
    const visible = 1 - haut - basCourant;
    // Devant une œuvre, on cadre l'ensemble socle, cartel et sculpture (environ 1,3 m de part et d'autre du point visé).
    let contenu = Math.tan(THREE.MathUtils.degToRad(fovBase / 2));
    const socle = trouverPv(pvCourant)?.socle;
    const exp = socle ? expositionDuSocle(socle) : null;
    if (exp) contenu = Math.min(contenu, 1.3 / Math.max(0.5, Math.hypot(exp.groupe.position.x - pose.pos.x, exp.groupe.position.z - pose.pos.z)));
    const t = Math.min(contenu / visible, TAN_MAX);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(t));
    camera.setViewOffset(l, h, 0, h * (0.5 - (haut + visible / 2)), l, h);
  }
  function redimensionner(): void {
    const l = conteneur.clientWidth || window.innerWidth;
    const h = conteneur.clientHeight || window.innerHeight;
    renderer.setSize(l, h, false);
    composer?.setPixelRatio(renderer.getPixelRatio());
    composer?.setSize(l, h);
    camera.aspect = l / h;
    // Champ horizontal d'environ 80° en paysage ; en portrait, le champ vertical plafonne à 78°.
    const vertical = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(40)) / camera.aspect);
    fovBase = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vertical), 52, 78);
    camera.fov = fovBase;
    camera.updateProjectionMatrix();
    mats.echelle.value = renderer.getPixelRatio();
    rectCanvas = canvas.getBoundingClientRect();
    appliquerBas();
    sale = true;
  }
  const observateur = new ResizeObserver(() => redimensionner());
  observateur.observe(conteneur);
  ecouter(window, 'orientationchange', () => redimensionner());
  ecouter(canvas, 'webglcontextlost', (e) => {
    e.preventDefault();
    renderer.setAnimationLoop(null);
    perdu = true;
    // Sans boucle, rien n'avancerait : on saute à la fin de tout ce qui est en cours.
    if (transition) {
      Object.assign(pose, transition.vers);
      finirTransition();
    }
    for (const t of taches.splice(0)) {
      t.maj(1, 0);
      t.fin();
    }
    // Sans retour du contexte en 4 s, la scène est perdue pour de bon : on prévient une seule fois.
    clearTimeout(minuteurPerte);
    minuteurPerte = window.setTimeout(() => {
      if (!perdu || detruit || perteSignalee) return;
      perteSignalee = true;
      for (const f of rappels.perte) f();
    }, 4000);
  });
  ecouter(canvas, 'webglcontextrestored', () => {
    clearTimeout(minuteurPerte);
    perdu = false;
    sale = true;
    genererEnvironnement();
    redimensionner();
    renderer.setAnimationLoop(image);
  });
  redimensionner();

  let minuteurPerte = 0;
  let perteSignalee = false;
  let precedente = performance.now();
  let prochaineInfo = 0;
  let dernierRendu = 0;
  let images = 0;
  let tours = 0;
  const derniere = { x: NaN, y: NaN, z: NaN, lacet: NaN, tangage: NaN };
  // Qualité adaptative (ordinateur) : densité 2, 1,5, 1, puis 1 sans bloom.
  // Qualité adaptative sur téléphone : densité 1,5, 1,25, puis 1 (jamais de bloom).
  const PALIERS = mobile ? [1.5, 1.25, 1] : [2, 1.5, 1, 1];
  const [SEUIL_BAS, SEUIL_HAUT] = mobile ? [28, 50] : [45, 57];
  let palier = PALIERS.findIndex((d) => d <= Math.min(window.devicePixelRatio || 1, PALIERS[0]!));
  if (palier < 0) palier = PALIERS.length - 1;
  let mesureDuree = 0;
  let mesureImages = 0;
  let bonnesFenetres = 0;
  function appliquerPalier(): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PALIERS[palier]!));
    if (bloom) bloom.enabled = palier < 3;
    redimensionner();
  }
  /** Cadence mesurée seulement quand on rend en continu : sous le seuil bas pendant 2 s, on baisse d'un palier. */
  function mesurer(dt: number): void {
    mesureDuree += dt;
    mesureImages++;
    if (mesureDuree < 2) return;
    const cadence = mesureImages / mesureDuree;
    mesureDuree = 0;
    mesureImages = 0;
    if (cadence < SEUIL_BAS && palier < PALIERS.length - 1) {
      palier++;
      bonnesFenetres = 0;
      appliquerPalier();
    } else if (cadence > SEUIL_HAUT && palier > 0 && ++bonnesFenetres >= 4) {
      // Remontée prudente : 8 s de suite au-dessus du seuil haut.
      palier--;
      bonnesFenetres = 0;
      appliquerPalier();
    } else if (cadence <= SEUIL_HAUT) bonnesFenetres = 0;
  }
  let prochainDeplacement = 0;
  let dernierDeplacement = '';
  const survolAnneau = new THREE.Mesh(mats.geo.anneauSol, mats.repereSurvol);
  survolAnneau.visible = false;
  survolAnneau.renderOrder = 3;
  scene.add(survolAnneau);
  function image(): void {
    const maintenant = performance.now();
    const dt = Math.min((maintenant - precedente) / 1000, 0.1);
    precedente = maintenant;
    temps += dt;
    // Mouvement réduit : le décor (fantômes, étoiles, poussière) reste figé sur une image choisie.
    mats.temps.value = mouvementReduit ? 0.37 : temps;

    if (touches.size && !transition) {
      const g = (touches.has('ArrowLeft') ? 1 : 0) - (touches.has('ArrowRight') ? 1 : 0);
      pose.lacet += g * 1.7 * dt;
    }
    if (transition) {
      const tr = transition;
      tr.t += dt;
      const p = Math.min(1, tr.t / tr.duree);
      const e = lisse(p);
      tr.courbe.getPoint(e, pose.pos);
      pose.lacet = tr.de.lacet + angleCourt(tr.de.lacet, tr.vers.lacet) * e;
      pose.tangage = tr.de.tangage + (tr.vers.tangage - tr.de.tangage) * e;
      if (p >= 1) {
        pose.lacet = tr.vers.lacet;
        finirTransition();
      }
    }
    for (let i = taches.length - 1; i >= 0; i--) {
      const t = taches[i]!;
      t.t += t.demarree ? dt : 0;
      t.demarree = true;
      const p = Math.min(1, t.t / t.duree);
      t.maj(p, dt);
      if (p >= 1) {
        taches.splice(i, 1);
        t.fin();
      }
    }
    if (basCourant !== basVoulu || basCourant > 0) {
      const pas = mouvementReduit ? 1 : dt / 0.3;
      basCourant = Math.abs(basVoulu - basCourant) <= pas ? basVoulu : basCourant + Math.sign(basVoulu - basCourant) * pas;
      appliquerBas();
    }
    etincelles.maj(dt);
    majGuide();
    valeur.maj(temps);
    if (!mouvementReduit) for (const id of visibles) for (const e of salles.get(id)?.expositions ?? []) e.animer?.(temps);
    if (retenue.visible) {
      const [a1, a2] = retenue.userData.anneaux as THREE.Mesh[];
      const tr = mouvementReduit ? 0.6 : temps;
      a1!.rotation.set(0.22 * Math.sin(tr * 1.3), tr * 0.9, 0.22 * Math.cos(tr * 1.3));
      a2!.rotation.set(-0.3 * Math.cos(tr * 1.1), -tr * 1.2, 0.3 * Math.sin(tr * 1.1));
      retenue.position.y = HAUTEUR_SOCLE + 0.05 + (mouvementReduit ? 0 : 0.03 * Math.sin(temps * 2.4));
    }
    if (survol && !geste) {
      const h = viser(survol.x, survol.y);
      const g = h?.object.userData.genre;
      canvas.style.cursor = g === 'oeuvre' || g === 'pv' ? 'pointer' : 'grab';
      survolAnneau.visible = h?.object.userData.repere === 'anneau';
      if (survolAnneau.visible && h) survolAnneau.position.set(h.object.position.x, 0.02, h.object.position.z);
      survol = null;
    }
    if (transition) survolAnneau.visible = false;
    if (!mouvementReduit) mats.veille.opacity = 0.55 + 0.35 * Math.sin(temps * 1.7);
    if (survolAnneau.visible) survolAnneau.scale.setScalar(mouvementReduit ? 1.12 : 1.12 + 0.05 * Math.sin(temps * 5));
    // Pendant un déplacement, à chaque image (le plan suit sans à-coups) ; sinon 10 fois par seconde au plus.
    if (transition || temps >= prochainDeplacement) {
      prochainDeplacement = temps + 0.1;
      const cap = THREE.MathUtils.euclideanModulo(pose.lacet + Math.PI, Math.PI * 2);
      const cle = `${pose.pos.x.toFixed(2)}:${pose.pos.z.toFixed(2)}:${cap.toFixed(3)}`;
      if (cle !== dernierDeplacement && rappels.deplacement.length) {
        dernierDeplacement = cle;
        for (const f of rappels.deplacement) f({ x: pose.pos.x, z: pose.pos.z, cap });
      }
    }

    camera.position.copy(pose.pos);
    camera.rotation.set(pose.tangage, pose.lacet, 0);
    ciel.position.copy(pose.pos);
    tours++;
    const bouge =
      taches.length > 0 ||
      transition !== null ||
      touches.size > 0 ||
      geste?.glisse === true ||
      etincelles.actives ||
      basCourant !== basVoulu ||
      (!mouvementReduit && (guide !== null || valeur.groupe.visible || survolAnneau.visible || retenue.visible));
    const vue = camera.position.x !== derniere.x || camera.position.y !== derniere.y || camera.position.z !== derniere.z || pose.lacet !== derniere.lacet || pose.tangage !== derniere.tangage;
    // Décor vivant (étoiles, fantômes, poussière, sculptures animées) : 20 images par seconde suffisent quand rien d'autre ne bouge.
    const decor = !mouvementReduit && maintenant - dernierRendu >= 50;
    if (sale || bouge || vue || decor) {
      if (bouge || vue) mesurer(dt);
      sale = false;
      dernierRendu = maintenant;
      Object.assign(derniere, { x: camera.position.x, y: camera.position.y, z: camera.position.z, lacet: pose.lacet, tangage: pose.tangage });
      images++;
      renderer.info.reset();
      if (composer) composer.render(dt);
      else renderer.render(scene, camera);
    }
    if (import.meta.env.DEV && temps >= prochaineInfo) {
      prochaineInfo = temps + 1;
      canvas.dispatchEvent(
        new CustomEvent('scene-infos', { bubbles: true, detail: { appels: renderer.info.render.calls, triangles: renderer.info.render.triangles, images, tours, palier } }),
      );
    }
  }
  renderer.setAnimationLoop(image);

  /**
   * Compile d'avance les variantes de shaders des animations (plans de coupe de la matérialisation,
   * transparence du fondu d'une salle) : sinon elles se compilent d'un bloc à la première image du lien.
   */
  async function prechauffer(): Promise<void> {
    const materiaux = new Set<THREE.Material>();
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!(o as THREE.Mesh).isMesh || !m) return;
      for (const x of Array.isArray(m) ? m : [m]) if (x.visible && !(x as THREE.ShaderMaterial).isShaderMaterial) materiaux.add(x);
    });
    const plan = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const groupe = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
    const clones: THREE.Material[] = [];
    for (const m of materiaux) {
      const coupe = m.clone();
      coupe.clippingPlanes = [plan];
      const transparent = m.clone();
      transparent.transparent = true;
      clones.push(coupe, transparent);
    }
    const fantome = mats.clonerFantome();
    fantome.clippingPlanes = [plan];
    const fil = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    clones.push(fantome, fil);
    for (const c of clones) groupe.add(new THREE.Mesh(geo, c));
    try {
      // Les variantes doivent correspondre à la cible réelle : le tampon du bloom sur desktop, l'écran sur mobile.
      if (composer) renderer.setRenderTarget(composer.readBuffer);
      // Sans compilation parallèle, une compilation synchrone au montage vaut mieux qu'une saccade en plein lien.
      if (renderer.extensions.has('KHR_parallel_shader_compile')) {
        const attente = renderer.compileAsync(groupe, camera, scene);
        renderer.setRenderTarget(null);
        await attente;
      } else {
        renderer.compile(groupe, camera, scene);
        renderer.setRenderTarget(null);
      }
    } catch {
      // Préchauffage facultatif : au pire, la compilation se fera au premier usage.
    } finally {
      geo.dispose();
      for (const c of clones) c.dispose();
    }
  }

  // ─────────────── Entrer dans une salle, montrer une salle née, guider ───────────────
  /** Sens de la porte vers l'intérieur de la salle `id`. */
  function versInterieur(p: Porte, id: string): THREE.Vector3 {
    return p.n.clone().multiplyScalar(p.b === id ? 1 : -1);
  }

  /** Pose face à l'œuvre la plus en face de `dir` depuis `pos` ; sans œuvre, face au centre de la salle. */
  function poseFaceAuxOeuvres(id: string, pos: THREE.Vector3, dir: THREE.Vector3): Pose {
    const r = salles.get(id);
    let meilleur: THREE.Vector3 | null = null;
    let score = -Infinity;
    const d = new THREE.Vector3();
    for (const e of r?.expositions ?? []) {
      d.copy(e.groupe.position).sub(pos).setY(0);
      const dist = d.length();
      if (dist < 0.8) continue;
      const sc = d.divideScalar(dist).dot(dir) - dist * 0.02;
      if (sc > score) [meilleur, score] = [e.groupe.position, sc];
    }
    let regard: THREE.Vector3;
    if (meilleur && score > -0.2) regard = meilleur.clone().setY(HAUTEUR_SOCLE + 0.55);
    else {
      const e = r ? empriseDe(r.salle) : null;
      regard = e ? new THREE.Vector3((e.x0 + e.x1) / 2, HAUTEUR_YEUX, (e.z0 + e.z1) / 2) : pos.clone().add(dir);
      if (regard.distanceTo(pos) < 0.5) regard = pos.clone().add(dir).setY(HAUTEUR_YEUX);
    }
    const lacet = Math.atan2(-(regard.x - pos.x), -(regard.z - pos.z));
    const tangage = THREE.MathUtils.clamp(Math.atan2(regard.y - pos.y, Math.hypot(regard.x - pos.x, regard.z - pos.z)), -TANGAGE_MAX, TANGAGE_MAX);
    return { pos, lacet, tangage };
  }

  function pvSynthetique(id: string, salle: string, pos: THREE.Vector3): PointDeVue {
    return { id, salle, position: [pos.x, pos.y, pos.z], regard: [pos.x, pos.y, pos.z - 1] };
  }

  function entrerDans(id: string): Promise<void> {
    const r = salles.get(id);
    if (!r || detruit) return Promise.resolve();
    // La porte d'où l'on vient, sinon la porte de la salle la plus proche du joueur.
    let porte = id !== courante ? porteEntre(courante, id) : null;
    if (!porte) {
      let dist = Infinity;
      for (const p of portes.values()) {
        if (p.a !== id && p.b !== id) continue;
        const d = p.centre.distanceTo(pose.pos);
        if (d < dist) [porte, dist] = [p, d];
      }
    }
    if (!porte) {
      const centre = centreDe(id);
      return centre ? allerA(centre) : Promise.resolve();
    }
    const dedans = versInterieur(porte, id);
    const pos = porte.centre.clone().addScaledVector(dedans, 1.4).setY(HAUTEUR_YEUX);
    const pv = pvSynthetique(`${id}:seuil:${porte.cle}`, id, pos);
    return deplacer(pv, () => poseFaceAuxOeuvres(id, pos, dedans));
  }

  /** Double vantail de pierre, scellé par un sceau lumineux, posé dans l'embrasure de la porte `p`, face à `cote`. */
  function creerVantaux(p: Porte, cote: string) {
    const groupe = new THREE.Group();
    groupe.position.copy(p.centre);
    // Axe local x le long du seuil, axe local +z vers la salle `cote`.
    const dedans = versInterieur(p, cote);
    groupe.rotation.y = Math.atan2(dedans.x, dedans.z);
    const matPierre = new THREE.MeshStandardMaterial({ color: PALETTE.pierre, roughness: 0.85, metalness: 0.05 });
    const matLueur = new THREE.MeshBasicMaterial({ color: couleur(PALETTE.reussite, 1.8), transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
    const l = LARGEUR_PORTE / 2 + 0.01;
    const geoVantail = new THREE.BoxGeometry(l, HAUTEUR_PORTE, EPAISSEUR * 2 + 0.02).translate(0, HAUTEUR_PORTE / 2, 0);
    const gauche = new THREE.Mesh(geoVantail, matPierre);
    const droite = new THREE.Mesh(geoVantail, matPierre);
    gauche.position.x = -l / 2;
    droite.position.x = l / 2;
    const face = EPAISSEUR + 0.025;
    const geoFente = new THREE.BoxGeometry(0.03, HAUTEUR_PORTE - 0.1, 0.01);
    const fente = new THREE.Mesh(geoFente, matLueur);
    fente.position.set(0, HAUTEUR_PORTE / 2, face);
    const sceau = new THREE.Group();
    sceau.position.set(0, 1.55, face + 0.01);
    const geoAnneau = new THREE.TorusGeometry(0.36, 0.028, 8, 64);
    const geoBarre = new THREE.BoxGeometry(0.5, 0.035, 0.02);
    const anneau = new THREE.Mesh(geoAnneau, matLueur);
    const barre1 = new THREE.Mesh(geoBarre, matLueur);
    const barre2 = new THREE.Mesh(geoBarre, matLueur);
    barre1.rotation.z = Math.PI / 4;
    barre2.rotation.z = -Math.PI / 4;
    sceau.add(anneau, barre1, barre2);
    groupe.add(gauche, droite, fente, sceau);
    scene.add(groupe);
    return {
      groupe,
      gauche,
      droite,
      sceau,
      matLueur,
      liberer() {
        groupe.removeFromParent();
        for (const g of [geoVantail, geoFente, geoAnneau, geoBarre]) g.dispose();
        matPierre.dispose();
        matLueur.dispose();
      },
    };
  }

  /** Le sceau s'allume, tourne et se brise, puis les deux vantaux glissent dans les murs (environ 2 s). */
  async function deverrouiller(p: Porte, cote: string, apparition: () => void): Promise<void> {
    const v = creerVantaux(p, cote);
    const or = couleur(PALETTE.reussite, 1.6);
    const cyan = couleur(PALETTE.souvenir, 1.5);
    const pt = new THREE.Vector3();
    const vit = new THREE.Vector3();
    const dedans = versInterieur(p, cote);
    const tangente = new THREE.Vector3(-dedans.z, 0, dedans.x);
    const l = LARGEUR_PORTE / 2 + 0.01;
    if (mouvementReduit) {
      v.matLueur.opacity = 1;
      await anime(0.3, () => undefined);
      apparition();
      v.groupe.visible = false;
      await anime(0.35, () => undefined);
      v.liberer();
      return;
    }
    // 1. Le sceau s'allume et tourne (0 à 0,9 s).
    await anime(0.9, (t) => {
      v.matLueur.opacity = Math.min(1, t * 2.5);
      v.sceau.rotation.z = lisse(t) * Math.PI * 1.5;
      v.sceau.scale.setScalar(0.6 + 0.4 * sortie(Math.min(1, t * 2)));
    });
    // 2. Déclic : le sceau éclate en étincelles.
    v.sceau.getWorldPosition(pt);
    rafale(pt, or, mobile ? 30 : 60, 1.8, 1.0);
    rafale(pt, cyan, mobile ? 12 : 24, 1.2, 1.0);
    apparition();
    // 3. Les vantaux glissent dans les murs, la lumière passe par la fente qui s'élargit (0,9 à 2 s).
    const reste = { n: 0 };
    await anime(1.1, (t, dt) => {
      const e = lisse(t);
      v.sceau.scale.setScalar(Math.max(0.001, 1 - sortie(Math.min(1, t * 3))));
      v.gauche.position.x = -l / 2 - e * (l + 0.02);
      v.droite.position.x = l / 2 + e * (l + 0.02);
      v.matLueur.opacity = 1 - t;
      for (let i = debit(reste, mobile ? 60 : 120, dt); i > 0; i--) {
        const cote2 = i % 2 ? 1 : -1;
        const x = cote2 * e * l;
        pt.copy(p.centre).addScaledVector(tangente, x).setY(rng() * HAUTEUR_PORTE);
        vit.set((rng() - 0.5) * 0.3, 0.15 + rng() * 0.3, (rng() - 0.5) * 0.3).addScaledVector(dedans, 0.4);
        etincelles.emettre(pt, vit, i % 3 ? or : cyan, 0.9);
      }
    });
    v.liberer();
  }

  /** Inscrit une salle et reconstruit ses voisines (sans animation). */
  function enregistrer(salle: Salle, etatVisuel: LireEtat, oeuvre: LireOeuvre): SalleRendue {
    lireOeuvre = oeuvre;
    const r = inscrire(salle);
    const touchees = new Set<string>();
    relierPortes(touchees);
    batir(r);
    exposer(r, etatVisuel, oeuvre);
    touchees.delete(salle.id);
    for (const id of touchees) {
      const t = salles.get(id);
      if (t) batir(t);
    }
    majVisibilite();
    return r;
  }

  async function montrerNouvelleSalle(salle: Salle, etatVisuel: LireEtat, oeuvre: LireOeuvre): Promise<void> {
    if (detruit) return;
    const neuve = !salles.has(salle.id);
    // Tant que le sceau n'a pas éclaté, la nouvelle salle reste entièrement cachée (murs, sol, œuvres, nom, panneau).
    if (neuve) cachees.add(salle.id);
    const r = neuve ? enregistrer(salle, etatVisuel, oeuvre) : salles.get(salle.id)!;
    const parent = salle.parent && porteEntre(salle.parent, salle.id) ? salle.parent : voisins(salle.id)[0];
    const porte = parent ? porteEntre(parent, salle.id) : null;
    if (!parent || !porte) return;
    // Tant que la porte est scellée, la nouvelle salle reste cachée derrière les vantaux.
    const vers = versInterieur(porte, salle.id);
    let recul = 3.2;
    const pos = new THREE.Vector3();
    do {
      pos.copy(porte.centre).addScaledVector(vers, -recul).setY(HAUTEUR_YEUX);
      recul -= 0.2;
    } while (recul > 1.2 && !dansSalle(pos.x, pos.z, parent, 0.5));
    const pv = pvSynthetique(`${parent}:devant:${salle.id}`, parent, pos);
    const regard = porte.centre.clone().setY(1.5);
    await deplacer(pv, () => ({
      pos,
      lacet: Math.atan2(-(regard.x - pos.x), -(regard.z - pos.z)),
      tangage: THREE.MathUtils.clamp(Math.atan2(regard.y - pos.y, pos.distanceTo(regard)), -TANGAGE_MAX, TANGAGE_MAX),
    }));
    let apparue: Promise<void> = Promise.resolve();
    await deverrouiller(porte, parent, () => {
      if (!neuve) return;
      cachees.delete(salle.id);
      majVisibilite();
      apparue = fondu(r.groupe, duree(1.2));
    });
    await apparue;
  }

  // Chemin de lumière : des points au sol, de la position du joueur au point de vue de l'œuvre, par les portes.
  const MAX_POINTS = mobile ? 90 : 160;
  const ESPACEMENT = 0.55;
  const chemin = new THREE.InstancedMesh(new THREE.CircleGeometry(0.06, 12).rotateX(-Math.PI / 2), mats.chemin, MAX_POINTS);
  chemin.count = 0;
  chemin.frustumCulled = false;
  chemin.renderOrder = 3;
  scene.add(chemin);
  let guide: Id | null = null;
  let traceGuide: THREE.Vector3[] = [];
  let longueurGuide = 0;
  const depuisGuide = new THREE.Vector3(Infinity, 0, 0);
  let salleGuide = '';

  /** Suite des salles de `de` à `vers` par les portes (parcours en largeur). */
  function itineraire(de: string, vers: string): Porte[] | null {
    if (de === vers) return [];
    const precedent = new Map<string, Porte>([[de, null as unknown as Porte]]);
    const file = [de];
    while (file.length) {
      const s = file.shift()!;
      for (const p of portes.values()) {
        const autre = p.a === s ? p.b : p.b === s ? p.a : null;
        if (!autre || precedent.has(autre)) continue;
        precedent.set(autre, p);
        if (autre === vers) {
          const liste: Porte[] = [];
          let c = vers;
          while (c !== de) {
            const q = precedent.get(c)!;
            liste.unshift(q);
            c = q.a === c ? q.b : q.a;
          }
          return liste;
        }
        file.push(autre);
      }
    }
    return null;
  }

  function tracerGuide(): void {
    traceGuide = [];
    longueurGuide = 0;
    const pvId = guide ? scene3d.pointDeVueDe(guide) : null;
    const pv = pvId ? trouverPv(pvId) : null;
    const etapes = pv ? itineraire(courante, pv.salle) : null;
    if (!pv || !etapes) return;
    const points = [new THREE.Vector3(pose.pos.x, 0.02, pose.pos.z)];
    let salle = courante;
    for (const p of etapes) {
      const n = p.n.clone().multiplyScalar(p.a === salle ? 1 : -1);
      points.push(p.centre.clone().addScaledVector(n, -0.8).setY(0.02), p.centre.clone().addScaledVector(n, 0.8).setY(0.02));
      salle = p.a === salle ? p.b : p.a;
    }
    points.push(new THREE.Vector3(pv.position[0], 0.02, pv.position[2]));
    traceGuide = points;
    for (let i = 1; i < points.length; i++) longueurGuide += points[i]!.distanceTo(points[i - 1]!);
  }

  const matricePoint = new THREE.Matrix4();
  const pointGuide = new THREE.Vector3();
  function majGuide(): void {
    if (!guide) return;
    if (salleGuide !== courante || depuisGuide.distanceToSquared(pose.pos) > 0.09) {
      salleGuide = courante;
      depuisGuide.copy(pose.pos);
      tracerGuide();
    }
    // Les points défilent doucement vers l'œuvre ; ils restent fixes en mouvement réduit.
    const decalage = mouvementReduit ? 0 : (temps * 0.6) % ESPACEMENT;
    let n = 0;
    let segment = 1;
    let parcouru = 0;
    for (let d = 0.7 + decalage; d < longueurGuide - 0.3 && n < MAX_POINTS; d += ESPACEMENT) {
      while (segment < traceGuide.length - 1 && parcouru + traceGuide[segment]!.distanceTo(traceGuide[segment - 1]!) < d) {
        parcouru += traceGuide[segment]!.distanceTo(traceGuide[segment - 1]!);
        segment++;
      }
      const a = traceGuide[segment - 1]!;
      const b = traceGuide[segment]!;
      const lg = a.distanceTo(b) || 1;
      pointGuide.copy(a).lerp(b, Math.min(1, (d - parcouru) / lg));
      // Les points grossissent un peu en approchant du but.
      const k = 0.8 + 0.5 * (d / longueurGuide);
      chemin.setMatrixAt(n++, matricePoint.makeScale(k, 1, k).setPosition(pointGuide));
    }
    chemin.count = n;
    chemin.instanceMatrix.needsUpdate = true;
  }

  // ─────────────── Mise en valeur (tutoriel) ───────────────
  const valeur = (() => {
    const groupe = new THREE.Group();
    const matHalo = new THREE.SpriteMaterial({ map: mats.halo, color: couleur(PALETTE.souvenir, 1.3), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
    const halo = new THREE.Sprite(matHalo);
    halo.scale.setScalar(2.6);
    halo.position.y = HAUTEUR_SOCLE + 0.8;
    halo.renderOrder = 6;
    const matOnde = new THREE.MeshBasicMaterial({ color: couleur(PALETTE.souvenir, 1.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const onde = new THREE.Mesh(mats.geo.anneau, matOnde);
    onde.position.y = 0.03;
    groupe.add(halo, onde);
    groupe.visible = false;
    return {
      groupe,
      maj(t: number) {
        if (!groupe.visible) return;
        if (mouvementReduit) {
          matHalo.opacity = 0.55;
          matOnde.opacity = 0;
          return;
        }
        // Une pulsation douce d'environ 1,5 s toutes les 5 s : le halo s'avive, une onde s'élargit au sol.
        const phase = (t % 5) / 5;
        const k = phase < 0.3 ? phase / 0.3 : 1;
        const pulse = phase < 0.3 ? Math.sin(k * Math.PI) : 0;
        matHalo.opacity = 0.3 + 0.55 * pulse;
        halo.scale.setScalar(2.6 + 0.4 * pulse);
        onde.scale.setScalar(1.2 + 1.1 * sortie(k));
        matOnde.opacity = phase < 0.3 ? 0.8 * (1 - k) : 0;
      },
      liberer() {
        groupe.removeFromParent();
        matHalo.dispose();
        matOnde.dispose();
      },
    };
  })();

  // ─────────────── Vignettes ───────────────
  const vignettes = new Map<string, Promise<string>>();
  let fileVignettes: Promise<unknown> = Promise.resolve();
  let atelier: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;
  const TAILLE_VIGNETTE = Math.round(128 * Math.min(mobile ? 1.5 : 2, window.devicePixelRatio || 1));

  /** Petit rendu hors écran, créé à la première vignette et réutilisé : fond transparent, lumière de studio. */
  function ouvrirAtelier() {
    if (atelier) return atelier;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(TAILLE_VIGNETTE, TAILLE_VIGNETTE, false);
    r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    const s = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    const env = new RoomEnvironment();
    s.environment = pmrem.fromScene(env, 0.04).texture;
    s.environmentIntensity = 0.5;
    env.dispose();
    pmrem.dispose();
    s.add(new THREE.HemisphereLight('#c8d0ff', '#20183a', 1.4));
    const cle = new THREE.DirectionalLight('#fff1d6', 2.2);
    cle.position.set(2, 4, 3);
    const contre = new THREE.DirectionalLight('#7ee8ff', 1.2);
    contre.position.set(-3, 2, -2);
    s.add(cle, contre);
    atelier = { renderer: r, scene: s, camera: new THREE.PerspectiveCamera(28, 1, 0.05, 50) };
    return atelier;
  }

  /** Rend la vignette puis l'encode en PNG sans bloquer (toBlob) ; renvoie une URL blob, ou '' en cas d'échec. */
  function rendreVignette(oeuvre: Oeuvre, fantome: boolean): Promise<string> {
    const { renderer: r, scene: s, camera: c } = ouvrirAtelier();
    const sculpture = options.fabriqueSculpture(oeuvre);
    let matFantome: THREE.ShaderMaterial | null = null;
    if (fantome) {
      matFantome = mats.clonerFantome();
      matFantome.uniforms = { ...matFantome.uniforms, uTemps: { value: 0.37 } };
      sculpture.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = matFantome!;
        else if (o !== sculpture && !(o as THREE.Group).isGroup) o.visible = false;
      });
    }
    sculpture.userData.animer?.(1.3);
    s.add(sculpture);
    // Trois quarts, un peu en plongée, cadré sur la sphère englobante.
    const boite = new THREE.Box3().setFromObject(sculpture);
    const sphere = boite.getBoundingSphere(new THREE.Sphere());
    const rayon = Math.max(0.2, sphere.radius);
    const distance = (rayon / Math.sin(THREE.MathUtils.degToRad(c.fov / 2))) * 1.02;
    c.position.copy(sphere.center).add(new THREE.Vector3(0.62, 0.38, 0.68).normalize().multiplyScalar(distance));
    c.lookAt(sphere.center);
    r.render(s, c);
    s.remove(sculpture);
    matFantome?.dispose();
    // Le tampon est conservé (preserveDrawingBuffer) et la file attend cet encodage avant la vignette suivante.
    return new Promise((resoudre) => r.domElement.toBlob((blob) => resoudre(blob ? URL.createObjectURL(blob) : ''), 'image/png'));
  }

  function vignette(id: Id): Promise<string> {
    const exp = expositions.get(id);
    const fantome = exp?.etat === 'fantome';
    const cle = `${id}:${fantome ? 'fantome' : 'oeuvre'}`;
    const deja = vignettes.get(cle);
    if (deja) return deja;
    let oeuvre: Oeuvre | null = exp?.oeuvre ?? null;
    if (!oeuvre && lireOeuvre) {
      try {
        oeuvre = lireOeuvre(id);
      } catch {
        oeuvre = null;
      }
    }
    if (!oeuvre || detruit) return Promise.resolve('');
    const o = oeuvre;
    // Une vignette à la fois, chacune sur sa propre image d'animation : le jeu ne se fige pas.
    const promesse = fileVignettes.then(
      () =>
        new Promise<string>((resoudre) =>
          requestAnimationFrame(() => {
            if (detruit) return resoudre('');
            rendreVignette(o, fantome).then(resoudre, () => resoudre(''));
          }),
        ),
    );
    fileVignettes = promesse;
    vignettes.set(cle, promesse);
    // Un fantôme retrouvé n'a plus besoin de sa vignette floue : son URL est libérée une fois la nouvelle prête.
    const ancienne = vignettes.get(`${id}:fantome`);
    if (!fantome && ancienne) {
      vignettes.delete(`${id}:fantome`);
      void Promise.all([ancienne, promesse]).then(([url]) => url && URL.revokeObjectURL(url));
    }
    return promesse;
  }

  /**
   * Recul face à une œuvre : dans l'axe où elle fait face, à la distance qui la cadre en entier, à 1,2 m au moins des murs.
   * Si l'axe ne laisse pas cette marge (salle étroite, rotonde), on s'en écarte le moins possible. Aucune distance n'y
   * suppose une taille de cellule : la recherche est bornée par l'emprise de la salle.
   */
  function prendreDuRecul(id: Id): Promise<void> {
    const exp = expositions.get(id);
    const ici = transition ? transition.pv.salle : courante;
    const r = exp ? salles.get(exp.salle) : undefined;
    if (!exp || !r || exp.salle !== ici || detruit) return Promise.resolve();
    const socle = exp.groupe.position;
    const axe = new THREE.Vector2(Math.sin(exp.socle.orientation), Math.cos(exp.socle.orientation));
    const cote = new THREE.Vector2(-axe.y, axe.x);
    const demiV = THREE.MathUtils.degToRad(fovBase / 2);
    const demiH = Math.atan(Math.tan(demiV) * camera.aspect);
    const voulue = Math.max(1.0 / Math.tan(demiH * 0.8), 1.4 / Math.tan(demiV * 0.85), 2.2);
    const e = empriseDe(r.salle);
    const etendue = Math.max(e.x1 - e.x0, e.z1 - e.z0);
    const pas = 0.15;
    let choisi: THREE.Vector2 | null = null;
    // Marge confortable d'abord, puis réduite si la salle est vraiment exiguë.
    for (const marge of [1.2, 0.8]) {
      for (let l = 0; l <= etendue / 2 && !choisi; l += pas) {
        for (const signe of l === 0 ? [1] : [1, -1]) {
          for (let d = voulue; d >= 1.4 && !choisi; d -= pas) {
            const x = socle.x + axe.x * d + cote.x * l * signe;
            const z = socle.z + axe.y * d + cote.y * l * signe;
            if (dansSalle(x, z, r.salle.id, marge + EPAISSEUR)) choisi = new THREE.Vector2(x, z);
          }
          if (choisi) break;
        }
      }
      if (choisi) break;
    }
    if (!choisi) {
      const centre = trouverPv(centreDe(r.salle.id) ?? '');
      if (!centre) return Promise.resolve();
      choisi = new THREE.Vector2(centre.position[0], centre.position[2]);
    }
    const pos = new THREE.Vector3(choisi.x, HAUTEUR_YEUX, choisi.y);
    const cible = socle.clone().setY(HAUTEUR_SOCLE + 0.45);
    const pv = pvSynthetique(`${r.salle.id}:recul:${id}`, r.salle.id, pos);
    return deplacer(pv, () => ({
      pos,
      lacet: Math.atan2(-(cible.x - pos.x), -(cible.z - pos.z)),
      tangage: THREE.MathUtils.clamp(Math.atan2(cible.y - pos.y, Math.hypot(cible.x - pos.x, cible.z - pos.z)), -TANGAGE_MAX, TANGAGE_MAX),
    }));
  }

  // ─────────────── Contrat ───────────────
  function vider(): void {
    if (transition) finirTransition();
    for (const r of salles.values()) libererSalle(r);
    salles.clear();
    expositions.clear();
    cellules.clear();
    for (const p of portes.values()) {
      p.zone.removeFromParent();
      for (const x of p.panneaux) x.liberer();
    }
    portes.clear();
    courante = '';
    pvCourant = '';
  }

  const scene3d: Scene3D = {
    monter(plan: Readonly<Plan>, etatVisuel, oeuvre) {
      vider();
      lireOeuvre = oeuvre;
      for (const s of plan.salles) inscrire(s);
      relierPortes(new Set());
      for (const r of salles.values()) {
        batir(r);
        exposer(r, etatVisuel, oeuvre);
      }
      const premiere = plan.salles[0];
      const pv = premiere ? trouverPv(centreDe(premiere.id) ?? '') : null;
      if (pv) {
        Object.assign(pose, poseDe(pv));
        arriver(pv);
      }
      void prechauffer();
    },

    async ajouterSalle(salle, etatVisuel, oeuvre) {
      if (salles.has(salle.id)) return;
      const r = enregistrer(salle, etatVisuel, oeuvre);
      // Le mur s'ouvre : un panneau qui bouchait l'embrasure s'enfonce dans le sol dans un nuage de poussière.
      const panneaux: THREE.Mesh[] = [];
      const matPanneau = new THREE.MeshStandardMaterial({ color: PALETTE.pierre, roughness: 0.9 });
      const geoPanneau = new THREE.BoxGeometry(LARGEUR_PORTE + 0.02, HAUTEUR_PORTE, EPAISSEUR * 2 + 0.02).translate(0, HAUTEUR_PORTE / 2, 0);
      for (const p of portes.values()) {
        if (p.a !== salle.id && p.b !== salle.id) continue;
        const m = new THREE.Mesh(geoPanneau, matPanneau);
        m.position.copy(p.centre);
        m.rotation.y = Math.atan2(-p.n.x, -p.n.z);
        scene.add(m);
        panneaux.push(m);
      }
      const poussiere = couleur(PALETTE.texteDoux, 0.8);
      const lueur = couleur(PALETTE.reussite, 1.4);
      const pt = new THREE.Vector3();
      const vit = new THREE.Vector3();
      // Mouvement réduit : pas de pan de mur qui traverse l'écran, seulement le fondu de la salle.
      if (mouvementReduit) for (const m of panneaux) m.visible = false;
      const reste = { n: 0 };
      const ouverture = anime(duree(1.2), (t, dt) => {
        const k = debit(reste, mobile ? 120 : 240, dt);
        for (const m of panneaux) {
          m.position.y = -HAUTEUR_PORTE * lisse(t);
          if (mouvementReduit) continue;
          for (let i = 0; i < k; i++) {
            const s = rng() - 0.5;
            const tx = Math.cos(m.rotation.y);
            const tz = -Math.sin(m.rotation.y);
            pt.set(m.position.x + tx * s * LARGEUR_PORTE, 0.05 + m.position.y + HAUTEUR_PORTE, m.position.z + tz * s * LARGEUR_PORTE);
            if (t > 0.98) pt.y = 0.05;
            vit.set((rng() - 0.5) * 0.8, 0.2 + rng() * 0.6, (rng() - 0.5) * 0.8);
            etincelles.emettre(pt, vit, i % 2 ? lueur : poussiere, 0.9);
          }
        }
      });
      const apparition = fondu(r.groupe, duree(1.4));
      await Promise.all([ouverture, apparition]);
      for (const m of panneaux) m.removeFromParent();
      geoPanneau.dispose();
      matPanneau.dispose();
    },

    montrerNouvelleSalle,
    entrerDans,
    prendreDuRecul,
    vignette,

    mettreEnValeur(id) {
      const exp = id ? expositions.get(id) : undefined;
      if (!exp) {
        valeur.groupe.removeFromParent();
        valeur.groupe.visible = false;
        return;
      }
      exp.groupe.add(valeur.groupe);
      valeur.groupe.visible = true;
    },

    guider(id) {
      guide = id && expositions.has(id) ? id : null;
      salleGuide = '';
      if (!guide) chemin.count = 0;
    },

    async majOeuvre(id, etat, animer) {
      const exp = expositions.get(id);
      if (!exp || exp.etat === etat) return;
      const de = exp.etat;
      if (animer && visibles.has(exp.salle) && etat === 'trouvee') {
        if (de === 'fantome') return materialiser(exp);
        if (de === 'ombre') return allumer(exp);
      }
      appliquer(exp, etat);
    },

    async filDeLumiere(a, b, reussi) {
      const ea = expositions.get(a);
      const eb = expositions.get(b);
      if (!ea || !eb || detruit) return;
      const A = pointHaut(ea);
      const B = pointHaut(eb);
      const milieu = A.clone().lerp(B, 0.5);
      milieu.y += 0.8 + A.distanceTo(B) * 0.18;
      const courbe = new THREE.QuadraticBezierCurve3(A, milieu, B);
      const seg = 72;
      const rad = 6;
      const parSeg = rad * 6;
      const geo = new THREE.TubeGeometry(courbe, seg, 0.022, rad, false);
      const geoHalo = new THREE.TubeGeometry(courbe, seg, 0.075, rad, false);
      const base = couleur(PALETTE.indice, 1.8);
      const mat = new THREE.MeshBasicMaterial({ color: base, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const matHalo = new THREE.MeshBasicMaterial({ color: couleur(PALETTE.indice, 0.7), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
      const fil = new THREE.Mesh(geo, mat);
      const halo = new THREE.Mesh(geoHalo, matHalo);
      fil.frustumCulled = halo.frustumCulled = false;
      fil.renderOrder = halo.renderOrder = 8;
      scene.add(fil, halo);
      const plage = (debut: number, fin: number) => {
        geo.setDrawRange(debut * parSeg, (fin - debut) * parSeg);
        geoHalo.setDrawRange(debut * parSeg, (fin - debut) * parSeg);
      };
      plage(0, 0);
      const p = new THREE.Vector3();
      const v = new THREE.Vector3();
      const parSeconde = mobile ? 120 : 180;
      const reste = { n: 0 };
      await anime(duree(0.7), (t, dt) => {
        const e = sortie(t);
        plage(0, Math.ceil(e * seg));
        if (mouvementReduit) return;
        courbe.getPoint(e, p);
        for (let i = debit(reste, parSeconde, dt); i > 0; i--) {
          v.set(rng() - 0.5, rng() - 0.3, rng() - 0.5).multiplyScalar(0.6);
          etincelles.emettre(p, v, base, 0.5 + rng() * 0.4);
        }
      });
      if (reussi) {
        const or = couleur(PALETTE.reussite, 2);
        await anime(duree(0.5), (t) => {
          const k = Math.floor(lisse(t) * (seg / 2));
          plage(k, seg - k);
          mat.color.copy(base).lerp(or, t);
          matHalo.opacity = 0.4 + 0.4 * t;
        });
        courbe.getPoint(0.5, p);
        if (!mouvementReduit) {
          rafale(p, or, mobile ? 30 : 60, 2.4, 1.2);
          rafale(p, couleur(PALETTE.souvenir, 1.8), mobile ? 16 : 30, 1.6, 1.2);
        }
      } else {
        const gris = couleur(PALETTE.texteDoux, 0.9);
        await anime(duree(0.6), (t, dt) => {
          // Fondu avec deux creux lents : jamais plus de 3 éclats par seconde.
          const f = (1 - sortie(t)) * (mouvementReduit ? 1 : 0.75 + 0.25 * Math.cos(t * Math.PI * 3));
          mat.opacity = f;
          matHalo.opacity = 0.4 * f;
          if (mouvementReduit) return;
          for (let i = debit(reste, parSeconde, dt); i > 0; i--) {
            courbe.getPoint(rng(), p);
            v.set(rng() - 0.5, -0.1 - rng() * 0.3, rng() - 0.5).multiplyScalar(0.5);
            etincelles.emettre(p, v, i % 2 ? gris : base, 0.8);
          }
        });
      }
      fil.removeFromParent();
      halo.removeFromParent();
      geo.dispose();
      geoHalo.dispose();
      mat.dispose();
      matHalo.dispose();
    },

    signaler(id) {
      const exp = expositions.get(id);
      if (!exp || exp.etat !== 'fantome' || exp.signal) return;
      const jeton = { annule: false };
      exp.signal = jeton;
      appliquer(exp, 'fantome');
      exp.cone.material = mats.cone.indice;
      exp.cone.visible = true;
      const c = couleur(PALETTE.indice, 1.6);
      const pt = new THREE.Vector3();
      const v = new THREE.Vector3();
      const base = exp.sculpture.position.clone();
      const reste = { n: 0 };
      let pas = -1;
      void anime(duree(3), (t, dt) => {
        if (jeton.annule || exp.etat !== 'fantome') return;
        const force = Math.sin(Math.PI * Math.min(1, t * 1.2));
        exp.cone.scale.set(1, Math.max(0.001, sortie(Math.min(1, t * 4))), 1);
        if (mouvementReduit) return;
        // Grésillement : petits sauts de position par à-coups, à pas fixe (environ 7 sauts par seconde).
        const p20 = Math.floor(temps * 20);
        if (p20 !== pas) {
          pas = p20;
          if (rng() < 0.35) exp.sculpture.position.set(base.x + (rng() - 0.5) * 0.06 * force, base.y + (rng() - 0.5) * 0.03 * force, base.z + (rng() - 0.5) * 0.06 * force);
        }
        for (let i = debit(reste, 30, dt); i > 0; i--) {
          const a = rng() * Math.PI * 2;
          pt.set(exp.groupe.position.x + Math.cos(a) * 0.55, HAUTEUR_SOCLE + rng() * 1.5, exp.groupe.position.z + Math.sin(a) * 0.55);
          v.set(0, 0.3 + rng() * 0.4, 0);
          etincelles.emettre(pt, v, c, 0.9);
        }
      }).then(() => {
        if (jeton.annule) return;
        exp.signal = null;
        exp.sculpture.position.copy(base);
        if (expositions.get(id) === exp) appliquer(exp, exp.etat);
      });
    },

    definirRetenue(id) {
      idRetenue = id;
      const exp = id ? expositions.get(id) : undefined;
      if (!exp) {
        retenue.removeFromParent();
        retenue.visible = false;
        return;
      }
      exp.groupe.add(retenue);
      retenue.visible = true;
    },

    allerA,

    revenirAuCentre(regarder) {
      // Le centre de la salle où se trouve la caméra (pas d'une salle quittée en route), jamais un mur.
      if (!transition) changerSalle(salleDuPoint(pose.pos.x, pose.pos.z));
      const centre = centreDe(transition ? transition.pv.salle : courante);
      if (!centre) return Promise.resolve();
      const exp = regarder ? expositions.get(regarder) : undefined;
      const pv = trouverPv(centre);
      // Sans œuvre à regarder, la caméra garde sa direction : elle ne tourne jamais seule.
      const point =
        exp && exp.salle === courante
          ? exp.groupe.position.clone().setY(HAUTEUR_SOCLE + 0.55)
          : pv
            ? new THREE.Vector3(...pv.position).add(new THREE.Vector3(-Math.sin(pose.lacet) * 5, Math.tan(pose.tangage) * 5, -Math.cos(pose.lacet) * 5))
            : undefined;
      return allerA(centre, point);
    },

    reserverBas(fraction) {
      basVoulu = THREE.MathUtils.clamp(Number.isFinite(fraction) ? fraction : 0, 0, 0.8);
      if (mouvementReduit || perdu) {
        basCourant = basVoulu;
        appliquerBas();
      }
    },

    positionEcran(id) {
      const exp = expositions.get(id);
      if (!exp || !visibles.has(exp.salle) || detruit) return null;
      const p = ecran.copy(exp.groupe.position).setY(exp.haut);
      camera.updateMatrixWorld();
      p.project(camera);
      if (p.z > 1 || p.z < -1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return null;
      const r = rectCanvas;
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    },

    pointDeVueDe(id) {
      const exp = expositions.get(id);
      if (!exp) return null;
      const salle = salles.get(exp.salle)?.salle;
      return salle?.pointsDeVue.find((p) => p.socle === exp.socle.id)?.id ?? null;
    },

    salleCourante: () => courante,
    surSelection: (f) => void rappels.selection.push(f),
    surApproche: (f) => void rappels.approche.push(f),
    surChangementDeSalle: (f) => void rappels.changement.push(f),
    surDeplacement: (f) => void rappels.deplacement.push(f),
    surPerteDefinitive: (f) => void rappels.perte.push(f),

    detruire() {
      if (detruit) return;
      clearTimeout(minuteurPerte);
      renderer.setAnimationLoop(null);
      vider();
      detruit = true;
      for (const t of taches.splice(0)) t.fin();
      observateur.disconnect();
      for (const [cible, type, f] of ecoutes) cible.removeEventListener(type, f);
      ciel.geometry.dispose();
      chemin.geometry.dispose();
      cercle.liberer();
      valeur.liberer();
      if (atelier) {
        atelier.scene.environment?.dispose();
        atelier.renderer.dispose();
        atelier.renderer.forceContextLoss();
        atelier = null;
      }
      for (const p of vignettes.values()) void p.then((url) => url && URL.revokeObjectURL(url));
      vignettes.clear();
      chemin.dispose();
      geoPorte.dispose();
      etincelles.liberer();
      mats.liberer();
      scene.environment?.dispose();
      composer?.renderTarget1.dispose();
      composer?.renderTarget2.dispose();
      composer?.dispose();
      renderer.dispose();
      canvas.remove();
      voile.remove();
    },
  };
  // Tout appel du contrat peut changer l'image : la prochaine est rendue, même à l'arrêt.
  const methodes = scene3d as unknown as Record<string, unknown>;
  const lectures = new Set(['positionEcran', 'pointDeVueDe', 'salleCourante', 'vignette']);
  for (const [cle, f] of Object.entries(methodes)) {
    if (typeof f !== 'function' || lectures.has(cle) || cle.startsWith('sur')) continue;
    methodes[cle] = (...args: unknown[]) => {
      sale = true;
      return (f as (...a: unknown[]) => unknown)(...args);
    };
  }
  // Polices et emblème arrivent après le premier rendu : leurs textures sont repeintes, il faut redessiner.
  void document.fonts?.ready.then(() => (sale = true));
  embleme.addEventListener('load', () => (sale = true));
  appliquerPalier();
  return scene3d;
};
