# Spec delta : Catalogue des types d'épargne — Simulateur V2

Statut : développée le 2026-12-08

Module `simulateur-catalogue` de `SIMULATEUR-MODULES.md`. Tout ce qui n'est pas mentionné ici reste conforme à `SPEC-simulateur.md`.

## Objectif

Proposer cinq types d'épargne au lieu d'un, chacun avec ses taux et ses limites. Les types restent en dur, mais leur structure est celle d'une future table : passer en base ne devra changer ni le calcul ni le formulaire.

## Comportement actuel

Un seul type, l'épargne immobilière. Les taux, la durée et les montants autorisés sont des constantes communes dans `src/utils/simulateur.ts`.

## Nouveau comportement

### Types et limites

**Les valeurs des quatre nouveaux types sont provisoires** : ce sont des propositions à remplacer par celles du métier. L'épargne immobilière garde exactement les règles de la V1.

| Type | Taux annuel (pas de 0,5) | Durée | Dépôt minimum | Mensuel minimum | Modes de versement |
|---|---|---|---|---|---|
| Épargne immobilière | 0,5 à 10 | 1 mois à 30 ans | 1 | 1 | Tous |
| Épargne retraite | 3 à 7 | 5 à 30 ans | 50 000 | 5 000 | Tous |
| Épargne études | 2,5 à 6 | 2 à 18 ans | 25 000 | 5 000 | Tous |
| Épargne projet | 1 à 5 | 3 mois à 5 ans | 10 000 | 5 000 | Tous |
| Dépôt à terme | 2 à 6 | 3 mois à 5 ans | 500 000 | — | En une fois uniquement |

Montants en FCFA. Le maximum reste de 1 milliard par montant pour tous les types.

### Formulaire

- La liste des taux et les modes de versement proposés sont ceux du type choisi.
- Les limites de montant et de durée sont affichées sous chaque champ, avant toute erreur.
- Les messages d'erreur citent les limites du type choisi.
- **Changer de type** masque le résultat et les erreurs, et conserve la saisie. Seules exceptions : un taux absent de la nouvelle liste est à choisir de nouveau, et un mode de versement non autorisé est remplacé par le premier autorisé.
- Crédit reste désactivé.
- **Tableau annuel** : pour chaque année, capital en début d'année + versements + intérêts = capital en fin d'année, qui ouvre l'année suivante ; intérêts cumulés ; ligne Total. Une phrase au-dessus rappelle la règle et la base de calcul des intérêts (simple ou composé).
- **Imprimer / PDF** : un bouton sur le résultat lance l'impression du navigateur (« Enregistrer au format PDF »). Le rapport A4 contient un en-tête FIDRA avec la date de simulation, le résultat et le tableau annuel complet. Le formulaire n'est pas imprimé. Le nom de fichier proposé est « Simulation - <type> - <AAAA-MM-JJ> ».

### Structure d'un type

Des champs simples, un par future colonne :

```ts
interface ProduitEpargne {
  id: string;
  nom: string;
  description: string;
  tauxMin: number;
  tauxMax: number;
  tauxPas: number;
  dureeMinMois: number;
  dureeMaxMois: number;
  versementInitialMin: number;
  versementMensuelMin: number;
  montantMax: number;
  modesVersement: ModeVersement[];
}
```

`validerFormulaire` reçoit le type en paramètre. `simulerEpargne` ne change pas.

## Enregistrement des simulations

- Chaque clic réussi sur « Valider » enregistre la simulation dans `t_simulation_epargne` (migration `db/migrations/2026-12-29-simulations.sql`) : type, mode de versement, montants, taux, durée, mode d'intérêt, totaux, date.
- Anonyme : aucune donnée personnelle. Usage : statistiques internes.
- `POST /api/simulations` revalide la saisie avec les règles de l'écran (`formulaireDepuisParametres` puis `validerFormulaire`) et recalcule les totaux ; 400 si invalide.
- L'envoi n'est pas attendu : en cas d'échec, le résultat reste affiché et rien n'est signalé à l'utilisateur (avertissement en console seulement).
- Pas d'écran de consultation pour l'instant (après l'authentification de `/api/admin/*`).

## Fichiers concernés

`src/types/simulateur.ts`, `src/utils/simulateur.ts` et ses tests, `src/app/simulateur/page.tsx`, `src/app/component/simulateur/`.

## Critères de réussite

- [x] Les cinq types apparaissent et sont utilisables.
- [x] Pour chaque type, la valeur minimale et la valeur maximale sont acceptées, et celles juste en dehors sont refusées (taux, durée, montants).
- [x] Le dépôt à terme ne propose que « En une fois ».
- [x] Dépôt à terme de 1 000 000 FCFA à 4 % sur 24 mois : 80 000 FCFA d'intérêts en simple, 81 600 en composé.
- [x] Changer de type respecte les règles ci-dessus ; aucun taux hors liste ne peut être validé.
- [x] Les exemples A à D de la V1 donnent toujours les mêmes montants pour l'épargne immobilière.
- [x] Le parcours reste utilisable au clavier et à 375 px. Types, lint et tests passent.

## Limites

- **Demander avant** : changer une valeur du tableau une fois la spec validée.
- **Jamais** : mettre en service avec les valeurs provisoires sans accord du métier.

## Hors périmètre

- Crédit : module `simulateur-credit`.
- Base de données et administration : module `simulateur-bdd`.
- Taux qui varie selon la durée ou le montant : pas demandé.

## Décisions validées

- Écran refait après relecture (maquette A) : le type se choisit dans une liste avec recherche, sans regroupement, pour rester lisible avec une vingtaine de types. Sur ordinateur, le résultat s'affiche à côté du formulaire.
- Développement avec les valeurs provisoires ; le métier fournira les vraies avant la mise en service.
- Le dépôt à terme se fait uniquement en une fois.
