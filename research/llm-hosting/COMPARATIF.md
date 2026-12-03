# Comparatif LLM + hébergement : jeu web 3D, Nuit de l'Info 2026

Recherche faite le 2026-12-03 sur les pages officielles (liens en bas). Tout ce qui est marqué **[non vérifié]** n'a pas pu être confirmé sur une page officielle.

Hypothèse de volume : 3 000 appels « combinaison » (800 tokens en entrée, 150 en sortie) + 300 appels « texte final » (800 en entrée, 400 en sortie, entrée supposée identique). Total : **2,64 M tokens en entrée, 0,57 M en sortie**.

## 1. Fournisseurs LLM

| Fournisseur / modèle | Prix $/M tokens (entrée / sortie) | Offre gratuite et limites | JSON structuré | Conditions |
|---|---|---|---|---|
| **Anthropic Claude Haiku 5.5** (`claude-haiku-5-5`) | 0,10 / 0,50 (prompt ≤ 100K ; 0,50 / 2,50 au-delà) | **Aucune** : « no free tier, no free credits ». Achat de crédits, minimum 5 $ | `output_config.format` (structured outputs). Le skill `claude-api` indique que forcer `tool_choice` est refusé sur les modèles récents, donc passer par `output_config.format` | Carte bancaire requise. Pas d'entraînement sur l'API **[non vérifié sur cette recherche]** |
| Anthropic Claude Sonnet 5.5 | 2 / 10 | Idem | Idem | Idem |
| **Mistral Small 4** (`mistral-small-latest`) | 0,15 / 0,60 | **Pas d'API en gratuit** : les requêtes avec une clé du plan Free renvoient HTTP 402 tant qu'on n'a pas activé le pay-as-you-go avec des crédits prépayés | « Structured Outputs » listé dans les fonctions du modèle, détail non lisible | Carte requise de fait. En mode Free (interface Studio), les données peuvent servir à l'entraînement ; opt-out possible en pay-as-you-go. Français : éditeur français, mais qualité **[non vérifiée]** |
| **Google Gemini 2.5 Flash-Lite** | 0,10 / 0,40 | **Oui, gratuit.** Quotas RPM/RPD de Flash-Lite **[non vérifiés]** : la page ne les affiche pas, elle renvoie vers aistudio.google.com/rate-limit. Les limites sont par projet, RPD remis à zéro à minuit heure du Pacifique | JSON schema supporté par l'API Gemini **[non vérifié sur cette page]** | Gratuit : contenu **utilisé pour améliorer les produits Google** ; payant : non. Carte non exigée pour le gratuit (la page ne le dit pas explicitement) |
| Gemini 3.1 Flash-Lite | 0,25 / 1,50 | Oui (idem) | idem | idem |
| Gemini 3.5 Flash-Lite | 0,30 / 2,50 | Oui (idem) | idem | idem |
| Gemini 3.8 Flash | 0,75 / 3,75 jusqu'au 31/12/2026, puis 1,50 / 7,50 | Oui (idem) | idem | idem |
| **Groq `openai/gpt-oss-20b`** | 0,17 / 0,36 (1 000 tokens/s annoncés) | Limites de base listées (page « Developer plan », la page ne donne pas le détail du plan gratuit) : **30 req/min, 1 000 req/jour, 8 000 tokens/min, 200 000 tokens/jour** | `json_schema` avec `strict: true` pris en charge (gpt-oss-20b/120b, qwen3.8-27b) | Carte pour le plan gratuit **[non vérifié]**. Français de gpt-oss **[non vérifié]**. Llama 3.1 8B / 3.3 70B : prix « Contact Sales » |
| Groq `openai/gpt-oss-120b` | 0,33 / 0,71 (500 tokens/s) | Mêmes limites | `json_schema` strict | idem |
| **OpenRouter modèles `:free`** (ex. `google/gemma-4-31b-it:free`) | 0 | **20 req/min ; 50 req/jour** si moins de 10 crédits achetés, **1 000 req/jour** si au moins 10 crédits achetés. Solde négatif : erreur 402 même sur les modèles gratuits | **[non vérifié]** (dépend du modèle et du fournisseur sous-jacent) | Journalisation / entraînement des prompts **[non vérifié]** sauf mention pour un modèle (Liquid). Prix des modèles payants non relevés |

Mistral : la page de prix officielle ne liste pas Small, le prix 0,15 / 0,60 vient de la fiche du modèle `mistral-small-4-0-26-03` (docs.mistral.ai).

## 2. Hébergement du site statique + proxy

| Hébergeur | Limites gratuites pertinentes | Verdict |
|---|---|---|
| **Vercel Hobby** | 1 000 000 invocations de fonctions / mois ; durée max d'une fonction 300 s ; 100 GB de transfert / mois ; 64 KB de variables d'environnement par déploiement (1 000 max) ; 100 déploiements / jour. Le site statique et `/api/*` vivent dans le même projet | Le plus simple. La mention « usage non commercial » de Hobby n'a pas été retrouvée dans les pages lues **[non vérifié]** (un hackathon reste non commercial) |
| **Cloudflare Workers (plan Free)** | 100 000 requêtes / jour ; **10 ms de CPU par requête** (l'attente réseau d'un `fetch` vers le LLM ne compte pas) ; pas de limite de durée tant que le client reste connecté ; 50 sous-requêtes ; 64 variables / secrets de 5 KB | Très bon plan B. Hébergement des fichiers statiques côté Cloudflare (Pages / assets) et ses limites gratuites **[non vérifiés]** |
| **Netlify** | Timeout synchrone d'une fonction : 60 s, non configurable. Quota gratuit de fonctions **[non vérifié]** (renvoie à des pages de facturation « legacy » ou crédits) | Utilisable, mais quotas flous |
| **GitHub Pages** | Site statique seulement : pas de fonctions, donc **pas de proxy possible**. Limites : 1 GB, 100 GB / mois de bande passante (soft), pas pour sites commerciaux | À éviter seul. Possible en le combinant avec un Worker Cloudflare pour le proxy |

## 3. Règlement de La Nuit de l'Info 2026

Pages lues : accueil nuitdelinfo.com, /faq/, /archives.

- Dates : **jeudi 3 décembre 2026, 16h39 → vendredi 4 décembre, 8h01**.
- **Hébergement** : « les projets doivent être déposés sur le site pérenne et être accessibles en ligne. Les logiciels ou outils spécifiques utilisés doivent aussi être accessibles à distance. » Donc le jeu et son proxy doivent être joignables en ligne pendant l'évaluation.
- Chaque défi est jugé selon ses propres modalités (type de rendu, documents, logiciels).
- **IA / LLM, open source, licence des assets : aucune règle trouvée** sur ces pages. Le texte du règlement détaillé n'a pas été accessible (la FAQ renvoie vers une section « règles du jeu » dont le contenu n'est pas apparu). **À demander à l'organisation (Discord / email du site) ou à relire sur la page du sujet 2026 et les modalités du défi choisi.** Le pied de page « Toute reproduction interdite » concerne le contenu du site, pas les rendus des équipes.

## 4. Coût estimé (2,64 M tokens en entrée, 0,57 M en sortie)

| Modèle | Calcul | Coût |
|---|---|---|
| Claude Haiku 5.5 | 2,64 × 0,10 + 0,57 × 0,50 | **≈ 0,55 $** (≈ 0,75 $ si le français consomme ~30 % de tokens en plus) |
| Claude Sonnet 5.5 | 2,64 × 2 + 0,57 × 10 | ≈ 11 $ |
| Mistral Small 4 | 2,64 × 0,15 + 0,57 × 0,60 | ≈ 0,74 $ |
| Gemini 2.5 Flash-Lite (payant) | 2,64 × 0,10 + 0,57 × 0,40 | ≈ 0,49 $ (0 $ en gratuit, quotas non vérifiés) |
| Gemini 3.1 Flash-Lite (payant) | 2,64 × 0,25 + 0,57 × 1,50 | ≈ 1,52 $ |
| Gemini 3.5 Flash-Lite (payant) | 2,64 × 0,30 + 0,57 × 2,50 | ≈ 2,22 $ |
| Groq gpt-oss-20b | 2,64 × 0,17 + 0,57 × 0,36 | ≈ 0,65 $ |
| Groq gpt-oss-120b | 2,64 × 0,33 + 0,57 × 0,71 | ≈ 1,28 $ |
| OpenRouter `:free` | 3 300 appels | 0 $, mais 50 ou 1 000 requêtes / jour : **insuffisant** |

Tous les modèles sensés coûtent moins de 3 $ : le coût n'est pas le critère, c'est la fiabilité et le quota. Les tokens de réflexion (thinking) comptent comme de la sortie et sont absents de ces estimations.

## 5. Pièges

1. **Anthropic n'a pas de gratuit** : il faut une carte et au moins 5 $ de crédits avant la nuit. Les limites de débit d'un compte neuf (palier de départ) n'ont pas été relevées **[non vérifié]** : tester une rafale de requêtes avant la nuit.
2. **Haiku 5.5 réfléchit par défaut** (adaptive thinking, effort `medium` par défaut selon le skill `claude-api`) : cela ajoute de la latence et des tokens de sortie. Pour du JSON court, envoyer `thinking: {type: "disabled"}` (accepté à effort `high` ou en dessous) ou effort `low`. Les valeurs non par défaut de `temperature` sont refusées (400) sur ce modèle.
3. **Groq gratuit : 8 000 tokens/min et 200 000 tokens/jour** : ≈ 8 appels de ~1 000 tokens par minute, et ≈ 200 appels par jour. Les 3 300 appels prévus ne passent pas en gratuit, et plusieurs jurés en parallèle saturent la minute.
4. **Gemini gratuit : le contenu est utilisé pour améliorer les produits Google**, quotas Flash-Lite non confirmés, et les limites sont par projet (remise à zéro à minuit heure du Pacifique, soit 9h du matin en France : le quota ne se réinitialise donc pas pendant la nuit).
5. **Mistral : la clé gratuite ne marche pas pour l'API** (402) ; il faut des crédits prépayés.
6. **OpenRouter `:free`** : 50 requêtes / jour sans 10 crédits achetés, et un solde négatif bloque même les modèles gratuits.
7. **Cloudflare Workers gratuit** : 10 ms de CPU par requête : garder le proxy minimal (pas de parsing lourd), l'attente du LLM ne compte pas.
8. **Clé côté serveur uniquement** : la limite de 64 KB de variables d'environnement Vercel et les 5 KB par secret Cloudflare ne posent pas de problème pour une clé API. Ajouter un plafond de dépense côté fournisseur et une limite par IP dans le proxy pour qu'un visiteur ne vide le quota.
9. **Règlement IA / licence** non trouvé : à clarifier avec l'organisation, surtout si le jeu utilise des assets tiers.

## 6. Recommandation

**Claude Haiku 5.5 (`claude-haiku-5-5`) via l'API Anthropic, hébergé sur Vercel Hobby (site statique + fonction `/api/llm`).**

Pourquoi : coût d'environ 0,6 à 0,8 $ pour toute la nuit et l'évaluation, JSON contraint via `output_config.format`, qualité de français attendue très bonne (non mesurée ici : à tester avec 10 prompts), quota payant sans plafond journalier dur de type « gratuit », une seule fonction à écrire, clé en variable d'environnement.

À faire avant la nuit : acheter 5 à 10 $ de crédits, fixer une limite de dépense, mesurer la latence réelle (objectif < 2 s : **non vérifié**, aucune mesure disponible dans les pages officielles), désactiver ou réduire la réflexion.

### Plan B si le quota ou la clé saute pendant la nuit

1. **Bascule automatique dans le proxy** vers **Gemini 2.5 Flash-Lite en gratuit** (clé créée à l'avance, par un compte différent). Coût nul, mais quotas à vérifier sur aistudio.google.com/rate-limit avant la nuit, et données utilisées par Google.
2. Deuxième filet : **Mistral Small 4** (`mistral-small-latest`) avec 5 € de crédits prépayés, déjà testé la veille. Troisième : Groq `openai/gpt-oss-20b` payant (30 req/min en gratuit trop juste).
3. **Dernier recours côté jeu** : 15 à 20 inventions et textes finaux pré-générés, servis depuis un fichier statique si l'appel échoue (timeout de 3 s), pour que la démo ne casse jamais devant le jury.
4. Hébergement : si Vercel pose problème, le même proxy se porte en 20 lignes sur un Worker Cloudflare (gratuit, 100 000 requêtes / jour).

## Sources

- Anthropic, tarifs et FAQ gratuit : https://platform.claude.com/docs/en/about-claude/pricing
- Mistral, paliers : https://docs.mistral.ai/deployment/ai-studio/tier ; prix Small 4 : https://docs.mistral.ai/models/mistral-small-4-0-26-03 ; données : https://help.mistral.ai/en/articles/347617-do-you-use-my-user-data-to-train-your-models
- Gemini, prix : https://aistudio.google.com/docs/pricing ; limites : https://aistudio.google.com/docs/rate-limits ; facturation : https://aistudio.google.com/docs/billing
- Groq, limites : https://console.groq.com/docs/rate-limits ; modèles et prix : https://console.groq.com/docs/models ; sorties structurées : https://console.groq.com/docs/structured-outputs
- OpenRouter, limites : https://openrouter.ai/docs/api-reference/limits ; modèles gratuits : https://openrouter.ai/models?max_price=0
- Vercel : https://vercel.com/docs/limits , https://vercel.com/docs/plans/hobby
- Cloudflare : https://developers.cloudflare.com/workers/platform/limits/
- Netlify : https://docs.netlify.com/build/functions/configuration/
- GitHub Pages : https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- Nuit de l'Info : https://www.nuitdelinfo.com , https://www.nuitdelinfo.com/faq/ , https://www.nuitdelinfo.com/archives
