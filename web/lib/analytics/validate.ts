import { TRACK_EVENT_TYPES, TRACK_LIMITS, VISITOR_KEY_PATTERN, isTrackEventType, isTrackTarget, type TrackEventType } from '@/lib/analytics/events'

// Validation du corps envoyé par le navigateur à /api/track : aucune clé inconnue, aucune chaîne libre au-delà des
// champs bornés ci-dessous, et un bouton doit porter un identifiant de la liste fermée.

export interface TrackBody {
  visitorKey: string
  type: TrackEventType
  path?: string
  target?: string
  utmSource?: string
  referrer?: string
  /** Secondes d'activité écoulées depuis le signal précédent (signal d'activité seulement). */
  seconds?: number
}

const ALLOWED_KEYS: ReadonlySet<string> = new Set(['visitorKey', 'type', 'path', 'target', 'utmSource', 'referrer', 'seconds'])

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const optionalString = (value: unknown, max: number): string | undefined | null => {
  if (value === undefined) return undefined
  return typeof value === 'string' && value.length <= max ? value : null
}

export function parseTrackBody(raw: unknown): ParseResult<TrackBody> {
  if (!isPlainObject(raw)) return { ok: false, error: 'Corps invalide.' }
  for (const key of Object.keys(raw)) if (!ALLOWED_KEYS.has(key)) return { ok: false, error: `Champ inconnu : ${key}.` }

  const { visitorKey, type } = raw
  if (typeof visitorKey !== 'string' || !VISITOR_KEY_PATTERN.test(visitorKey)) return { ok: false, error: 'Identifiant de visiteur invalide.' }
  if (!isTrackEventType(type)) return { ok: false, error: `Type inconnu (attendu : ${TRACK_EVENT_TYPES.join(', ')}).` }

  const path = optionalString(raw.path, 300)
  const target = optionalString(raw.target, 40)
  const utmSource = optionalString(raw.utmSource, TRACK_LIMITS.utm * 2)
  const referrer = optionalString(raw.referrer, 300)
  if (path === null || target === null || utmSource === null || referrer === null) return { ok: false, error: 'Champ texte invalide.' }

  let seconds: number | undefined
  if (raw.seconds !== undefined) {
    if (typeof raw.seconds !== 'number' || !Number.isInteger(raw.seconds) || raw.seconds < 0 || raw.seconds > TRACK_LIMITS.heartbeatMaxSeconds) {
      return { ok: false, error: 'Durée invalide.' }
    }
    seconds = raw.seconds
  }

  if (type === 'click' && !isTrackTarget(target)) return { ok: false, error: 'Identifiant de bouton inconnu.' }
  if ((type === 'page_view' || type === 'rabbit_view') && !path) return { ok: false, error: 'Page manquante.' }

  return { ok: true, value: { visitorKey, type, path, target, utmSource, referrer, seconds } }
}

/** Corps de /api/track/arrival et /api/track/forget : seulement l'identifiant du navigateur. */
export function parseVisitorKeyBody(raw: unknown): ParseResult<{ visitorKey: string }> {
  if (!isPlainObject(raw)) return { ok: false, error: 'Corps invalide.' }
  const keys = Object.keys(raw)
  if (keys.length !== 1 || keys[0] !== 'visitorKey') return { ok: false, error: 'Corps invalide.' }
  const { visitorKey } = raw
  if (typeof visitorKey !== 'string' || !VISITOR_KEY_PATTERN.test(visitorKey)) return { ok: false, error: 'Identifiant de visiteur invalide.' }
  return { ok: true, value: { visitorKey } }
}
