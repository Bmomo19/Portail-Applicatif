// Utilitaires fichiers partagés entre le client et le serveur (aucune dépendance Node)

export function getExtension(fileName: string): string {
  const index = fileName.lastIndexOf('.');
  return index === -1 ? '' : fileName.slice(index).toLowerCase();
}
