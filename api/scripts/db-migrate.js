// api/scripts/db-migrate.js
// ═══════════════════════════════════════════════════════════════════
//  Création / mise à jour des tables de la base de PRODUCTION (Neon) — `prisma db push`.
//
//  Deux URL Neon, deux rôles :
//    • DATABASE_URL = URL AVEC pooler (« …-pooler… ») → utilisée par l'API au quotidien ;
//    • DIRECT_URL   = URL SANS pooler (connexion directe) → utilisée ICI, seulement pour la
//                     migration : `db push` passe mal par PgBouncer (le pooler).
//  Le script lance `prisma db push` avec DATABASE_URL remplacée par DIRECT_URL, dans le
//  processus de la migration uniquement — le schéma Prisma et l'API ne changent pas.
//
//  Déclenchement, piloté par variables d'environnement (aucune commande de build à recopier
//  dans le dashboard Render) :
//    • au déploiement : generate-prisma-client.js (postinstall, lancé par `npm install`)
//      appelle migrateIfEnabled() → ne fait quelque chose que si NODE_ENV=production ET
//      RUN_DB_PUSH=1 (mettre RUN_DB_PUSH=0 ou la retirer pour couper) ;
//    • à la main : `npm run db:push:prod` (lance toujours la migration).
//
//  Sécurité : pas de --accept-data-loss ni --force-reset. Un changement destructif fait
//  ÉCHOUER la migration → le build échoue → Render garde l'ancienne version en ligne.
//  Les identifiants ne sont jamais affichés (seulement l'hôte).
// ═══════════════════════════════════════════════════════════════════

const { spawnSync } = require('child_process')
const path = require('path')

const API_ROOT = path.resolve(__dirname, '..')
const SCHEMA = 'prisma/schema.production.prisma'

function parse(url) {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

/** Neon : l'URL « pooler » a un hôte `…-pooler…` ; `pgbouncer=true` est l'autre signe. */
function isPooledUrl(url) {
  const u = parse(url)
  if (!u) return false
  return /-pooler(\.|$)/.test(u.hostname) || u.searchParams.get('pgbouncer') === 'true'
}

const isPostgres = (url) => /^postgres(ql)?:\/\//i.test(String(url || ''))

/** Hôte seul, pour les journaux (jamais l'utilisateur ni le mot de passe). */
function hostOf(url) {
  const u = parse(url)
  return u ? u.hostname : '(URL illisible)'
}

/**
 * Détermine l'URL à utiliser pour la migration.
 * Retourne { ok: true, directUrl, source } ou { ok: false, error }.
 *   source = 'DIRECT_URL' | 'DATABASE_URL' (repli : DIRECT_URL absente mais DATABASE_URL déjà directe)
 */
function resolveDirectUrl(env) {
  const database = env.DATABASE_URL
  const direct = env.DIRECT_URL

  if (!database && !direct) return { ok: false, error: 'DATABASE_URL est absente : rien à migrer.' }
  if (database && !isPostgres(database)) {
    return { ok: false, error: 'DATABASE_URL ne commence pas par postgresql:// — le schéma de production est PostgreSQL (Neon), pas SQLite.' }
  }

  if (direct) {
    if (!isPostgres(direct)) return { ok: false, error: 'DIRECT_URL doit commencer par postgresql://.' }
    if (isPooledUrl(direct)) {
      return { ok: false, error: 'DIRECT_URL pointe vers le pooler Neon (hôte « -pooler »). Mets l’URL de connexion DIRECTE : même URL sans « -pooler » dans l’hôte.' }
    }
    return { ok: true, directUrl: direct, source: 'DIRECT_URL' }
  }

  if (isPooledUrl(database)) {
    return { ok: false, error: 'DATABASE_URL est l’URL pooler Neon et DIRECT_URL est absente. Ajoute DIRECT_URL (même URL sans « -pooler » dans l’hôte) : la migration doit passer par la connexion directe.' }
  }
  return { ok: true, directUrl: database, source: 'DATABASE_URL' }
}

function defaultRun(args, env) {
  const result = spawnSync('npx', ['prisma', ...args], { cwd: API_ROOT, stdio: 'inherit', env, shell: process.platform === 'win32' })
  return result.status === null ? 1 : result.status
}

/**
 * Lance `prisma db push` sur la base de production. Retourne un code de sortie (0 = succès).
 * `run` et `log` sont injectables (tests).
 */
function migrate({ env = process.env, run = defaultRun, log = console.log } = {}) {
  const resolved = resolveDirectUrl(env)
  if (!resolved.ok) {
    log(`[db-migrate] ✗ ${resolved.error}`)
    return 1
  }
  log(`[db-migrate] Migration de la base ${hostOf(resolved.directUrl)} via ${resolved.source}${resolved.source === 'DATABASE_URL' ? ' (DIRECT_URL absente, DATABASE_URL déjà directe)' : ''}…`)
  const code = run(['db', 'push', `--schema=${SCHEMA}`, '--skip-generate'], { ...env, DATABASE_URL: resolved.directUrl })
  log(code === 0 ? '[db-migrate] ✓ Tables à jour.' : `[db-migrate] ✗ prisma db push a échoué (code ${code}). Si c’est un changement destructif, il est refusé volontairement : rien n’a été modifié.`)
  return code
}

/** Appelée par le postinstall : ne migre que si NODE_ENV=production ET RUN_DB_PUSH=1. */
function migrateIfEnabled(options = {}) {
  const env = options.env || process.env
  const log = options.log || console.log
  if (env.NODE_ENV !== 'production' || env.RUN_DB_PUSH !== '1') {
    log(`[db-migrate] Migration automatique inactive (NODE_ENV=${env.NODE_ENV || 'non défini'}, RUN_DB_PUSH=${env.RUN_DB_PUSH || 'non défini'}).`)
    return 0
  }
  return migrate(options)
}

module.exports = { SCHEMA, isPooledUrl, isPostgres, hostOf, resolveDirectUrl, migrate, migrateIfEnabled }

// Lancement direct : `node scripts/db-migrate.js` (= npm run db:push:prod)
if (require.main === module) {
  try {
    require('dotenv').config({ path: path.join(API_ROOT, '.env') })
  } catch { /* dotenv facultatif ici */ }
  process.exit(migrate())
}
