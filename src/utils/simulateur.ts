import type {
  ErreursEpargne, FormulaireEpargne, LigneAnnuelle, ParametresEpargne, ProduitSimulateur, ResultatEpargne,
} from '@/types/simulateur';

// V1 : produits déclarés en dur, ils passeront en base dans une version suivante
export const PRODUITS: ProduitSimulateur[] = [
  {
    id: 'epargne-immobiliere',
    operation: 'epargne',
    nom: 'Épargne immobilière',
    description: 'Constituer un capital pour un projet immobilier',
  },
];

// Taux annuels proposés, en % : de 0,5 à 10 par pas de 0,5
export const TAUX_PROPOSES = Array.from({ length: 20 }, (_, i) => (i + 1) / 2);

const MONTANT_MAX = 1_000_000_000;
const DUREE_MAX_MOIS = 360;

export function formatFcfa(montant: number): string {
  return `${montant.toLocaleString('fr-FR')} FCFA`;
}

export function formatDuree(dureeMois: number): string {
  const annees = Math.floor(dureeMois / 12);
  const mois = dureeMois % 12;
  return [annees > 0 && `${annees} an${annees > 1 ? 's' : ''}`, mois > 0 && `${mois} mois`]
    .filter(Boolean)
    .join(' et ');
}

// Entier positif, espaces de présentation acceptés (« 1 000 000 ») ; NaN si la saisie est invalide
function lireEntier(texte: string): number {
  const chiffres = texte.replace(/\s/g, '');
  return /^\d+$/.test(chiffres) ? Number(chiffres) : NaN;
}

export function validerFormulaire(
  formulaire: FormulaireEpargne
): { ok: true; parametres: ParametresEpargne } | { ok: false; erreurs: ErreursEpargne } {
  const erreurs: ErreursEpargne = {};

  const lireMontant = (champ: 'versementInitial' | 'versementMensuel') => {
    const montant = lireEntier(formulaire[champ]);
    if (!(montant >= 1 && montant <= MONTANT_MAX)) {
      erreurs[champ] = `Saisissez un montant entier, de 1 à ${formatFcfa(MONTANT_MAX)}`;
    }
    return montant;
  };

  const versementInitial = formulaire.modeVersement === 'mensuel' ? 0 : lireMontant('versementInitial');
  const versementMensuel = formulaire.modeVersement === 'unique' ? 0 : lireMontant('versementMensuel');

  const tauxAnnuel = Number(formulaire.tauxAnnuel);
  if (!TAUX_PROPOSES.includes(tauxAnnuel)) erreurs.tauxAnnuel = 'Sélectionnez un taux';

  const dureeMois = lireEntier(formulaire.duree) * (formulaire.uniteDuree === 'annees' ? 12 : 1);
  if (!(dureeMois >= 1 && dureeMois <= DUREE_MAX_MOIS)) {
    erreurs.duree = `Saisissez une durée entière, de 1 mois à ${DUREE_MAX_MOIS / 12} ans`;
  }

  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs };

  return {
    ok: true,
    parametres: { versementInitial, versementMensuel, tauxAnnuel, dureeMois, modeInteret: formulaire.modeInteret },
  };
}

// Versements mensuels en début de mois. Les intérêts sont arrondis au FCFA à la fin de chaque
// année, et les totaux sont la somme des lignes : le tableau affiché tombe toujours juste.
export function simulerEpargne(parametres: ParametresEpargne): ResultatEpargne {
  const { versementInitial, versementMensuel, tauxAnnuel, dureeMois, modeInteret } = parametres;
  const tauxCentiemes = Math.round(tauxAnnuel * 100);
  const lignes: LigneAnnuelle[] = [];
  let totalVerse = 0;
  let totalInterets = 0;

  for (let debut = 0; debut < dureeMois; debut += 12) {
    const mois = Math.min(12, dureeMois - debut);
    const verseAvant = totalVerse;
    // Composé : les intérêts des années précédentes produisent à leur tour des intérêts
    const interetsCapitalises = modeInteret === 'compose' ? totalInterets : 0;
    let sommeSoldes = 0;

    if (debut === 0) totalVerse += versementInitial;
    for (let m = 0; m < mois; m++) {
      totalVerse += versementMensuel;
      sommeSoldes += totalVerse + interetsCapitalises;
    }

    // Une seule division, à la fin, pour ne pas fausser l'arrondi.
    // 120 000 = 12 mois × 100 (pourcentage) × 100 (centièmes)
    const interets = Math.round((sommeSoldes * tauxCentiemes) / 120_000);
    totalInterets += interets;

    lignes.push({
      annee: debut / 12 + 1,
      mois,
      versements: totalVerse - verseAvant,
      interets,
      interetsCumules: totalInterets,
      capitalFin: totalVerse + totalInterets,
    });
  }

  return { parametres, lignes, totalVerse, totalInterets, capitalFinal: totalVerse + totalInterets };
}
