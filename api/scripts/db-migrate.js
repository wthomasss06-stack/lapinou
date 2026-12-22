// api/scripts/db-migrate.js
// ═══════════════════════════════════════════════════════════════════
//  Migration de la base de PRODUCTION (Neon) — ADDITIVE UNIQUEMENT. Jamais de `prisma db push`.
//
//  Pourquoi : la base visée contient aussi les tables d'une autre application (orders, users,
//  restaurants…). `prisma db push` aligne TOUTE la base sur le schéma de Rabbit : il voulait donc
//  les SUPPRIMER (le 21/12/2026, Prisma a refusé sans --accept-data-loss : rien n'a été perdu).
//  Ici on exécute à la place des fichiers SQL idempotents (api/prisma/sql/*.sql) qui ne font que
//  CRÉER ce qui manque (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`…).
//
//  Garde-fous :
//    • lintSql() REFUSE d'exécuter un fichier contenant DROP, TRUNCATE, DELETE FROM, UPDATE … SET,
//      RENAME, ALTER COLUMN… — avant même de se connecter ;
//    • chaque fichier commence par une garde qui vérifie que la base est bien celle de Rabbit
//      (table "Rabbit" présente) : si DIRECT_URL pointe ailleurs, rien n'est touché ;
//    • aucune adresse ni mot de passe dans les journaux (seulement l'hôte).
//
//  Deux URL Neon, deux rôles :
//    • DATABASE_URL = URL AVEC pooler (« …-pooler… ») → utilisée par l'API au quotidien ;
//    • DIRECT_URL   = MÊME base (même nom), URL SANS pooler → utilisée ICI seulement : les scripts
//                     passent mal par PgBouncer. DATABASE_URL est remplacée par DIRECT_URL dans le
//                     processus de la migration uniquement.
//
//  Déclenchement, piloté par variables d'environnement (aucune commande de build à recopier) :
//    • au déploiement : generate-prisma-client.js (postinstall) appelle migrateIfEnabled() → seulement
//      si NODE_ENV=production ET RUN_DB_PUSH=1 (nom conservé ; = « appliquer les migrations SQL »).
//      Mettre RUN_DB_PUSH=0 (ou la retirer) pour couper ;
//    • à la main : `npm run db:push:prod` (même chose, sans `db push`).
//
//  Ajouter une table/colonne plus tard : créer prisma/sql/002_xxx.sql (additif + idempotent, avec la
//  même garde), l'ajouter AUSSI au schéma Prisma. Le test api/test/db-migrate.test.js vérifie que le
//  SQL et le schéma ne divergent pas.
//  Base VIDE (tout premier démarrage d'une nouvelle base) : `prisma db push` à la main, une fois — jamais
//  sur une base qui contient autre chose.
// ═══════════════════════════════════════════════════════════════════

const { spawnSync } = require('child_process')
const path = require('path')

const API_ROOT = path.resolve(__dirname, '..')
const SCHEMA = 'prisma/schema.production.prisma'
const { SQL_DIR, stripSqlComments, lintSql, readSqlFiles } = require('../src/lib/sql-migrations')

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
 * Applique les migrations SQL additives sur la base de production. Retourne un code de sortie (0 = succès).
 * `run`, `log` et `files` sont injectables (tests).
 */
function migrate({ env = process.env, run = defaultRun, log = console.log, files = readSqlFiles() } = {}) {
  const resolved = resolveDirectUrl(env)
  if (!resolved.ok) {
    log(`[db-migrate] ✗ ${resolved.error}`)
    return 1
  }
  if (files.length === 0) {
    log('[db-migrate] ✗ Aucun fichier SQL dans api/prisma/sql : rien à appliquer.')
    return 1
  }
  // 1) On vérifie TOUS les fichiers avant d'en exécuter un seul.
  for (const file of files) {
    const bad = lintSql(file.sql)
    if (bad.length > 0) {
      log(`[db-migrate] ✗ ${file.name} refusé : contient ${bad.join(', ')}. Les migrations de production doivent rester additives (création seulement). Rien n'a été exécuté.`)
      return 1
    }
  }
  // 2) Exécution, dans l'ordre, via la connexion directe.
  log(`[db-migrate] Migrations additives sur la base ${hostOf(resolved.directUrl)} via ${resolved.source}${resolved.source === 'DATABASE_URL' ? ' (DIRECT_URL absente, DATABASE_URL déjà directe)' : ''}…`)
  const childEnv = { ...env, DATABASE_URL: resolved.directUrl }
  for (const file of files) {
    const code = run(['db', 'execute', `--file=prisma/sql/${file.name}`, `--schema=${SCHEMA}`], childEnv)
    if (code !== 0) {
      log(`[db-migrate] ✗ ${file.name} a échoué (code ${code}). Aucune suppression n'est possible avec ces fichiers ; si le message parle de « Base inattendue », DIRECT_URL ne vise pas la base de Rabbit.`)
      return code
    }
    log(`[db-migrate] ✓ ${file.name}`)
  }
  log('[db-migrate] ✓ Tables à jour.')
  return 0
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

module.exports = { SCHEMA, SQL_DIR, isPooledUrl, isPostgres, hostOf, resolveDirectUrl, lintSql, stripSqlComments, readSqlFiles, migrate, migrateIfEnabled }

// Lancement direct : `node scripts/db-migrate.js` (= npm run db:push:prod)
if (require.main === module) {
  try {
    require('dotenv').config({ path: path.join(API_ROOT, '.env') })
  } catch { /* dotenv facultatif ici */ }
  process.exit(migrate())
}
