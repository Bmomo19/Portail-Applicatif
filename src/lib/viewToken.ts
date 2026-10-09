import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

// Jeton de visionnage signé (HMAC-SHA256), sans stockage en base :
// "<viewId>.<videoId>.<expiration>.<signature>". Remplace l'ancien viewId séquentiel,
// devinable et valable sans limite de durée.

const TOKEN_TTL_MS = 6 * 60 * 60 * 1000; // 6 h

let secret = process.env.CAMPAGNE_TOKEN_SECRET;
if (!secret) {
  // Sans secret configuré, les jetons sont invalidés à chaque redémarrage :
  // le visiteur doit simplement renvoyer le formulaire (pré-rempli).
  console.warn('CAMPAGNE_TOKEN_SECRET non défini : secret de visionnage aléatoire généré pour ce processus');
  secret = randomBytes(32).toString('hex');
}

function sign(payload: string): string {
  return createHmac('sha256', secret as string).update(payload).digest('base64url');
}

export function createViewToken(viewId: number, videoId: number, now = Date.now()): string {
  const payload = `${viewId}.${videoId}.${now + TOKEN_TTL_MS}`;
  return `${payload}.${sign(payload)}`;
}

// Renvoie le viewId si le jeton est authentique, non expiré et émis pour cette vidéo
export function verifyViewToken(token: string | null | undefined, videoId: number, now = Date.now()): number | null {
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 4) return null;

  const [viewId, tokenVideoId, expiresAt, signature] = parts;
  const expected = Buffer.from(sign(`${viewId}.${tokenVideoId}.${expiresAt}`));
  const received = Buffer.from(signature);

  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  if (Number(tokenVideoId) !== videoId || Number(expiresAt) < now) return null;

  const id = Number(viewId);
  return Number.isInteger(id) && id > 0 ? id : null;
}
