// api/src/lib/analytics.js
// ═══════════════════════════════════════════════════════════════════
//  Analytique maison — constantes, validation et calculs PURS (testés sans base).
//  Port de l'analytique du site de Meera adapté à Chez Florence.
//
//  ⚠️ LISTES FERMÉES : miroir de web/lib/analytics/events.ts. Le test
//  api/test/analytics.test.js vérifie que les deux fichiers restent identiques.
//  Les jours sont des jours d'Abidjan (UTC+0 toute l'année).
// ═══════════════════════════════════════════════════════════════════

const FUNNEL_EVENTS = ['rabbit_view', 'reserve_started', 'reservation_submitted']
const TRACK_EVENT_TYPES = ['page_view', 'click', 'heartbeat', ...FUNNEL_EVENTS]
const STORED_EVENT_TYPES = ['visit_start', 'page_view', 'click', ...FUNNEL_EVENTS]

const TRACK_TARGETS = [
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
]

const TARGET_LABELS = {
  header_menu: 'Menu (en-tête)',
  header_whatsapp: 'Commander (en-tête)',
  menu_link: 'Lien du menu',
  hero_cta: 'Bouton de l’accueil (hero)',
  rabbit_card: 'Carte lapin',
  reserve_open: 'Réserver (ouvrir le formulaire)',
  reserve_submit: 'Réserver (confirmer)',
  cta_reserve: 'Choisir mon lapin (section 07)',
  cta_whatsapp: 'WhatsApp (section 07)',
  sticky_cta: 'WhatsApp (barre mobile)',
  contact_whatsapp: 'WhatsApp (contact)',
  footer_whatsapp: 'WhatsApp (pied de page)',
  footer_call: 'Appel (pied de page)',
  footer_link: 'Lien du pied de page',
}

const EVENT_LABELS = {
  visit_start: 'Arrivée sur le site',
  page_view: 'Page vue',
  click: 'Bouton touché',
  rabbit_view: 'Fiche lapin vue',
  reserve_started: 'Réservation ouverte',
  reservation_submitted: 'Réservation envoyée',
}

const FUNNEL_STEPS = [
  { key: 'rabbit_view', label: 'Ont vu un lapin' },
  { key: 'reserve_started', label: 'Ont ouvert la réservation' },
  { key: 'reservation_submitted', label: 'Ont envoyé la réservation' },
]

const VISITOR_KEY_PATTERN = /^[0-9a-f]{32}$/
const TRACK_LIMITS = { path: 200, utm: 40, source: 120, place: 80, device: 40, browser: 60, heartbeatMaxSeconds: 40 }
const TRACK_RATE_LIMIT = { limit: 300, windowSeconds: 600 }
const SESSION_GAP_MINUTES = 30
const DETAIL_RETENTION_DAYS = 90
const ALERT_DAILY_CAP = 40
const MAX_PAGE_SECONDS = 30 * 60
const NEVER_TRACKED_PREFIXES = ['/admin', '/api']

const TARGET_SET = new Set(TRACK_TARGETS)
const TYPE_SET = new Set(TRACK_EVENT_TYPES)
const isTrackTarget = (value) => typeof value === 'string' && TARGET_SET.has(value)
const isTrackEventType = (value) => typeof value === 'string' && TYPE_SET.has(value)

// ─── Nettoyage des champs reçus de la route Next (ne jamais faire confiance, même au relais) ─────

const SAFE_PATH = /^\/[A-Za-z0-9/_\-.%~]*$/

/** Chemin à enregistrer : sans paramètre ni fragment, jamais le back-office ni l'API. null = page jamais mesurée. */
function sanitizePath(raw) {
  if (typeof raw !== 'string') return null
  const withoutQuery = raw.split(/[?#]/)[0] || ''
  if (withoutQuery.length === 0 || withoutQuery.length > TRACK_LIMITS.path || !SAFE_PATH.test(withoutQuery)) return null
  const path = withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, '') || '/' : withoutQuery
  if (NEVER_TRACKED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return null
  return path
}

/** Texte court sans caractère de contrôle ni chevron ; null si vide. */
function cleanText(value, max) {
  if (typeof value !== 'string') return null
  const text = value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max)
  return text || null
}

const SOURCE_PATTERN = /^[a-z0-9_.:-]{1,120}$/i

function cleanSource(value) {
  const text = cleanText(value, TRACK_LIMITS.source)
  return text && SOURCE_PATTERN.test(text) ? text : 'direct'
}

/**
 * Valide le corps relayé par la route Next /api/track. Retourne { ok: true, value } ou { ok: false, error }.
 * Liste fermée : type d'événement et bouton hors liste → refus.
 */
function parseCollectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Corps invalide.' }
  const { visitorKey, type } = body
  if (typeof visitorKey !== 'string' || !VISITOR_KEY_PATTERN.test(visitorKey)) return { ok: false, error: 'Identifiant de visiteur invalide.' }
  if (!isTrackEventType(type)) return { ok: false, error: 'Type d’événement inconnu.' }

  const path = body.path == null ? null : sanitizePath(body.path)
  const target = body.target == null ? null : body.target
  if (type === 'click' && !isTrackTarget(target)) return { ok: false, error: 'Identifiant de bouton inconnu.' }
  if ((type === 'page_view' || type === 'rabbit_view') && !path) return { ok: false, error: 'Page manquante ou non mesurée.' }

  let seconds = 0
  if (body.seconds != null) {
    if (!Number.isInteger(body.seconds) || body.seconds < 0 || body.seconds > TRACK_LIMITS.heartbeatMaxSeconds) return { ok: false, error: 'Durée invalide.' }
    seconds = body.seconds
  }

  const geo = body.geo && typeof body.geo === 'object' ? body.geo : {}
  return {
    ok: true,
    value: {
      visitorKey,
      type,
      path,
      target: type === 'click' ? target : null,
      seconds,
      source: cleanSource(body.source),
      geo: {
        country: cleanText(geo.country, TRACK_LIMITS.place),
        region: cleanText(geo.region, TRACK_LIMITS.place),
        city: cleanText(geo.city, TRACK_LIMITS.place),
      },
      device: cleanText(body.device, TRACK_LIMITS.device),
      browser: cleanText(body.browser, TRACK_LIMITS.browser),
    },
  }
}

function parseVisitorKeyBody(body) {
  const key = body && typeof body === 'object' ? body.visitorKey : null
  if (typeof key !== 'string' || !VISITOR_KEY_PATTERN.test(key)) return { ok: false, error: 'Identifiant de visiteur invalide.' }
  return { ok: true, value: { visitorKey: key } }
}

// ─── Libellés ────────────────────────────────────────────────────────────────

const SOURCE_LABELS = { direct: 'Accès direct', google: 'Google', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', whatsapp: 'WhatsApp' }

/** Libellé lisible d'une provenance enregistrée. */
function sourceLabel(source) {
  if (!source) return 'Accès direct'
  if (SOURCE_LABELS[source]) return SOURCE_LABELS[source]
  if (source.startsWith('site:')) return `Site : ${source.slice(5)}`
  if (source.startsWith('moteur:')) return `Moteur de recherche : ${source.slice(7)}`
  return `Lien balisé : ${source}`
}

/** « Azaguié, Lagunes, Côte d’Ivoire » : les éléments connus seulement. */
function formatGeo({ city, region, country }) {
  return [city, region && region !== city ? region : null, country].filter(Boolean).join(', ') || 'Zone inconnue'
}

/** Objet de l'alerte email : province (ou ville) et pays. */
function subjectPlace({ city, region, country }) {
  return [region || city, country].filter(Boolean).join(', ') || 'zone inconnue'
}

// ─── Calculs de l'onglet Analytics ───────────────────────────────────────────

const PERIOD_CHOICES = [7, 30, 90]
const DEFAULT_PERIOD = 30
const DAY_MS = 24 * 60 * 60 * 1000

/** « ?days=30 » → une période permise ; toute autre valeur retombe sur 30 jours. */
function parsePeriod(value) {
  const raw = Array.isArray(value) ? value[0] : value
  const days = Number(raw)
  return PERIOD_CHOICES.includes(days) ? days : DEFAULT_PERIOD
}

/** Minuit (heure d'Abidjan) du premier jour d'une période de `days` jours qui se termine aujourd'hui, jour courant inclus. */
function periodStart(now, days) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return new Date(today - (days - 1) * DAY_MS)
}

const dayOf = (date) => date.toISOString().slice(0, 10)

/** Les `days` jours de la période, du plus ancien au plus récent (« 2026-11-23 »). */
function dayKeys(start, days) {
  return Array.from({ length: days }, (_, index) => dayOf(new Date(start.getTime() + index * DAY_MS)))
}

/** Nombre d'éléments par jour de la période, en points de courbe { day, value }. */
function countPerDay(dates, keys) {
  const counts = new Map(keys.map((key) => [key, 0]))
  for (const date of dates) {
    const key = dayOf(date)
    if (counts.has(key)) counts.set(key, counts.get(key) + 1)
  }
  return keys.map((day) => ({ day, value: counts.get(day) || 0 }))
}

/** Nombre d'identifiants DISTINCTS par jour (par exemple les visiteurs qui ont ouvert une visite ce jour-là). */
function distinctPerDay(items, keys) {
  const known = new Set(keys)
  const byDay = new Map()
  for (const item of items) {
    const key = dayOf(item.at)
    if (!known.has(key)) continue
    if (!byDay.has(key)) byDay.set(key, new Set())
    byDay.get(key).add(item.id)
  }
  return keys.map((day) => ({ day, value: byDay.has(day) ? byDay.get(day).size : 0 }))
}

/** Moyenne arrondie par jour ; un jour sans valeur vaut 0 (pas de trou dans la courbe). */
function averagePerDay(items, keys) {
  const known = new Set(keys)
  const sums = new Map()
  for (const item of items) {
    const key = dayOf(item.at)
    if (!known.has(key)) continue
    const entry = sums.get(key) || { total: 0, count: 0 }
    entry.total += item.value
    entry.count += 1
    sums.set(key, entry)
  }
  return keys.map((day) => {
    const entry = sums.get(day)
    return { day, value: entry && entry.count > 0 ? Math.round(entry.total / entry.count) : 0 }
  })
}

/** Décompte par valeur, du plus fréquent au moins fréquent ; les valeurs vides deviennent `fallback` ; `limit` lignes au plus. */
function tally(values, { fallback, limit } = {}) {
  const counts = new Map()
  for (const value of values) {
    const label = value && String(value).trim() ? value : fallback
    if (!label) continue
    counts.set(label, (counts.get(label) || 0) + 1)
  }
  const rows = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr'))
  return limit ? rows.slice(0, limit) : rows
}

/** Moyenne arrondie, ou null s'il n'y a rien à moyenner. */
function average(values) {
  return values.length === 0 ? null : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

/** Part de `part` dans `whole`, en pour cent entier ; null si `whole` est nul (jamais de division par zéro). */
function percent(part, whole) {
  return whole <= 0 ? null : Math.round((part / whole) * 100)
}

/** Entonnoir : chaque étape est comparée à la précédente. */
function buildFunnel(steps) {
  return steps.map((step, index) => ({ ...step, fromPrevious: index === 0 ? null : percent(step.visitors, steps[index - 1].visitors) }))
}

// ─── Limitation de débit (en mémoire : l'API Render tourne en une seule instance) ─────────────

/**
 * Fenêtre glissante simple par clé. Retourne une fonction `consume(key, now?)` → { allowed, retryAfterSeconds }.
 * La table est purgée au fil de l'eau pour ne pas grossir sans limite.
 */
function createRateLimiter({ limit, windowSeconds }) {
  const hits = new Map()
  const windowMs = windowSeconds * 1000
  let lastSweep = 0

  return function consume(key, now = Date.now()) {
    if (now - lastSweep > windowMs) {
      lastSweep = now
      for (const [k, list] of hits) if (list.every((t) => now - t > windowMs)) hits.delete(k)
    }
    const recent = (hits.get(key) || []).filter((t) => now - t <= windowMs)
    if (recent.length >= limit) {
      hits.set(key, recent)
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000)) }
    }
    recent.push(now)
    hits.set(key, recent)
    return { allowed: true, retryAfterSeconds: 0 }
  }
}

module.exports = {
  FUNNEL_EVENTS,
  TRACK_EVENT_TYPES,
  STORED_EVENT_TYPES,
  TRACK_TARGETS,
  TARGET_LABELS,
  EVENT_LABELS,
  FUNNEL_STEPS,
  VISITOR_KEY_PATTERN,
  TRACK_LIMITS,
  TRACK_RATE_LIMIT,
  SESSION_GAP_MINUTES,
  DETAIL_RETENTION_DAYS,
  ALERT_DAILY_CAP,
  MAX_PAGE_SECONDS,
  PERIOD_CHOICES,
  DEFAULT_PERIOD,
  isTrackTarget,
  isTrackEventType,
  sanitizePath,
  cleanText,
  parseCollectBody,
  parseVisitorKeyBody,
  sourceLabel,
  formatGeo,
  subjectPlace,
  parsePeriod,
  periodStart,
  dayKeys,
  countPerDay,
  distinctPerDay,
  averagePerDay,
  tally,
  average,
  percent,
  buildFunnel,
  createRateLimiter,
}
