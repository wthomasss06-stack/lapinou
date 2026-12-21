// Contrat de l'analytique maison entre le navigateur, la route Next (Vercel) et l'API Express (Render).
// Port de l'analytique du site de Meera (boutique) adapté à Chez Florence.
//
// LISTES FERMÉES : le serveur refuse tout type d'événement et tout identifiant de bouton absent d'ici. Rien de libre
// (pas de texte saisi, pas de nom, pas de téléphone, pas de donnée de réservation) ne peut donc être enregistré.
//
// ⚠️ Miroir côté API : api/src/lib/analytics.js — api/test/analytics.test.js vérifie que les deux listes restent identiques.

/** Étapes du parcours de réservation (sans donnée client, sans lien avec une réservation). */
export const FUNNEL_EVENTS = ['rabbit_view', 'reserve_started', 'reservation_submitted'] as const
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number]

export const TRACK_EVENT_TYPES = ['page_view', 'click', 'heartbeat', ...FUNNEL_EVENTS] as const
export type TrackEventType = (typeof TRACK_EVENT_TYPES)[number]

/** Types enregistrés en base (la visite s'ouvre côté serveur ; le signal d'activité ne crée pas de ligne). */
export const STORED_EVENT_TYPES = ['visit_start', 'page_view', 'click', ...FUNNEL_EVENTS] as const
export type StoredEventType = (typeof STORED_EVENT_TYPES)[number]

/** Boutons et liens du site public suivis : l'attribut `data-track="…"` doit porter l'une de ces valeurs. */
export const TRACK_TARGETS = [
  'header_menu',
  'header_whatsapp',
  'menu_link',
  'hero_cta',
  'rabbit_card',
  'reserve_open',
  'reserve_submit',
  'cta_reserve',
  'cta_whatsapp',
  'sticky_cta',
  'contact_whatsapp',
  'footer_whatsapp',
  'footer_call',
  'footer_link',
] as const
export type TrackTarget = (typeof TRACK_TARGETS)[number]

const TARGET_SET: ReadonlySet<string> = new Set(TRACK_TARGETS)
const TYPE_SET: ReadonlySet<string> = new Set(TRACK_EVENT_TYPES)

export const isTrackTarget = (value: unknown): value is TrackTarget => typeof value === 'string' && TARGET_SET.has(value)
export const isTrackEventType = (value: unknown): value is TrackEventType => typeof value === 'string' && TYPE_SET.has(value)

/** Chemins du site (même origine) : le navigateur n'appelle jamais directement l'API Render. */
export const TRACK_API_PATH = '/api/track'
export const TRACK_ARRIVAL_API_PATH = '/api/track/arrival'
export const TRACK_FORGET_API_PATH = '/api/track/forget'

/** Événement navigateur par lequel un composant signale une étape du parcours (sans importer le traqueur). */
export const TRACK_BROWSER_EVENT = 'lapinou:track'
/** Événement navigateur émis quand le visiteur accepte ou refuse la mesure (bandeau, page confidentialité). */
export const CONSENT_BROWSER_EVENT = 'lapinou:consent'

export const VISITOR_COOKIE_NAME = 'lapinou_vid'
export const CONSENT_COOKIE_NAME = 'lapinou_consent'
/** Clé localStorage historique du bandeau (conservée : les visiteurs qui ont déjà répondu ne revoient pas le bandeau). */
export const CONSENT_STORAGE_KEY = 'lapinou_cookie_consent'
/** Identifiant aléatoire : 32 caractères hexadécimaux (128 bits). */
export const VISITOR_KEY_PATTERN = /^[0-9a-f]{32}$/

export const TRACK_LIMITS = { path: 200, utm: 40, referrerHost: 80, heartbeatMaxSeconds: 40 } as const
export const TRACK_BODY_MAX_BYTES = 2_000
export const ANALYTICS_HEARTBEAT_SECONDS = 15
export const ANALYTICS_VISITOR_COOKIE_DAYS = 90
export const CONSENT_COOKIE_DAYS = 365

/** Pages jamais mesurées : back-office et API. */
export const NEVER_TRACKED_PREFIXES = ['/admin', '/api'] as const
