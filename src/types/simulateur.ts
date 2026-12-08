export type Operation = 'epargne' | 'credit';
export type ModeVersement = 'unique' | 'mensuel' | 'mixte'; // mixte : dépôt initial + mensuel
export type ModeInteret = 'simple' | 'compose';
export type UniteDuree = 'mois' | 'annees';

export interface ProduitSimulateur {
  id: string;
  operation: Operation;
  nom: string;
  description: string;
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
