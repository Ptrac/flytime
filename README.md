# FlyTime

Calculateur **hors ligne** de temps de vol et de temps bloc, pensé pour une saisie
ultra-rapide sur iPhone (PWA installable, zéro dépendance).

- **Flight time** = Landing − Take off · **Block time** = Off − Start
- Saisie `HHMM` au keypad : 16 taps pour les 4 heures, passage automatique de champ
- Résultats en `h:mm` et en dixièmes d'heure (convention carnet de vol)
- Gère le passage minuit ; fonctionne en mode avion une fois installée

## Installation sur iPhone

1. Ouvrir <https://ptrac.github.io/flytime/> dans Safari
2. Partager → « Sur l'écran d'accueil »
3. **Ouvrir l'app une première fois en restant en ligne** — l'app installée a son
   propre cache, séparé de Safari ; le message « Disponible hors ligne ✓ »
   confirme que c'est prêt
4. Elle fonctionne ensuite entièrement hors ligne, mode avion compris

## Développement

Aucune dépendance. Node ≥ 18 pour les tests.

```bash
node --test                       # tests du module de calcul
node tools/gen-icons.mjs          # régénère les icônes PNG
python3 -m http.server -d . 8000  # essai local
```

Déploiement : GitHub Pages sert la branche `main` (racine). Un merge dans `main`
met l'app en ligne ; incrémenter `CACHE` dans `sw.js` à chaque release pour
invalider le cache hors ligne des clients.

Voir [docs/plan.md](docs/plan.md) pour le plan produit.
