// Comparaison insensible à la casse et aux accents (« procedure » trouve « Procédures »)
export const normaliser = (texte: string) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
