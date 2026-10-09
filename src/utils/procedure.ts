// Constantes et règles du module Procédures, partagées entre le client et le serveur

export const PDF_EXTENSIONS = ['.pdf'];

export const PDF_MAX_SIZE = 50 * 1024 * 1024; // 50 Mo

// Ex. PROC-RH-001 : lettres, chiffres, point, tiret et tiret bas
export const REFERENCE_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,49}$/;

// Ex. 1, 1.0, 2.3.1
export const VERSION_REGEX = /^\d{1,4}(\.\d{1,4}){0,2}$/;

// Version suivante proposée à l'admin : incrémente le dernier nombre (1.2 → 1.3, 1.9 → 1.10)
export function nextVersion(version: string): string {
  if (!VERSION_REGEX.test(version)) return '';
  const parts = version.split('.').map(Number);
  parts[parts.length - 1] += 1;
  return parts.join('.');
}
