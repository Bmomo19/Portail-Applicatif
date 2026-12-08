import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FormulaireEpargne, ModeInteret } from '@/types/simulateur';
import { TAUX_PROPOSES, formatDuree, simulerEpargne, validerFormulaire } from './simulateur.ts';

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

const FORMULAIRE: FormulaireEpargne = {
  modeVersement: 'mixte', versementInitial: '1 000 000', versementMensuel: '50000',
  tauxAnnuel: '5.5', duree: '2', uniteDuree: 'annees', modeInteret: 'compose',
};

// Champs en erreur pour une saisie donnée ([] si elle est valide)
const champsEnErreur = (saisie: Partial<FormulaireEpargne>) => {
  const validation = validerFormulaire({ ...FORMULAIRE, ...saisie });
  return validation.ok ? [] : Object.keys(validation.erreurs);
};

test('une saisie valide est convertie en nombres', () => {
  const attendu = {
    ok: true,
    parametres: { versementInitial: 1_000_000, versementMensuel: 50_000, tauxAnnuel: 5.5, dureeMois: 24, modeInteret: 'compose' },
  };
  assert.deepEqual(validerFormulaire(FORMULAIRE), attendu);
  assert.deepEqual(validerFormulaire({ ...FORMULAIRE, duree: '24', uniteDuree: 'mois' }), attendu);
});

test('les montants inutiles au mode de versement sont ignorés', () => {
  const unique = validerFormulaire({ ...FORMULAIRE, modeVersement: 'unique', versementMensuel: 'abc' });
  assert.ok(unique.ok);
  assert.equal(unique.parametres.versementMensuel, 0);

  const mensuel = validerFormulaire({ ...FORMULAIRE, modeVersement: 'mensuel' });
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
  assert.equal(TAUX_PROPOSES.length, 20);
  assert.deepEqual([TAUX_PROPOSES[0], TAUX_PROPOSES[1], TAUX_PROPOSES[19]], [0.5, 1, 10]);
  for (const taux of TAUX_PROPOSES) assert.deepEqual(champsEnErreur({ tauxAnnuel: String(taux) }), [], String(taux));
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
