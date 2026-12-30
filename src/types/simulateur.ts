export type Operation = 'epargne' | 'credit';
export type ModeVersement = 'unique' | 'mensuel' | 'mixte'; // mixte : dépôt initial + mensuel
export type ModeInteret = 'simple' | 'compose';
export type UniteDuree = 'mois' | 'annees';

// Un champ par future colonne en base. Taux en % par an, montants en FCFA.
export interface ProduitEpargne {
  id: string;
  nom: string;
  description: string;
  tauxMin: number;
  tauxMax: number;
  tauxPas: number;
  dureeMinMois: number;
  dureeMaxMois: number;
  versementInitialMin: number;
  versementMensuelMin: number; // sans effet si seul le versement en une fois est autorisé
  montantMax: number;
  modesVersement: ModeVersement[];
}

// Saisie brute : du texte, tant qu'elle n'a pas été validée
export interface FormulaireEpargne {
  modeVersement: ModeVersement;
  versementInitial: string;
  versementMensuel: string;
  tauxAnnuel: string;
  duree: string;
  uniteDuree: UniteDuree;
  modeInteret: ModeInteret;
}

export type ErreursEpargne = Partial<Record<keyof FormulaireEpargne, string>>;

export interface ParametresEpargne {
  versementInitial: number; // FCFA, 0 si mensuel uniquement
  versementMensuel: number; // FCFA, 0 si versement en une fois
  tauxAnnuel: number;       // en pourcentage, ex. 5.5
  dureeMois: number;
  modeInteret: ModeInteret;
}

export interface LigneAnnuelle {
  annee: number;
  mois: number; // 12, ou moins pour une dernière année incomplète
  versements: number;
  interets: number;
  interetsCumules: number;
  capitalFin: number;
}

export interface ResultatEpargne {
  parametres: ParametresEpargne;
  lignes: LigneAnnuelle[];
  totalVerse: number;
  totalInterets: number;
  capitalFinal: number;
}
