# Tâches : Simulateur d'intérêt — V1

Plan : `tasks/plan.md` · Spec : `SPEC-simulateur.md`

Commande de test : `node --experimental-strip-types --test src/utils/simulateur.test.ts`

## Phase 1 : Calcul

- [x] **T1. Calculer une épargne**
  - Résultat attendu : `simulerEpargne` donne exactement les montants des exemples A à D ; la somme des lignes annuelles est égale aux totaux.
  - Vérification : tests écrits d'abord, en échec, puis au vert ; `npx tsc --noEmit`.
  - Dépend de : rien
  - Fichiers : `src/types/simulateur.ts`, `src/utils/simulateur.ts`, `src/utils/simulateur.test.ts`, `tsconfig.json`

- [x] **T2. Valider la saisie**
  - Résultat attendu : `validerFormulaire` renvoie des paramètres typés ou une erreur par champ ; les bornes de la spec sont respectées ; seuls les taux de la liste sont acceptés ; les montants inutiles au mode choisi sont ignorés.
  - Vérification : tests des bornes, des valeurs vides et non numériques.
  - Dépend de : T1
  - Fichiers : les trois fichiers `simulateur` de T1

### Point de contrôle 1
- [x] Tests, types et lint passent

## Phase 2 : Écran

- [x] **T3. Saisir une simulation**
  - Résultat attendu : le parcours va de l'opération à la validation ; Crédit est désactivé ; chaque mode de versement n'affiche que ses champs ; chaque erreur s'affiche sous son champ.
  - Vérification : types et lint ; parcours à la souris puis au clavier sur `/simulateur`.
  - Dépend de : T2
  - Fichiers : `src/app/simulateur/page.tsx`, `src/app/component/simulateur/FormulaireEpargne.tsx`

- [x] **T4. Afficher le résultat détaillé**
  - Résultat attendu : synthèse, rappel des paramètres, explication, tableau annuel et mention indicative ; modifier un paramètre masque le résultat.
  - Vérification : exemples A à D saisis à l'écran ; affichage à 375 px.
  - Dépend de : T3
  - Fichiers : `src/app/component/simulateur/ResultatSimulation.tsx`, `src/app/simulateur/page.tsx`, `src/utils/simulateur.ts`

### Point de contrôle 2
- [x] Parcours complet vérifié dans le navigateur

## Phase 3 : Mise à disposition

- [x] **T5. Ajouter le simulateur à la page d'accueil**
  - Résultat attendu : la carte « Simulateur d'intérêt » (id -4) ouvre `/simulateur` ; elle se trouve avec « simulateur » et « interet ».
  - Vérification : recherche et favori dans le navigateur ; tests, types et lint.
  - Dépend de : T4
  - Fichiers : `src/app/page.tsx`

### Point de contrôle final
- [x] Tous les critères de réussite de la spec sont remplis
- [ ] Relecture par l'utilisateur
