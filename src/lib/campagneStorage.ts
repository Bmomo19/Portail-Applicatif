import fs from 'fs';
import path from 'path';

export { MAX_VIDEO_SIZE } from '@/utils/campagne';

export const VIDEO_DIR = process.env.VIDEO_DIR || 'C:\\VideoCampagne';

// Types MIME servis à la lecture. Plus large que UPLOAD_VIDEO_EXTENSIONS pour que
// les vidéos uploadées avant la restriction des formats restent diffusables.
export const ALLOWED_VIDEO_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
};

// path.basename empêche toute tentative de traversée de répertoire (../..)
export function resolveVideoPath(fileName: string): string {
  return path.join(VIDEO_DIR, path.basename(fileName));
}

// Supprime un fichier vidéo ; un fichier déjà absent n'est pas une erreur
export async function removeVideo(fileName: string): Promise<void> {
  await fs.promises.unlink(resolveVideoPath(fileName)).catch(() => {});
}
