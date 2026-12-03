/**
 * Registre des sculptures : `oeuvres/<id>.ts` exporte par défaut la fabrique de l'œuvre `<id>` ;
 * une œuvre sans fichier reçoit la sculpture générique.
 */
import type { ContexteSculpture, FabriqueSculpture, FabriquerSculpture, Id, Oeuvre } from '../contracts';
import { aleatoire, deriver } from '../aleatoire';
import generique from './generique';

const modules = import.meta.glob<{ default: FabriqueSculpture }>('./oeuvres/*.ts', { eager: true });

/** Fabriques faites à la main, par id d'œuvre. */
export const FABRIQUES: Readonly<Record<Id, FabriqueSculpture>> = Object.fromEntries(
  Object.entries(modules).map(([chemin, module]) => [chemin.replace(/^.*\/|\.ts$/g, ''), module.default]),
);

export { generique as fabriqueGenerique };

/** Contexte d'une œuvre : son aléatoire ne dépend que de son id. */
export function contexteSculpture(oeuvre: Oeuvre, leger: boolean): ContexteSculpture {
  return { oeuvre, leger, aleatoire: aleatoire(deriver(0x5c01, 'sculpture', oeuvre.id)) };
}

export const fabriquerSculpture: FabriquerSculpture = (oeuvre, leger) =>
  (FABRIQUES[oeuvre.id] ?? generique)(contexteSculpture(oeuvre, leger));
