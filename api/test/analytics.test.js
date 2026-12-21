// api/test/analytics.test.js — lancer avec : npm test
// Couvre l'analytique maison (port de celle de Meera) : listes fermées identiques côté site et côté API,
// validation du corps relayé, calculs de l'onglet Analytics, limitation de débit, et le service (visites,
// durée, alerte « nouvelle visite ») sur une base en mémoire — aucun accès réseau ni base réelle.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

process.env.DATABASE_URL = process.env.DATABASE_URL || 'file:./test.db'

// ─── Base en mémoire (juste ce que le service utilise) ──────────────────────
function makeFakeDb() {
  const sessions = []
  const events = []
  let seq = 0
  const matchDate = (value, cond) => !cond || ((cond.gte === undefined || value >= cond.gte) && (cond.lt === undefined || value < cond.lt))
  return {
    sessions, events,
    visitorSession: {
      findUnique: async ({ where }) => sessions.find((s) => (where.visitorKey ? s.visitorKey === where.visitorKey : s.id === where.id)) || null,
      create: async ({ data }) => {
        if (sessions.some((s) => s.visitorKey === data.visitorKey)) throw Object.assign(new Error('unique'), { code: 'P2002' })
        const row = { id: `s${++seq}`, durationSeconds: 0, arrivalAlertSentAt: null, ...data }
        sessions.push(row)
        return row
      },
      update: async ({ where, data }) => {
        const row = sessions.find((s) => s.id === where.id)
        for (const [k, v] of Object.entries(data)) row[k] = v && typeof v === 'object' && 'increment' in v ? row[k] + v.increment : v
        return row
      },
      updateMany: async ({ where, data }) => {
        const rows = sessions.filter((s) => s.id === where.id && (where.arrivalAlertSentAt !== null || s.arrivalAlertSentAt === null))
        rows.forEach((r) => Object.assign(r, data))
        return { count: rows.length }
      },
      count: async ({ where }) => sessions.filter((s) => matchDate(s.arrivalAlertSentAt, where.arrivalAlertSentAt) && s.arrivalAlertSentAt).length,
      deleteMany: async ({ where }) => {
        const before = sessions.length
        for (let i = sessions.length - 1; i >= 0; i--) {
          const s = sessions[i]
          if ((where.visitorKey && s.visitorKey === where.visitorKey) || (where.lastSeenAt && matchDate(s.lastSeenAt, where.lastSeenAt))) sessions.splice(i, 1)
        }
        return { count: before - sessions.length }
      },
    },
    visitorEvent: {
      create: async ({ data }) => { const row = { id: `e${++seq}`, durationSeconds: null, ...data }; events.push(row); return row },
      findFirst: async ({ where }) => {
        const rows = events.filter((e) => e.sessionId === where.sessionId && e.type === where.type && (where.durationSeconds !== null || e.durationSeconds === null))
        return rows[rows.length - 1] || null
      },
      update: async ({ where, data }) => {
        const row = events.find((e) => e.id === where.id)
        for (const [k, v] of Object.entries(data)) row[k] = v && typeof v === 'object' && 'increment' in v ? (row[k] || 0) + v.increment : v
        return row
      },
    },
  }
}

const prismaPath = require.resolve(path.join('..', 'src', 'config', 'prisma'))
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: {} }

const A = require('../src/lib/analytics')
const svc = require('../src/services/analytics.service')

const KEY = 'a'.repeat(32)
const base = { visitorKey: KEY, path: '/', target: null, seconds: 0, source: 'instagram', geo: { country: 'Côte d’Ivoire', region: 'Lagunes', city: 'Azaguié' }, device: 'mobile', browser: 'Chrome (Android)' }
const at = (minutes) => new Date(Date.UTC(2026, 11, 20, 10, 0, 0) + minutes * 60_000)

// ─── Listes fermées : site (TS) et API (JS) identiques ──────────────────────
function tsList(name) {
  const source = fs.readFileSync(path.join(__dirname, '..', '..', 'web', 'lib', 'analytics', 'events.ts'), 'utf8')
  const match = source.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`))
  assert.ok(match, `${name} introuvable dans events.ts`)
  return [...match[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
}

test('listes fermées : web/lib/analytics/events.ts et api/src/lib/analytics.js sont identiques', () => {
  assert.deepEqual(tsList('FUNNEL_EVENTS'), A.FUNNEL_EVENTS)
  assert.deepEqual(tsList('TRACK_TARGETS'), A.TRACK_TARGETS)
  assert.deepEqual(A.TRACK_EVENT_TYPES, ['page_view', 'click', 'heartbeat', ...A.FUNNEL_EVENTS])
  for (const target of A.TRACK_TARGETS) assert.ok(A.TARGET_LABELS[target], `libellé manquant pour ${target}`)
  for (const type of A.STORED_EVENT_TYPES) assert.ok(A.EVENT_LABELS[type], `libellé manquant pour ${type}`)
})

test('chaque data-track du site appartient à la liste fermée', () => {
  const root = path.join(__dirname, '..', '..', 'web')
  const used = new Set()
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.next'].includes(entry.name)) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(tsx|jsx)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8')
        for (const m of text.matchAll(/data-track="([a-z_]+)"|track="([a-z_]+)"|data-track=\{[^}]*'([a-z_]+)'[^}]*'([a-z_]+)'\}/g)) m.slice(1).filter(Boolean).forEach((v) => used.add(v))
      }
    }
  }
  walk(path.join(root, 'components')); walk(path.join(root, 'app'))
  assert.ok(used.size >= 10, 'au moins 10 boutons suivis')
  for (const id of used) assert.ok(A.isTrackTarget(id), `data-track="${id}" n'est pas dans la liste fermée`)
})

// ─── Validation ─────────────────────────────────────────────────────────────
test('parseCollectBody : accepte un événement valide et nettoie les champs', () => {
  const ok = A.parseCollectBody({ ...base, type: 'page_view', path: '/rabbits/rex-1?utm=x#a', geo: { country: ' <b>CI</b> ', region: null, city: 'Azaguié' }, source: 'site:exemple.com' })
  assert.equal(ok.ok, true)
  assert.equal(ok.value.path, '/rabbits/rex-1')
  assert.equal(ok.value.geo.country, 'bCI/b')
  assert.equal(ok.value.source, 'site:exemple.com')
})

test('parseCollectBody : refuse type inconnu, bouton hors liste, page non mesurée, durée folle, clé invalide', () => {
  const bad = [
    { ...base, type: 'purchase' },
    { ...base, type: 'click', target: 'bouton_pirate' },
    { ...base, type: 'click' },
    { ...base, type: 'page_view', path: '/admin' },
    { ...base, type: 'page_view', path: '/api/x' },
    { ...base, type: 'rabbit_view', path: null },
    { ...base, type: 'heartbeat', seconds: 999 },
    { ...base, type: 'heartbeat', seconds: 1.5 },
    { ...base, type: 'page_view', visitorKey: 'pas-une-cle' },
    null, [], 'x',
  ]
  for (const body of bad) assert.equal(A.parseCollectBody(body).ok, false, JSON.stringify(body))
})

test('parseCollectBody : provenance invalide → direct ; cible ignorée hors clic', () => {
  assert.equal(A.parseCollectBody({ ...base, type: 'page_view', source: 'x y;DROP TABLE' }).value.source, 'direct')
  assert.equal(A.parseCollectBody({ ...base, type: 'page_view', target: 'hero_cta' }).value.target, null)
})

test('sanitizePath : sans paramètres, jamais /admin ni /api', () => {
  assert.equal(A.sanitizePath('/rabbits/x/?a=1'), '/rabbits/x')
  assert.equal(A.sanitizePath('/'), '/')
  for (const p of ['/admin', '/admin/rabbits', '/api/track', 'rabbits', '/a b', '/<script>']) assert.equal(A.sanitizePath(p), null, p)
})

// ─── Calculs ────────────────────────────────────────────────────────────────
test('période : 7 / 30 / 90 jours, sinon 30 ; le jour courant est inclus', () => {
  assert.equal(A.parsePeriod('7'), 7); assert.equal(A.parsePeriod('90'), 90)
  for (const bad of ['1', 'abc', undefined, '365']) assert.equal(A.parsePeriod(bad), 30)
  const start = A.periodStart(new Date('2026-12-20T15:00:00Z'), 7)
  assert.equal(start.toISOString(), '2026-12-14T00:00:00.000Z')
  assert.deepEqual(A.dayKeys(start, 7), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
})

test('séries par jour : comptage, distincts, moyenne', () => {
  const keys = ['2026-12-19', '2026-12-20']
  const d = (iso) => new Date(iso)
  assert.deepEqual(A.countPerDay([d('2026-12-20T01:00:00Z'), d('2026-12-20T02:00:00Z'), d('2026-11-01T00:00:00Z')], keys).map((p) => p.value), [0, 2])
  assert.deepEqual(A.distinctPerDay([{ at: d('2026-12-20T01:00:00Z'), id: 'a' }, { at: d('2026-12-20T02:00:00Z'), id: 'a' }, { at: d('2026-12-19T02:00:00Z'), id: 'b' }], keys).map((p) => p.value), [1, 1])
  assert.deepEqual(A.averagePerDay([{ at: d('2026-12-20T01:00:00Z'), value: 10 }, { at: d('2026-12-20T02:00:00Z'), value: 21 }], keys).map((p) => p.value), [0, 16])
})

test('tally, average, percent, entonnoir (jamais de division par zéro)', () => {
  assert.deepEqual(A.tally(['b', 'a', 'b', null, ''], { fallback: 'Inconnu' }), [{ label: 'b', count: 2 }, { label: 'Inconnu', count: 2 }, { label: 'a', count: 1 }])
  assert.equal(A.average([]), null); assert.equal(A.average([10, 21]), 16)
  assert.equal(A.percent(1, 0), null); assert.equal(A.percent(1, 3), 33)
  const funnel = A.buildFunnel([{ key: 'a', label: 'A', visitors: 10 }, { key: 'b', label: 'B', visitors: 4 }, { key: 'c', label: 'C', visitors: 0 }])
  assert.deepEqual(funnel.map((s) => s.fromPrevious), [null, 40, 0])
  assert.equal(A.buildFunnel([{ key: 'a', label: 'A', visitors: 0 }, { key: 'b', label: 'B', visitors: 0 }])[1].fromPrevious, null)
})

test('libellés de provenance et de zone', () => {
  assert.equal(A.sourceLabel('direct'), 'Accès direct'); assert.equal(A.sourceLabel('whatsapp'), 'WhatsApp')
  assert.equal(A.sourceLabel('site:exemple.com'), 'Site : exemple.com'); assert.equal(A.sourceLabel('ma-campagne'), 'Lien balisé : ma-campagne')
  assert.equal(A.formatGeo({ city: 'Azaguié', region: 'Lagunes', country: 'Côte d’Ivoire' }), 'Azaguié, Lagunes, Côte d’Ivoire')
  assert.equal(A.formatGeo({ city: 'Abidjan', region: 'Abidjan', country: null }), 'Abidjan')
  assert.equal(A.formatGeo({}), 'Zone inconnue')
})

test('limitation de débit : 3 requêtes puis blocage, puis la fenêtre se libère', () => {
  const consume = A.createRateLimiter({ limit: 3, windowSeconds: 60 })
  assert.equal(consume('x', 0).allowed, true); assert.equal(consume('x', 1000).allowed, true); assert.equal(consume('x', 2000).allowed, true)
  const blocked = consume('x', 3000)
  assert.equal(blocked.allowed, false); assert.ok(blocked.retryAfterSeconds >= 1)
  assert.equal(consume('autre', 3000).allowed, true)
  assert.equal(consume('x', 61_000).allowed, true)
})

// ─── Service ────────────────────────────────────────────────────────────────
test('première activité : crée visiteur + visit_start (provenance) + page_view', async () => {
  const db = makeFakeDb()
  const r = await svc.recordTrackEvent({ ...base, type: 'page_view' }, { now: at(0), db })
  assert.deepEqual(r, { recorded: true, isNewVisitor: true, isNewVisit: true })
  assert.equal(db.sessions.length, 1)
  assert.equal(db.sessions[0].landingPath, '/')
  assert.deepEqual(db.events.map((e) => e.type), ['visit_start', 'page_view'])
  assert.equal(db.events[0].target, 'instagram')
})

test('même visite : pas de nouveau visit_start ; durée de la page précédente calculée ; clic et parcours enregistrés', async () => {
  const db = makeFakeDb()
  await svc.recordTrackEvent({ ...base, type: 'page_view' }, { now: at(0), db })
  await svc.recordTrackEvent({ ...base, type: 'click', target: 'hero_cta' }, { now: at(1), db })
  await svc.recordTrackEvent({ ...base, type: 'page_view', path: '/rabbits/rex-1' }, { now: at(2), db })
  await svc.recordTrackEvent({ ...base, type: 'rabbit_view', path: '/rabbits/rex-1' }, { now: at(2), db })
  await svc.recordTrackEvent({ ...base, type: 'reserve_started', path: '/rabbits/rex-1' }, { now: at(3), db })
  assert.deepEqual(db.events.map((e) => e.type), ['visit_start', 'page_view', 'click', 'page_view', 'rabbit_view', 'reserve_started'])
  assert.equal(db.events[1].durationSeconds, 120)
  assert.equal(db.events[2].target, 'hero_cta')
  assert.equal(db.sessions[0].lastSeenAt.getTime(), at(3).getTime())
})

test('signal d\'activité : s\'additionne à la visite, plafonné ; sans effet sur une nouvelle visite', async () => {
  const db = makeFakeDb()
  await svc.recordTrackEvent({ ...base, type: 'page_view' }, { now: at(0), db })
  await svc.recordTrackEvent({ ...base, type: 'heartbeat', seconds: 15 }, { now: at(0.25), db })
  await svc.recordTrackEvent({ ...base, type: 'heartbeat', seconds: 40 }, { now: at(1), db })
  assert.equal(db.sessions[0].durationSeconds, 55)
  assert.equal(db.events.find((e) => e.type === 'visit_start').durationSeconds, 55)
})

test('après 30 min d\'inactivité : nouvelle visite, même visiteur', async () => {
  const db = makeFakeDb()
  await svc.recordTrackEvent({ ...base, type: 'page_view' }, { now: at(0), db })
  const r = await svc.recordTrackEvent({ ...base, source: 'google', type: 'page_view' }, { now: at(45), db })
  assert.deepEqual(r, { recorded: true, isNewVisitor: false, isNewVisit: true })
  assert.equal(db.sessions.length, 1)
  assert.deepEqual(db.events.filter((e) => e.type === 'visit_start').map((e) => e.target), ['instagram', 'google'])
})

test('forgetVisitor efface le visiteur ; purge supprime au-delà de 90 jours', async () => {
  const db = makeFakeDb()
  await svc.recordTrackEvent({ ...base, type: 'page_view' }, { now: at(0), db })
  await svc.recordTrackEvent({ ...base, visitorKey: 'b'.repeat(32), type: 'page_view' }, { now: new Date('2026-08-01T00:00:00Z'), db })
  assert.equal(await svc.purgeExpiredAnalytics({ now: at(0), db }), 1)
  assert.equal(db.sessions.length, 1)
  assert.equal(await svc.forgetVisitor(KEY, db), 1)
  assert.equal(await svc.forgetVisitor(KEY, db), 0)
})

test('alerte nouvelle visite : une seule fois ; échec d\'envoi → réessai possible ; sans destinataire → rien', async () => {
  const db = makeFakeDb()
  await svc.recordTrackEvent({ ...base, type: 'page_view' }, { now: at(0), db })
  const sent = []
  const send = async (visit) => { sent.push(visit); return true }

  assert.equal(await svc.recordArrival('f'.repeat(32), { now: at(1), db, send, recipient: 'admin@x.ci' }), 'unknown_visitor')
  assert.equal(await svc.recordArrival(KEY, { now: at(1), db, send, recipient: '' }), 'no_recipient')
  db.sessions[0].arrivalAlertSentAt = null
  assert.equal(await svc.recordArrival(KEY, { now: at(1), db, send: async () => false, recipient: 'admin@x.ci' }), 'failed')
  assert.equal(db.sessions[0].arrivalAlertSentAt, null)
  assert.equal(await svc.recordArrival(KEY, { now: at(1), db, send, recipient: 'admin@x.ci' }), 'sent')
  assert.equal(await svc.recordArrival(KEY, { now: at(2), db, send, recipient: 'admin@x.ci' }), 'already_sent')
  assert.equal(sent.length, 1)
  assert.equal(sent[0].place, 'Azaguié, Lagunes, Côte d’Ivoire')
  assert.equal(sent[0].source, 'Instagram')
})

test('messages « tables absentes » (db push pas lancé) : 503 clair, autres erreurs inchangées', () => {
  const missing = svc.explainMissingTables({ code: 'P2021' })
  assert.equal(missing.status, 503); assert.match(missing.message, /db:push:prod/)
  const other = new Error('autre')
  assert.equal(svc.explainMissingTables(other), other)
})
