# Spec : Simulateur d'intérêt — V2

Statut : V1 et V2 développées le 2026-12-08. Suite prévue : `SIMULATEUR-MODULES.md`

## Objectif

Ajouter au portail un « Simulateur d'intérêt ». L'utilisateur décrit une épargne et voit ce qu'elle rapporte, année par année.

La V2 couvre cinq types d'épargne, déclarés en dur, chacun avec ses taux et ses limites : voir le tableau de `SPEC-simulateur-catalogue.md`. Hors épargne immobilière, ces valeurs sont **provisoires**. Tout est calculé dans le navigateur : pas d'API, pas de base de données, rien n'est enregistré.

### Parcours

1. **Opération** : Épargne ou Crédit. Crédit est visible mais désactivé (« Bientôt disponible »).
2. **Type d'épargne** : immobilière, retraite, études, projet ou dépôt à terme. Changer de type garde la saisie, sauf un taux ou un mode de versement non autorisé.
3. **Paramètres** :

| Champ | Règle |
|---|---|
| Mode de versement | En une fois, mensuel, ou dépôt initial + mensuel, selon le type |
| Montant(s) | Seuls les champs utiles au mode choisi sont affichés. Entier en FCFA, dans les limites du type, affichées sous le champ |
| Taux annuel | Choisi dans la liste du type, par pas de 0,5. Aucun taux présélectionné |
| Durée | Nombre entier, en mois ou en années, dans les limites du type |
| Mode d'intérêt | Simple ou composé |

4. **Valider** affiche le résultat. Modifier un paramètre ensuite masque le résultat jusqu'à la prochaine validation, pour ne jamais montrer un résultat qui ne correspond plus au formulaire.

### Résultat affiché

- **Synthèse** : total versé, intérêts gagnés, capital final.
- **Rappel** des paramètres utilisés.
- **Explication** en une ou deux phrases du mode d'intérêt choisi.
- **Tableau par année** : versements, intérêts, intérêts cumulés, capital en fin d'année. Une dernière année incomplète indique son nombre de mois.
- **Mention** : « Simulation indicative, hors frais et fiscalité. Elle n'a pas de valeur contractuelle. »

## Règles de calcul

- Taux mensuel = taux annuel / 12.
- Le dépôt initial est placé dès le premier jour. Les versements mensuels sont faits en **début de mois**, dès le premier mois : 24 mois = 24 versements.
- **Simple** : les intérêts portent uniquement sur les sommes versées.
- **Composé** : tous les 12 mois, les intérêts de l'année rejoignent le capital et produisent à leur tour des intérêts.
- Dernière année incomplète : les intérêts sont calculés au prorata des mois.
- Les intérêts sont arrondis au FCFA à la fin de chaque année. Les totaux sont la somme des lignes : le tableau tombe toujours juste.
- Conséquence : jusqu'à 12 mois, simple et composé donnent le même résultat. L'interface le précise.

### Exemples de référence (taux 5 %)

| Cas | Versements | Durée | Mode | Total versé | Intérêts par année | Intérêts | Capital final |
|---|---|---|---|---|---|---|---|
| A | 1 000 000 en une fois | 36 mois | Simple | 1 000 000 | 50 000 / 50 000 / 50 000 | 150 000 | 1 150 000 |
| A | 1 000 000 en une fois | 36 mois | Composé | 1 000 000 | 50 000 / 52 500 / 55 125 | 157 625 | 1 157 625 |
| B | 50 000 par mois | 24 mois | Simple | 1 200 000 | 16 250 / 46 250 | 62 500 | 1 262 500 |
| B | 50 000 par mois | 24 mois | Composé | 1 200 000 | 16 250 / 47 063 | 63 313 | 1 263 313 |
| C | 1 000 000 + 50 000 par mois | 18 mois | Simple | 1 900 000 | 66 250 / 44 375 | 110 625 | 2 010 625 |
| C | 1 000 000 + 50 000 par mois | 18 mois | Composé | 1 900 000 | 66 250 / 46 031 | 112 281 | 2 012 281 |
| D | 1 000 000 en une fois | 6 mois | Simple ou composé | 1 000 000 | 25 000 | 25 000 | 1 025 000 |

## Stack

Next.js 15.5.0 (App Router), React 19.1.0, TypeScript 5 strict, Tailwind CSS 4, lucide-react. Aucune nouvelle dépendance.

## Commandes

```
Dev   : npm run dev
Types : npx tsc --noEmit
Lint  : npx eslint src
Tests : node --experimental-strip-types --test src/utils/simulateur.test.ts
Build : npm run build   (jamais pendant que next dev tourne)
```

## Structure

```
src/types/simulateur.ts                  → types (paramètres, ligne annuelle, résultat)
src/utils/simulateur.ts                  → produits en dur, validation, calcul (fonctions pures)
src/utils/simulateur.test.ts             → tests du calcul et de la validation
src/app/simulateur/page.tsx              → parcours et état du formulaire
src/app/component/simulateur/            → formulaire et résultat
src/app/page.tsx                         → entrée « Simulateur d'intérêt » dans ESPACES_INTERNES (id -4)
tsconfig.json                            → allowImportingTsExtensions, requis par les tests natifs de Node
```

## Style de code

Conventions actuelles du portail : noms métier en français, commentaires qui expliquent le pourquoi, fond dégradé bleu et cartes blanches. Le calcul ne dépend ni de React ni du DOM.

```ts
// Les intérêts sont arrondis chaque année : les totaux sont la somme des lignes affichées
export function simulerEpargne(parametres: ParametresEpargne): ResultatSimulation {
  // ...
}
```

## Tests

- **Unitaires** avec `node:test` : tous les exemples de référence, et les bornes de la validation (montant, taux, durée, valeurs vides ou non numériques).
- **Manuels** dans le navigateur : parcours complet, au clavier et sur un écran de 375 px.

## Limites

- **Toujours** : lancer types, lint et tests avant de livrer ; garder le calcul séparé de l'interface.
- **Demander avant** : ajouter une dépendance, toucher à la base, changer une règle de calcul.
- **Jamais** : présenter le résultat comme une offre contractuelle ; enregistrer les données saisies ; lancer `next build` pendant que le serveur de dev tourne.

## Critères de réussite

- [x] Le simulateur apparaît sur la page d'accueil et se trouve en cherchant « simulateur » ou « interet ».
- [x] Les trois modes de versement n'affichent que leurs propres champs.
- [x] Les exemples A à D donnent exactement les montants du tableau, dans les tests et à l'écran.
- [x] La somme des lignes du tableau est égale à la synthèse.
- [x] Une saisie invalide affiche un message sous le champ concerné, sans résultat.
- [x] Modifier un paramètre après validation masque le résultat.
- [x] Les montants s'affichent au format « 1 250 000 FCFA ».
- [x] Le parcours se fait entièrement au clavier, et la page ne déborde pas à 375 px (le tableau peut défiler dans son cadre).
- [x] Types, lint et tests passent.

## Hors périmètre (reporté)

- Crédit et types de prêt : le calcul est différent (échéancier, amortissement).
- Produits et taux en base, avec écran d'administration : prévu pour les versions suivantes.
- Comparaison simple / composé côte à côte : utile, mais pas demandée pour la V1.
- Export PDF ou Excel, graphique, historique des simulations : pas demandés pour la V1.
- Frais, fiscalité, plafonds, retraits anticipés : règles métier à fournir.

## Décisions validées

- Les versements mensuels sont comptés en début de mois.
- Épargne immobilière : taux choisi dans une liste, de 0,5 % à 10 % par pas de 0,5 (remplace la saisie libre jusqu'à 30 %).
- Bornes de saisie : 30 ans maximum, 1 milliard de FCFA par montant.
