import { describe, expect, it } from 'vitest';
import type { JeuDeDonnees } from '../contracts';
import { DONNEES } from './index';
import { valider } from './validation';

describe('jeu de données', () => {
  it('respecte toutes les règles', () => {
    const { erreurs, avertissements } = valider(DONNEES);
    if (avertissements.length) console.warn(avertissements.join('\n'));
    expect(erreurs).toEqual([]);
  });
});

const RECIT = 'Je me souviens d’un souvenir de test : assez long pour respecter la règle de longueur du récit, sans plus.';

describe('valider', () => {
  const copie = (): JeuDeDonnees => structuredClone(DONNEES);

  it('refuse une recette vers une œuvre inconnue', () => {
    const d = copie();
    d.recettes.push({ a: 'smartphone', b: 'accord-de-paris', donne: 'inconnu' });
    expect(valider(d).erreurs.join('\n')).toMatch(/œuvre inconnue/);
  });

  it('refuse un souvenir impossible à retrouver', () => {
    const d = copie();
    d.oeuvres.push({ id: 'orphelin', nature: 'souvenir', titre: 'Orphelin', annee: 2040, cartel: 'Un souvenir sans aucune recette pour le retrouver.', etiquettes: ['climat', 'eau'], emoji: '🫥', recit: RECIT });
    expect(valider(d).erreurs.join('\n')).toMatch(/aucune recette/);
  });

  it('refuse un souvenir qui précède ses ingrédients', () => {
    const d = copie();
    d.oeuvres.push({ id: 'trop-tot', nature: 'souvenir', titre: 'Trop tôt', annee: 2027, cartel: 'Un souvenir daté avant le souvenir qui le fait naître.', etiquettes: ['eau', 'climat'], emoji: '⏳', recit: RECIT });
    d.recettes.push({ a: 'eau-douce-pour-tous', b: 'accord-de-paris', donne: 'trop-tot' });
    expect(valider(d).erreurs.join('\n')).toMatch(/précède/);
  });

  it('refuse une apostrophe droite', () => {
    const d = copie();
    const premiere = d.oeuvres[0];
    if (!premiere) throw new Error('jeu de données vide');
    premiere.cartel = "Un cartel avec l'apostrophe droite, à corriger.";
    expect(valider(d).erreurs.join('\n')).toMatch(/apostrophe/);
  });
});
