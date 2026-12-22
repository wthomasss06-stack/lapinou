// api/src/lib/sql-migrations.js
// Outils partagés pour les migrations SQL ADDITIVES de la production (api/prisma/sql/*.sql) :
// contrôle (lintSql), lecture, découpage en requêtes et application. Utilisés par
//   • api/scripts/db-migrate.js            (au déploiement, via DIRECT_URL, `prisma db execute`) ;
//   • api/src/services/schema-bootstrap.service.js  (au démarrage de l'API, filet de sécurité).
// Jamais de `prisma db push` en production : voir db-migrate.js (incident du 21/12/2026).

const fs = require('fs')
const path = require('path')

const SQL_DIR = path.resolve(__dirname, '..', '..', 'prisma', 'sql')

/** Retire les commentaires `-- …` : ils peuvent contenir des mots interdits (explications) sans rien exécuter. */
const stripSqlComments = (sql) => sql.replace(/--[^\n]*/g, '')

// Tout ce qui peut détruire ou modifier des données existantes. `ON DELETE CASCADE` / `ON UPDATE CASCADE`
// (clés étrangères) restent permis : seuls `DELETE FROM` et `UPDATE … SET` (vraies requêtes) sont refusés.
const FORBIDDEN_SQL = [
  [/\bDROP\b/i, 'DROP'],
  [/\bTRUNCATE\b/i, 'TRUNCATE'],
  [/\bDELETE\s+FROM\b/i, 'DELETE FROM'],
  [/\bUPDATE\s+\S+\s+SET\b/i, 'UPDATE … SET'],
  [/\bRENAME\b/i, 'RENAME'],
  [/\bALTER\s+COLUMN\b/i, 'ALTER COLUMN'],
  [/\bALTER\s+(DATABASE|SCHEMA|ROLE|USER|SYSTEM)\b/i, 'ALTER DATABASE/SCHEMA/ROLE'],
  [/\b(GRANT|REVOKE)\b/i, 'GRANT/REVOKE'],
  [/\bINSERT\s+INTO\b/i, 'INSERT INTO'],
  [/\bCOPY\b/i, 'COPY'],
]

/** Retourne la liste des mots interdits trouvés (vide = fichier additif acceptable). */
function lintSql(sql) {
  const code = stripSqlComments(String(sql || ''))
  return FORBIDDEN_SQL.filter(([re]) => re.test(code)).map(([, label]) => label)
}

/** Fichiers SQL de migration, dans l'ordre (001_…, 002_…). */
function readSqlFiles(dir = SQL_DIR) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((name) => ({ name, sql: fs.readFileSync(path.join(dir, name), 'utf8') }))
}


/**
 * Découpe un fichier SQL en requêtes séparées par `;` — sans couper à l'intérieur d'un bloc `$$ … $$`
 * (les blocs `DO $$ … $$` contiennent des `;`). Les commentaires `--` sont retirés. Nécessaire pour
 * exécuter un fichier via Prisma Client (`$executeRawUnsafe` n'accepte qu'UNE requête à la fois).
 */
function splitSqlStatements(sql) {
  const code = stripSqlComments(String(sql || ''))
  const out = []
  let current = ''
  let inDollarBlock = false
  for (let i = 0; i < code.length; i++) {
    if (code.startsWith('$$', i)) {
      inDollarBlock = !inDollarBlock
      current += '$$'
      i++
      continue
    }
    if (code[i] === ';' && !inDollarBlock) {
      if (current.trim()) out.push(current.trim())
      current = ''
      continue
    }
    current += code[i]
  }
  if (current.trim()) out.push(current.trim())
  return out
}

/** Contrôle TOUS les fichiers avant d'en exécuter un seul, puis exécute chaque requête dans l'ordre. */
async function applySqlFiles(db, files) {
  for (const file of files) {
    const bad = lintSql(file.sql)
    if (bad.length > 0) throw Object.assign(new Error(`${file.name} refusé : contient ${bad.join(', ')} (les migrations de production doivent rester additives).`), { code: 'SQL_NOT_ADDITIVE' })
  }
  for (const file of files) {
    for (const statement of splitSqlStatements(file.sql)) await db.$executeRawUnsafe(statement)
  }
}

module.exports = { SQL_DIR, stripSqlComments, FORBIDDEN_SQL, lintSql, readSqlFiles, splitSqlStatements, applySqlFiles }
