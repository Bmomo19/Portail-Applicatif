# Plan : Catalogue des types d'épargne — Simulateur V2

Spec source : `SPEC-simulateur-catalogue.md` (le plan de la V1 est dans l'historique git, commit `0f73d83`)

## Vue d'ensemble

Les limites aujourd'hui communes deviennent des champs portés par chaque type d'épargne. La validation puis le formulaire les lisent. Les quatre nouveaux types n'apparaissent à l'écran qu'une fois leurs règles appliquées.

## Décisions techniques

- **`validerFormulaire(formulaire, produit)`** : le type choisi fournit toutes les limites. Les constantes communes disparaissent.
- **`tauxProposes(produit)`** calcule la liste des taux, utilisée à la fois par l'écran et par la validation : les deux ne peuvent pas diverger. Le calcul part du nombre de pas, pas d'additions successives, pour éviter les erreurs de virgule.
- **`adapterFormulaire(formulaire, produit)`**, fonction pure et testée, applique les règles de changement de type (taux et mode de versement).
- **Mode de versement vérifié aussi à la validation**, pas seulement masqué à l'écran.
- **`ProduitSimulateur` devient `ProduitEpargne`**. Le champ `operation` disparaît : les prêts auront leur propre structure en V3.
- **`simulerEpargne` n'est pas modifiée.**

## Ordre

```
T1 règles par type ──→ T2 formulaire ──→ T3 nouveaux types et vérification finale
```

## Risques

| Risque | Impact | Parade |
|---|---|---|
| Valeurs provisoires mises en service | Élevé | Commentaire dans le code, rappel à la livraison, accord du métier exigé par la spec |
| Régression sur l'épargne immobilière | Moyen | Les tests de la V1 sont conservés et lancés avec ce type |
| Taux ou mode resté d'un type précédent | Moyen | `adapterFormulaire` testée, et validation qui refuse toute valeur hors du type |
