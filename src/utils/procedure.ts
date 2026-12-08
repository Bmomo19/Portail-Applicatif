// Constantes et règles du module Procédures, partagées entre le client et le serveur

export const PDF_EXTENSIONS = ['.pdf'];

export const PDF_MAX_SIZE = 50 * 1024 * 1024; // 50 Mo

// Code de direction utilisé dans la référence : majuscules sans accents, chiffres et tirets
// (« DSI » → DSI, « Ressources humaines » → RESSOURCES-HUMAINES)
export function directionCode(nomDirection: string): string {
  const code = nomDirection
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .slice(0, 30)
    .replace(/^-+|-+$/g, '');
  return code || 'DIR';
}

// Référence attribuée automatiquement à la création : PROC-<direction>-<numéro sur 3 chiffres>
export function formatReference(nomDirection: string, numero: number): string {
  return `PROC-${directionCode(nomDirection)}-${String(numero).padStart(3, '0')}`;
}

// Ex. 1, 1.0, 2.3.1
export const VERSION_REGEX = /^\d{1,4}(\.\d{1,4}){0,2}$/;

// Version suivante proposée à l'admin : incrémente le dernier nombre (1.2 → 1.3, 1.9 → 1.10)
export function nextVersion(version: string): string {
  if (!VERSION_REGEX.test(version)) return '';
  const parts = version.split('.').map(Number);
  parts[parts.length - 1] += 1;
  return parts.join('.');
}
