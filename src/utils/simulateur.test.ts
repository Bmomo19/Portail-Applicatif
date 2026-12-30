import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FormulaireEpargne, ModeInteret, ProduitEpargne } from '@/types/simulateur';
import {
  PRODUITS_EPARGNE, adapterFormulaire, formatDuree, formulaireDepuisParametres, simulerEpargne, tauxProposes, validerFormulaire,
} from './simulateur.ts';

const produitParId = (id: string): ProduitEpargne => {
  const produit = PRODUITS_EPARGNE.find((p) => p.id === id);
  assert.ok(produit, `type inconnu : ${id}`);
  return produit;
};
const IMMOBILIERE = produitParId('epargne-immobiliere');

// Exemples de référence de SPEC-simulateur.md : [nom, initial, mensuel, mois, mode, versé, intérêts par année, final]
const EXEMPLES: [string, number, number, number, ModeInteret, number, number[], number][] = [
  ['A simple', 1_000_000, 0, 36, 'simple', 1_000_000, [50_000, 50_000, 50_000], 1_150_000],
  ['A composé', 1_000_000, 0, 36, 'compose', 1_000_000, [50_000, 52_500, 55_125], 1_157_625],
  ['B simple', 0, 50_000, 24, 'simple', 1_200_000, [16_250, 46_250], 1_262_500],
  ['B composé', 0, 50_000, 24, 'compose', 1_200_000, [16_250, 47_063], 1_263_313],
  ['C simple', 1_000_000, 50_000, 18, 'simple', 1_900_000, [66_250, 44_375], 2_010_625],
  ['C composé', 1_000_000, 50_000, 18, 'compose', 1_900_000, [66_250, 46_031], 2_012_281],
  ['D simple', 1_000_000, 0, 6, 'simple', 1_000_000, [25_000], 1_025_000],
  ['D composé', 1_000_000, 0, 6, 'compose', 1_000_000, [25_000], 1_025_000],
];

for (const [nom, versementInitial, versementMensuel, dureeMois, modeInteret, verse, interets, final] of EXEMPLES) {
  test(`exemple ${nom}`, () => {
    const resultat = simulerEpargne({ versementInitial, versementMensuel, dureeMois, modeInteret, tauxAnnuel: 5 });
    assert.deepEqual(resultat.lignes.map((ligne) => ligne.interets), interets);
    assert.equal(resultat.totalVerse, verse);
    assert.equal(resultat.capitalFinal, final);
  });
}

test('les lignes annuelles tombent juste avec les totaux, même avec des arrondis', () => {
  for (const modeInteret of ['simple', 'compose'] as const) {
    const { lignes, totalVerse, totalInterets, capitalFinal } = simulerEpargne({
      versementInitial: 123_457, versementMensuel: 7_919, tauxAnnuel: 3.37, dureeMois: 43, modeInteret,
    });
    const somme = (champ: 'versements' | 'interets') => lignes.reduce((total, ligne) => total + ligne[champ], 0);

    assert.deepEqual(lignes.map((ligne) => ligne.mois), [12, 12, 12, 7]);
    assert.equal(somme('versements'), totalVerse);
    assert.equal(totalVerse, 123_457 + 43 * 7_919);
    assert.equal(somme('interets'), totalInterets);
    assert.equal(lignes[3].interetsCumules, totalInterets);
    assert.equal(lignes[3].capitalFin, capitalFinal);
    assert.equal(totalVerse + totalInterets, capitalFinal);
  }
});

test('chaque année : capital de début + versements + intérêts = capital de fin, qui ouvre l\'année suivante', () => {
  const cas = [
    { versementInitial: 1_000_000, versementMensuel: 0, dureeMois: 36 },
    { versementInitial: 0, versementMensuel: 50_000, dureeMois: 24 },
    { versementInitial: 123_457, versementMensuel: 7_919, dureeMois: 43 },
    { versementInitial: 100_000, versementMensuel: 25_000, dureeMois: 360 },
  ];
  for (const modeInteret of ['simple', 'compose'] as const) {
    for (const parametres of cas) {
      const { lignes } = simulerEpargne({ ...parametres, tauxAnnuel: 3.37, modeInteret });
      let capitalDebut = 0;
      for (const ligne of lignes) {
        assert.equal(capitalDebut + ligne.versements + ligne.interets, ligne.capitalFin, `${modeInteret} année ${ligne.annee}`);
        capitalDebut = ligne.capitalFin;
      }
    }
  }
});

const FORMULAIRE: FormulaireEpargne = {
  modeVersement: 'mixte', versementInitial: '1 000 000', versementMensuel: '50000',
  tauxAnnuel: '5.5', duree: '2', uniteDuree: 'annees', modeInteret: 'compose',
};

// Champs en erreur pour une saisie donnée ([] si elle est valide)
const champsEnErreur = (saisie: Partial<FormulaireEpargne>, produit = IMMOBILIERE) => {
  const validation = validerFormulaire({ ...FORMULAIRE, ...saisie }, produit);
  return validation.ok ? [] : Object.keys(validation.erreurs);
};

test('une saisie valide est convertie en nombres', () => {
  const attendu = {
    ok: true,
    parametres: { versementInitial: 1_000_000, versementMensuel: 50_000, tauxAnnuel: 5.5, dureeMois: 24, modeInteret: 'compose' },
  };
  assert.deepEqual(validerFormulaire(FORMULAIRE, IMMOBILIERE), attendu);
  assert.deepEqual(validerFormulaire({ ...FORMULAIRE, duree: '24', uniteDuree: 'mois' }, IMMOBILIERE), attendu);
});

test('les montants inutiles au mode de versement sont ignorés', () => {
  const unique = validerFormulaire({ ...FORMULAIRE, modeVersement: 'unique', versementMensuel: 'abc' }, IMMOBILIERE);
  assert.ok(unique.ok);
  assert.equal(unique.parametres.versementMensuel, 0);

  const mensuel = validerFormulaire({ ...FORMULAIRE, modeVersement: 'mensuel' }, IMMOBILIERE);
  assert.ok(mensuel.ok);
  assert.equal(mensuel.parametres.versementInitial, 0);
});

test('bornes des montants', () => {
  for (const montant of ['1', '1000000000', '1 000']) {
    assert.deepEqual(champsEnErreur({ versementInitial: montant }), [], montant);
  }
  for (const montant of ['', ' ', '0', '-5', '10,5', '1e6', 'abc', '1000000001']) {
    assert.deepEqual(champsEnErreur({ versementInitial: montant }), ['versementInitial'], montant);
    assert.deepEqual(champsEnErreur({ versementMensuel: montant }), ['versementMensuel'], montant);
  }
});

test('seuls les taux proposés sont acceptés : de 0,5 à 10 %, par pas de 0,5', () => {
  const taux = tauxProposes(IMMOBILIERE);
  assert.equal(taux.length, 20);
  assert.deepEqual([taux[0], taux[1], taux[19]], [0.5, 1, 10]);
  for (const taux of tauxProposes(IMMOBILIERE)) assert.deepEqual(champsEnErreur({ tauxAnnuel: String(taux) }), [], String(taux));
  for (const taux of ['', '0', '5.25', '10.5', '-1', 'abc']) {
    assert.deepEqual(champsEnErreur({ tauxAnnuel: taux }), ['tauxAnnuel'], taux);
  }
});

test('bornes de la durée, en mois et en années', () => {
  for (const [duree, uniteDuree] of [['1', 'mois'], ['360', 'mois'], ['30', 'annees']] as const) {
    assert.deepEqual(champsEnErreur({ duree, uniteDuree }), [], `${duree} ${uniteDuree}`);
  }
  for (const [duree, uniteDuree] of [['', 'mois'], ['0', 'mois'], ['1,5', 'annees'], ['361', 'mois'], ['31', 'annees']] as const) {
    assert.deepEqual(champsEnErreur({ duree, uniteDuree }), ['duree'], `${duree} ${uniteDuree}`);
  }
});

test('toutes les erreurs sont signalées en une fois', () => {
  assert.deepEqual(
    champsEnErreur({ versementInitial: '', versementMensuel: '', tauxAnnuel: '', duree: '' }),
    ['versementInitial', 'versementMensuel', 'tauxAnnuel', 'duree']
  );
});

test('durée en toutes lettres', () => {
  assert.equal(formatDuree(1), '1 mois');
  assert.equal(formatDuree(12), '1 an');
  assert.equal(formatDuree(18), '1 an et 6 mois');
  assert.equal(formatDuree(36), '3 ans');
});

test('un pas de taux fin ne produit pas d\'erreur de virgule', () => {
  assert.deepEqual(tauxProposes({ ...IMMOBILIERE, tauxMin: 0.1, tauxMax: 0.7, tauxPas: 0.1 }), [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]);
});

// Limites de SPEC-simulateur-catalogue.md :
// [id, taux min, taux max, durée min, durée max (mois), dépôt min, mensuel min (null : versement en une fois uniquement)]
const LIMITES: [string, number, number, number, number, number, number | null][] = [
  ['epargne-immobiliere', 0.5, 10, 1, 360, 1, 1],
  ['epargne-retraite', 3, 7, 60, 360, 50_000, 5_000],
  ['epargne-etudes', 2.5, 6, 24, 216, 25_000, 5_000],
  ['epargne-projet', 1, 5, 3, 60, 10_000, 5_000],
  ['depot-a-terme', 2, 6, 3, 60, 500_000, null],
];

test('le catalogue contient exactement les types de la spec', () => {
  assert.deepEqual(PRODUITS_EPARGNE.map((p) => p.id), LIMITES.map(([id]) => id));
});

for (const [id, tauxMin, tauxMax, dureeMin, dureeMax, initialMin, mensuelMin] of LIMITES) {
  test(`limites du type ${id}`, () => {
    const produit = produitParId(id);
    const valide: Partial<FormulaireEpargne> = {
      modeVersement: mensuelMin === null ? 'unique' : 'mixte',
      versementInitial: String(initialMin), versementMensuel: String(mensuelMin ?? ''),
      tauxAnnuel: String(tauxMin), duree: String(dureeMin), uniteDuree: 'mois',
    };
    const verifier = (champ: keyof FormulaireEpargne, acceptees: number[], refusees: number[]) => {
      for (const v of acceptees) assert.deepEqual(champsEnErreur({ ...valide, [champ]: String(v) }, produit), [], `${champ} ${v}`);
      for (const v of refusees) assert.deepEqual(champsEnErreur({ ...valide, [champ]: String(v) }, produit), [champ], `${champ} ${v}`);
    };

    verifier('tauxAnnuel', [tauxMin, tauxMax], [tauxMin - 0.5, tauxMax + 0.5]);
    verifier('duree', [dureeMin, dureeMax], [dureeMin - 1, dureeMax + 1]);
    verifier('versementInitial', [initialMin, 1_000_000_000], [initialMin - 1, 1_000_000_001]);
    if (mensuelMin !== null) verifier('versementMensuel', [mensuelMin, 1_000_000_000], [mensuelMin - 1, 1_000_000_001]);

    for (const modeVersement of ['mensuel', 'mixte'] as const) {
      const saisie = { ...valide, modeVersement, versementMensuel: '50000' };
      assert.deepEqual(champsEnErreur(saisie, produit), mensuelMin === null ? ['modeVersement'] : [], modeVersement);
    }
  });
}

test('dépôt à terme de 1 000 000 FCFA à 4 % sur 24 mois', () => {
  for (const [modeInteret, interets] of [['simple', 80_000], ['compose', 81_600]] as const) {
    const validation = validerFormulaire(
      { ...FORMULAIRE, modeVersement: 'unique', tauxAnnuel: '4', modeInteret }, produitParId('depot-a-terme')
    );
    assert.ok(validation.ok);
    assert.equal(simulerEpargne(validation.parametres).totalInterets, interets);
  }
});

test('changer de type garde la saisie, sauf un taux ou un mode non autorisé', () => {
  const depot = produitParId('depot-a-terme');
  assert.deepEqual(adapterFormulaire(FORMULAIRE, produitParId('epargne-retraite')), FORMULAIRE);
  assert.deepEqual(adapterFormulaire(FORMULAIRE, depot), { ...FORMULAIRE, modeVersement: 'unique' });
  assert.deepEqual(
    adapterFormulaire({ ...FORMULAIRE, tauxAnnuel: '9' }, depot),
    { ...FORMULAIRE, modeVersement: 'unique', tauxAnnuel: '' }
  );
});

test('contrôle serveur : des paramètres valides repassent la validation à l\'identique', () => {
  for (const produit of PRODUITS_EPARGNE) {
    const taux = tauxProposes(produit);
    const mensuel = Math.max(produit.versementMensuelMin, 1); // 0 pour le dépôt à terme : versement mensuel non proposé
    const cas = [
      { versementInitial: produit.versementInitialMin, versementMensuel: 0, tauxAnnuel: taux[0], dureeMois: produit.dureeMinMois, modeInteret: 'simple' as const },
      { versementInitial: 0, versementMensuel: mensuel, tauxAnnuel: taux.at(-1)!, dureeMois: produit.dureeMaxMois, modeInteret: 'compose' as const },
      { versementInitial: produit.montantMax, versementMensuel: mensuel, tauxAnnuel: taux[1] ?? taux[0], dureeMois: produit.dureeMinMois + 1, modeInteret: 'compose' as const },
    ];
    for (const parametres of cas) {
      const formulaire = formulaireDepuisParametres(parametres);
      assert.ok(formulaire);
      const autorise = produit.modesVersement.includes(formulaire.modeVersement);
      const validation = validerFormulaire(formulaire, produit);
      assert.equal(validation.ok, autorise, `${produit.id} ${formulaire.modeVersement}`);
      if (validation.ok) assert.deepEqual(validation.parametres, parametres);
    }
  }
});

test('contrôle serveur : forme invalide ou hors limites refusée', () => {
  const valides = { versementInitial: 1_000_000, versementMensuel: 0, tauxAnnuel: 5, dureeMois: 36, modeInteret: 'simple' };
  for (const invalide of [null, 'x', {}, { ...valides, tauxAnnuel: '5' }, { ...valides, dureeMois: NaN }, { ...valides, versementInitial: -1 }, { ...valides, modeInteret: 'autre' }]) {
    assert.equal(formulaireDepuisParametres(invalide), null, JSON.stringify(invalide));
  }
  const refuse = (modif: object) => {
    const formulaire = formulaireDepuisParametres({ ...valides, ...modif });
    assert.ok(formulaire);
    return !validerFormulaire(formulaire, IMMOBILIERE).ok;
  };
  assert.ok(refuse({ tauxAnnuel: 5.25 }));
  assert.ok(refuse({ dureeMois: 361 }));
  assert.ok(refuse({ versementInitial: 1_000_000_001 }));
  assert.ok(refuse({ versementInitial: 1.5 }));
  assert.ok(refuse({ versementInitial: 0, versementMensuel: 0 }));
  assert.ok(!refuse({}));
});
