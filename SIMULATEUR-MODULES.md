# Carte des modules : Simulateur d'intérêt

Validée le 2026-12-08. Le système actuel est décrit dans `SPEC-simulateur.md`.

| Module | Rôle | Dépend de | Version |
|---|---|---|---|
| `simulateur-catalogue` | Plusieurs types d'épargne, chacun avec ses taux et ses limites, déclarés en dur | — | V2 |
| `simulateur-credit` | Types de prêt, calcul du remboursement et échéancier | `simulateur-catalogue` | V3 |
| `simulateur-bdd` | Types lus en base, écran d'administration | `simulateur-catalogue`, `simulateur-credit` | V4 |

Ordre : `simulateur-catalogue` → `simulateur-credit` → `simulateur-bdd`

## Décisions déjà prises pour `simulateur-credit`

- Types : prêt immobilier, consommation, automobile, scolaire. Chacun a ses taux et ses limites.
- Remboursement au choix de l'utilisateur : mensualités constantes, capital constant, ou intérêt sur le capital initial.
- Aucun frais : seuls les intérêts sont calculés.

## Préalable à `simulateur-bdd`

Les routes `/api/admin/*` n'ont pas d'authentification aujourd'hui. À régler avant d'y gérer des taux.

## Simulations enregistrées

Depuis le 2026-12-29, chaque simulation d'épargne est enregistrée anonymement dans `t_simulation_epargne`. Une consultation ou un export des statistiques est à prévoir dans l'administration, une fois `/api/admin/*` authentifié.
