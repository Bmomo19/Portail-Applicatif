# Spec : Génération des tickets de tombola JRA — V1

Statut : proposée (à valider) — révisée le 2026-12-30 avec la table `tt_jra_generation_tombola`
Source : « PLATEFORME DE GÉNÉRATION DE TICKET TOMBOLA.pdf »

## Objectif

Un utilisateur du portail PHOENIX saisit le numéro d'une opération de vente EXPERA. Le portail :
1. vérifie que la vente existe et qu'elle est éligible ;
2. génère automatiquement les tickets de tombola correspondant à son montant ;
3. les enregistre avec leur traçabilité ;
4. permet de les imprimer pour les remettre au client.

Le succès se mesure ainsi : une vente donne une seule fois ses tickets, avec des numéros uniques et consécutifs, et on sait qui les a générés, depuis quelle machine et quand.

## Hypothèses (à corriger si besoin)

1. **La vue EXPERA sera sur PostgreSQL**, et le DBA ne l'a pas encore fournie : son nom et ses colonnes sont inconnus et différeront sans doute de la table MySQL. En attendant, on développe contre une table de test dans la base du portail, `tt_jra_vente_test`.
   - **Couche d'isolation** : tout le reste du code ne connaît qu'un type `Vente`, aux champs fixés par cette spec. Seul `src/lib/expera.ts` sait lire la source et traduire ses colonnes vers `Vente`.
   - **Branchement** : on réécrira ce seul fichier, avec la connexion PostgreSQL, le nom de la vue et la correspondance des colonnes. Il faudra ajouter le pilote `pg` et des variables `EXPERA_DB_*` dans `.env`. Ces deux ajouts seront soumis à votre accord à ce moment-là.
2. **Pas de connexion utilisateur.** L'utilisateur saisit son login EXPERA, obligatoire et non vérifié. Le serveur enregistre en plus :
   - l'adresse IP du poste (voir la décision 5) ;
   - le navigateur (`user-agent`).

   Le nom de la machine ne peut pas être lu depuis un navigateur.
3. **Le numéro d'opération est traité comme du texte** : espaces retirés, 50 caractères au plus.
4. **`tt_jra_generation_tombola` et `parametres` sont dans la base du portail** (même connexion `src/lib/db.ts`).
5. **Les tickets sont numérotés sur 6 chiffres**, en une seule suite pour toute la tombola (000001, 000002…), sans trou. Au-delà de 999 999, le numéro s'allonge (1000000).

## Parcours

Écran `/tombola`, ajouté aux espaces internes de la page d'accueil (id -5, « Tombola JRA »), donc trouvable par la recherche.

1. **Recherche** : un champ « N° d'opération EXPERA » et un bouton « Vérifier ».
2. **Résultat du contrôle**, avec l'un des messages suivants :

   | Situation | Message | Suite possible |
   |---|---|---|
   | Opération inexistante | « Opération introuvable dans EXPERA. » | — |
   | Tickets déjà générés | « Des tickets ont déjà été générés pour cette opération. » | Tickets existants affichés, bouton **Réimprimer**. Aucune nouvelle génération. |
   | Montant inférieur au prix d'un ticket | « Montant insuffisant : X FCFA, il faut au moins Y FCFA pour un ticket. » | — |
   | Opération valide | « Vente vérifiée. Vous pouvez procéder à la génération des tickets. » | Génération |

3. **Informations de la vente** (dès que l'opération existe) :
   - n° d'opération, code client, nom et prénom du client, code agence ;
   - date de la vente, mode de paiement, montant, formule ou produit ;
   - utilisateur EXPERA ayant fait la vente.
4. **Avant de générer** :
   - le nombre de tickets est annoncé, par exemple « 25 500 FCFA ÷ 1 000 FCFA = **25 tickets**. Les 500 FCFA restants ne donnent pas de ticket. » La phrase sur le reste n'apparaît que s'il y a un reste ;
   - un champ **Votre login EXPERA**, obligatoire ;
   - un bouton **Générer les tickets**.
5. **Après génération** :
   - confirmation : « 25 tickets générés : n° 000101 à 000125 » ;
   - bouton **Imprimer / PDF**.
6. **Impression** : impression du navigateur, au format A4, 10 tickets par page (2 × 5). Chaque ticket porte :
   - « Tombola JRA » et le n° du ticket, en gros ;
   - le nom du client et son code ;
   - le n° d'opération et la date de la vente ;
   - l'agence.

## Règles métier

- **Nombre de tickets** = `montant ÷ prix unitaire`, arrondi à l'inférieur. Le prix unitaire est lu à chaque contrôle dans la table existante `parametres`, ligne `paramcode = 'TOMBOLA_JRA_PRIX_TICKET'`, valeur 1000 au départ. L'informatique le modifie en SQL ; il n'y a pas d'écran.
- **Le serveur ne fait confiance à rien de ce qui vient du navigateur.** À la génération, il relit la vente dans EXPERA, recalcule le nombre de tickets et refait tous les contrôles. Le navigateur n'envoie que le n° d'opération et le login.
- **Une seule génération par opération, numéros uniques et consécutifs.** Toutes les générations passent l'une après l'autre, grâce à un verrou MySQL nommé (`GET_LOCK('tombola_jra')`) pris pendant toute la transaction. Sous ce verrou, le serveur :
  1. revérifie qu'aucun ticket n'existe pour l'opération ;
  2. prend le dernier numéro (`MAX(CAST(numero_tombola_jra AS UNSIGNED))`) ;
  3. insère les nouveaux tickets à la suite.

  Si deux utilisateurs génèrent en même temps, l'un réussit et l'autre reçoit « Des tickets ont déjà été générés pour cette opération. » L'index `UNIQUE` sur `numero_tombola_jra` sert de seconde barrière, garantie par la base. Si le verrou n'est pas obtenu en 10 s, l'utilisateur reçoit le message « Génération en cours ailleurs, réessayez ».
- **Tout ou rien.** La génération se fait dans une transaction. En cas d'interruption ou d'erreur, aucun ticket n'est enregistré et aucun numéro n'est consommé. L'utilisateur peut alors réessayer.

## Données

Les tickets sont enregistrés dans la table existante **`tt_jra_generation_tombola`**, à raison d'**une ligne par ticket**. Les informations de la vente sont recopiées sur chaque ligne.

| Colonne | Valeur |
|---|---|
| `id` | auto-incrément |
| `numero_tombola_jra` | n° du ticket sur 6 chiffres (`000001`) |
| `numero_operation_expera` | n° d'opération |
| `code_client`, `nom_client`, `prenom_client` | client, d'après la vue |
| `code_agence` | agence du client, d'après la vue |
| `code_agence_operation_expera` | agence où la vente a été faite, d'après la vue |
| `mode_paiement_operation_expera`, `date_operation_expera`, `montant_operation_expera` | vente |
| `user_operation_expera` | utilisateur EXPERA qui a fait la vente |
| `formule` | formule ou produit souscrit |
| `date_generation`, `date_saisie` | date et heure de la génération (identiques) |
| `user_saisie` | login EXPERA saisi par l'utilisateur du portail |
| `date_modif`, `user_modif` | laissés vides : pas de modification en V1 |
| **`adresse_ip`** (nouvelle) | IP du poste qui génère |
| **`user_agent`** (nouvelle) | navigateur du poste qui génère |

Migration `db/migrations/2026-12-30-tombola.sql`, que vous appliquerez vous-même :
- `ALTER TABLE tt_jra_generation_tombola` : ajout de `adresse_ip VARCHAR(45)` et de `user_agent VARCHAR(255)` ;
- `ADD UNIQUE KEY uq_jra_numero_tombola (numero_tombola_jra)`, et un index sur `numero_operation_expera` pour la recherche ;
- `INSERT` dans `parametres` de `('TOMBOLA_JRA_PRIX_TICKET', 'Prix d''un ticket de tombola JRA (FCFA)', '1000')`, ignoré si la ligne existe déjà ;
- création de **`tt_jra_vente_test`**, qui simule la vue EXPERA avec quelques ventes d'exemple. Elle sera supprimée au branchement sur EXPERA.

Limites de taille des colonnes : le login saisi est limité à 20 caractères (`user_saisie`). Une valeur de la vue plus longue que sa colonne (nom 50, formule 25…) bloque la génération avec un message explicite, plutôt que d'être tronquée sans prévenir.

## Tech Stack

Next.js 15.5 (App Router), React 19, TypeScript strict, Tailwind 4, lucide-react, mysql2. **Aucune nouvelle dépendance** en V1.

## Commandes

```
Tests unitaires : node --experimental-strip-types --test src/utils/tombola.test.ts
Types :           npx tsc --noEmit
Lint :            npx eslint src/app/tombola src/app/api/tombola src/lib/expera.ts src/utils/tombola.ts
Dev :             npm run dev      (pas de next build pendant que le serveur de dev tourne)
```

## Structure

```
src/utils/tombola.ts             → règles pures : calcul du nombre de tickets et du reste, format des numéros, validation de la saisie
src/utils/tombola.test.ts        → tests node:test
src/types/tombola.ts             → Vente, Ticket, StatutControle
src/lib/expera.ts                → rechercherVente(numero) : seul point de contact avec EXPERA (V1 : table de test)
src/app/api/tombola/operations/[numero]/route.ts → GET : contrôle et informations, plus les tickets si déjà générés
src/app/api/tombola/generations/route.ts         → POST : génération en transaction (201, 404, 409 déjà générée, 422 montant ou données invalides, 503 verrou non obtenu)
src/app/tombola/page.tsx         → écran
src/app/component/tombola/       → VenteDetails, PlancheTickets (impression)
db/migrations/                   → SQL
```

## Style de code

Le style suit le code existant : route handlers comme `src/app/api/campagnes/[id]/view/route.ts`, requêtes paramétrées avec `pool.execute`, `HttpError` et `mysqlErrorCode` (`src/lib/httpError.ts`) pour le doublon `ER_DUP_ENTRY` → 409. Les noms du code sont en français ; les colonnes des tables existantes gardent leur nom tel quel.

## Stratégie de test

- **Unitaire** (`node:test`) :
  - nombre de tickets et reste : 10 000 → 10, 25 500 → 25 et 500, 999 → 0, montant exactement égal au prix ;
  - format `000001` ;
  - saisie invalide refusée.
- **Navigateur** (Edge via playwright-core), une fois la migration appliquée :
  - les quatre messages ;
  - génération puis tentative de regénération (refusée, réimpression proposée) ;
  - **deux générations simultanées sur la même opération** : une réponse 201, l'autre 409 ;
  - deux ventes générées à la suite : numéros consécutifs ;
  - impression : 10 tickets par page, PDF relu.
- **Interruption** : erreur forcée après l'insertion des tickets, avant la validation de la transaction → aucune ligne en base, et la génération suivante reprend au même numéro.

## Limites

- **Toujours** : revalider côté serveur, garder la génération en transaction et les requêtes paramétrées, lancer tests, types et lint avant de vous rendre la main.
- **Demander d'abord** : ajouter un pilote de base pour EXPERA, modifier le schéma au-delà de cette spec, toucher aux autres modules.
- **Jamais** : exécuter les migrations sur votre base à votre place, commiter des identifiants, supprimer ou modifier des tickets générés.

## Critères de réussite

- [ ] Les quatre situations affichent le bon message et les informations de la vente.
- [ ] Le nombre de tickets et le reste sont annoncés avant la génération et sont exacts.
- [ ] Une opération ne peut être générée qu'une fois, y compris en cas de clics ou d'utilisateurs simultanés.
- [ ] Les numéros sont uniques, consécutifs par vente et sans trou d'une vente à l'autre.
- [ ] Chaque ticket enregistre la vente, le login EXPERA (`user_saisie`), l'IP, le navigateur et la date.
- [ ] Une erreur pendant la génération ne laisse aucune donnée partielle.
- [ ] Les tickets s'impriment, 10 par page A4, et peuvent être réimprimés plus tard depuis la recherche.
- [ ] « Tombola JRA » apparaît sur la page d'accueil et dans la recherche.
- [ ] Tests, types et lint passent ; l'écran est utilisable au clavier et à 375 px.

## Hors périmètre (reporté)

- **Connexion à la vraie vue EXPERA** : la vue n'est pas encore disponible.
- **Écran de modification du prix unitaire** : `/api/admin/*` n'est pas encore authentifié.
- **Vraie authentification des utilisateurs** : le login reste déclaratif en V1.
- **Annulation ou regénération des tickets d'une vente** (remboursement, erreur) : à définir avec le métier.
- **Liste et export des générations, statistiques, tirage au sort.**
- **Traçabilité des réimpressions.**
- **Lecture infalsifiable de l'IP** (voir la décision 5).

## Décisions (questions ouvertes du 2026-12-30)

1. **Vue EXPERA** : PostgreSQL. Nom et colonnes à venir du DBA ; voir l'hypothèse 1.
2. **Pas d'autre critère d'éligibilité** que l'existence de la vente, l'absence de tickets déjà générés et un montant d'au moins un ticket.
3. **Ticket sans logo ni texte réglementaire.**
4. **Agences** : `code_agence` est l'agence du client, `code_agence_operation_expera` celle de la vente.
5. **Adresse IP** : le portail est accédé directement (`http://srv-vappweb:4000/`, `next start` lancé par `start-server.js`), sans proxy. Next.js place l'adresse du poste dans l'en-tête `x-forwarded-for`, et on enregistre la première adresse de cet en-tête.
   - **Limite** : Next.js ne remplit cet en-tête que s'il est absent. Une personne qui fabriquerait volontairement ses requêtes (hors navigateur) pourrait donc y mettre une fausse adresse. C'est acceptable en V1, puisque le login est lui aussi déclaratif.
   - **Correctif possible plus tard** : un petit serveur Node devant Next.js, dans `start-server.js`, qui écrase l'en-tête par l'adresse réelle. Il touche au démarrage de la production, donc il est reporté.

## Questions ouvertes

Aucune.
