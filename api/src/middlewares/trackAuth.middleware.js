// api/src/middlewares/trackAuth.middleware.js
// Protège les routes de collecte de l'analytique (/api/analytics/collect, /arrival, /forget).
// Seule la route Next /api/track (Vercel) les appelle, avec le secret partagé dans `x-track-secret` :
// le navigateur ne les appelle jamais directement, donc personne ne peut y injecter de fausses visites.
// Elle fournit aussi la limitation de débit (par hachage d'IP relayé, jamais stocké).

const crypto = require('crypto')
const config = require('../config/env')
const { createRateLimiter, TRACK_RATE_LIMIT } = require('../lib/analytics')

const consume = createRateLimiter(TRACK_RATE_LIMIT)

function secretMatches(received) {
  const expected = config.trackSharedSecret
  if (!expected || typeof received !== 'string') return false
  const a = Buffer.from(received)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

function trackAuth(req, res, next) {
  if (!config.trackSharedSecret) {
    // Production : on refuse (secret non configuré). Développement : accepté, avec un avertissement.
    if (config.nodeEnv === 'production') return res.status(503).json({ ok: false, error: 'Collecte non configurée' })
    console.warn('[trackAuth] TRACK_SHARED_SECRET non défini — collecte ouverte en développement')
  } else if (!secretMatches(req.headers['x-track-secret'])) {
    return res.status(401).json({ ok: false, error: 'Non autorisé' })
  }

  const key = String(req.headers['x-visitor-ip-hash'] || req.ip || 'unknown').slice(0, 64)
  const attempt = consume(`track:${key}`)
  if (!attempt.allowed) {
    res.set('Retry-After', String(attempt.retryAfterSeconds))
    return res.status(429).json({ ok: false, error: 'Trop de requêtes' })
  }
  next()
}

module.exports = trackAuth
