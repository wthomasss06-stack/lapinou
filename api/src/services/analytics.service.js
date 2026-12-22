// api/src/services/analytics.service.js
// Analytique maison (port de celle du site de Meera). Aucune adresse IP et aucun user-agent brut n'arrivent ici : la
// route Next /api/track (Vercel) ne relaie que le résultat de sa classification (pays, région, ville approximatifs,
// type d'appareil, navigateur, provenance). Aucun lien avec Reservation ni avec un client. La base est injectable
// pour les tests (`db`).

const prisma = require('../config/prisma')
const config = require('../config/env')
const A = require('../lib/analytics')
const { sendNewVisitorAlert } = require('./email.service')

const ROW_LIMIT = 20_000
const VISITORS_PAGE_SIZE = 15
const NOT_RECORDED = { recorded: false, isNewVisitor: false, isNewVisit: false }

const secondsBetween = (from, to) => Math.max(0, Math.round((to.getTime() - from.getTime()) / 1000))
const isUniqueViolation = (error) => Boolean(error) && typeof error === 'object' && error.code === 'P2002'

/** Début de la journée en heure d'Abidjan (UTC+0 toute l'année). */
const startOfAbidjanDay = (now) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

/** Transforme « table inexistante » (db push pas encore lancé en prod) en message clair pour l'admin. */
function explainMissingTables(error) {
  if (error && (error.code === 'P2021' || error.code === 'P2022')) {
    const err = new Error('Les tables d’analytique n’existent pas encore dans la base. Redémarre l’API sur Render : elle les crée toute seule au démarrage (cherche « [schema] » dans les journaux). Secours : « npm run db:push:prod » dans le dossier api.')
    err.status = 503
    return err
  }
  return error
}

// ─── Collecte ────────────────────────────────────────────────────────────────

/**
 * Enregistre un événement de la liste fermée. Le serveur décide seul de l'ouverture d'une visite : la première
 * activité d'un navigateur, ou la première après SESSION_GAP_MINUTES d'inactivité, crée une ligne `visit_start`
 * qui porte la provenance de CETTE visite. La durée vient des signaux d'activité.
 * `input` = résultat de A.parseCollectBody().value.
 */
async function recordTrackEvent(input, { now = new Date(), db = prisma } = {}) {
  const { visitorKey, type, path, target, seconds, source, geo, device, browser } = input

  let session = await db.visitorSession.findUnique({ where: { visitorKey }, select: { id: true, lastSeenAt: true } })
  let isNewVisitor = false
  let isNewVisit = false

  if (!session) {
    try {
      session = await db.visitorSession.create({
        data: { visitorKey, firstSeenAt: now, lastSeenAt: now, country: geo.country, region: geo.region, city: geo.city, source, landingPath: path, device, browser },
        select: { id: true, lastSeenAt: true },
      })
      isNewVisitor = true
      isNewVisit = true
    } catch (error) {
      // Deux premières requêtes simultanées du même navigateur (page vue + battement) : l'autre a gagné la course.
      if (!isUniqueViolation(error)) throw error
      session = await db.visitorSession.findUnique({ where: { visitorKey }, select: { id: true, lastSeenAt: true } })
      if (!session) return NOT_RECORDED
    }
  } else {
    isNewVisit = secondsBetween(session.lastSeenAt, now) > A.SESSION_GAP_MINUTES * 60
  }

  const sessionId = session.id
  const event = (eventType, extra = {}) =>
    db.visitorEvent.create({ data: { sessionId, type: eventType, path: extra.path ?? null, target: extra.target ?? null, occurredAt: now }, select: { id: true } })

  if (isNewVisit) await event('visit_start', { path, target: source })

  switch (type) {
    case 'page_view': {
      if (!isNewVisit) {
        // Durée de la page précédente = temps écoulé jusqu'à celle-ci.
        const previous = await db.visitorEvent.findFirst({ where: { sessionId, type: 'page_view', durationSeconds: null }, orderBy: { occurredAt: 'desc' }, select: { id: true, occurredAt: true } })
        if (previous) await db.visitorEvent.update({ where: { id: previous.id }, data: { durationSeconds: Math.min(secondsBetween(previous.occurredAt, now), A.MAX_PAGE_SECONDS) } })
      }
      await event('page_view', { path })
      break
    }
    case 'click':
      await event('click', { path, target })
      break
    case 'heartbeat': {
      const active = isNewVisit ? 0 : Math.min(seconds || 0, A.TRACK_LIMITS.heartbeatMaxSeconds)
      if (active > 0) {
        await db.visitorSession.update({ where: { id: sessionId }, data: { durationSeconds: { increment: active } }, select: { id: true } })
        const visit = await db.visitorEvent.findFirst({ where: { sessionId, type: 'visit_start' }, orderBy: { occurredAt: 'desc' }, select: { id: true } })
        if (visit) await db.visitorEvent.update({ where: { id: visit.id }, data: { durationSeconds: { increment: active } }, select: { id: true } })
      }
      break
    }
    default:
      // Parcours : rabbit_view, reserve_started, reservation_submitted.
      await event(type, { path })
  }

  await db.visitorSession.update({ where: { id: sessionId }, data: { lastSeenAt: now }, select: { id: true } })
  return { recorded: true, isNewVisitor, isNewVisit }
}

// ─── Alerte « Nouvelle visite » ──────────────────────────────────────────────

/**
 * Appelée UNE fois par navigateur ayant accepté la mesure. La marque `arrivalAlertSentAt` est posée par une mise à
 * jour conditionnelle : même si la route est appelée deux fois, une seule alerte naît. Au-delà du plafond
 * quotidien, la visite reste visible dans l'onglet Analytics et seul l'email est ignoré. En cas d'échec d'envoi, la
 * marque est retirée : la prochaine arrivée de ce navigateur retentera.
 * Retourne 'sent' | 'already_sent' | 'unknown_visitor' | 'no_recipient' | 'daily_cap_reached' | 'failed'.
 */
async function recordArrival(visitorKey, { now = new Date(), db = prisma, send = sendNewVisitorAlert, recipient = config.adminEmail } = {}) {
  const session = await db.visitorSession.findUnique({
    where: { visitorKey },
    select: { id: true, country: true, region: true, city: true, source: true, device: true, browser: true, landingPath: true },
  })
  if (!session) return 'unknown_visitor'

  const claim = await db.visitorSession.updateMany({ where: { id: session.id, arrivalAlertSentAt: null }, data: { arrivalAlertSentAt: now } })
  if (claim.count !== 1) return 'already_sent'
  if (!recipient) return 'no_recipient'

  const claimedToday = await db.visitorSession.count({ where: { arrivalAlertSentAt: { gte: startOfAbidjanDay(now) } } })
  if (claimedToday > A.ALERT_DAILY_CAP) return 'daily_cap_reached'

  const delivered = await send({
    place: A.formatGeo(session),
    subjectPlace: A.subjectPlace(session),
    source: A.sourceLabel(session.source),
    device: session.device || 'inconnu',
    browser: session.browser || 'inconnu',
    landingPath: session.landingPath,
    when: now,
  })
  if (!delivered) {
    await db.visitorSession.updateMany({ where: { id: session.id }, data: { arrivalAlertSentAt: null } })
    return 'failed'
  }
  return 'sent'
}

// ─── Effacement et purge ─────────────────────────────────────────────────────

/** « Refuser » : efface ce qui concerne ce navigateur (visite et événements, en cascade). Renvoie le nombre de visiteurs effacés. */
async function forgetVisitor(visitorKey, db = prisma) {
  const result = await db.visitorSession.deleteMany({ where: { visitorKey } })
  return result.count
}

/** Supprime le détail des visites au-delà de DETAIL_RETENTION_DAYS (les événements partent en cascade). */
async function purgeExpiredAnalytics({ now = new Date(), days = A.DETAIL_RETENTION_DAYS, db = prisma } = {}) {
  const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
  const result = await db.visitorSession.deleteMany({ where: { lastSeenAt: { lt: cutoff } } })
  return result.count
}

let lastPurgeAt = 0
/** Purge opportuniste, au plus une fois par jour et par processus (pas de cron sur l'offre gratuite de Render). */
function maybePurgeExpired(now = Date.now()) {
  if (now - lastPurgeAt < 24 * 60 * 60 * 1000) return
  lastPurgeAt = now
  purgeExpiredAnalytics().catch((error) => console.warn('[analytics] purge impossible :', error.message))
}

// ─── Lecture (back-office) ───────────────────────────────────────────────────

const VISITOR_SELECT = { id: true, country: true, region: true, city: true, source: true, device: true, browser: true, landingPath: true, firstSeenAt: true, lastSeenAt: true, durationSeconds: true, _count: { select: { events: true } } }

function toVisitorRow(session) {
  return {
    id: session.id,
    place: A.formatGeo(session),
    source: A.sourceLabel(session.source),
    device: session.device || 'inconnu',
    browser: session.browser || 'inconnu',
    landingPath: session.landingPath,
    firstSeenAt: session.firstSeenAt,
    lastSeenAt: session.lastSeenAt,
    durationSeconds: session.durationSeconds,
    eventCount: session._count.events,
  }
}

/** Visiteurs de la période, les plus récents d'abord, paginés. */
async function listVisitors(days, page, { now = new Date(), db = prisma } = {}) {
  const where = { lastSeenAt: { gte: A.periodStart(now, days) } }
  const total = await db.visitorSession.count({ where })
  const pageCount = Math.max(1, Math.ceil(total / VISITORS_PAGE_SIZE))
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount)
  const rows = await db.visitorSession.findMany({ where, orderBy: { lastSeenAt: 'desc' }, skip: (current - 1) * VISITORS_PAGE_SIZE, take: VISITORS_PAGE_SIZE, select: VISITOR_SELECT })
  return { rows: rows.map(toVisitorRow), total, page: current, pageCount }
}

async function getAnalyticsOverview(days, { now = new Date(), db = prisma } = {}) {
  const since = A.periodStart(now, days)
  const inPeriod = { gte: since }

  const [visitEvents, sessions, pageViews, pageViewDates, pageGroups, clickGroups, ...funnelRows] = await Promise.all([
    db.visitorEvent.findMany({ where: { type: 'visit_start', occurredAt: inPeriod }, select: { sessionId: true, occurredAt: true, target: true, durationSeconds: true }, take: ROW_LIMIT }),
    db.visitorSession.findMany({ where: { lastSeenAt: inPeriod }, select: { firstSeenAt: true, country: true, region: true, city: true, device: true, browser: true }, take: ROW_LIMIT }),
    db.visitorEvent.count({ where: { type: 'page_view', occurredAt: inPeriod } }),
    db.visitorEvent.findMany({ where: { type: 'page_view', occurredAt: inPeriod }, select: { occurredAt: true }, take: ROW_LIMIT }),
    db.visitorEvent.groupBy({ by: ['path'], where: { type: 'page_view', occurredAt: inPeriod }, _count: { _all: true }, orderBy: { _count: { path: 'desc' } }, take: 10 }),
    db.visitorEvent.groupBy({ by: ['target'], where: { type: 'click', occurredAt: inPeriod }, _count: { _all: true }, orderBy: { _count: { target: 'desc' } }, take: 12 }),
    ...A.FUNNEL_STEPS.map((step) => db.visitorEvent.findMany({ where: { type: step.key, occurredAt: inPeriod }, distinct: ['sessionId'], select: { sessionId: true }, take: ROW_LIMIT })),
  ])

  const newVisitors = sessions.filter((session) => session.firstSeenAt >= since).length
  const durations = visitEvents.map((event) => event.durationSeconds || 0)
  const keys = A.dayKeys(since, days)

  return {
    days,
    since,
    visitors: sessions.length,
    newVisitors,
    returningVisitors: sessions.length - newVisitors,
    visits: visitEvents.length,
    pageViews,
    avgVisitSeconds: A.average(durations),
    series: {
      visitors: A.distinctPerDay(visitEvents.map((event) => ({ at: event.occurredAt, id: event.sessionId })), keys),
      visits: A.countPerDay(visitEvents.map((event) => event.occurredAt), keys),
      pageViews: A.countPerDay(pageViewDates.map((event) => event.occurredAt), keys),
      avgVisitSeconds: A.averagePerDay(visitEvents.map((event) => ({ at: event.occurredAt, value: event.durationSeconds || 0 })), keys),
    },
    sources: A.tally(visitEvents.map((event) => (event.target ? A.sourceLabel(event.target) : null)), { fallback: 'Accès direct' }),
    countries: A.tally(sessions.map((session) => session.country), { fallback: 'Pays inconnu', limit: 10 }),
    cities: A.tally(sessions.map((session) => (session.city ? [session.city, session.country].filter(Boolean).join(', ') : null)), { fallback: 'Ville inconnue', limit: 10 }),
    devices: A.tally(sessions.map((session) => session.device), { fallback: 'Inconnu' }),
    browsers: A.tally(sessions.map((session) => session.browser), { fallback: 'Inconnu', limit: 8 }),
    topPages: pageGroups.map((group) => ({ label: group.path || '/', count: group._count._all })),
    topClicks: clickGroups.map((group) => ({ label: A.isTrackTarget(group.target) ? A.TARGET_LABELS[group.target] : group.target || 'Autre', count: group._count._all })),
    funnel: A.buildFunnel(A.FUNNEL_STEPS.map((step, index) => ({ key: step.key, label: step.label, visitors: (funnelRows[index] || []).length }))),
  }
}

/** Parcours d'un visiteur, du plus ancien au plus récent (500 événements au plus). Null si la visite n'existe plus. */
async function getVisitorJourney(id, db = prisma) {
  const session = await db.visitorSession.findUnique({
    where: { id },
    select: {
      ...VISITOR_SELECT,
      events: { orderBy: { occurredAt: 'asc' }, take: 500, select: { id: true, type: true, path: true, target: true, durationSeconds: true, occurredAt: true } },
    },
  })
  if (!session) return null
  return {
    visitor: { ...toVisitorRow(session), eventCount: session.events.length },
    steps: session.events.map((step) => ({
      ...step,
      label: A.EVENT_LABELS[step.type] || step.type,
      detail: step.type === 'click' ? (A.isTrackTarget(step.target) ? A.TARGET_LABELS[step.target] : step.target) : step.type === 'visit_start' ? A.sourceLabel(step.target) : step.path,
    })),
  }
}

module.exports = {
  VISITORS_PAGE_SIZE,
  explainMissingTables,
  startOfAbidjanDay,
  recordTrackEvent,
  recordArrival,
  forgetVisitor,
  purgeExpiredAnalytics,
  maybePurgeExpired,
  listVisitors,
  getAnalyticsOverview,
  getVisitorJourney,
}
