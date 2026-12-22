// api/src/services/schema-bootstrap.service.js
// Filet de sécurité : au DÉMARRAGE de l'API, crée les tables manquantes avec les fichiers SQL ADDITIFS
// (api/prisma/sql/*.sql). Ainsi les tables de l'analytique existent même si la migration du déploiement
// n'a pas tourné (RUN_DB_PUSH=0, DIRECT_URL absente, Build Command différente, service non relié en
// Blueprint…) : il ne dépend que de DATABASE_URL, déjà configurée pour l'API.
//
// Mêmes garanties que db-migrate.js : SQL contrôlé par lintSql (DROP/TRUNCATE/DELETE/UPDATE… refusés,
// rien n'est exécuté sinon), idempotent, et garde « bonne base » (la table "Rabbit" doit exister).
// Ne bloque jamais le démarrage : en cas d'échec, l'API démarre quand même (l'onglet Analytics affiche
// alors un message clair). Désactivation : STARTUP_MIGRATE=0.

const prisma = require('../config/prisma')
const { readSqlFiles, lintSql, applySqlFiles } = require('../lib/sql-migrations')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Retourne l'issue : 'applied' | 'disabled' | 'skipped_not_production' | 'skipped_not_postgres' |
 * 'refused' | 'wrong_database' | 'failed'. `db`, `env`, `files`, `log`, `wait` sont injectables (tests).
 */
async function bootstrapSchema({ db = prisma, env = process.env, files, log = console.log, wait = sleep } = {}) {
  if (env.STARTUP_MIGRATE === '0') return 'disabled'
  if (env.NODE_ENV !== 'production') return 'skipped_not_production'
  if (!/^postgres(ql)?:\/\//i.test(env.DATABASE_URL || '')) return 'skipped_not_postgres'

  const sqlFiles = files || readSqlFiles()
  for (const file of sqlFiles) {
    const bad = lintSql(file.sql)
    if (bad.length > 0) {
      log(`[schema] ✗ ${file.name} refusé : contient ${bad.join(', ')}. Rien n'a été exécuté.`)
      return 'refused'
    }
  }

  try {
    const rows = await db.$queryRawUnsafe(`SELECT to_regclass('"Rabbit"') IS NOT NULL AS has_rabbit`)
    if (!rows || !rows[0] || !rows[0].has_rabbit) {
      log('[schema] ✗ Base inattendue : la table "Rabbit" est absente. DATABASE_URL ne vise pas la base de Rabbit — rien n\'a été créé.')
      return 'wrong_database'
    }
  } catch (err) {
    log(`[schema] ✗ Impossible de vérifier la base : ${err.message}`)
    return 'failed'
  }

  // Deux instances qui démarrent en même temps (déploiement) peuvent se marcher dessus sur un CREATE TABLE :
  // les fichiers sont idempotents, on retente donc une fois après une courte pause.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await applySqlFiles(db, sqlFiles)
      log(`[schema] ✓ Tables à jour (${sqlFiles.map((f) => f.name).join(', ')}).`)
      return 'applied'
    } catch (err) {
      if (err && err.code === 'SQL_NOT_ADDITIVE') {
        log(`[schema] ✗ ${err.message}`)
        return 'refused'
      }
      if (attempt === 2) {
        log(`[schema] ✗ Création des tables impossible : ${err.message}`)
        return 'failed'
      }
      await wait(1500)
    }
  }
  return 'failed'
}

module.exports = { bootstrapSchema }
