/** Contrôles de cohérence d'un plan, partagés par les tests du plan et du cœur. */
import { HAUTEUR_YEUX } from '../contracts';
import type { Cellule, Direction, Plan, Salle } from '../contracts';
import { contientPoint, milieuPorte } from './index';

const VECTEUR: Record<Direction, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], o: [-1, 0] };
const OPPOSEE: Record<Direction, Direction> = { n: 's', e: 'o', s: 'n', o: 'e' };
const cle = (c: Cellule): string => `${c.x},${c.z}`;

/** Liste des défauts du plan ; vide s'il est cohérent. */
export function defautsDuPlan(plan: Readonly<Plan>): string[] {
  const defauts: string[] = [];
  const parId = new Map<string, Salle>();
  const occupees = new Map<string, string>();
  const oeuvres = new Set<string>();
  const pointsDeVue = new Set<string>();

  for (const s of plan.salles) {
    if (parId.has(s.id)) defauts.push(`${s.id} : identifiant en double`);
    parId.set(s.id, s);
    for (const c of s.cellules) {
      const autre = occupees.get(cle(c));
      if (autre) defauts.push(`${s.id} chevauche ${autre} en ${cle(c)}`);
      occupees.set(cle(c), s.id);
    }
  }

  plan.salles.forEach((s, i) => {
    const attendu = i === 0 ? 'hall' : `s${i}`;
    if (s.id !== attendu) defauts.push(`${s.id} : identifiant attendu ${attendu}`);
    if (i === 0 ? s.parent !== null || s.souvenir !== null : !s.parent || !parId.has(s.parent) || !s.souvenir) defauts.push(`${s.id} : parent ou souvenir incohérent`);
    if (s.parent && !s.ouvertures.some((o) => o.versSalle === s.parent)) defauts.push(`${s.id} : aucune ouverture vers son parent ${s.parent}`);
    const cellules = new Set(s.cellules.map(cle));

    for (const o of s.ouvertures) {
      const autre = parId.get(o.versSalle);
      const [vx, vz] = VECTEUR[o.direction];
      const voisine = { x: o.cellule.x + vx, z: o.cellule.z + vz };
      if (!cellules.has(cle(o.cellule))) defauts.push(`${s.id} : ouverture hors de la salle`);
      if (!autre) {
        defauts.push(`${s.id} : ouverture vers une salle inconnue ${o.versSalle}`);
        continue;
      }
      if (!autre.cellules.some((c) => c.x === voisine.x && c.z === voisine.z)) defauts.push(`${s.id} → ${autre.id} : la porte ne donne pas sur l'autre salle`);
      const retour = autre.ouvertures.filter(
        (r) => r.versSalle === s.id && r.direction === OPPOSEE[o.direction] && r.cellule.x === voisine.x && r.cellule.z === voisine.z,
      );
      if (retour.length !== 1) defauts.push(`${s.id} → ${autre.id} : ouverture non réciproque`);
    }

    s.socles.forEach((socle, k) => {
      if (socle.id !== `${s.id}:${k}`) defauts.push(`${socle.id} : identifiant attendu ${s.id}:${k}`);
      if (oeuvres.has(socle.oeuvre)) defauts.push(`${socle.oeuvre} posée deux fois`);
      oeuvres.add(socle.oeuvre);
      const [x, y, z] = socle.position;
      if (y !== 0 || !contientPoint(s, x, z, 1)) defauts.push(`${socle.id} : hors de la salle`);
      if (!Number.isFinite(socle.orientation)) defauts.push(`${socle.id} : orientation invalide`);
      for (const o of s.ouvertures) {
        const [mx, mz] = milieuPorte(o.cellule, o.direction);
        if (Math.hypot(mx - x, mz - z) < 2) defauts.push(`${socle.id} : trop près de la porte vers ${o.versSalle}`);
      }
      for (const autre of s.socles.slice(k + 1)) {
        if (Math.hypot(autre.position[0] - x, autre.position[2] - z) < 2.5) defauts.push(`${socle.id} et ${autre.id} : trop proches`);
      }
    });

    const attendus = [`${s.id}:centre`, ...s.socles.map((_, k) => `${s.id}:socle:${k}`), ...s.ouvertures.map((o) => `${s.id}:porte:${o.versSalle}`)];
    const ids = s.pointsDeVue.map((p) => p.id);
    if ([...ids].sort().join() !== [...attendus].sort().join()) defauts.push(`${s.id} : points de vue ${ids.join()} au lieu de ${attendus.join()}`);
    for (const p of s.pointsDeVue) {
      if (pointsDeVue.has(p.id)) defauts.push(`${p.id} : point de vue en double`);
      pointsDeVue.add(p.id);
      const [x, y, z] = p.position;
      if (p.salle !== s.id || y !== HAUTEUR_YEUX || !contientPoint(s, x, z, 0.3)) defauts.push(`${p.id} : hors de la salle`);
      if (p.socle !== undefined) {
        const socle = s.socles.find((so) => so.id === p.socle);
        if (!socle) defauts.push(`${p.id} : socle inconnu`);
        else {
          const d = Math.hypot(socle.position[0] - x, socle.position[2] - z);
          if (Math.abs(d - 1.8) > 1e-9) defauts.push(`${p.id} : à ${d} m du socle`);
          // Le socle fait face au point de vue.
          const fx = Math.sin(socle.orientation);
          const fz = Math.cos(socle.orientation);
          if (Math.abs(socle.position[0] + fx * 1.8 - x) > 1e-6 || Math.abs(socle.position[2] + fz * 1.8 - z) > 1e-6) defauts.push(`${p.id} : l'œuvre ne regarde pas le visiteur`);
        }
      }
      for (const socle of s.socles) {
        if (p.socle === socle.id) continue;
        if (Math.hypot(socle.position[0] - x, socle.position[2] - z) < 1.5) defauts.push(`${p.id} : dans le socle ${socle.id}`);
      }
    }
  });

  // Toutes les salles sont reliées au hall.
  const vues = new Set(['hall']);
  const file = ['hall'];
  for (let i = 0; i < file.length; i++) {
    for (const o of parId.get(file[i] as string)?.ouvertures ?? []) {
      if (!vues.has(o.versSalle)) {
        vues.add(o.versSalle);
        file.push(o.versSalle);
      }
    }
  }
  if (vues.size !== plan.salles.length) defauts.push(`${plan.salles.length - vues.size} salle(s) injoignable(s) depuis le hall`);
  return defauts;
}
