// api/test/db-migrate.test.js — lancer avec : npm test
// Couvre la migration automatique de la base de production (deux URL Neon : pooler pour l'API,
// directe pour `prisma db push`) sans jamais toucher à une vraie base ni lancer Prisma.
const test = require('node:test')
const assert = require('node:assert/strict')
const { isPooledUrl, resolveDirectUrl, migrate, migrateIfEnabled, hostOf, SCHEMA } = require('../scripts/db-migrate')

const POOLED = 'postgresql://florence:S3cr3t-Pa55@ep-cool-sun-123456-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require'
const DIRECT = 'postgresql://florence:S3cr3t-Pa55@ep-cool-sun-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require'

function harness(env) {
  const logs = []
  const runs = []
  const run = (args, runEnv) => { runs.push({ args, env: runEnv }); return runs.length && harness.code }
  harness.code = 0
  return { logs, runs, run, log: (m) => logs.push(m), env }
}

test('isPooledUrl : hôte « -pooler » ou pgbouncer=true, sinon directe', () => {
  assert.equal(isPooledUrl(POOLED), true)
  assert.equal(isPooledUrl(DIRECT), false)
  assert.equal(isPooledUrl(`${DIRECT}&pgbouncer=true`), true)
  assert.equal(isPooledUrl('pas une url'), false)
  assert.equal(isPooledUrl(undefined), false)
})

test('hostOf : jamais les identifiants', () => {
  assert.equal(hostOf(POOLED), 'ep-cool-sun-123456-pooler.eu-central-1.aws.neon.tech')
  assert.ok(!hostOf(POOLED).includes('S3cr3t'))
})

test('resolveDirectUrl : DIRECT_URL valide → utilisée', () => {
  assert.deepEqual(resolveDirectUrl({ DATABASE_URL: POOLED, DIRECT_URL: DIRECT }), { ok: true, directUrl: DIRECT, source: 'DIRECT_URL' })
})

test('resolveDirectUrl : DIRECT_URL absente + DATABASE_URL déjà directe → repli sur DATABASE_URL', () => {
  assert.deepEqual(resolveDirectUrl({ DATABASE_URL: DIRECT }), { ok: true, directUrl: DIRECT, source: 'DATABASE_URL' })
})

test('resolveDirectUrl : DATABASE_URL pooler sans DIRECT_URL → refus clair (pas de db push via PgBouncer)', () => {
  const r = resolveDirectUrl({ DATABASE_URL: POOLED })
  assert.equal(r.ok, false)
  assert.match(r.error, /DIRECT_URL/)
  assert.ok(!r.error.includes('S3cr3t'))
})

test('resolveDirectUrl : DIRECT_URL qui pointe vers le pooler → refus', () => {
  const r = resolveDirectUrl({ DATABASE_URL: POOLED, DIRECT_URL: POOLED })
  assert.equal(r.ok, false)
  assert.match(r.error, /pooler/i)
})

test('resolveDirectUrl : variables absentes, SQLite (file:), DIRECT_URL non postgres → refus', () => {
  assert.equal(resolveDirectUrl({}).ok, false)
  assert.equal(resolveDirectUrl({ DATABASE_URL: 'file:./dev.db' }).ok, false)
  assert.equal(resolveDirectUrl({ DATABASE_URL: POOLED, DIRECT_URL: 'mysql://x' }).ok, false)
})

test('migrate : lance prisma db push (schéma prod, sans generate) avec DATABASE_URL = URL directe', () => {
  const h = harness({ DATABASE_URL: POOLED, DIRECT_URL: DIRECT, AUTRE: 'x' })
  const code = migrate({ env: h.env, run: h.run, log: h.log })
  assert.equal(code, 0)
  assert.equal(h.runs.length, 1)
  assert.deepEqual(h.runs[0].args, ['db', 'push', `--schema=${SCHEMA}`, '--skip-generate'])
  assert.equal(h.runs[0].env.DATABASE_URL, DIRECT, 'la migration passe par la connexion directe')
  assert.equal(h.runs[0].env.AUTRE, 'x')
  assert.equal(h.env.DATABASE_URL, POOLED, 'l\'environnement de l\'API n\'est pas modifié')
  assert.ok(!args(h).includes('--accept-data-loss') && !args(h).includes('--force-reset'), 'jamais de flag destructif')
  assert.ok(h.logs.every((l) => !l.includes('S3cr3t')), 'aucun mot de passe dans les journaux')
})
const args = (h) => h.runs.flatMap((r) => r.args)

test('migrate : échec de prisma → code non nul (le build doit échouer) + message', () => {
  const logs = []
  const code = migrate({ env: { DATABASE_URL: DIRECT }, run: () => 1, log: (m) => logs.push(m) })
  assert.equal(code, 1)
  assert.match(logs.join('\n'), /refusé volontairement|échoué/)
})

test('migrate : URL invalide → code 1 et prisma n\'est pas lancé', () => {
  let ran = false
  const code = migrate({ env: { DATABASE_URL: POOLED }, run: () => { ran = true; return 0 }, log: () => {} })
  assert.equal(code, 1)
  assert.equal(ran, false)
})

test('migrateIfEnabled : inactive hors production ou sans RUN_DB_PUSH=1 (npm install local intact)', () => {
  for (const env of [{}, { NODE_ENV: 'production' }, { NODE_ENV: 'production', RUN_DB_PUSH: '0' }, { NODE_ENV: 'development', RUN_DB_PUSH: '1', DATABASE_URL: DIRECT }]) {
    let ran = false
    const code = migrateIfEnabled({ env, run: () => { ran = true; return 0 }, log: () => {} })
    assert.equal(code, 0, JSON.stringify(env))
    assert.equal(ran, false, JSON.stringify(env))
  }
})

test('migrateIfEnabled : production + RUN_DB_PUSH=1 → migre via DIRECT_URL ; échec → code 1', () => {
  const env = { NODE_ENV: 'production', RUN_DB_PUSH: '1', DATABASE_URL: POOLED, DIRECT_URL: DIRECT }
  const seen = []
  assert.equal(migrateIfEnabled({ env, run: (a, e) => { seen.push(e.DATABASE_URL); return 0 }, log: () => {} }), 0)
  assert.deepEqual(seen, [DIRECT])
  assert.equal(migrateIfEnabled({ env, run: () => 1, log: () => {} }), 1)
  // pooler sans DIRECT_URL : le déploiement échoue au lieu de migrer par PgBouncer
  assert.equal(migrateIfEnabled({ env: { ...env, DIRECT_URL: undefined }, run: () => 0, log: () => {} }), 1)
})
