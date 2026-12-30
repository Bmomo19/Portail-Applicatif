import type {
  ErreursEpargne, FormulaireEpargne, LigneAnnuelle, ParametresEpargne, ProduitEpargne, ResultatEpargne,
} from '@/types/simulateur';

// Types déclarés en dur, ils passeront en base dans une version suivante.
// ATTENTION : hors épargne immobilière, taux et limites sont PROVISOIRES.
// À remplacer par les valeurs du métier avant la mise en service.
export const PRODUITS_EPARGNE: ProduitEpargne[] = [
  {
    id: 'epargne-immobiliere',
    nom: 'Épargne immobilière',
    description: 'Constituer un capital pour un projet immobilier',
    tauxMin: 0.5, tauxMax: 10, tauxPas: 0.5,
    dureeMinMois: 1, dureeMaxMois: 360,
    versementInitialMin: 1, versementMensuelMin: 1, montantMax: 1_000_000_000,
    modesVersement: ['unique', 'mensuel', 'mixte'],
  },
  {
    id: 'epargne-retraite',
    nom: 'Épargne retraite',
    description: 'Préparer sa retraite sur le long terme',
    tauxMin: 3, tauxMax: 7, tauxPas: 0.5,
    dureeMinMois: 60, dureeMaxMois: 360,
    versementInitialMin: 50_000, versementMensuelMin: 5_000, montantMax: 1_000_000_000,
    modesVersement: ['unique', 'mensuel', 'mixte'],
  },
  {
    id: 'epargne-etudes',
    nom: 'Épargne études',
    description: 'Financer les études des enfants',
    tauxMin: 2.5, tauxMax: 6, tauxPas: 0.5,
    dureeMinMois: 24, dureeMaxMois: 216,
    versementInitialMin: 25_000, versementMensuelMin: 5_000, montantMax: 1_000_000_000,
    modesVersement: ['unique', 'mensuel', 'mixte'],
  },
  {
    id: 'epargne-projet',
    nom: 'Épargne projet',
    description: 'Financer un projet à court ou moyen terme',
    tauxMin: 1, tauxMax: 5, tauxPas: 0.5,
    dureeMinMois: 3, dureeMaxMois: 60,
    versementInitialMin: 10_000, versementMensuelMin: 5_000, montantMax: 1_000_000_000,
    modesVersement: ['unique', 'mensuel', 'mixte'],
  },
  {
    id: 'depot-a-terme',
    nom: 'Dépôt à terme',
    description: 'Placer une somme en une fois pour une durée fixe',
    tauxMin: 2, tauxMax: 6, tauxPas: 0.5,
    dureeMinMois: 3, dureeMaxMois: 60,
    versementInitialMin: 500_000, versementMensuelMin: 0, montantMax: 1_000_000_000,
    modesVersement: ['unique'],
  },
];

// Part du nombre de pas plutôt que d'additions successives, qui dérivent (0,1 + 0,2 ≠ 0,3)
export function tauxProposes({ tauxMin, tauxMax, tauxPas }: ProduitEpargne): number[] {
  const nombre = Math.round((tauxMax - tauxMin) / tauxPas) + 1;
  return Array.from({ length: nombre }, (_, i) => Math.round((tauxMin + i * tauxPas) * 100) / 100);
}

function tauxAutorise(taux: string, produit: ProduitEpargne): boolean {
  return tauxProposes(produit).map(String).includes(taux);
}

// Changement de type : la saisie est conservée, sauf ce que le nouveau type n'autorise pas
export function adapterFormulaire(formulaire: FormulaireEpargne, produit: ProduitEpargne): FormulaireEpargne {
  return {
    ...formulaire,
    tauxAnnuel: tauxAutorise(formulaire.tauxAnnuel, produit) ? formulaire.tauxAnnuel : '',
    modeVersement: produit.modesVersement.includes(formulaire.modeVersement)
      ? formulaire.modeVersement
      : produit.modesVersement[0],
  };
}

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

// Limites affichées sous les champs et reprises dans les messages d'erreur
export function decrireLimites(produit: ProduitEpargne) {
  const montant = (min: number) => `de ${min.toLocaleString('fr-FR')} à ${formatFcfa(produit.montantMax)}`;
  return {
    versementInitial: montant(produit.versementInitialMin),
    versementMensuel: montant(produit.versementMensuelMin),
    duree: `de ${formatDuree(produit.dureeMinMois)} à ${formatDuree(produit.dureeMaxMois)}`,
  };
}

// Entier positif, espaces de présentation acceptés (« 1 000 000 ») ; NaN si la saisie est invalide
function lireEntier(texte: string): number {
  const chiffres = texte.replace(/\s/g, '');
  return /^\d+$/.test(chiffres) ? Number(chiffres) : NaN;
}

export function validerFormulaire(
  formulaire: FormulaireEpargne,
  produit: ProduitEpargne
): { ok: true; parametres: ParametresEpargne } | { ok: false; erreurs: ErreursEpargne } {
  const erreurs: ErreursEpargne = {};
  const limites = decrireLimites(produit);

  if (!produit.modesVersement.includes(formulaire.modeVersement)) {
    erreurs.modeVersement = 'Ce mode de versement n\'est pas proposé pour ce type d\'épargne';
  }

  const lireMontant = (champ: 'versementInitial' | 'versementMensuel', min: number) => {
    const montant = lireEntier(formulaire[champ]);
    if (!(montant >= min && montant <= produit.montantMax)) {
      erreurs[champ] = `Saisissez un montant entier, ${limites[champ]}`;
    }
    return montant;
  };

  const versementInitial = formulaire.modeVersement === 'mensuel' ? 0 : lireMontant('versementInitial', produit.versementInitialMin);
  const versementMensuel = formulaire.modeVersement === 'unique' ? 0 : lireMontant('versementMensuel', produit.versementMensuelMin);

  const tauxAnnuel = Number(formulaire.tauxAnnuel);
  if (!tauxAutorise(formulaire.tauxAnnuel, produit)) erreurs.tauxAnnuel = 'Sélectionnez un taux';

  const dureeMois = lireEntier(formulaire.duree) * (formulaire.uniteDuree === 'annees' ? 12 : 1);
  if (!(dureeMois >= produit.dureeMinMois && dureeMois <= produit.dureeMaxMois)) {
    erreurs.duree = `Saisissez une durée entière, ${limites.duree}`;
  }

  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs };

  return {
    ok: true,
    parametres: { versementInitial, versementMensuel, tauxAnnuel, dureeMois, modeInteret: formulaire.modeInteret },
  };
}

// Côté serveur : reconstruit une saisie à partir de paramètres reçus en JSON, pour la contrôler
// avec validerFormulaire, donc avec exactement les mêmes règles que l'écran.
// Renvoie null si la forme elle-même est invalide (champ manquant, mauvais type, mode inconnu).
export function formulaireDepuisParametres(parametres: unknown): FormulaireEpargne | null {
  if (typeof parametres !== 'object' || parametres === null) return null;
  const { versementInitial, versementMensuel, tauxAnnuel, dureeMois, modeInteret } = parametres as Record<string, unknown>;
  const nombres = [versementInitial, versementMensuel, tauxAnnuel, dureeMois];
  if (!nombres.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) return null;
  if (modeInteret !== 'simple' && modeInteret !== 'compose') return null;

  const initial = versementInitial as number;
  const mensuel = versementMensuel as number;
  return {
    modeVersement: mensuel === 0 ? 'unique' : initial === 0 ? 'mensuel' : 'mixte',
    versementInitial: String(initial),
    versementMensuel: String(mensuel),
    tauxAnnuel: String(tauxAnnuel),
    duree: String(dureeMois),
    uniteDuree: 'mois',
    modeInteret,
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
