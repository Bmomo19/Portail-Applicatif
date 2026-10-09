// Constantes du module Campagnes partagées entre le client et le serveur (aucune dépendance Node)

// Formats lisibles nativement par les navigateurs : on refuse les autres à l'upload
export const UPLOAD_VIDEO_EXTENSIONS = ['.mp4', '.webm'];

export const MAX_VIDEO_SIZE = 500 * 1024 * 1024; // 500 Mo

export { EMAIL_REGEX } from '@/utils/validation';
export { getExtension } from '@/utils/file';
