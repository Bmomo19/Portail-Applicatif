# Plan : Simulateur d'intérêt — V1

Spec source : `SPEC-simulateur.md`

## Vue d'ensemble

Une page `/simulateur`, entièrement côté navigateur, qui calcule les intérêts d'une épargne immobilière. Le calcul est écrit et testé en premier, l'interface s'appuie dessus ensuite. L'entrée sur la page d'accueil arrive en dernier, pour ne jamais exposer un écran inachevé.

## Décisions techniques

- **Calcul en fonctions pures** dans `src/utils/simulateur.ts`, sans React : testable seul, et réutilisable côté serveur quand les produits passeront en base.
- **Arithmétique presque entière** : on additionne les soldes mensuels, puis on multiplie par le taux en centièmes de pour cent et on divise par 120 000 en une seule fois. Cela évite les erreurs de virgule sur les arrondis (cas B composé : 47 062,5 donne 47 063).
- **Le formulaire garde du texte, la validation produit des nombres** : `validerFormulaire` renvoie soit les paramètres typés, soit les erreurs par champ. Le calcul ne reçoit que des données valides.
- **Une seule page, étapes affichées au fur et à mesure** : le choix de l'opération fait apparaître les types, puis les paramètres. Pas d'assistant multi-écrans.
- **Produits déclarés dans une liste**, avec leur opération (épargne ou crédit). Pas d'autre abstraction pour le crédit en V1 : son calcul sera différent.
- **Tests avec `node:test`**, sans dépendance. Les fichiers testés n'importent que des types via `@/`, car Node ne résout pas cet alias à l'exécution.

## Ordre

```
T1 calcul ──→ T2 validation ──→ T3 formulaire ──→ T4 résultat ──→ T5 accueil et vérification finale
```

Tout est séquentiel. Le détail et les cases à cocher sont dans `tasks/todo.md`.

## Risques

| Risque | Impact | Parade |
|---|---|---|
| Règle de calcul différente de celle pratiquée par le métier | Élevé | Faire confirmer les exemples A à D par le métier avant la mise en service |
| Résultat pris pour une offre | Moyen | Mention « simulation indicative » toujours visible avec le résultat |
| `allowImportingTsExtensions` modifie `tsconfig.json` | Faible | Option sans effet sur le code existant ; types vérifiés dès T1 |
| `--experimental-strip-types` est expérimental dans Node 22 | Faible | Utilisé pour les tests seulement, jamais en production |
