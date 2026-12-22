// api/test/db-migrate.test.js — lancer avec : npm test
// Couvre la migration de la base de production : ADDITIVE UNIQUEMENT (jamais de `prisma db push`, qui voulait
// supprimer les tables d'une autre appli présentes dans la même base Neon). Deux URL Neon : pooler pour l'API,
// directe pour la migration. Aucun accès à une vraie base ni lancement de Prisma ici.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { isPooledUrl, resolveDirectUrl, migrate, migrateIfEnabled, hostOf, lintSql, readSqlFiles, SCHEMA } = require('../scripts/db-migrate')

const POOLED = 'postgresql://florence:S3cr3t-Pa55@ep-cool-sun-123456-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require'
const DIRECT = 'postgresql://florence:S3cr3t-Pa55@ep-cool-sun-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require'
const FILE = { name: '001_test.sql', sql: 'CREATE TABLE IF NOT EXISTS "X" ("id" TEXT NOT NULL);' }

function harness(env, code = 0) {
  const logs = []
  const runs = []
  return { logs, runs, env, run: (args, runEnv) => { runs.push({ args, env: runEnv }); return typeof code === 'function' ? code(runs.length) : code }, log: (m) => logs.push(m) }
}

// ─── URL Neon ───────────────────────────────────────────────────────────────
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

test('resolveDirectUrl : DATABASE_URL pooler sans DIRECT_URL → refus clair', () => {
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

// ─── Garde-fou : le SQL de production reste additif ─────────────────────────
test('lintSql : refuse tout ce qui détruit ou modifie des données', () => {
  const bad = [
    'DROP TABLE users;', 'drop table "orders"', 'TRUNCATE "Rabbit"', 'DELETE FROM "Rabbit"', 'UPDATE "Rabbit" SET price = 1',
    'ALTER TABLE "Rabbit" DROP COLUMN price', 'ALTER TABLE "Rabbit" RENAME TO x', 'ALTER TABLE "Rabbit" ALTER COLUMN price TYPE text',
    'DROP SCHEMA public CASCADE', 'INSERT INTO "Rabbit" VALUES (1)', 'GRANT ALL ON "Rabbit" TO x', 'COPY "Rabbit" TO stdout',
  ]
  for (const sql of bad) assert.ok(lintSql(sql).length > 0, `devrait être refusé : ${sql}`)
})

test('lintSql : accepte la création, les clés étrangères (ON DELETE/UPDATE CASCADE) et ignore les commentaires', () => {
  assert.deepEqual(lintSql('CREATE TABLE IF NOT EXISTS "A" ("id" TEXT NOT NULL);'), [])
  assert.deepEqual(lintSql('CREATE INDEX IF NOT EXISTS "A_i" ON "A"("id");'), [])
  assert.deepEqual(lintSql('ALTER TABLE "B" ADD CONSTRAINT "f" FOREIGN KEY ("a") REFERENCES "A"("id") ON DELETE CASCADE ON UPDATE CASCADE;'), [])
  assert.deepEqual(lintSql('-- ne jamais DROP ni TRUNCATE ici\nCREATE TABLE IF NOT EXISTS "A" ("id" TEXT);'), [])
})

test('les vrais fichiers api/prisma/sql : additifs, gardés par la table "Rabbit", dans l\'ordre', () => {
  const files = readSqlFiles()
  assert.ok(files.length >= 1)
  assert.deepEqual(files.map((f) => f.name), [...files.map((f) => f.name)].sort())
  for (const f of files) {
    assert.deepEqual(lintSql(f.sql), [], `${f.name} doit rester additif`)
    assert.match(f.sql, /to_regclass\('"Rabbit"'\) IS NULL/, `${f.name} doit commencer par la garde « mauvaise base »`)
    assert.ok(f.sql.indexOf('to_regclass') < f.sql.search(/CREATE\s+TABLE/i), `${f.name} : la garde passe AVANT toute création`)
    assert.ok(!/CREATE\s+TABLE\s+(?!IF NOT EXISTS)/i.test(f.sql), `${f.name} : CREATE TABLE sans IF NOT EXISTS`)
    assert.ok(!/CREATE\s+(UNIQUE\s+)?INDEX\s+(?!IF NOT EXISTS)/i.test(f.sql), `${f.name} : CREATE INDEX sans IF NOT EXISTS`)
  }
})

// Le SQL écrit à la main doit rester identique à ce que Prisma attend (colonnes, types, nullité, défauts, index, clé étrangère).
test('001_analytics_tables.sql ↔ schema.production.prisma : aucune divergence sur VisitorSession / VisitorEvent', () => {
  const schema = fs.readFileSync(path.join(__dirname, '..', 'prisma', 'schema.production.prisma'), 'utf8')
  const sql = fs.readFileSync(path.join(__dirname, '..', 'prisma', 'sql', '001_analytics_tables.sql'), 'utf8')
  const PG = { String: 'TEXT', Int: 'INTEGER', DateTime: 'TIMESTAMP(3)' }
  const models = ['VisitorSession', 'VisitorEvent']
  for (const model of models) {
    const body = schema.match(new RegExp(`model ${model} \\{([\\s\\S]*?)\\n\\}`))[1]
    const table = sql.match(new RegExp(`CREATE TABLE IF NOT EXISTS "${model}" \\(([\\s\\S]*?)\\n\\);`))[1]
    let columns = 0
    for (const raw of body.split('\n')) {
      const line = raw.replace(/\/\/.*$/, '').trim()
      if (!line) continue
      if (line.startsWith('@@index')) {
        const cols = line.match(/\[(.*?)\]/)[1].split(',').map((c) => c.trim())
        const name = `${model}_${cols.join('_')}_idx`
        assert.ok(sql.includes(`CREATE INDEX IF NOT EXISTS "${name}" ON "${model}"(${cols.map((c) => `"${c}"`).join(', ')})`), `index manquant ou différent : ${name}`)
        continue
      }
      const m = line.match(/^(\w+)\s+(\w+)(\?)?(\[\])?\s*(.*)$/)
      if (!m) continue
      const [, name, type, optional, list, attrs] = m
      if (!PG[type] || list) {
        // relation : la clé étrangère doit exister, avec le bon comportement de suppression
        if (/@relation/.test(attrs) && /onDelete: Cascade/.test(attrs)) assert.match(sql, /FOREIGN KEY \("sessionId"\) REFERENCES "VisitorSession"\("id"\) ON DELETE CASCADE/)
        continue
      }
      columns++
      let expected = `"${name}" ${PG[type]}${optional ? '' : ' NOT NULL'}`
      const def = attrs.match(/@default\((.*?)\)(?:\s|$)/)
      if (def) {
        const d = def[1]
        if (d === 'now()') expected += ' DEFAULT CURRENT_TIMESTAMP'
        else if (/^-?\d+$/.test(d)) expected += ` DEFAULT ${d}`
        else if (/^"(.*)"$/.test(d)) expected += ` DEFAULT '${d.slice(1, -1)}'`
      }
      assert.ok(table.includes(expected), `${model}.${name} : attendu « ${expected} » dans le SQL`)
      if (/@id\b/.test(attrs)) assert.ok(table.includes(`CONSTRAINT "${model}_pkey" PRIMARY KEY ("${name}")`), `clé primaire de ${model}`)
      if (/@unique\b/.test(attrs)) assert.ok(sql.includes(`CREATE UNIQUE INDEX IF NOT EXISTS "${model}_${name}_key" ON "${model}"("${name}")`), `index unique de ${model}.${name}`)
    }
    const sqlColumns = table.split('\n').filter((l) => /^\s+"\w+" /.test(l)).length
    assert.equal(sqlColumns, columns, `${model} : même nombre de colonnes dans le SQL et dans le schéma`)
  }
})

// ─── migrate() ──────────────────────────────────────────────────────────────
test('migrate : exécute chaque fichier SQL via `prisma db execute` sur la connexion DIRECTE — jamais `db push`', () => {
  const h = harness({ DATABASE_URL: POOLED, DIRECT_URL: DIRECT, AUTRE: 'x' })
  const code = migrate({ env: h.env, run: h.run, log: h.log, files: [FILE, { name: '002_b.sql', sql: 'CREATE INDEX IF NOT EXISTS "i" ON "X"("id");' }] })
  assert.equal(code, 0)
  assert.deepEqual(h.runs.map((r) => r.args), [
    ['db', 'execute', '--file=prisma/sql/001_test.sql', `--schema=${SCHEMA}`],
    ['db', 'execute', '--file=prisma/sql/002_b.sql', `--schema=${SCHEMA}`],
  ])
  for (const r of h.runs) {
    assert.equal(r.env.DATABASE_URL, DIRECT, 'la migration passe par la connexion directe')
    assert.equal(r.env.AUTRE, 'x')
  }
  assert.equal(h.env.DATABASE_URL, POOLED, 'l\'environnement de l\'API n\'est pas modifié')
  const all = h.runs.flatMap((r) => r.args).join(' ')
  assert.ok(!/push|accept-data-loss|force-reset|reset/.test(all), 'jamais de db push ni de flag destructif')
  assert.ok(h.logs.every((l) => !l.includes('S3cr3t')), 'aucun mot de passe dans les journaux')
})

test('migrate : un fichier SQL destructif est refusé AVANT toute exécution (même si les autres sont sains)', () => {
  const h = harness({ DATABASE_URL: DIRECT })
  const code = migrate({ env: h.env, run: h.run, log: h.log, files: [FILE, { name: '002_mauvais.sql', sql: 'DROP TABLE "users";' }] })
  assert.equal(code, 1)
  assert.equal(h.runs.length, 0, 'aucun fichier exécuté, pas même le sain')
  assert.match(h.logs.join('\n'), /002_mauvais\.sql refusé.*DROP.*additives/)
})

test('migrate : échec d\'un fichier → arrêt immédiat, code propagé (le build doit échouer)', () => {
  const h = harness({ DATABASE_URL: DIRECT }, (n) => (n === 1 ? 3 : 0))
  const code = migrate({ env: h.env, run: h.run, log: h.log, files: [FILE, { name: '002_b.sql', sql: 'CREATE TABLE IF NOT EXISTS "Y" ("id" TEXT);' }] })
  assert.equal(code, 3)
  assert.equal(h.runs.length, 1, 'le fichier suivant n\'est pas lancé')
  assert.match(h.logs.join('\n'), /001_test\.sql a échoué \(code 3\)/)
})

test('migrate : URL invalide ou aucun fichier SQL → code 1 et rien n\'est lancé', () => {
  let ran = false
  const run = () => { ran = true; return 0 }
  assert.equal(migrate({ env: { DATABASE_URL: POOLED }, run, log: () => {}, files: [FILE] }), 1)
  assert.equal(migrate({ env: { DATABASE_URL: DIRECT }, run, log: () => {}, files: [] }), 1)
  assert.equal(ran, false)
})

test('migrateIfEnabled : inactive hors production ou sans RUN_DB_PUSH=1 (npm install local intact)', () => {
  for (const env of [{}, { NODE_ENV: 'production' }, { NODE_ENV: 'production', RUN_DB_PUSH: '0' }, { NODE_ENV: 'development', RUN_DB_PUSH: '1', DATABASE_URL: DIRECT }]) {
    let ran = false
    const code = migrateIfEnabled({ env, run: () => { ran = true; return 0 }, log: () => {}, files: [FILE] })
    assert.equal(code, 0, JSON.stringify(env))
    assert.equal(ran, false, JSON.stringify(env))
  }
})

test('migrateIfEnabled : production + RUN_DB_PUSH=1 → migre via DIRECT_URL ; échec → code 1 ; pooler sans DIRECT_URL → 1', () => {
  const env = { NODE_ENV: 'production', RUN_DB_PUSH: '1', DATABASE_URL: POOLED, DIRECT_URL: DIRECT }
  const seen = []
  assert.equal(migrateIfEnabled({ env, run: (a, e) => { seen.push(e.DATABASE_URL); return 0 }, log: () => {}, files: [FILE] }), 0)
  assert.deepEqual(seen, [DIRECT])
  assert.equal(migrateIfEnabled({ env, run: () => 1, log: () => {}, files: [FILE] }), 1)
  assert.equal(migrateIfEnabled({ env: { ...env, DIRECT_URL: undefined }, run: () => 0, log: () => {}, files: [FILE] }), 1)
})

test('plus aucun script de production ne lance `prisma db push` sur le schéma de production', () => {
  const root = path.join(__dirname, '..', '..')
  for (const f of ['package.json', 'api/package.json']) {
    const scripts = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')).scripts
    for (const [name, cmd] of Object.entries(scripts)) {
      if (/prod/.test(name) || /production/.test(cmd)) assert.ok(!/db push/.test(cmd), `${f} → script « ${name} » : ${cmd}`)
    }
  }
  const render = fs.readFileSync(path.join(root, 'render.yaml'), 'utf8').split('\n').filter((l) => !l.trim().startsWith('#')).join('\n')
  assert.ok(!/db push/.test(render), 'render.yaml ne lance pas db push')
})
