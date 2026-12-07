# Savoir+ — un sujet par jour

Appli web installable (PWA) pour apprendre ~20 minutes par jour : un sujet en cartes illustrées à faire défiler, un quiz, puis des révisions espacées.

En ligne : https://edouard-unilasalle.github.io/savoir-plus/

## Comment ça marche

- **Défilement vertical** : révisions du jour → sujet du jour → bilan → sujets déjà lus.
- **Défilement horizontal** : les cartes d'un sujet (on peut aussi toucher le bord droit/gauche de la carte).
- **Un nouveau sujet par jour** : le suivant se débloque le lendemain du jour où le précédent a été validé. Pas d'accumulation si on saute un jour. Le menu ☰ permet d'en lire un de plus.
- **Un sujet** (≈ 15 min) : une question pour deviner avant de lire, des cartes de texte, chiffres, photos, frises, schémas, graphiques, un cas concret, une idée reçue, le vocabulaire, un résumé à écrire soi-même, puis 6 questions.
- **Banque de 15 questions par sujet**, en 5 formats (choix multiple, vrai/faux, remettre dans l'ordre, estimation au curseur, question ouverte auto-évaluée) et 3 niveaux (l'essentiel, le mécanisme, appliquer/relier).
- **Révisions** : chaque sujet revient après 1, 3, 7, 21, 60 puis 120 jours si la révision est réussie (au moins 2 bonnes réponses sur 3), plus tôt sinon. À chaque passage, l'appli tire des questions **pas encore vues**, de plus en plus difficiles. Au plus 4 sujets (12 questions) par jour.
- **Avis** en fin de sujet (difficulté, intérêt) et **sauvegarde** exportable/importable depuis le menu ☰. La progression est enregistrée sur le téléphone uniquement.

## Tester sur l'ordinateur

```bash
node tools/serve.js
```

Puis ouvrir http://localhost:8080 (en vue mobile dans les outils de développement du navigateur).

## Installer sur Android

Ouvrir l'adresse en ligne dans **Chrome** → menu ⋮ → **Installer l'application**.

## Ajouter du contenu

1. Écrire de nouveaux fichiers `content/days/day-29.json`, `day-30.json`… en suivant [CONTENT_GUIDE.md](CONTENT_GUIDE.md) (images dans `content/img/`).
2. `node tools/build-index.js` : régénère l'index et vérifie le format.
3. `node tools/check-urls.js 29 30` : vérifie que les liens des sources répondent.
4. Commit + push : GitHub Pages republie, l'appli récupère les nouveaux sujets à la prochaine ouverture.

Quand il reste 5 sujets ou moins, l'appli affiche un rappel pour demander à Claude d'en générer d'autres.
