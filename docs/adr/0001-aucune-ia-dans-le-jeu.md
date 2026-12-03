# Aucune IA dans le jeu livré

Les liens qui font retrouver des souvenirs reposent sur un jeu de données écrit à l'avance : œuvres, recettes, étiquettes et cartels. Un LLM peut aider à rédiger ce jeu de données pendant le développement, relu par l'équipe, mais le jeu livré n'appelle aucune IA. On a écarté un LLM appelé à chaque lien (prototype « Mémoire 2046 ») : il exigeait un serveur pour cacher la clé et un budget, et faisait dépendre la démo devant le jury de la latence et des quotas d'un fournisseur.

## Consequences

Un lien sans recette ne crée rien de nouveau : il rapporte un indice calculé à partir des étiquettes des deux œuvres.
