/** Matériaux, textures et géométries partagés par toute la scène : créés une fois, libérés dans `liberer()`. */
import * as THREE from 'three';
import { aleatoire } from '../aleatoire';
import { HAUTEUR_PLAFOND } from '../contracts';
import { PALETTE } from '../palette';

/** Hauteur du dessus d'un socle : la sculpture y est posée. */
export const HAUTEUR_SOCLE = 0.75;
/** Haut des cônes de lumière, juste sous la corniche. */
export const HAUT_CONE = HAUTEUR_PLAFOND - 0.15;

export function couleur(hex: string, k = 1): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(k);
}

const VERTEX_FANTOME = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec3 vMonde;
void main() {
  #include <begin_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  #include <fog_vertex>
  vMonde = (modelMatrix * vec4(transformed, 1.0)).xyz;
}`;

/** Fil de fer qui grésille : lignes de balayage qui montent, bandes de parasites, scintillement. */
const FRAGMENT_FANTOME = /* glsl */ `
uniform vec3 uCouleur;
uniform float uTemps;
uniform float uIntensite;
varying vec3 vMonde;
#include <common>
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  float balayage = smoothstep(0.86, 1.0, fract(vMonde.y * 2.2 - uTemps * 0.7));
  float parasite = step(0.93, rand(vec2(floor(vMonde.y * 16.0), floor(uTemps * 11.0))));
  float a = 0.26 + 0.5 * balayage + 0.45 * parasite;
  a *= 0.8 + 0.2 * sin(uTemps * 13.0 + vMonde.x * 7.0 + vMonde.z * 5.0);
  gl_FragColor = vec4(uCouleur * uIntensite, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const VERTEX_NORMALE = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec3 vNormale;
varying vec3 vVue;
varying vec2 vUv;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  #include <fog_vertex>
  vNormale = normalize(transformedNormal);
  vVue = -mvPosition.xyz;
  vUv = uv;
}`;

/** Silhouette endormie : presque noire, avec un liseré bleuté sur les contours. */
const FRAGMENT_OMBRE = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uBord;
varying vec3 vNormale;
varying vec3 vVue;
varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  float f = 1.0 - abs(dot(normalize(vNormale), normalize(vVue)));
  gl_FragColor = vec4(uBase + uBord * pow(f, 3.0), 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** Cône de lumière volumétrique simulé : plus dense face à la caméra, en haut, et fondu vers le sol. */
const FRAGMENT_CONE = /* glsl */ `
uniform vec3 uCouleur;
uniform float uIntensite;
varying vec3 vNormale;
varying vec3 vVue;
varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main() {
  float face = abs(dot(normalize(vNormale), normalize(vVue)));
  float h = vUv.y;
  float a = pow(face, 1.8) * smoothstep(1.0, 0.8, h) * smoothstep(0.0, 0.25, h) * mix(0.35, 1.0, h) * uIntensite;
  gl_FragColor = vec4(uCouleur, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const VERTEX_ETOILES = /* glsl */ `
attribute float aPhase;
attribute float aTaille;
uniform float uTemps;
uniform float uEchelle;
varying float vEclat;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vEclat = 0.55 + 0.45 * sin(uTemps * (0.4 + aPhase) + aPhase * 37.0);
  gl_PointSize = aTaille * uEchelle;
}`;

/** Poussière de souvenirs : dérive lente, taille selon la distance. */
const VERTEX_POUSSIERE = /* glsl */ `
attribute float aPhase;
attribute float aTaille;
uniform float uTemps;
uniform float uEchelle;
varying float vEclat;
void main() {
  vec3 p = position;
  p.x += sin(uTemps * 0.21 + aPhase * 6.0) * 0.35;
  p.y += sin(uTemps * 0.13 + aPhase * 9.0) * 0.45;
  p.z += cos(uTemps * 0.17 + aPhase * 4.0) * 0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vEclat = 0.4 + 0.6 * sin(uTemps * 0.8 + aPhase * 20.0) * sin(uTemps * 0.8 + aPhase * 20.0);
  gl_PointSize = aTaille * uEchelle / max(-mv.z, 0.5);
}`;

const FRAGMENT_POINT = /* glsl */ `
uniform vec3 uCouleur;
varying float vEclat;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, r) * vEclat;
  gl_FragColor = vec4(uCouleur, a);
  #include <colorspace_fragment>
}`;

type Uniforme<T> = { value: T };

function shader(
  vertexShader: string,
  fragmentShader: string,
  uniformes: Record<string, Uniforme<unknown>>,
  options: THREE.ShaderMaterialParameters,
): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, ...options });
  m.uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniformes };
  return m;
}

function canvas(l: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return [c, ctx];
}

/** Dalles de 2 m (texture de 4 m), joints clairs et légères variations de teinte. */
function textureSol(anisotropie: number): THREE.CanvasTexture {
  const [c, ctx] = canvas(512, 512);
  const rng = aleatoire(2046);
  const base = new THREE.Color(PALETTE.sol);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const k = 0.85 + rng() * 0.3;
      ctx.fillStyle = `#${base.clone().multiplyScalar(k).getHexString()}`;
      ctx.fillRect(i * 256, j * 256, 256, 256);
    }
  }
  for (let n = 0; n < 2600; n++) {
    ctx.fillStyle = `rgba(160, 180, 255, ${rng() * 0.05})`;
    ctx.fillRect(rng() * 512, rng() * 512, 1 + rng() * 2, 1 + rng() * 2);
  }
  ctx.strokeStyle = 'rgba(110, 130, 220, 0.16)';
  ctx.lineWidth = 3;
  for (const v of [1.5, 256, 510.5]) {
    ctx.beginPath();
    ctx.moveTo(v, 0);
    ctx.lineTo(v, 512);
    ctx.moveTo(0, v);
    ctx.lineTo(512, v);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropie;
  return t;
}

/** Disque blanc au bord fondu : flaques de lumière et étincelles. */
function textureHalo(): THREE.CanvasTexture {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function geometrieSocle(): THREE.BufferGeometry {
  const corps = new THREE.BoxGeometry(0.9, HAUTEUR_SOCLE - 0.06, 0.9).translate(0, (HAUTEUR_SOCLE - 0.06) / 2, 0);
  const plateau = new THREE.BoxGeometry(1.04, 0.06, 1.04).translate(0, HAUTEUR_SOCLE - 0.03, 0);
  const pied = new THREE.BoxGeometry(1.0, 0.05, 1.0).translate(0, 0.025, 0);
  const g = mergeIndexees([corps, plateau, pied]);
  corps.dispose();
  plateau.dispose();
  pied.dispose();
  return g;
}

/** Fusion simple de géométries indexées qui ont les mêmes attributs. */
export function mergeIndexees(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const noms = Object.keys(geos[0]?.attributes ?? {});
  let total = 0;
  let totalIndex = 0;
  for (const g of geos) {
    total += g.attributes.position?.count ?? 0;
    totalIndex += g.index?.count ?? 0;
  }
  const sortie = new THREE.BufferGeometry();
  for (const nom of noms) {
    const taille = geos[0]?.getAttribute(nom).itemSize ?? 3;
    const tab = new Float32Array(total * taille);
    let decalage = 0;
    for (const g of geos) {
      const a = g.getAttribute(nom);
      tab.set(a.array as Float32Array, decalage);
      decalage += a.count * taille;
    }
    sortie.setAttribute(nom, new THREE.BufferAttribute(tab, taille));
  }
  const index = total > 65535 ? new Uint32Array(totalIndex) : new Uint16Array(totalIndex);
  let i = 0;
  let base = 0;
  for (const g of geos) {
    const idx = g.index;
    if (idx) for (let k = 0; k < idx.count; k++) index[i++] = idx.getX(k) + base;
    base += g.attributes.position?.count ?? 0;
  }
  sortie.setIndex(new THREE.BufferAttribute(index, 1));
  return sortie;
}

/** Chevron plat posé au sol, pointé vers -z. */
function chevron(): THREE.BufferGeometry {
  const f = new THREE.Shape();
  f.moveTo(0, 0.32);
  f.lineTo(0.42, -0.06);
  f.lineTo(0.42, -0.22);
  f.lineTo(0, 0.16);
  f.lineTo(-0.42, -0.22);
  f.lineTo(-0.42, -0.06);
  f.closePath();
  return new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2);
}

export interface Materiaux {
  temps: Uniforme<number>;
  echelle: Uniforme<number>;
  mur: THREE.MeshStandardMaterial;
  sol: THREE.MeshStandardMaterial;
  liseres: THREE.MeshBasicMaterial;
  socle: THREE.MeshStandardMaterial;
  invisible: THREE.MeshBasicMaterial;
  /** Repères au sol (anneaux, flèches), et leur version survolée. */
  repere: THREE.MeshBasicMaterial;
  repereSurvol: THREE.MeshBasicMaterial;
  fantome: THREE.ShaderMaterial;
  signal: THREE.ShaderMaterial;
  ombre: THREE.ShaderMaterial;
  cone: Record<'reussite' | 'souvenir' | 'indice', THREE.ShaderMaterial>;
  flaque: Record<'reussite' | 'souvenir', THREE.MeshBasicMaterial>;
  veille: THREE.MeshBasicMaterial;
  /** Points du chemin de lumière qui guide vers une œuvre. */
  chemin: THREE.MeshBasicMaterial;
  etoiles: THREE.ShaderMaterial;
  poussiere: THREE.ShaderMaterial;
  lueur: Record<'reussite' | 'souvenir' | 'indice', THREE.MeshBasicMaterial>;
  halo: THREE.CanvasTexture;
  geo: {
    socle: THREE.BufferGeometry;
    zone: THREE.BoxGeometry;
    cone: THREE.CylinderGeometry;
    flaque: THREE.PlaneGeometry;
    cartel: THREE.PlaneGeometry;
    anneau: THREE.TorusGeometry;
    anneauSol: THREE.BufferGeometry;
    fleche: THREE.BufferGeometry;
    zoneRepere: THREE.BoxGeometry;
    panneau: THREE.PlaneGeometry;
  };
  /** Clone d'un matériau fantôme, branché sur le temps partagé (pour l'animer seul). */
  clonerFantome(): THREE.ShaderMaterial;
  liberer(): void;
}

export function creerMateriaux(anisotropie: number): Materiaux {
  const temps: Uniforme<number> = { value: 0 };
  const echelle: Uniforme<number> = { value: 1 };
  const halo = textureHalo();
  const texSol = textureSol(anisotropie);

  const fantomeDe = (hex: string, intensite: number) =>
    shader(
      VERTEX_FANTOME,
      FRAGMENT_FANTOME,
      { uCouleur: { value: couleur(hex) }, uTemps: temps, uIntensite: { value: intensite } },
      { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, wireframe: true, fog: true, clipping: true, side: THREE.DoubleSide },
    );
  const fantome = fantomeDe(PALETTE.fantome, 1.3);
  const coneDe = (hex: string, intensite: number) =>
    shader(
      VERTEX_NORMALE,
      FRAGMENT_CONE,
      { uCouleur: { value: couleur(hex) }, uIntensite: { value: intensite } },
      { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, side: THREE.DoubleSide },
    );
  const flaqueDe = (hex: string) =>
    new THREE.MeshBasicMaterial({ map: halo, color: couleur(hex, 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const lueurDe = (hex: string, k: number) => new THREE.MeshBasicMaterial({ color: couleur(hex, k), toneMapped: false, transparent: true });
  const pointsDe = (vertex: string, hex: string) => {
    const m = shader(vertex, FRAGMENT_POINT, { uCouleur: { value: couleur(hex) }, uTemps: temps, uEchelle: echelle }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    return m;
  };

  const cone = new THREE.CylinderGeometry(0.07, 0.95, HAUT_CONE - HAUTEUR_SOCLE, 32, 1, true).translate(0, -(HAUT_CONE - HAUTEUR_SOCLE) / 2, 0);
  const m: Materiaux = {
    temps,
    echelle,
    halo,
    mur: new THREE.MeshStandardMaterial({ color: PALETTE.pierre, vertexColors: true, roughness: 0.88, metalness: 0.0 }),
    sol: new THREE.MeshStandardMaterial({ color: '#ffffff', map: texSol, roughness: 0.6, metalness: 0.1, envMapIntensity: 0.2 }),
    liseres: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    socle: new THREE.MeshStandardMaterial({ color: PALETTE.socle, roughness: 0.55, metalness: 0.25 }),
    invisible: new THREE.MeshBasicMaterial({ visible: false }),
    repere: new THREE.MeshBasicMaterial({ color: couleur(PALETTE.texteDoux), transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }),
    repereSurvol: new THREE.MeshBasicMaterial({ color: couleur(PALETTE.souvenir, 1.2), transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }),
    fantome,
    signal: fantomeDe(PALETTE.indice, 1.25),
    ombre: shader(VERTEX_NORMALE, FRAGMENT_OMBRE, { uBase: { value: couleur('#05070f') }, uBord: { value: couleur(PALETTE.fantome, 0.32) } }, { fog: true, clipping: true }),
    cone: { reussite: coneDe(PALETTE.lumiere, 0.32), souvenir: coneDe(PALETTE.souvenir, 0.3), indice: coneDe(PALETTE.indice, 0.28) },
    flaque: { reussite: flaqueDe(PALETTE.lumiere), souvenir: flaqueDe(PALETTE.souvenir) },
    chemin: new THREE.MeshBasicMaterial({ color: couleur(PALETTE.souvenir, 1.2), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    veille: new THREE.MeshBasicMaterial({ map: halo, color: couleur(PALETTE.fantome, 1.0), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    etoiles: pointsDe(VERTEX_ETOILES, '#dfe6ff'),
    poussiere: pointsDe(VERTEX_POUSSIERE, PALETTE.souvenir),
    lueur: { reussite: lueurDe(PALETTE.reussite, 1.6), souvenir: lueurDe(PALETTE.souvenir, 1.6), indice: lueurDe(PALETTE.indice, 1.8) },
    geo: {
      socle: geometrieSocle(),
      zone: new THREE.BoxGeometry(1.7, 2.8, 1.7).translate(0, 1.4, 0),
      cone,
      flaque: new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2),
      cartel: new THREE.PlaneGeometry(0.66, 0.33),
      anneau: new THREE.TorusGeometry(0.72, 0.02, 6, 64).rotateX(Math.PI / 2),
      anneauSol: new THREE.RingGeometry(0.3, 0.37, 40).rotateX(-Math.PI / 2),
      fleche: chevron(),
      zoneRepere: new THREE.BoxGeometry(1.2, 0.2, 1.2).translate(0, 0.1, 0),
      panneau: new THREE.PlaneGeometry(1.6, 0.4),
    },
    clonerFantome() {
      const c = fantome.clone();
      c.uniforms = { ...c.uniforms, uTemps: temps };
      return c;
    },
    liberer() {
      halo.dispose();
      texSol.dispose();
      for (const v of Object.values(m)) {
        if (v instanceof THREE.Material) v.dispose();
        else if (v && typeof v === 'object' && !(v instanceof THREE.Texture)) {
          for (const w of Object.values(v)) if (w instanceof THREE.Material || w instanceof THREE.BufferGeometry) w.dispose();
        }
      }
    },
  };
  return m;
}
