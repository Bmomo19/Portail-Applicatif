import { fileStartsWith, removeStoredFile, resolveStoredPath } from '@/lib/fileStorage';
import { ReceivedUpload, formatSize } from '@/lib/upload';
import { RowDataPacket } from 'mysql2';
import { PDF_EXTENSIONS, PDF_MAX_SIZE } from '@/utils/procedure';

export const PROCEDURE_DIR = process.env.PROCEDURE_DIR || 'C:\\ProcedurePdf';

export function resolvePdfPath(fileName: string): string {
  return resolveStoredPath(PROCEDURE_DIR, fileName);
}

export async function removePdf(fileName: string): Promise<void> {
  await removeStoredFile(PROCEDURE_DIR, fileName);
}

// Colonnes exposées aux utilisateurs (pas d'email d'auteur ni de chemin de fichier)
export const PUBLIC_PROCEDURE_COLUMNS = `
    p.id, p.reference, p.titre, p.description, p.categorieId, c.nom AS categorieNom,
    p.version, p.telechargementAutorise, p.dateVersion`;

// MySQL renvoie les TINYINT comme des nombres (0/1) : conversion en booléens JS
export function mapProcedureRow(row: RowDataPacket): RowDataPacket {
  return {
    ...row,
    ...(row.isactif !== undefined && { isactif: Boolean(row.isactif) }),
    telechargementAutorise: Boolean(row.telechargementAutorise),
  };
}

// Nom de fichier proposé au téléchargement : la référence ne contient que [A-Za-z0-9._-]
export function pdfDownloadName(reference: string, version: string): string {
  return `${reference}_v${version}.pdf`;
}

// Contrôles communs après réception d'un PDF (création et nouvelle version).
// Renvoie l'erreur à retourner au client, ou null si le fichier est valide.
export async function checkPdfUpload(upload: ReceivedUpload): Promise<{ error: string; status: number } | null> {
  if (upload.tooLarge) {
    return { error: `Le PDF dépasse la taille maximale autorisée (${formatSize(PDF_MAX_SIZE)})`, status: 413 };
  }
  if (!upload.originalName) {
    return { error: 'Le fichier PDF est requis', status: 400 };
  }
  if (!upload.fileName) {
    return { error: 'Format non supporté : seuls les fichiers PDF sont acceptés', status: 400 };
  }
  if (!(await fileStartsWith(resolvePdfPath(upload.fileName), '%PDF-'))) {
    return { error: 'Le fichier n\'est pas un PDF valide', status: 400 };
  }
  return null;
}

export const PDF_UPLOAD_OPTIONS = {
  fieldName: 'fichier',
  extensions: PDF_EXTENSIONS,
  maxSize: PDF_MAX_SIZE,
  dir: PROCEDURE_DIR,
};
