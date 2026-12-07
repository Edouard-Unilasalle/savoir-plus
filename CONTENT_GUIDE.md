# Guide de rédaction du contenu — Savoir+ (V2)

Ce guide sert à toute personne (ou agent Claude) qui écrit ou enrichit un sujet de l'appli.
Lecteur cible : un adulte français curieux, niveau bac+3/5, qui veut **apprendre pour de vrai** en ~20 minutes par jour sur son téléphone, et qui aime les **visuels** (photos, schémas, frises, graphiques).

## Principes

1. **Exactitude avant tout.** Chaque chiffre, date, nom ou citation est vérifié par une recherche web au moment de la rédaction. Si un fait n'est pas vérifiable, on le retire.
2. **Sources fiables, françaises de préférence** : institutions publiques (INSEE, Banque de France, Agreste, INRAE, FranceAgriMer, Légifrance, vie-publique.fr, Conseil constitutionnel, Cour des comptes, AMF, ministères), BnF/Gallica, Persée, OpenEdition, musées nationaux, CNRS, Inserm, Institut Pasteur, universités. International : Eurostat, OCDE, Banque mondiale, FAO, OMC, Our World in Data, Britannica. Wikipédia peut servir de point de départ, jamais de source unique.
3. **Faits ≠ interprétations.** Sur un sujet débattu, présenter les positions principales sans trancher. Signaler les mythes et citations apocryphes.
4. **Pas d'actualité brûlante** : privilégier ce qui reste vrai dans 5 ans. Dater les chiffres (« en 2023 »).
5. **Concret et mémorable** : un exemple, une anecdote, un ordre de grandeur par carte. Expliquer les mécanismes (le « pourquoi » et le « comment »).
6. **Ton** : clair, vivant, vouvoiement implicite (tournures impersonnelles), pas de jargon non expliqué. Français correct avec accents.
7. **Pas de conseil personnalisé** en finance/santé/droit : rester pédagogique.

## Fichier d'un sujet

`content/days/day-XX.json` (XX = numéro sur 2 chiffres), UTF-8, JSON valide.

```json
{
  "day": 22,
  "domain": "Supply chain",
  "title": "…",
  "subtitle": "…",
  "emoji": "📦",
  "cover": "content/img/day-22-cover.jpg",
  "cards": [ … ],
  "bank": [ … ],
  "sources": [ { "label": "Organisme — titre de la page", "url": "https://…" } ],
  "further": [ { "kind": "livre", "label": "Titre — Auteur (année)", "url": "optionnel" } ]
}
```

`cover` est optionnel : une photo affichée en fond de la carte de couverture (même règles que les cartes `image`). Si `cover` est présent, `coverCredit` est obligatoire (« Auteur — Licence — Wikimedia Commons »).

## Les cartes (≈ 20 min)

### Ordre et nombre pour un **nouveau** sujet : 16 à 19 cartes
1. `pretest` — une question posée **avant** de lire (on devine ; la réponse est donnée tout de suite, sans note).
2. `hook` — l'accroche.
3. 11 à 14 cartes de fond, en progression logique (contexte → mécanisme → conséquences → aujourd'hui), avec :
   - **au moins 4 cartes visuelles** parmi `image`, `chart`, `timeline`, `flow`, dont **au moins 2 `image`** ;
   - au moins 2 `figure` ;
   - exactement 1 `case`, 1 `myth`, 1 `vocab` ; `debate` si le sujet s'y prête ;
   - le reste en `text` / `quote`.
4. `france` — « Et en France ? » (ou titre « Et ailleurs ? » si le sujet est déjà français).
5. `link` — optionnel : lien avec un sujet déjà vu (voir la liste dans `content/index.json`).
6. `recall` — « À vous » : l'utilisateur résume avec ses mots avant de voir la synthèse.
7. `takeaways` — exactement 3 idées clés.

### Types de cartes

| type | champs | règles |
|---|---|---|
| `pretest` | `q`, `choices` (4), `answer` (0–3), `explain` | `explain` ≤ 30 mots, finit par une ouverture du type « … la suite explique pourquoi ». |
| `hook` | `title` (optionnel), `body` | 30–60 mots, fait surprenant ou question. |
| `text` | `title` (≤ 6 mots), `body` | 70–120 mots ; paragraphes séparés par `\n\n` ; 1–2 passages en `**gras**`. |
| `figure` | `value` (très court : « 90 % », « 1956 »), `label` (≤ 12 mots), `body` | `body` 30–70 mots qui explique le chiffre. |
| `quote` | `quote`, `author`, `body` (optionnel ≤ 50 mots) | citation **vérifiée**, auteur exact (œuvre/année si possible). |
| `image` | `src`, `alt`, `caption`, `credit`, `source`, `body` (optionnel ≤ 60 mots) | voir « Images » ci-dessous. `caption` ≤ 25 mots : ce qu'il faut **regarder** dans l'image. |
| `chart` | `kind` (`bar` ou `line`), `title`, `unit`, `data` : `[{ "label": "2019", "value": 12.3 }]`, `note`, `body` (optionnel ≤ 50 mots) | 3 à 10 points, valeurs **sourcées** ; `note` = « Source : … (année) ». Labels courts (≤ 10 caractères). |
| `timeline` | `title`, `items` : `[{ "date": "1863", "label": "…" }]` | 4 à 7 étapes, `label` ≤ 14 mots. |
| `flow` | `title`, `steps` : `[{ "label": "…", "detail": "…" }]` | schéma d'un mécanisme en 3 à 6 étapes ; `label` ≤ 5 mots, `detail` ≤ 18 mots. |
| `case` | `title`, `body` | **cas concret** détaillé (une entreprise, une ville, une personne, un événement) : 90–130 mots. |
| `myth` | `claim`, `verdict` (`Faux`, `Vrai` ou `Nuancé`), `body` | idée reçue courante sur le sujet, démontée ou nuancée en 50–90 mots. |
| `debate` | `title`, `positions` : `[{ "who": "…", "arg": "…" }]` | 2–3 positions, `arg` ≤ 40 mots, sans trancher. |
| `vocab` | `items` : `[{ "term": "…", "def": "…" }]` | 3–5 termes clés, `def` ≤ 22 mots. |
| `france` | `title` (« Et en France ? »), `body` | 70–120 mots. |
| `link` | `day` (numéro d'un sujet existant), `body` | ≤ 50 mots : le lien précis entre les deux sujets. |
| `recall` | `prompt` | ex. « Expliquez en 2-3 phrases pourquoi … ». |
| `takeaways` | `items` (3) | une phrase chacun. |

### Images
- Uniquement des fichiers **Wikimedia Commons** sous licence libre (domaine public, CC0, CC BY, CC BY-SA). Jamais d'image d'une banque d'images ou d'un site de presse.
- Trouver le fichier et sa licence avec l'API (via `curl` dans Bash) :
  `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&titles=File:NOM_DU_FICHIER.jpg`
  (`thumburl` = l'image à 960 px de large ; en cas d'erreur « too many requests », attendre puis réessayer ; `extmetadata.Artist`, `LicenseShortName` = crédit et licence). La recherche se fait avec `list=search&srnamespace=6&srsearch=…`.
- **Télécharger** la miniature 960 px (Commons refuse les autres largeurs) dans `content/img/day-XX-N.jpg` (ou `.png`) avec `curl -L -A "SavoirPlus/1.0 (educational app)" -o …`. Vérifier que le fichier fait plus de 10 Ko et moins de 400 Ko.
- `credit` : « Auteur — Licence — Wikimedia Commons » (texte brut, sans HTML). `source` : URL de la page `https://commons.wikimedia.org/wiki/File:…`.
- L'image doit **apprendre quelque chose** (œuvre étudiée, lieu, objet, carte, schéma historique), pas décorer. Pas de personnes privées identifiables.

## La banque de questions (`bank`)

Chaque sujet a **15 questions**. L'appli en pose 6 le jour même (niveaux 1–2), puis en tire de **nouvelles** à chaque révision (niveau 2 puis 3 au fil du temps). Les questions sont donc vues **hors contexte**, parfois des semaines plus tard : chacune doit se comprendre seule (rappeler le sujet si besoin).

Champs communs : `id` (`"q1"` … `"q15"`), `type`, `level` (1, 2 ou 3), `q`, `explain` (1–2 phrases qui justifient la réponse).

| type | champs propres | règles |
|---|---|---|
| `mcq` | `choices` (4), `answer` (0–3) | voir « Pièges crédibles ». |
| `tf` | `answer` (`true` / `false`) | `q` = une affirmation ; au moins la moitié des `tf` sont **fausses** ; idéalement une idée reçue ou un détail mal retenu. |
| `order` | `items` (3–5, **dans le bon ordre**) | l'appli les mélange ; ex. remettre des dates, des étapes d'un mécanisme dans l'ordre. |
| `estimate` | `answer` (nombre), `min`, `max`, `step`, `unit`, `tolerance` | curseur de `min` à `max` ; la réponse est juste si l'écart ≤ `tolerance`. Choisir `min`/`max` pour que la bonne réponse ne soit **ni au centre ni à un bord**. |
| `open` | `answer` (réponse modèle, 1–3 phrases) | question ouverte ; l'utilisateur répond dans sa tête, révèle la réponse modèle et s'auto-évalue. |

**Répartition des 15** : niveau 1 × 5, niveau 2 × 6, niveau 3 × 4. Au moins 6 `mcq`, 2 `tf`, 1 `order`, 1 `estimate`, 2 `open`.

- **Niveau 1 — l'essentiel** : les faits et idées clés du sujet.
- **Niveau 2 — le mécanisme** : « pourquoi… », « qu'est-ce qui explique… », « que se passe-t-il si… ».
- **Niveau 3 — appliquer / relier** : appliquer à un cas nouveau, comparer, relier à une autre notion ou un autre sujet, repérer une erreur de raisonnement.

### Pièges crédibles (QCM)
- Les 4 choix ont **la même longueur et le même niveau de précision** (± 30 %). La bonne réponse ne doit **jamais** être la plus longue ou la plus nuancée.
- Les mauvaises réponses sont **plausibles** pour quelqu'un qui a lu le sujet en diagonale : dates proches, chiffres du bon ordre de grandeur, confusion entre deux notions voisines, cause et conséquence inversées, idée reçue courante.
- Pas de choix absurdes, pas de « toutes les réponses », pas de négation piège.
- Varier la position de la bonne réponse (l'appli mélange aussi l'ordre à l'affichage).
- Toutes les réponses doivent pouvoir se déduire **des cartes du sujet** (on ne teste pas ce qui n'a pas été appris).

## Sources
- 4 à 8 sources, avec des **URL réelles vérifiées**. Libellé = « Organisme — titre de la page ».
- `further` : 1 à 3 suggestions pour aller plus loin qui existent réellement. `kind` ∈ livre | podcast | vidéo | site.

## Domaines

Agriculture · Supply chain · Économie · Finance · Droit · Art · Villes · Livres · Philosophie · Anecdotes · Culture française · Culture du monde · Sciences · Histoire · Géopolitique · Psychologie · Santé · Technologie · Environnement

## Index et validation

`node tools/build-index.js` régénère `content/index.json` et vérifie le format de chaque sujet (cartes, banque, images présentes sur le disque). Corriger tout problème signalé.
