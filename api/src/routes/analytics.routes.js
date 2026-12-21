// api/src/routes/analytics.routes.js
const router = require('express').Router()
const prisma = require('../config/prisma')
const adminAuth = require('../middlewares/adminAuth.middleware')
const trackAuth = require('../middlewares/trackAuth.middleware')
const A = require('../lib/analytics')
const analytics = require('../services/analytics.service')

// ─── Enregistrer l'acceptation ou le refus de cookies (Public) ───────────────────
// POST /api/analytics/consent
router.post('/consent', async (req, res, next) => {
  try {
    const { accepted } = req.body || {}

    // Récupère ou crée la ligne unique globale
    const stats = await prisma.visitStats.upsert({
      where: { id: 'global' },
      update: {
        total: { increment: 1 },
        accepted: accepted === true ? { increment: 1 } : undefined,
        declined: accepted === false ? { increment: 1 } : undefined,
      },
      create: {
        id: 'global',
        total: 1,
        accepted: accepted === true ? 1 : 0,
        declined: accepted === false ? 1 : 0,
      },
    })

    res.json({ ok: true, stats })
  } catch (err) {
    next(err)
  }
})

// ─── Obtenir les statistiques des cookies / visites (Admin) ──────────────────────
// GET /api/analytics/stats
router.get('/stats', adminAuth, async (req, res, next) => {
  try {
    const stats = await prisma.visitStats.findUnique({
      where: { id: 'global' },
    })

    // Si aucune statistique n'existe encore
    if (!stats) {
      return res.json({
        id: 'global',
        total: 0,
        accepted: 0,
        declined: 0,
      })
    }

    res.json(stats)
  } catch (err) {
    next(err)
  }
})

// ─── Obtenir les statistiques publiques de la plateforme (Public) ───────────────
// GET /api/analytics/public-stats
router.get('/public-stats', async (req, res, next) => {
  try {
    // IMPORTANT : depuis le modèle de stock par race, une fiche Rabbit
    // représente plusieurs lapins (pas un individu). Le compteur public
    // "Lapins élevés" doit donc additionner les stocks réels + les unités
    // déjà réservées/vendues, plutôt que de compter le nombre de fiches
    // (ce qui sous-évaluerait massivement le vrai volume, ex: 4 fiches
    // au lieu de 21 lapins réels).
    const [stockAgg, reservedAgg] = await Promise.all([
      prisma.rabbit.aggregate({ _sum: { stock: true } }),
      prisma.reservation.aggregate({
        _sum: { quantity: true },
        where: { status: { in: ['pending', 'confirmed'] } },
      }),
    ])
    const totalRabbits = (stockAgg._sum.stock || 0) + (reservedAgg._sum.quantity || 0)

    // Nombre de races de lapins uniques
    const breedsGroup = await prisma.rabbit.groupBy({
      by: ['breed'],
    })
    const totalBreeds = breedsGroup.length

    const totalReservations = await prisma.reservation.count()

    res.json({
      totalRabbits,
      totalBreeds,
      totalReservations,
    })
  } catch (err) {
    next(err)
  }
})

// ═══ Analytique maison (port de celle du site de Meera) ═══════════════════════════

// ─── Collecte (serveur à serveur : route Next /api/track → ici) ───────────────────
// POST /api/analytics/collect   — un événement de la liste fermée
router.post('/collect', trackAuth, async (req, res) => {
  const parsed = A.parseCollectBody(req.body)
  if (!parsed.ok) return res.status(400).json({ recorded: false, error: parsed.error })
  try {
    const result = await analytics.recordTrackEvent(parsed.value)
    analytics.maybePurgeExpired()
    res.json({ recorded: result.recorded })
  } catch (err) {
    // La mesure ne doit jamais faire échouer le site : on logue et on répond « rien enregistré ».
    console.warn('[analytics] collecte impossible :', err.message)
    res.json({ recorded: false })
  }
})

// POST /api/analytics/arrival   — alerte « Nouvelle visite » (une seule par navigateur, plafonnée par jour)
router.post('/arrival', trackAuth, async (req, res) => {
  const parsed = A.parseVisitorKeyBody(req.body)
  if (!parsed.ok) return res.status(400).json({ outcome: 'invalid' })
  try {
    res.json({ outcome: await analytics.recordArrival(parsed.value.visitorKey) })
  } catch (err) {
    console.warn('[analytics] alerte impossible :', err.message)
    res.json({ outcome: 'failed' })
  }
})

// POST /api/analytics/forget    — le visiteur retire son consentement : on efface ses données
router.post('/forget', trackAuth, async (req, res) => {
  const parsed = A.parseVisitorKeyBody(req.body)
  if (!parsed.ok) return res.status(400).json({ erased: false })
  try {
    res.json({ erased: (await analytics.forgetVisitor(parsed.value.visitorKey)) > 0 })
  } catch (err) {
    console.warn('[analytics] effacement impossible :', err.message)
    res.json({ erased: false })
  }
})

// ─── Lecture (Admin) ─────────────────────────────────────────────────────────────
// GET /api/analytics/overview?days=30   — indicateurs, courbes, classements, entonnoir
router.get('/overview', adminAuth, async (req, res, next) => {
  try {
    res.json({ ...(await analytics.getAnalyticsOverview(A.parsePeriod(req.query.days))), periods: A.PERIOD_CHOICES, retentionDays: A.DETAIL_RETENTION_DAYS })
  } catch (err) { next(analytics.explainMissingTables(err)) }
})

// GET /api/analytics/visitors?days=30&page=1   — derniers visiteurs (15 par page)
router.get('/visitors', adminAuth, async (req, res, next) => {
  try {
    const page = Number(req.query.page)
    res.json(await analytics.listVisitors(A.parsePeriod(req.query.days), Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1))
  } catch (err) { next(analytics.explainMissingTables(err)) }
})

// GET /api/analytics/visitors/:id   — parcours d'un visiteur
router.get('/visitors/:id', adminAuth, async (req, res, next) => {
  try {
    const journey = await analytics.getVisitorJourney(req.params.id)
    if (!journey) return res.status(404).json({ error: `Ce visiteur n’existe plus (détail supprimé après ${A.DETAIL_RETENTION_DAYS} jours, ou refus de la mesure).` })
    res.json(journey)
  } catch (err) { next(analytics.explainMissingTables(err)) }
})

module.exports = router
