export interface ProcedureCategorie {
  id: number;
  name: string;
  count: number; // nombre de procédures (actives côté public, toutes côté admin)
}

export interface Procedure {
  id: number;
  reference: string;
  titre: string;
  description: string | null;
  categorieId: number;
  categorieNom: string;
  version: string;
  telechargementAutorise: boolean;
  dateVersion: string;
  isactif?: boolean;
  userVersion?: string | null;
  userSaisie?: string | null;
  dateSaisie?: string;
  userModif?: string | null;
  dateModif?: string | null;
  nbVersionsArchivees?: number;
}

export interface ProcedureVersion {
  id: number;
  version: string;
  userVersion: string | null;
  dateVersion: string;
  dateArchive: string;
}
