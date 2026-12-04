import { describe, expect, it } from 'vitest';
import { SOUVENIRS_POUR_INAUGURER } from '../contracts';
import type { EtatPartie, Hall, Id, JeuDeDonnees, Partie } from '../contracts';
import { DONNEES } from '../data';
import { clePaire, valider } from '../data/validation';
import { DONNEES_EXEMPLE } from '../fixtures/exemple';
import { defautsDuPlan } from '../plan/verifier';
import { acces, estDisponible, invariantTenu } from './contenu';
import type { EtatContenu } from './contenu';
import { indexer } from './donnees';
import { DUREE_MAX, LONGUEUR_NOM, lireInvitation, motsDuCartel, nouvellePartie, reprendrePartie } from './index';
import { formaterDuree } from './plaque';
import { depuisBase64url, encoderTexte, versBase64url } from './invitation';
import { hallValide, tirerHall } from './hall';
import { jeuSynthetique } from './jeu-synthetique';
import { simulerPartie } from './simulation';
import type { Coup } from './simulation';

const SYNTHETIQUE = jeuSynthetique(1);

/** Partie neuve au hall fixé (celui du jeu de données par défaut), pour des tests qui en dépendent. */
function partieAvecHall(d: JeuDeDonnees, graine: number, hall: Hall = d.hall): Partie {
  return reprendrePartie(d, { version: 1, graine, retrouves: [], carnet: [], revelations: {}, indices: {}, nom: null, duree: 0, hall });
}

function etatContenu(partie: Partie): EtatContenu {
  const placees = new Set(partie.plan().salles.flatMap((s) => s.socles.map((so) => so.oeuvre)));
  return { index: indexer(partie.donnees), placees, retrouves: new Set(partie.etat().retrouves.map((r) => r.souvenir)) };
}

/** Profondeur de chaque souvenir : 1 s'il naît de deux réussites, n + 1 s'il demande un souvenir de profondeur n. */
function profondeurs(d: JeuDeDonnees): Map<Id, number> {
  const p = new Map<Id, number>(d.oeuvres.filter((o) => o.nature === 'reussite').map((o) => [o.id, 0]));
  let progres = true;
  while (progres) {
    progres = false;
    for (const r of d.recettes) {
      const a = p.get(r.a);
      const b = p.get(r.b);
      if (a === undefined || b === undefined) continue;
      const n = Math.max(a, b) + 1;
      if (n < (p.get(r.donne) ?? Infinity)) {
        p.set(r.donne, n);
        progres = true;
      }
    }
  }
  return p;
}

describe('jeu synthétique', () => {
  it.each([1, 2, 3, 4, 5])('graine %i : valide, 20 réussites, 40 souvenirs, 80 recettes, chaînes de profondeur 3 à 4', (g) => {
    const d = jeuSynthetique(g);
    expect(valider(d).erreurs).toEqual([]);
    expect(d.oeuvres.filter((o) => o.nature === 'reussite')).toHaveLength(20);
    expect(d.oeuvres.filter((o) => o.nature === 'souvenir')).toHaveLength(40);
    expect(d.recettes).toHaveLength(80);
    const max = Math.max(...profondeurs(d).values());
    expect(max).toBeGreaterThanOrEqual(3);
    expect(max).toBeLessThanOrEqual(4);
  });
});

/**
 * Simule une partie entière et vérifie chaque règle après chaque coup ; renvoie la partie finie.
 */
function jouerEtVerifier(donnees: JeuDeDonnees, graine: number, stats?: { inattendues: number; indices: number; faisablePrefere: number }): Partie {
  const index = indexer(donnees);
  const photographier = (p: Partie) => ({
    placees: etatContenu(p).placees,
    retrouves: new Set(p.etat().retrouves.map((r) => r.souvenir)),
    carnet: p.etat().carnet,
    salles: p.plan().salles.length,
    revelations: p.etat().revelations,
    indices: p.etat().indices,
    essais: new Set((p.etat().essais ?? []).map(([x, y]) => clePaire(x, y))),
  });
  // La simulation part de la même partie neuve : même graine, même état.
  let avantCoup = photographier(nouvellePartie(donnees, graine));
  const verifier = (p: Partie, coup: Coup): void => {
    const { a, b, resultat } = coup;
    const av = avantCoup;
    const apres = photographier(p);
    const contexte = `graine ${graine}, ${a} + ${b} → ${JSON.stringify(resultat).slice(0, 80)}`;
    const recette = donnees.recettes.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));

    if (a === b) expect(resultat, contexte).toEqual({ genre: 'refuse', raison: 'meme-oeuvre' });
    else if (recette && av.retrouves.has(recette.donne)) expect(resultat, contexte).toEqual({ genre: 'deja-retrouve', souvenir: recette.donne });
    else if (recette) {
      expect(resultat.genre, contexte).toBe('retrouve');
      if (resultat.genre !== 'retrouve') return;
      const s = resultat.nouvelleSalle;
      expect(s.id).toBe(`s${av.salles}`);
      expect(apres.salles).toBe(av.salles + 1);
      expect(s.souvenir).toBe(recette.donne);
      expect(s.nom).toBe(`Salle ${av.salles}`);
      // La salle part de celle où se trouvait le fantôme ; un souvenir hors du musée part du hall.
      const salleDuFantome = av.placees.has(recette.donne) ? p.plan().salles.find((x) => x.socles.some((so) => so.oeuvre === recette.donne))?.id : 'hall';
      expect(p.etat().retrouves.at(-1)).toEqual({ souvenir: recette.donne, depuis: salleDuFantome, paire: [a, b] });
      expect(apres.carnet).toContain(recette.donne);
      expect(p.etatVisuel(recette.donne)).toBe('trouvee');

      // Contenu de la salle : le souvenir s'il était hors du musée, ≤ 2 nouveaux fantômes, ≤ 2 nouvelles réussites.
      const inattendue = !av.placees.has(recette.donne);
      if (inattendue && stats) stats.inattendues++;
      const oeuvres = s.socles.map((so) => so.oeuvre);
      expect(oeuvres.every((id) => !av.placees.has(id)), contexte).toBe(true);
      expect(oeuvres.includes(recette.donne)).toBe(inattendue);
      const fantomes = s.socles.filter((so) => so.role === 'fantome' && so.oeuvre !== recette.donne).map((so) => so.oeuvre);
      const reussites = s.socles.filter((so) => so.role === 'reussite').map((so) => so.oeuvre);
      expect(fantomes.length).toBeLessThanOrEqual(2);
      expect(reussites.length).toBeLessThanOrEqual(2);
      expect(fantomes.every((id) => index.parId.get(id)?.nature === 'souvenir')).toBe(true);
      expect(reussites.every((id) => index.parId.get(id)?.nature === 'reussite')).toBe(true);
      const libres = (liste: Id[]) => liste.filter((id) => !av.placees.has(id) && id !== recette.donne);
      expect(fantomes.length).toBe(Math.min(2, libres(index.souvenirs).length));
      expect(reussites.length).toBe(Math.min(2, libres(index.reussites).length));
      // D'abord les réussites qui manquent aux recettes des nouveaux fantômes.
      const avantPlacement: EtatContenu = { index, placees: new Set([...av.placees, ...(inattendue ? [recette.donne] : [])]), retrouves: apres.retrouves };
      const manquantes = new Set(fantomes.flatMap((f) => acces(avantPlacement, f).manquantes));
      // (Sans fantôme faisable, les réussites qui le rendent possible passent devant : l'invariant, vérifié plus bas, le couvre.)
      if (invariantTenu(avantPlacement)) {
        if (manquantes.size >= 2) expect(reussites.every((r) => manquantes.has(r)), contexte).toBe(true);
        else for (const r of manquantes) expect(reussites, contexte).toContain(r);
      }
    } else if (av.essais.has(clePaire(a, b))) {
      // Déjà essayée : refus, sans indice, sans mot révélé, sans compteur.
      expect(resultat, contexte).toEqual({ genre: 'refuse', raison: 'deja-essaye' });
      expect(apres.revelations).toEqual(av.revelations);
      expect(apres.indices).toEqual(av.indices);
      expect(apres.essais).toEqual(av.essais);
    } else if ([...av.placees].every((id) => index.parId.get(id)?.nature === 'reussite' || av.retrouves.has(id))) {
      expect(resultat, contexte).toEqual({ genre: 'refuse', raison: 'musee-complet' });
    } else {
      expect(resultat.genre, contexte).toBe('indice');
      if (resultat.genre !== 'indice') return;
      if (stats) stats.indices++;
      // Le fantôme désigné est faisable tout de suite s'il en existe un, et maximise le score de la SPEC parmi eux.
      const A = p.oeuvre(a);
      const B = p.oeuvre(b);
      const etiq = new Set([...A.etiquettes, ...B.etiquettes]);
      const sert = (r: { a: Id; b: Id }) => [r.a, r.b].includes(a) || [r.a, r.b].includes(b);
      const score = (id: Id) => ((index.parSouvenir.get(id) ?? []).some(sert) ? 10 : 0) + p.oeuvre(id).etiquettes.filter((e) => etiq.has(e)).length;
      const avantLien: EtatContenu = { index, placees: av.placees, retrouves: av.retrouves };
      const presents = [...av.placees].filter((id) => index.parId.get(id)?.nature === 'souvenir' && !av.retrouves.has(id));
      const faisables = presents.filter((id) => acces(avantLien, id).cout === 0);
      const candidats = faisables.length ? faisables : presents;
      expect(candidats).toContain(resultat.fantome);
      expect(score(resultat.fantome)).toBe(Math.max(...candidats.map(score)));
      if (stats && Math.max(...presents.map(score)) > score(resultat.fantome)) stats.faisablePrefere++;
      expect(p.etatVisuel(resultat.fantome)).toBe('fantome');
      expect(p.plan().salles.find((s) => s.id === resultat.salle)?.socles.some((so) => so.oeuvre === resultat.fantome)).toBe(true);
      expect(resultat.etiquettesCommunes.map((e) => e.id)).toEqual(p.oeuvre(resultat.fantome).etiquettes.filter((e) => etiq.has(e)));
      // « Proche » : l'une des deux œuvres sert à une recette du fantôme désigné.
      expect(resultat.proche).toBe(score(resultat.fantome) >= 10);

      // Piste : une œuvre placée, hors du lien raté, qui complète une recette faisable du fantôme.
      const { piste } = resultat;
      expect(av.placees.has(piste.oeuvre), contexte).toBe(true);
      expect([a, b]).not.toContain(piste.oeuvre);
      const disponible = (id: Id) => estDisponible(avantLien, id);
      const recettesDuFantome = index.parSouvenir.get(resultat.fantome) ?? [];
      const faisablesDuFantome = recettesDuFantome.filter((r) => disponible(r.a) && disponible(r.b));
      const recettePiste = faisablesDuFantome.find((r) => [r.a, r.b].includes(piste.oeuvre) && (piste.garder === null || [r.a, r.b].includes(piste.garder)));
      expect(recettePiste, contexte).toBeDefined();
      if (piste.garder === null) expect(faisablesDuFantome.some(sert), contexte).toBe(false);
      else expect([a, b]).toContain(piste.garder);
      expect(p.plan().salles.find((s) => s.id === piste.salle)?.socles.some((so) => so.oeuvre === piste.oeuvre)).toBe(true);
      expect(piste.eteinte).toBe(p.etatVisuel(piste.oeuvre) === 'ombre');
      expect(p.oeuvre(piste.oeuvre).etiquettes).toContain(piste.etiquette.id);
      if (p.oeuvre(piste.oeuvre).etiquettes.some((e) => p.oeuvre(resultat.fantome).etiquettes.includes(e))) {
        expect(p.oeuvre(resultat.fantome).etiquettes).toContain(piste.etiquette.id);
      }
      const recus = p.etat().indices[resultat.fantome] ?? 0;
      expect(recus).toBe((av.indices[resultat.fantome] ?? 0) + 1);
      expect(piste.precision).toBe(Math.min(recus, 3));

      // Deux mots de plus se révèlent, sauf s'il en reste moins.
      const longs = motsDuCartel(p.oeuvre(resultat.fantome).cartel).filter((m) => [...m].length > 3).length;
      const avant = av.revelations[resultat.fantome] ?? 0;
      const apresR = apres.revelations[resultat.fantome] ?? 0;
      expect(apresR).toBe(Math.min(longs, avant + 2));
      if (resultat.mot === null) expect(apresR).toBe(avant);
      else expect(p.motsVisibles(resultat.fantome).filter((m) => m !== null)).toContain(resultat.mot);
      // La paire est notée comme essayée, dans les deux ordres ; la relier de nouveau est refusé sans rien changer.
      expect(apres.essais.size).toBe(av.essais.size + 1);
      expect(p.dejaEssaye(a, b) && p.dejaEssaye(b, a)).toBe(true);
      const etatAvant = p.etat();
      expect(p.lier(b, a)).toEqual({ genre: 'refuse', raison: 'deja-essaye' });
      expect(p.etat()).toEqual(etatAvant);
    }

    // Invariant : jamais de blocage.
    expect(invariantTenu(etatContenu(p)), `blocage, ${contexte}`).toBe(true);

    // Chemin de lumière : tant qu'il reste un souvenir, une recette d'un fantôme présent aux deux œuvres posées et utilisables.
    const lien = p.lienPossible(null);
    if (etatContenu(p).retrouves.size === index.souvenirs.length) expect(lien).toBeNull();
    else {
      expect(lien, contexte).not.toBeNull();
      const r = lien && index.parPaire.get(clePaire(lien[0], lien[1]));
      expect(r && p.etatVisuel(r.donne), contexte).toBe('fantome');
      for (const id of lien ?? []) expect(['trouvee', 'ombre'], contexte).toContain(p.etatVisuel(id));
    }

    // Suggestion : vers une œuvre placée qui complète une recette faisable d'un fantôme présent, sans rien compter.
    const avantSuggestion = p.etat();
    const suggestion = p.suggestion();
    expect(p.etat()).toEqual(avantSuggestion);
    const maintenant = etatContenu(p);
    if (maintenant.retrouves.size === index.souvenirs.length) expect(suggestion).toBeNull();
    else {
      expect(suggestion, contexte).not.toBeNull();
      if (!suggestion) return;
      expect(suggestion).toMatchObject({ precision: 3, garder: null, eteinte: p.etatVisuel(suggestion.oeuvre) === 'ombre' });
      expect(p.plan().salles.find((s) => s.id === suggestion.salle)?.socles.some((so) => so.oeuvre === suggestion.oeuvre), contexte).toBe(true);
      const utile = [...maintenant.placees].some(
        (f) =>
          index.parId.get(f)?.nature === 'souvenir' &&
          !maintenant.retrouves.has(f) &&
          (index.parSouvenir.get(f) ?? []).some(
            (r) => [r.a, r.b].includes(suggestion.oeuvre) && estDisponible(maintenant, r.a) && estDisponible(maintenant, r.b),
          ),
      );
      expect(utile, contexte).toBe(true);
    }
    avantCoup = photographier(p);
  };

  const { partie } = simulerPartie(donnees, graine, {
    apresCoup: verifier,
  });
  // Fin de partie : tous les souvenirs retrouvés, plan cohérent.
  expect(partie.etat().retrouves.length, `graine ${graine}`).toBe(index.souvenirs.length);
  expect(defautsDuPlan(partie.plan()), `graine ${graine}`).toEqual([]);
  expect(partie.plan().salles).toHaveLength(1 + index.souvenirs.length);
  return partie;
}

describe('simulation de parties entières', () => {
  it('jeu synthétique, 200 graines : jamais de blocage, tous les souvenirs retrouvés, chaque règle respectée', () => {
    const stats = { inattendues: 0, indices: 0, faisablePrefere: 0 };
    for (let g = 0; g < 200; g++) jouerEtVerifier(jeuSynthetique(1000 + (g % 10)), g, stats);
    expect(stats.inattendues).toBeGreaterThan(0);
    expect(stats.indices).toBeGreaterThan(0);
    // Des fantômes mieux notés mais pas encore faisables ont été écartés au profit d'un fantôme faisable.
    expect(stats.faisablePrefere).toBeGreaterThan(0);
  }, 60_000);

  it('chaînes plus profondes (6 niveaux), 50 graines', () => {
    const d = jeuSynthetique(77, { niveaux: [8, 8, 8, 6, 6, 4], recettes: 60 });
    expect(valider(d).erreurs).toEqual([]);
    for (let g = 0; g < 50; g++) jouerEtVerifier(d, g);
  }, 60_000);

  it('sans aucune recette en plus des chaînes (une seule voie par souvenir), 50 graines', () => {
    const d = jeuSynthetique(5, { recettes: 0 });
    expect(valider(d).erreurs).toEqual([]);
    for (let g = 0; g < 50; g++) jouerEtVerifier(d, g);
  }, 60_000);

  it('jeu d’exemple (fixtures), 50 graines', () => {
    for (let g = 0; g < 50; g++) jouerEtVerifier(DONNEES_EXEMPLE, g);
  }, 60_000);

  it('vrai jeu de données, 200 graines, quel que soit son contenu valide', () => {
    if (valider(DONNEES).erreurs.length) return; // Le test de src/data le signale déjà.
    for (let g = 0; g < 200; g++) jouerEtVerifier(DONNEES, g);
  }, 60_000);
});

describe('hall tiré au hasard', () => {
  it.each([
    ['synthétique', SYNTHETIQUE],
    ['réel', DONNEES],
  ] as const)('%s : 200 graines, halls variés et toujours faisables', (_, d) => {
    const fantomes = new Set<Id>();
    const parId = new Map(d.oeuvres.map((o) => [o.id, o] as const));
    const departs = new Set(d.recettes.filter((r) => parId.get(r.a)?.nature === 'reussite' && parId.get(r.b)?.nature === 'reussite').map((r) => r.donne));
    for (let g = 0; g < 200; g++) {
      const p = nouvellePartie(d, g);
      const hall = p.hall();
      expect(hallValide(d, hall), `graine ${g}`).toBe(true);
      expect(p.etat().hall).toEqual(hall);
      expect(p.etat().carnet).toEqual(hall.reussites);
      expect(p.plan().salles[0]!.socles.map((so) => so.oeuvre).sort()).toEqual([...hall.reussites, hall.fantome].sort());
      expect(nouvellePartie(d, g).hall()).toEqual(hall);
      fantomes.add(hall.fantome);
    }
    expect(fantomes.size).toBeGreaterThanOrEqual(Math.min(5, departs.size));
  });

  it('la troisième réussite partage de préférence une étiquette avec un souvenir accessible ensuite', () => {
    const d = SYNTHETIQUE;
    const parId = new Map(d.oeuvres.map((o) => [o.id, o] as const));
    for (let g = 0; g < 100; g++) {
      const hall = nouvellePartie(d, g).hall();
      const paire = d.recettes.find((r) => r.donne === hall.fantome && hall.reussites.includes(r.a) && hall.reussites.includes(r.b))!;
      const troisieme = hall.reussites.find((id) => id !== paire.a && id !== paire.b)!;
      const accessibles = d.recettes
        .filter((r) => r.donne !== hall.fantome && [r.a, r.b].every((id) => id === hall.fantome || parId.get(id)?.nature === 'reussite'))
        .flatMap((r) => parId.get(r.donne)!.etiquettes);
      if (accessibles.length) expect(parId.get(troisieme)!.etiquettes.some((e) => accessibles.includes(e))).toBe(true);
    }
  });

  it('tirerHall se replie sur le hall du jeu de données sans recette entre deux réussites', () => {
    expect(tirerHall({ ...SYNTHETIQUE, recettes: SYNTHETIQUE.recettes.filter((r) => !r.a.startsWith('reussite') || !r.b.startsWith('reussite')) }, 1)).toEqual(SYNTHETIQUE.hall);
  });
});

describe('début de partie', () => {
  const p = partieAvecHall(SYNTHETIQUE, 42);
  const { hall } = SYNTHETIQUE;

  it('le carnet contient les 3 réussites du hall, le hall montre son fantôme', () => {
    expect(p.etat()).toEqual({ version: 1, graine: 42, retrouves: [], carnet: [...hall.reussites], revelations: {}, indices: {}, essais: [], nom: null, duree: 0, hall });
    expect(p.plan().salles).toHaveLength(1);
    expect(p.etatVisuel(hall.fantome)).toBe('fantome');
    for (const r of hall.reussites) expect(p.etatVisuel(r)).toBe('trouvee');
    expect(p.etatVisuel('reussite-10')).toBeNull();
    expect(p.peutInaugurer()).toBe(false);
  });

  it('tire une graine quand on n’en donne pas', () => {
    const g = nouvellePartie(SYNTHETIQUE).etat().graine;
    expect(Number.isInteger(g) && g >= 0 && g <= 0xffffffff).toBe(true);
  });

  it('refuse un lien d’une œuvre avec elle-même ou hors du carnet', () => {
    const q = partieAvecHall(SYNTHETIQUE, 1);
    expect(q.lier(hall.reussites[0], hall.reussites[0])).toEqual({ genre: 'refuse', raison: 'meme-oeuvre' });
    expect(q.lier(hall.reussites[0], hall.fantome)).toEqual({ genre: 'refuse', raison: 'hors-carnet' });
    expect(q.lier('inconnue', hall.reussites[0])).toEqual({ genre: 'refuse', raison: 'hors-carnet' });
    expect(q.etat().revelations).toEqual({});
  });

  it('retrouve le fantôme du hall : une salle naît sur le hall, puis le même lien dit « déjà retrouvé »', () => {
    const q = partieAvecHall(SYNTHETIQUE, 1);
    const r = q.lier(hall.reussites[1], hall.reussites[0]);
    expect(r.genre).toBe('retrouve');
    if (r.genre !== 'retrouve') return;
    expect(r.souvenir).toBe(hall.fantome);
    expect(r.nouvelleSalle).toMatchObject({ id: 's1', parent: 'hall', souvenir: hall.fantome, nom: 'Salle 1' });
    expect(q.plan().salles[0]?.ouvertures).toEqual([expect.objectContaining({ versSalle: 's1' })]);
    expect(q.etat().retrouves).toEqual([{ souvenir: hall.fantome, depuis: 'hall', paire: [hall.reussites[1], hall.reussites[0]] }]);
    expect(q.etat().carnet).toEqual([...hall.reussites, hall.fantome]);
    expect(q.lier(hall.reussites[0], hall.reussites[1])).toEqual({ genre: 'deja-retrouve', souvenir: hall.fantome });
  });


  it('découvrir : une réussite dans l’ombre rejoint le carnet une seule fois', () => {
    const q = partieAvecHall(SYNTHETIQUE, 3);
    q.lier(hall.reussites[0], hall.reussites[1]);
    const s1 = q.plan().salles[1]!;
    const ombre = s1.socles.find((so) => so.role === 'reussite')!.oeuvre;
    const fantome = s1.socles.find((so) => so.role === 'fantome')!.oeuvre;
    expect(q.etatVisuel(ombre)).toBe('ombre');
    expect(q.decouvrir(fantome)).toBe(false);
    expect(q.decouvrir('inconnue')).toBe(false);
    expect(q.decouvrir(hall.reussites[0])).toBe(false);
    expect(q.decouvrir(ombre)).toBe(true);
    expect(q.decouvrir(ombre)).toBe(false);
    expect(q.etatVisuel(ombre)).toBe('trouvee');
    expect(q.etat().carnet.at(-1)).toBe(ombre);
  });
});

describe('indice', () => {
  const RECIT = 'Je me souviens de ce souvenir d’essai : il servait à vérifier les indices, mot après mot, dans un musée minuscule.';
  /** Jeu minimal : le hall (a + b → f0), puis f1 et f2 aux recettes connues. */
  const PETIT: JeuDeDonnees = {
    etiquettes: ['eau', 'feu', 'air', 'terre', 'bois'].map((id) => ({ id, libelle: id })),
    oeuvres: [
      ...['a', 'b', 'c', 'd', 'e'].map((id, i) => ({
        id,
        nature: 'reussite' as const,
        titre: `Réussite ${id}`,
        annee: 2010 + i,
        cartel: `La réussite ${id} sert aux essais des indices du musée.`,
        etiquettes: id === 'c' ? ['bois', 'feu'] : ['eau', 'air'],
        emoji: '🏆',
        sources: ['https://example.org'],
      })),
      { id: 'f0', nature: 'souvenir', titre: 'Le premier', annee: 2030, cartel: 'Le souvenir du hall attend dans la lumière bleue.', etiquettes: ['eau', 'air'], emoji: '🔮', recit: RECIT },
      { id: 'f1', nature: 'souvenir', titre: 'Le deuxième', annee: 2031, cartel: 'Un souvenir lointain demande deux réussites précises.', etiquettes: ['terre', 'bois'], emoji: '🔮', recit: RECIT },
      { id: 'f2', nature: 'souvenir', titre: 'Le troisième', annee: 2032, cartel: 'Un autre souvenir partage le feu avec une réussite.', etiquettes: ['feu', 'terre'], emoji: '🔮', recit: RECIT },
    ],
    recettes: [
      { a: 'a', b: 'b', donne: 'f0' },
      { a: 'd', b: 'e', donne: 'f1' },
      { a: 'c', b: 'd', donne: 'f2' },
    ],
    hall: { reussites: ['a', 'b', 'c'], fantome: 'f0' },
  };

  it('le jeu minimal est valide', () => {
    expect(valider(PETIT).erreurs).toEqual([]);
  });

  it('désigne le fantôme dont une recette contient un des deux ingrédients, puis les étiquettes communes départagent', () => {
    const p = partieAvecHall(PETIT, 9);
    // Seul fantôme : f0 ; a + c n'est pas une recette.
    const r0 = p.lier('a', 'c');
    expect(r0).toMatchObject({ genre: 'indice', fantome: 'f0', salle: 'hall' });
    p.lier('a', 'b');
    // f1 et f2 sont dans s1 ; c est un ingrédient de f2 (10 + feu) contre f1 (bois) : f2.
    expect(p.etatVisuel('f1')).toBe('fantome');
    expect(p.etatVisuel('f2')).toBe('fantome');
    const r = p.lier('c', 'f0');
    expect(r).toMatchObject({ genre: 'indice', fantome: 'f2', salle: 's1', etiquettesCommunes: [{ id: 'feu', libelle: 'feu' }] });
  });

  /** Partie où f0 est retrouvé et d, e découvertes : le carnet compte a, b, c, d, e, f0 et deux fantômes, f1 et f2. */
  const apresLeHall = (graine = 9): Partie => {
    const p = partieAvecHall(PETIT, graine);
    p.lier('a', 'b');
    p.decouvrir('d');
    p.decouvrir('e');
    return p;
  };

  it('révèle deux mots de plus à chaque indice, jamais le titre, puis renvoie null ; la précision monte 1, 2, 3 puis reste à 3', () => {
    const p = apresLeHall();
    const mots = (f: Id) => motsDuCartel(p.oeuvre(f).cartel);
    const longs = (f: Id) => mots(f).filter((m) => [...m].length > 3).length;
    expect(p.motsVisibles('f1')).toEqual(mots('f1').map((m) => ([...m].length <= 3 ? m : null)));
    const carnet = p.etat().carnet;
    const paires = carnet.flatMap((x, i) => carnet.slice(i + 1).map((y) => [x, y] as const)).filter(([x, y]) => !PETIT.recettes.some((r) => clePaire(r.a, r.b) === clePaire(x, y)));
    expect(paires).toHaveLength(12);
    const precisions: Record<Id, number[]> = {};
    let nuls = 0;
    for (const [x, y] of paires) {
      const avant = p.etat().revelations;
      const r = p.lier(x, y);
      if (r.genre !== 'indice') throw new Error(`indice attendu pour ${x} + ${y}`);
      const f = r.fantome;
      const k0 = avant[f] ?? 0;
      const k1 = p.etat().revelations[f] ?? 0;
      expect(k1).toBe(Math.min(longs(f), k0 + 2));
      if (k0 >= longs(f)) {
        expect(r.mot).toBeNull();
        nuls++;
      } else expect(p.motsVisibles(f)).toContain(r.mot);
      if (k1 === longs(f)) expect(p.motsVisibles(f)).toEqual(mots(f));
      expect(p.motsVisibles(f).join(' ')).not.toContain(p.oeuvre(f).titre);
      (precisions[f] ??= []).push(r.piste.precision);
    }
    // 12 indices pour deux fantômes de 6 et 5 mots longs : au moins un cartel est entièrement révélé.
    expect(nuls).toBeGreaterThan(0);
    for (const suite of Object.values(precisions)) expect(suite).toEqual(suite.map((_, i) => Math.min(i + 1, 3)));
  });

  it('la piste mène à l’œuvre qui manque : « gardez » l’œuvre utile, éteinte tant qu’elle n’est pas découverte', () => {
    const p = partieAvecHall(PETIT, 9);
    p.lier('a', 'b');
    const s1 = p.plan().salles[1]!;
    expect(s1.socles.map((so) => so.oeuvre).sort()).toEqual(['d', 'e', 'f1', 'f2']);
    // c sert à f2 (c + d) : gardez c, il manque d, éteinte dans s1.
    const r1 = p.lier('c', 'f0');
    expect(r1).toMatchObject({ genre: 'indice', fantome: 'f2', piste: { oeuvre: 'd', salle: 's1', eteinte: true, garder: 'c', precision: 1 } });
    if (r1.genre === 'indice') expect(['eau', 'air']).toContain(r1.piste.etiquette.id);
    p.decouvrir('d');
    expect(p.lier('c', 'a')).toMatchObject({ genre: 'indice', fantome: 'f2', piste: { oeuvre: 'd', eteinte: false, garder: 'c', precision: 2 } });
    expect(p.lier('c', 'b')).toMatchObject({ genre: 'indice', fantome: 'f2', piste: { precision: 3 } });
    expect(p.etat().indices).toEqual({ f2: 3 });
  });

  it('sans œuvre utile dans le lien, la piste tire un ingrédient d’une recette faisable, le même pour la même paire et la même graine', () => {
    const [r1, r2] = [apresLeHall(), apresLeHall()].map((p) => p.lier('a', 'f0'));
    if (r1?.genre !== 'indice' || r2?.genre !== 'indice') throw new Error('indice attendu');
    expect(r1.piste.garder).toBeNull();
    expect(r2).toEqual(r1);
    expect(PETIT.recettes.some((r) => r.donne === r1.fantome && [r.a, r.b].includes(r1.piste.oeuvre))).toBe(true);
  });

  it('une paire déjà essayée est refusée, dans les deux ordres, sans indice ni mot ni compteur', () => {
    const p = apresLeHall();
    expect(p.dejaEssaye('a', 'f0')).toBe(false);
    expect(p.lier('a', 'f0').genre).toBe('indice');
    expect(p.dejaEssaye('a', 'f0') && p.dejaEssaye('f0', 'a')).toBe(true);
    const avant = p.etat();
    expect(avant.essais).toEqual([['a', 'f0']]);
    expect(p.lier('a', 'f0')).toEqual({ genre: 'refuse', raison: 'deja-essaye' });
    expect(p.lier('f0', 'a')).toEqual({ genre: 'refuse', raison: 'deja-essaye' });
    expect(p.etat()).toEqual(avant);
    // Un lien qui correspond à une recette n'est jamais « déjà essayé ».
    expect(p.dejaEssaye('d', 'e')).toBe(false);
    expect(p.lier('e', 'd').genre).toBe('retrouve');
    expect(p.lier('d', 'e').genre).toBe('deja-retrouve');
  });

  it('l’ordre de révélation dépend du fantôme et de la graine', () => {
    const ordre = (g: number) => {
      const p = partieAvecHall(PETIT, g);
      return [p.lier('a', 'c'), p.lier('b', 'c')].map((r) => (r.genre === 'indice' ? r.mot : null));
    };
    expect(ordre(9)).toEqual(ordre(9));
    const differents = new Set(Array.from({ length: 10 }, (_, g) => ordre(g).join()));
    expect(differents.size).toBeGreaterThan(1);
  });

  it('un souvenir retrouvé ou une réussite se lit en entier', () => {
    const p = partieAvecHall(PETIT, 9);
    expect(p.motsVisibles('a')).toEqual(motsDuCartel(p.oeuvre('a').cartel));
    p.lier('a', 'b');
    expect(p.motsVisibles('f0')).toEqual(motsDuCartel(p.oeuvre('f0').cartel));
  });

  it('un souvenir retrouvé ouvre sa salle à partir de la salle de son fantôme', () => {
    const p = apresLeHall();
    expect(p.lier('e', 'd')).toMatchObject({ genre: 'retrouve', nouvelleSalle: { id: 's2' } });
    expect(p.etat().retrouves.map((r) => r.depuis)).toEqual(['hall', 's1']);
  });

  it('lienPossible : une recette d’un fantôme présent, d’abord avec deux œuvres du carnet', () => {
    const p = partieAvecHall(PETIT, 9);
    expect(p.lienPossible(null)).toEqual(['a', 'b']);
    p.lier('a', 'b');
    // f1 (d + e) n'a aucune œuvre au carnet, f2 (c + d) en a une : f2.
    expect(p.lienPossible(null)).toEqual(['c', 'd']);
    p.decouvrir('d');
    p.decouvrir('e');
    // Les deux recettes ont leurs deux œuvres au carnet : tirage, le même à chaque appel.
    const choix = p.lienPossible(null);
    expect([['c', 'd'], ['d', 'e']]).toContainEqual(choix);
    expect(p.lienPossible(null)).toEqual(choix);
    expect(apresLeHall().lienPossible(null)).toEqual(choix);
  });

  it('lienPossible avec une œuvre : elle vient en premier, null si elle n’est dans aucune recette utilisable', () => {
    const p = partieAvecHall(PETIT, 9);
    expect(p.lienPossible('b')).toEqual(['b', 'a']);
    expect(p.lienPossible('c')).toBeNull();
    // f0 n'est encore qu'un fantôme, d n'est pas posée.
    expect(p.lienPossible('f0')).toBeNull();
    expect(p.lienPossible('d')).toBeNull();
    expect(p.lienPossible('inconnue')).toBeNull();
    p.lier('a', 'b');
    expect(p.lienPossible('d')).toEqual(['d', 'c']);
    expect(p.lienPossible('e')).toEqual(['e', 'd']);
    expect(p.lienPossible('a')).toBeNull();
  });

  it('lienPossible : null quand le musée est complet', () => {
    const p = partieAvecHall(PETIT, 9);
    p.lier('a', 'b');
    for (const so of p.plan().salles[1]!.socles) p.decouvrir(so.oeuvre);
    p.lier('d', 'e');
    p.lier('c', 'd');
    expect(p.lienPossible(null)).toBeNull();
  });

  it('musée complet : plus aucun fantôme ni souvenir à placer', () => {
    const p = partieAvecHall(PETIT, 9);
    p.lier('a', 'b');
    for (const so of p.plan().salles[1]!.socles) p.decouvrir(so.oeuvre);
    expect(p.lier('d', 'e').genre).toBe('retrouve');
    expect(p.lier('c', 'd').genre).toBe('retrouve');
    expect(p.lier('a', 'c')).toEqual({ genre: 'refuse', raison: 'musee-complet' });
  });
});

describe('déterminisme et reprise', () => {
  it('même graine et même historique donnent le même plan ; reprendrePartie reproduit la partie jouée', () => {
    for (let g = 0; g < 30; g++) {
      const d = jeuSynthetique(g);
      const { partie } = simulerPartie(d, g, { retrouves: 5 + (g % 30) });
      const etat = partie.etat();
      const reprise = reprendrePartie(d, JSON.parse(JSON.stringify(etat)) as EtatPartie);
      expect(reprise.plan()).toEqual(partie.plan());
      expect(reprise.plan().salles.map((s) => s.nom)).toEqual(['Hall d’entrée', ...etat.retrouves.map((_, i) => `Salle ${i + 1}`)]);
      expect(reprise.etat()).toEqual(etat);
      for (const o of d.oeuvres) {
        expect(reprise.etatVisuel(o.id)).toBe(partie.etatVisuel(o.id));
        if (o.nature === 'souvenir') expect(reprise.motsVisibles(o.id)).toEqual(partie.motsVisibles(o.id));
      }
      expect(reprise.plaque()).toBe(partie.plaque());
      expect(simulerPartie(d, g, { retrouves: 5 + (g % 30) }).partie.plan()).toEqual(partie.plan());
    }
  });

  it('le plan ne dépend que de la graine et des souvenirs retrouvés, pas des indices ni des découvertes', () => {
    const d = jeuSynthetique(3);
    const { partie } = simulerPartie(d, 8, { retrouves: 12 });
    const nu = reprendrePartie(d, { ...partie.etat(), carnet: [], revelations: {} });
    expect(nu.plan()).toEqual(partie.plan());
  });

  it('une sauvegarde sans `indices` (ancienne) vaut {} ; les indices sont repris ; l’invitation ne les transporte pas', () => {
    const d = jeuSynthetique(3);
    const { partie } = simulerPartie(d, 8, { retrouves: 7 });
    const etat = partie.etat();
    expect(Object.keys(etat.indices).length).toBeGreaterThan(0);
    const { indices: _ignores, ...ancienne } = etat;
    const reprise = reprendrePartie(d, ancienne as EtatPartie);
    expect(reprise.etat()).toEqual({ ...etat, indices: {} });
    expect(reprise.plan()).toEqual(partie.plan());
    expect(reprendrePartie(d, etat).etat().indices).toEqual(etat.indices);
    expect(reprendrePartie(d, { ...etat, indices: { 'souvenir-1': -2, inconnu: 3, 'reussite-1': 2 } }).etat().indices).toEqual({});
    expect(lireInvitation(d, partie.inaugurer('Indices'))?.indices).toEqual({});
  });

  it('une sauvegarde sans hall (ancienne) reprend le hall du jeu de données ; un hall invalide lève une erreur', () => {
    const d = jeuSynthetique(3);
    const { partie } = simulerPartie(d, 8, { retrouves: 6 });
    const etat = partie.etat();
    expect(etat.hall).not.toEqual(d.hall);
    const { hall: _hall, ...ancienne } = etat;
    const reprise = reprendrePartie(d, ancienne as EtatPartie);
    expect(reprise.hall()).toEqual(d.hall);
    expect(reprise.plan()).toEqual(reprendrePartie(d, { ...etat, hall: d.hall }).plan());
    expect(reprendrePartie(d, etat).plan()).toEqual(partie.plan());
    const [r0, r1, r2] = etat.hall!.reussites;
    const autreFantome = d.oeuvres.find((o) => o.nature === 'souvenir' && o.id !== etat.hall!.fantome && !d.recettes.some((r) => r.donne === o.id && [r0, r1, r2].includes(r.a) && [r0, r1, r2].includes(r.b)))!.id;
    for (const hall of [
      { reussites: [r0, r0, r2], fantome: etat.hall!.fantome },
      { reussites: [r0, r1, 'inconnue'], fantome: etat.hall!.fantome },
      { reussites: [r0, r1, r2], fantome: autreFantome },
      { reussites: [r0, r1], fantome: etat.hall!.fantome },
      { reussites: [r0, r1, r2], fantome: r0 },
      null,
    ]) {
      expect(() => reprendrePartie(d, { ...etat, hall: hall as unknown as Hall }), JSON.stringify(hall)).toThrow();
    }
  });

  it('une sauvegarde sans paires ni essais (ancienne) reste valide ; les essais repris refusent les mêmes liens', () => {
    const d = jeuSynthetique(3);
    const { partie } = simulerPartie(d, 8, { retrouves: 7 });
    const etat = partie.etat();
    expect(etat.essais!.length).toBeGreaterThan(0);
    const { essais: _essais, ...sansEssais } = etat;
    const ancienne = { ...sansEssais, retrouves: etat.retrouves.map(({ souvenir, depuis }) => ({ souvenir, depuis })) } as EtatPartie;
    const reprise = reprendrePartie(d, ancienne);
    expect(reprise.etat()).toEqual({ ...ancienne, essais: [] });
    expect(reprise.plan()).toEqual(partie.plan());
    const complete = reprendrePartie(d, etat);
    expect(complete.etat()).toEqual(etat);
    const [a, b] = etat.essais![0]!;
    expect(complete.dejaEssaye(b, a)).toBe(true);
    expect(complete.lier(b, a)).toEqual({ genre: 'refuse', raison: 'deja-essaye' });
    // Les essais illisibles, inconnus, en double ou qui sont des recettes sont ignorés.
    const recette = d.recettes[0]!;
    const abimee = reprendrePartie(d, { ...etat, essais: [[a, b], [b, a], [a, a], [a, 'inconnue'], [recette.a, recette.b], 'x' as unknown as [Id, Id]] });
    expect(abimee.etat().essais).toEqual([[a, b]]);
  });

  it('une reprise ignore ce que le jeu de données ne connaît plus', () => {
    const d = jeuSynthetique(3);
    const { partie } = simulerPartie(d, 8, { retrouves: 6 });
    const etat = partie.etat();
    const abime: EtatPartie = {
      ...etat,
      retrouves: [...etat.retrouves, { souvenir: 'disparu', depuis: 's1' }, { souvenir: 'reussite-4', depuis: 'hall' }],
      carnet: [...etat.carnet, 'disparu'],
      revelations: { ...etat.revelations, disparu: 3 },
    };
    const reprise = reprendrePartie(d, abime);
    expect(reprise.plan()).toEqual(partie.plan());
    expect(reprise.etat()).toEqual(etat);
  });
});

describe('inauguration, plaque et invitation', () => {
  const d = jeuSynthetique(2);
  const jouee = () => simulerPartie(d, 31, { retrouves: 7 }).partie;

  it('n’est possible qu’à partir de 5 souvenirs retrouvés', () => {
    const p = simulerPartie(d, 31, { retrouves: SOUVENIRS_POUR_INAUGURER - 1 }).partie;
    expect(p.peutInaugurer()).toBe(false);
    expect(() => p.inaugurer('Trop tôt')).toThrow();
    expect(jouee().peutInaugurer()).toBe(true);
  });

  it('aller-retour : la visite reconstruit le même musée, toutes les réussites placées et les souvenirs retrouvés dans le carnet', () => {
    const p = jouee();
    const fragment = p.inaugurer('  Le musée   de Camille ');
    expect(fragment).toMatch(/^invitation=[A-Za-z0-9_-]+$/);
    expect(p.etat().nom).toBe('Le musée de Camille');
    const visite = lireInvitation(d, fragment);
    expect(visite).not.toBeNull();
    if (!visite) return;
    expect(visite).toMatchObject({ version: 1, graine: 31, retrouves: p.etat().retrouves, nom: 'Le musée de Camille', revelations: {} });
    const v = reprendrePartie(d, visite);
    expect(v.plan()).toEqual(p.plan());
    for (const s of v.plan().salles) {
      for (const so of s.socles) {
        const retrouve = p.etat().retrouves.some((r) => r.souvenir === so.oeuvre);
        expect(v.etatVisuel(so.oeuvre)).toBe(so.role === 'reussite' || retrouve ? 'trouvee' : 'fantome');
      }
    }
    expect(new Set(visite.carnet).size).toBe(visite.carnet.length);
    expect(v.plaque()).toBe(p.plaque());
    expect(lireInvitation(d, `#${fragment}`)).toEqual(visite);
  });

  it('l’invitation transporte le hall ; sans hall, celui du jeu de données ; un hall invalide donne null', () => {
    const p = jouee();
    const visite = lireInvitation(d, p.inaugurer('Hall'))!;
    expect(visite.hall).toEqual(p.hall());
    expect(reprendrePartie(d, visite).plan()).toEqual(p.plan());
    const r = p.etat().retrouves.map((x) => [x.souvenir, x.depuis]);
    const json = (o: Record<string, unknown>) => `invitation=${encoderTexte(JSON.stringify({ v: 1, g: 31, r, n: 'x', ...o }))}`;
    expect(lireInvitation(d, json({}))?.hall).toEqual(d.hall);
    const h = [...p.hall().reussites, p.hall().fantome];
    expect(lireInvitation(d, json({ h }))?.hall).toEqual(p.hall());
    for (const mauvais of [[h[0], h[0], h[2], h[3]], [h[0], h[1], h[2]], [h[0], h[1], h[2], 'inconnu'], [h[0], h[1], 'inconnue', h[3]], 'hall', { reussites: h.slice(0, 3), fantome: h[3] }, null]) {
      expect(lireInvitation(d, json({ h: mauvais })), JSON.stringify(mauvais)).toBeNull();
    }
  });

  it('l’invitation garde la paire de chaque lien réussi ; sans paire (ancienne), elle reste valide ; une paire fausse donne null', () => {
    const p = jouee();
    const retrouves = p.etat().retrouves;
    for (const r of retrouves) {
      expect(r.paire, r.souvenir).toBeDefined();
      const recette = d.recettes.find((x) => clePaire(x.a, x.b) === clePaire(...r.paire!));
      expect(recette?.donne).toBe(r.souvenir);
    }
    const visite = lireInvitation(d, p.inaugurer('Paires'))!;
    expect(visite.retrouves).toEqual(retrouves);
    const json = (r: unknown[]) => `invitation=${encoderTexte(JSON.stringify({ v: 1, g: 31, h: [...p.hall().reussites, p.hall().fantome], r, n: 'x' }))}`;
    const sansPaire = lireInvitation(d, json(retrouves.map((x) => [x.souvenir, x.depuis])))!;
    expect(sansPaire.retrouves).toEqual(retrouves.map(({ souvenir, depuis }) => ({ souvenir, depuis })));
    expect(reprendrePartie(d, sansPaire).plan()).toEqual(p.plan());
    const [premier] = retrouves;
    const autre = d.recettes.find((x) => x.donne !== premier!.souvenir)!;
    for (const fausse of [[premier!.souvenir, 'hall', autre.a, autre.b], [premier!.souvenir, 'hall', premier!.paire![0]], [premier!.souvenir, 'hall', 1, 2]]) {
      expect(lireInvitation(d, json([fausse])), JSON.stringify(fausse)).toBeNull();
    }
  });

  it('invitation() : null avant l’inauguration, puis suit la progression', () => {
    const d2 = jeuSynthetique(4);
    const p = simulerPartie(d2, 12, { retrouves: SOUVENIRS_POUR_INAUGURER }).partie;
    expect(p.invitation()).toBeNull();
    const premiere = p.inaugurer('Suivi');
    expect(p.invitation()).toBe(premiere);
    // Le joueur continue : un souvenir de plus.
    const retrouves = new Set(p.etat().retrouves.map((x) => x.souvenir));
    for (const s of p.plan().salles) for (const so of s.socles) p.decouvrir(so.oeuvre);
    const recette = d2.recettes.find((x) => p.etat().carnet.includes(x.a) && p.etat().carnet.includes(x.b) && !retrouves.has(x.donne))!;
    expect(p.lier(recette.a, recette.b).genre).toBe('retrouve');
    const suivante = p.invitation()!;
    expect(suivante).not.toBe(premiere);
    expect(lireInvitation(d2, suivante)?.retrouves).toEqual(p.etat().retrouves);
    p.compterTemps(90);
    expect(lireInvitation(d2, p.invitation()!)?.duree).toBe(Math.round(p.etat().duree));
    expect(reprendrePartie(d2, lireInvitation(d2, p.invitation()!)!).plan()).toEqual(p.plan());
  });

  it('limite le nom à 40 caractères et donne un nom par défaut', () => {
    const p = jouee();
    const long = 'Un nom beaucoup trop long pour tenir sur la plaque du musée';
    const visite = lireInvitation(d, p.inaugurer(long));
    expect(p.etat().nom).toBe(long.slice(0, LONGUEUR_NOM).trim());
    expect(visite?.nom).toBe(p.etat().nom);
    expect([...(lireInvitation(d, p.inaugurer('🏛️'.repeat(50)))?.nom ?? '')].length).toBeLessThanOrEqual(LONGUEUR_NOM);
    expect(p.inaugurer('   ') && p.etat().nom).toBe('Musée sans nom');
    const force = `invitation=${encoderTexte(JSON.stringify({ v: 1, g: 31, r: [], n: 'x'.repeat(200) }))}`;
    expect(lireInvitation(d, force)?.nom).toHaveLength(LONGUEUR_NOM);
  });

  it('renvoie null sur une invitation illisible, d’une autre version ou citant une œuvre inconnue', () => {
    const p = jouee();
    const fragment = p.inaugurer('Mon musée');
    const json = (o: unknown) => `invitation=${encoderTexte(JSON.stringify(o))}`;
    const r = p.etat().retrouves.map((x) => [x.souvenir, x.depuis]);
    expect(lireInvitation(d, json({ v: 1, g: 31, r, n: 'Mon musée' }))).not.toBeNull();
    for (const mauvais of [
      '',
      'autre=1',
      'invitation=',
      'invitation=%%%',
      `${fragment.slice(0, -3)}*`,
      `invitation=${fragment.slice(11, 12)}`,
      `invitation=${encoderTexte('pas du json')}`,
      `invitation=${versBase64url(new Uint8Array([0xff, 0xfe, 0xfd]))}`,
      json(null),
      json([1, 2]),
      json({ v: 2, g: 31, r, n: 'x' }),
      json({ g: 31, r, n: 'x' }),
      json({ v: 1, g: -1, r, n: 'x' }),
      json({ v: 1, g: 1.5, r, n: 'x' }),
      json({ v: 1, g: 2 ** 32, r, n: 'x' }),
      json({ v: 1, g: '31', r, n: 'x' }),
      json({ v: 1, g: 31, r: 'non', n: 'x' }),
      json({ v: 1, g: 31, r, n: 3 }),
      json({ v: 1, g: 31, r: [['souvenir-inconnu', 'hall']], n: 'x' }),
      json({ v: 1, g: 31, r: [['reussite-3', 'hall']], n: 'x' }),
      json({ v: 1, g: 31, r: [[d.hall.fantome, 'hall'], [d.hall.fantome, 's1']], n: 'x' }),
      json({ v: 1, g: 31, r: [[d.hall.fantome, 's1']], n: 'x' }),
      json({ v: 1, g: 31, r: [[d.hall.fantome, 'salle']], n: 'x' }),
      json({ v: 1, g: 31, r: [[d.hall.fantome]], n: 'x' }),
      json({ v: 1, g: 31, r: [[d.hall.fantome, 3]], n: 'x' }),
    ]) {
      expect(lireInvitation(d, mauvais), mauvais).toBeNull();
    }
  });

  it('plaque : nom, nombre de souvenirs et de salles, premier et dernier souvenir, en français soigné et variée', () => {
    const textes = new Set<string>();
    for (let g = 0; g < 40; g++) {
      const p = simulerPartie(d, g, { retrouves: SOUVENIRS_POUR_INAUGURER + (g % 7) }).partie;
      p.inaugurer(`Musée ${g}`);
      const t = p.plaque();
      textes.add(t.replace(/\d+|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze/g, '#').replace(/souvenir numéro #/g, '…'));
      expect(t).toContain(`«\u202fMusée ${g}\u202f»`);
      // Typographie : fine insécable avant ; ? ! et dans les guillemets, insécable avant :, vocabulaire du glossaire.
      expect(t).not.toMatch(/[^\u202f][;?!»]|«[^\u202f]|[^\u00a0]:|oubli|de l’avenir|rebâti|Bonne visite/);
      expect(t).not.toMatch(/'|\bde le\b|\bà le\b|  |\s[.,]/);
      const retrouves = p.etat().retrouves;
      const cite = (id: Id) => `«\u202f${p.oeuvre(id).titre}\u202f»`;
      expect(t).toContain(cite(retrouves[0]!.souvenir));
      expect(t).toContain(cite(retrouves.at(-1)!.souvenir));
      const nombre = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'][retrouves.length]!;
      expect(t.toLowerCase()).toContain(`${nombre} souvenirs`);
    }
    expect(textes.size).toBeGreaterThan(5);
  });

  it('plaque d’un musée sans nom, avec zéro puis un seul souvenir', () => {
    for (let g = 0; g < 10; g++) {
      const p = partieAvecHall(d, g);
      const vide = p.plaque();
      expect(vide).toContain('«\u202fMusée sans nom\u202f»');
      expect(vide).not.toMatch(/undefined|NaN|«\u202f\u202f»|souvenirs? retrouvé fut/);
      p.lier(d.hall.reussites[0], d.hall.reussites[1]);
      const un = p.plaque();
      expect(un).not.toMatch(/undefined|NaN|répartis|(un|deux) souvenirs|le plus récent/);
      expect(un).toContain(`«\u202f${p.oeuvre(d.hall.fantome).titre}\u202f»`);
    }
  });
});

describe('temps de visite', () => {
  const d = jeuSynthetique(2);

  it('compterTemps cumule les secondes et ignore les valeurs négatives ou non finies', () => {
    const p = nouvellePartie(d, 4);
    p.compterTemps(12.5);
    p.compterTemps(30);
    for (const x of [-5, 0, Number.NaN, Infinity, -Infinity]) p.compterTemps(x);
    expect(p.etat().duree).toBe(42.5);
    p.compterTemps(DUREE_MAX * 2);
    expect(p.etat().duree).toBe(DUREE_MAX);
  });

  it('une sauvegarde sans durée (ancienne) ou à la durée invalide vaut 0, sans changer le plan', () => {
    const { partie } = simulerPartie(d, 9, { retrouves: 6 });
    partie.compterTemps(100);
    const etat = partie.etat();
    const { duree: _ignoree, ...ancienne } = etat;
    const reprise = reprendrePartie(d, ancienne as EtatPartie);
    expect(reprise.etat()).toEqual({ ...etat, duree: 0 });
    expect(reprise.plan()).toEqual(partie.plan());
    for (const duree of [-1, Number.NaN, Infinity, DUREE_MAX + 1, '60' as unknown as number]) expect(reprendrePartie(d, { ...etat, duree }).etat().duree).toBe(0);
    expect(reprendrePartie(d, etat).etat().duree).toBe(100);
  });

  it('l’invitation transporte la durée, arrondie à la seconde', () => {
    const { partie } = simulerPartie(d, 9, { retrouves: 6 });
    partie.compterTemps(432.4);
    const visite = lireInvitation(d, partie.inaugurer('Durée'));
    expect(visite?.duree).toBe(432);
    expect(reprendrePartie(d, visite!).plaque()).toBe(partie.plaque());
  });

  it('une durée absente ou invalide dans l’invitation vaut 0, l’invitation reste lisible', () => {
    const { partie } = simulerPartie(d, 9, { retrouves: 6 });
    const r = partie.etat().retrouves.map((x) => [x.souvenir, x.depuis]);
    const lire = (extra: Record<string, unknown>) => lireInvitation(d, `invitation=${encoderTexte(JSON.stringify({ v: 1, g: 9, r, n: 'x', ...extra }))}`);
    expect(lire({})?.duree).toBe(0);
    expect(lire({ d: 75 })?.duree).toBe(75);
    expect(lire({ d: 75.9 })?.duree).toBe(75);
    for (const mauvaise of [-3, 1e300, DUREE_MAX + 1, '75', null, [], {}]) {
      const visite = lire({ d: mauvaise });
      expect(visite, String(mauvaise)).not.toBeNull();
      expect(visite?.duree).toBe(0);
    }
    // JSON ne sait pas écrire NaN ni Infinity : un texte forgé « d: Infinity » n'est pas du JSON.
    expect(lireInvitation(d, `invitation=${encoderTexte(`{"v":1,"g":9,"r":[],"n":"x","d":Infinity}`)}`)).toBeNull();
  });

  it('la plaque mentionne le temps de visite dans une phrase', () => {
    expect(formaterDuree(0)).toBe('0\u00a0s');
    expect(formaterDuree(42)).toBe('42\u00a0s');
    expect(formaterDuree(432.4)).toBe('7\u00a0min\u00a012\u00a0s');
    expect(formaterDuree(420)).toBe('7\u00a0min');
    expect(formaterDuree(3600)).toBe('1\u00a0h');
    expect(formaterDuree(3600 + 5 * 60 + 12)).toBe('1\u00a0h\u00a05\u00a0min');
    for (let g = 0; g < 20; g++) {
      const { partie } = simulerPartie(d, g, { retrouves: g % 2 ? 1 : 6 });
      expect(partie.plaque()).not.toMatch(/de visite/);
      partie.compterTemps(432);
      expect(partie.plaque()).toMatch(/ 7\u00a0min\u00a012\u00a0s de visite/);
    }
    const vide = nouvellePartie(d, 1);
    vide.compterTemps(30);
    expect(vide.plaque()).not.toMatch(/de visite/);
  });
});

describe('base64url', () => {
  it('suit les vecteurs de la RFC 4648, alphabet url et sans remplissage', () => {
    const texte = (t: string) => versBase64url(new TextEncoder().encode(t));
    expect(['', 'f', 'fo', 'foo', 'foob', 'fooba', 'foobar'].map(texte)).toEqual(['', 'Zg', 'Zm8', 'Zm9v', 'Zm9vYg', 'Zm9vYmE', 'Zm9vYmFy']);
    expect(versBase64url(new Uint8Array([0xfb, 0xff, 0xbf]))).toBe('-_-_');
    expect(versBase64url(new Uint8Array([0xfb, 0xff]))).toBe('-_8');
  });

  it('aller-retour sur des octets quelconques', () => {
    for (let n = 0; n < 40; n++) {
      const octets = Uint8Array.from({ length: n }, (_, i) => (i * 97 + n * 31) & 0xff);
      expect(depuisBase64url(versBase64url(octets))).toEqual(octets);
    }
    expect(depuisBase64url('Zm9v+')).toBeNull();
    expect(depuisBase64url('Zm9vY')).toBeNull();
  });

  it('le cœur et le plan n’utilisent ni Buffer ni btoa, ni three ni le DOM, ni Math.random', () => {
    const sources = import.meta.glob<string>(['../core/*.ts', '../plan/*.ts', '!**/*.test.ts'], { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    for (const [fichier, source] of Object.entries(sources)) {
      expect(source, fichier).not.toMatch(/\bBuffer\b|\bbtoa\b|\batob\b|from 'three'|\bdocument\b|\bwindow\b|Math\.random/);
    }
  });
});
