/** Un seul nuage de points pour toutes les étincelles de la scène : un appel de dessin, un tampon circulaire. */
import * as THREE from 'three';

export class Etincelles {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly base: Float32Array;
  private readonly vit: Float32Array;
  private readonly vie: Float32Array;
  private readonly vieMax: Float32Array;
  private prochain = 0;
  private vivantes = 0;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.PointsMaterial;

  constructor(
    private readonly capacite: number,
    halo: THREE.Texture,
  ) {
    this.pos = new Float32Array(capacite * 3).fill(-1000);
    this.col = new Float32Array(capacite * 3);
    this.base = new Float32Array(capacite * 3);
    this.vit = new Float32Array(capacite * 3);
    this.vie = new Float32Array(capacite);
    this.vieMax = new Float32Array(capacite).fill(1);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.PointsMaterial({
      size: 0.09,
      map: halo,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
  }

  /** Vraies tant qu'une étincelle est en vol : la scène doit être redessinée. */
  get actives(): boolean {
    return this.vivantes > 0;
  }

  emettre(p: THREE.Vector3, v: THREE.Vector3, c: THREE.Color, vie: number): void {
    const i = this.prochain;
    this.prochain = (i + 1) % this.capacite;
    p.toArray(this.pos, i * 3);
    v.toArray(this.vit, i * 3);
    c.toArray(this.base, i * 3);
    if (this.vie[i]! <= 0) this.vivantes++;
    this.vie[i] = vie;
    this.vieMax[i] = vie;
  }

  maj(dt: number): void {
    if (this.vivantes === 0) return;
    const amorti = Math.exp(-1.4 * dt);
    for (let i = 0; i < this.capacite; i++) {
      if (this.vie[i]! <= 0) continue;
      const v = (this.vie[i] = this.vie[i]! - dt);
      const k = i * 3;
      if (v <= 0) {
        this.vivantes--;
        this.pos[k + 1] = -1000;
        this.col[k] = this.col[k + 1] = this.col[k + 2] = 0;
        continue;
      }
      this.vit[k]! *= amorti;
      this.vit[k + 1] = this.vit[k + 1]! * amorti + 0.25 * dt;
      this.vit[k + 2]! *= amorti;
      this.pos[k] = this.pos[k]! + this.vit[k]! * dt;
      this.pos[k + 1] = this.pos[k + 1]! + this.vit[k + 1]! * dt;
      this.pos[k + 2] = this.pos[k + 2]! + this.vit[k + 2]! * dt;
      const f = v / this.vieMax[i]!;
      const scint = f * (0.7 + 0.3 * Math.sin(v * 40 + i));
      this.col[k] = this.base[k]! * scint;
      this.col[k + 1] = this.base[k + 1]! * scint;
      this.col[k + 2] = this.base[k + 2]! * scint;
    }
    this.geo.getAttribute('position').needsUpdate = true;
    this.geo.getAttribute('color').needsUpdate = true;
  }

  liberer(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
