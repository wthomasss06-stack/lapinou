// api/test/schema-bootstrap.test.js — lancer avec : npm test
// Filet de sécurité au démarrage de l'API : crée les tables manquantes avec le SQL ADDITIF contrôlé, sans jamais
// pouvoir supprimer quoi que ce soit, ni agir sur une base qui n'est pas celle de Rabbit, ni bloquer le démarrage.
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

// Prisma Client n'est pas généré dans les tests : on le remplace avant de charger le service.
const prismaPath = require.resolve(path.join('..', 'src', 'config', 'prisma'))
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: {} }

const { bootstrapSchema } = require('../src/services/schema-bootstrap.service')
const { splitSqlStatements, readSqlFiles, lintSql, applySqlFiles } = require('../src/lib/sql-migrations')

const PROD = { NODE_ENV: 'production', DATABASE_URL: 'postgresql://u:S3cr3t@ep-x-pooler.eu.aws.neon.tech/neondb' }
const GOOD = [{ name: '001_ok.sql', sql: 'CREATE TABLE IF NOT EXISTS "A" ("id" TEXT NOT NULL);\nCREATE INDEX IF NOT EXISTS "A_i" ON "A"("id");' }]

function fakeDb({ hasRabbit = true, failTimes = 0, lookupFails = false } = {}) {
  const executed = []
  const queries = []
  let failures = failTimes
  return {
    executed, queries,
    $queryRawUnsafe: async (q) => { queries.push(q); if (lookupFails) throw new Error('connexion refusée'); return [{ has_rabbit: hasRabbit }] },
    $executeRawUnsafe: async (q) => { if (failures > 0) { failures--; throw new Error('duplicate key value violates unique constraint "pg_type_typname_nsp_index"') } executed.push(q) },
  }
}
const quiet = () => {}
const noWait = async () => {}

// ─── Découpage SQL ──────────────────────────────────────────────────────────
test('splitSqlStatements : ne coupe pas dans les blocs DO $$ … $$ (qui contiennent des « ; »)', () => {
  const sql = `-- commentaire ; avec point-virgule\nDO $$\nBEGIN\n  IF true THEN\n    RAISE NOTICE 'a';\n  END IF;\nEND\n$$;\nCREATE TABLE IF NOT EXISTS "A" ("id" TEXT);`
  const parts = splitSqlStatements(sql)
  assert.equal(parts.length, 2)
  assert.ok(parts[0].startsWith('DO $$') && parts[0].endsWith('$$') && parts[0].includes("RAISE NOTICE 'a';"))
  assert.ok(parts[1].startsWith('CREATE TABLE'))
})

test('le vrai fichier 001 : 11 requêtes (garde, 2 tables, 7 index, clé étrangère), toutes complètes et additives', () => {
  const [file] = readSqlFiles()
  const parts = splitSqlStatements(file.sql)
  assert.equal(parts.length, 11)
  assert.match(parts[0], /^DO \$\$[\s\S]*to_regclass\('"Rabbit"'\)[\s\S]*END\s*\$\$$/)
  assert.equal(parts.filter((p) => /^CREATE TABLE IF NOT EXISTS/.test(p)).length, 2)
  assert.equal(parts.filter((p) => /^CREATE (UNIQUE )?INDEX IF NOT EXISTS/.test(p)).length, 7)
  assert.match(parts[10], /^DO \$\$[\s\S]*ADD CONSTRAINT "VisitorEvent_sessionId_fkey"[\s\S]*END\s*\$\$$/)
  for (const p of parts) assert.deepEqual(lintSql(p), [])
})

test('applySqlFiles : un fichier destructif fait tout refuser AVANT la moindre requête', async () => {
  const db = fakeDb()
  await assert.rejects(applySqlFiles(db, [...GOOD, { name: '002_x.sql', sql: 'DROP TABLE "users";' }]), (e) => e.code === 'SQL_NOT_ADDITIVE' && /002_x\.sql/.test(e.message))
  assert.equal(db.executed.length, 0)
})

// ─── bootstrapSchema ────────────────────────────────────────────────────────
test('applique les requêtes, dans l\'ordre, sur la base de Rabbit', async () => {
  const db = fakeDb()
  const logs = []
  assert.equal(await bootstrapSchema({ db, env: PROD, files: GOOD, log: (m) => logs.push(m) }), 'applied')
  assert.deepEqual(db.executed, ['CREATE TABLE IF NOT EXISTS "A" ("id" TEXT NOT NULL)', 'CREATE INDEX IF NOT EXISTS "A_i" ON "A"("id")'])
  assert.match(logs.join('\n'), /✓ Tables à jour/)
  assert.ok(logs.every((l) => !l.includes('S3cr3t')), 'aucun identifiant dans les journaux')
})

test('avec les vrais fichiers : les 11 requêtes de 001 sont exécutées', async () => {
  const db = fakeDb()
  assert.equal(await bootstrapSchema({ db, env: PROD, log: quiet }), 'applied')
  assert.equal(db.executed.length, 11)
})

test('base qui n\'est pas celle de Rabbit (table "Rabbit" absente) → rien n\'est créé', async () => {
  const db = fakeDb({ hasRabbit: false })
  const logs = []
  assert.equal(await bootstrapSchema({ db, env: PROD, files: GOOD, log: (m) => logs.push(m) }), 'wrong_database')
  assert.equal(db.executed.length, 0)
  assert.match(logs.join('\n'), /Base inattendue/)
})

test('SQL destructif dans les fichiers → refusé sans même interroger la base', async () => {
  const db = fakeDb()
  assert.equal(await bootstrapSchema({ db, env: PROD, files: [{ name: '002_x.sql', sql: 'TRUNCATE "Rabbit";' }], log: quiet }), 'refused')
  assert.equal(db.queries.length, 0)
  assert.equal(db.executed.length, 0)
})

test('inactif hors production, sur SQLite, ou avec STARTUP_MIGRATE=0 (aucune requête)', async () => {
  for (const [env, expected] of [
    [{ ...PROD, NODE_ENV: 'development' }, 'skipped_not_production'],
    [{ NODE_ENV: 'production', DATABASE_URL: 'file:./dev.db' }, 'skipped_not_postgres'],
    [{ ...PROD, STARTUP_MIGRATE: '0' }, 'disabled'],
  ]) {
    const db = fakeDb()
    assert.equal(await bootstrapSchema({ db, env, files: GOOD, log: quiet }), expected)
    assert.equal(db.queries.length + db.executed.length, 0)
  }
})

test('deux instances qui démarrent ensemble : une première erreur est retentée une fois, puis OK', async () => {
  const db = fakeDb({ failTimes: 1 })
  let waited = 0
  assert.equal(await bootstrapSchema({ db, env: PROD, files: GOOD, log: quiet, wait: async () => { waited++ } }), 'applied')
  assert.equal(waited, 1)
})

test('échec persistant → "failed", sans jamais lever d\'exception (l\'API démarre quand même)', async () => {
  assert.equal(await bootstrapSchema({ db: fakeDb({ failTimes: 99 }), env: PROD, files: GOOD, log: quiet, wait: noWait }), 'failed')
  assert.equal(await bootstrapSchema({ db: fakeDb({ lookupFails: true }), env: PROD, files: GOOD, log: quiet, wait: noWait }), 'failed')
})
