import { createHash } from 'node:crypto'
import { isBot } from '@/lib/analytics/classify'
import { readConsentFromCookieHeader } from '@/lib/analytics/consent'
import { TRACK_BODY_MAX_BYTES } from '@/lib/analytics/events'

// Helpers des routes /api/track* (exécutées sur Vercel). Le navigateur ne parle qu'à son propre site : c'est cette
// route qui lit la géolocalisation approximative (en-têtes Vercel, que l'API Render ne reçoit pas) puis relaie à
// l'API Express avec un secret partagé. L'adresse IP n'est jamais transmise : seulement un hachage salé, pour la
// limitation de débit (jamais enregistré en base).

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'
const FORWARD_TIMEOUT_MS = 10_000

/** Mesure coupée sur ce déploiement : NEXT_PUBLIC_ANALYTICS_ENABLED=0 (rien n'est collecté, la route répond « ignoré »). */
export const ANALYTICS_ENABLED = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== '0'

/** Même origine uniquement : refuse un autre site qui poserait des données à la place d'un visiteur. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host === request.headers.get('host')
  } catch {
    return false
  }
}

/** Conditions communes de collecte : mesure activée, consentement « accepté » (cookie), pas un robot. */
export function mayCollect(headers: Pick<Headers, 'get'>): boolean {
  if (!ANALYTICS_ENABLED) return false
  if (readConsentFromCookieHeader(headers.get('cookie')) !== 'granted') return false
  return !isBot(headers.get('user-agent'))
}

export function getClientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
}

/** Hachage salé de l'IP — uniquement pour limiter le débit côté API, jamais stocké. */
export function hashIp(ip: string): string {
  const salt = process.env.TRACK_SHARED_SECRET || 'dev'
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32)
}

/** Lit le corps JSON avec une taille maximale ; null si trop gros, vide ou illisible. */
export async function readJsonBody(request: Request): Promise<unknown | null> {
  try {
    const text = await request.text()
    if (!text || text.length > TRACK_BODY_MAX_BYTES) return null
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * Relaie à l'API Express. Ne lève jamais : la mesure ne doit jamais casser (ni ralentir) le site. Sans secret
 * partagé configuré en production, on n'envoie rien (l'API refuserait de toute façon).
 */
export async function forwardToApi(path: string, payload: Record<string, unknown>, ipHash: string): Promise<boolean> {
  const secret = process.env.TRACK_SHARED_SECRET
  if (!secret && process.env.NODE_ENV === 'production') {
    console.warn('[track] TRACK_SHARED_SECRET manquant — événement ignoré')
    return false
  }
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-track-secret': secret ?? '', 'x-visitor-ip-hash': ipHash },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS),
      cache: 'no-store',
    })
    return response.ok
  } catch {
    return false
  }
}
