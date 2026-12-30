# Tâches : Catalogue des types d'épargne — Simulateur V2

Plan : `tasks/plan.md` · Spec : `SPEC-simulateur-catalogue.md`

Commande de test : `node --experimental-strip-types --test src/utils/simulateur.test.ts`

- [x] **T1. Porter les limites par type d'épargne**
  - Résultat attendu : `validerFormulaire` applique les limites du type reçu ; `adapterFormulaire` suit les règles de changement de type ; l'épargne immobilière se comporte comme en V1.
  - Vérification : tests écrits d'abord (tests de la V1 conservés, type fictif aux limites serrées) ; types et lint.
  - Dépend de : rien
  - Fichiers : `src/types/simulateur.ts`, `src/utils/simulateur.ts`, `src/utils/simulateur.test.ts`, `src/app/simulateur/page.tsx`, `src/app/component/simulateur/FormulaireEpargne.tsx`

- [x] **T2. Adapter le formulaire au type choisi**
  - Résultat attendu : taux et modes de versement viennent du type ; les limites s'affichent sous les champs ; changer de type masque résultat et erreurs et garde la saisie valable.
  - Vérification : types et lint ; épargne immobilière dans le navigateur.
  - Dépend de : T1
  - Fichiers : `src/app/simulateur/page.tsx`, `src/app/component/simulateur/`

### Point de contrôle
- [x] Tests, types et lint passent ; les exemples A à D sont inchangés

- [x] **T3. Ajouter les quatre nouveaux types**
  - Résultat attendu : les cinq types sont utilisables ; le dépôt à terme ne propose que « En une fois » ; son exemple donne 80 000 et 81 600 FCFA.
  - Vérification : tests des bornes pour chaque type ; changements de type dans le navigateur, au clavier et à 375 px.
  - Dépend de : T2
  - Fichiers : `src/utils/simulateur.ts`, `src/utils/simulateur.test.ts`, `src/app/component/simulateur/GroupeChoix.tsx` (disposition à cinq choix)

- [x] **T4. Rapport imprimable en PDF**
  - Bouton « Imprimer / PDF », feuille d'impression A4 (formulaire masqué, tableau complet, en-tête daté).
  - Vérification : test Edge en mode impression ; PDF de 30 ans sur 2 pages.

- [x] **T5. Tableau annuel détaillé**
  - Colonnes capital début, versements, intérêts, capital fin, intérêts cumulés ; ligne Total ; phrase d'explication.
  - Vérification : test d'invariant début + versements + intérêts = fin ; test Edge (enchaînement des 30 lignes, pas de débordement, PDF sur 2 pages).

- [x] **T6. Enregistrement anonyme des simulations**
  - Migration `t_simulation_epargne`, `POST /api/simulations` (revalidation + recalcul serveur), envoi non bloquant depuis la page.
  - Vérification : tests de `formulaireDepuisParametres` ; Edge : corps envoyé correct, 400 si invalide, résultat affiché si l'API échoue.
- [ ] **Appliquer la migration `2026-12-29-simulations.sql`** puis vérifier qu'une simulation crée une ligne

### Point de contrôle final
- [x] Tous les critères de réussite de la spec sont remplis
- [ ] Relecture par l'utilisateur
