// api/scripts/generate-prisma-client.js
//
// Filet de sécurité : génère TOUJOURS le client Prisma avec le bon schema,
// peu importe la build command réellement exécutée par l'hébergeur.
//
// Pourquoi ce script existe :
// Avant, le choix du schema (sqlite vs postgresql) dépendait uniquement du
// flag --schema= passé à la main dans le buildCommand de render.yaml. Si ce
// flag était oublié, mal copié, ou si Render relançait juste "npm install"
// (ex: redeploy manuel depuis le dashboard, clear cache, etc.), Prisma
// retombait sur un client généré avec le schema sqlite par défaut alors que
// DATABASE_URL pointait vers Postgres (Neon) → crash au runtime :
//   "the URL must start with the protocol `file:`"
//
// Ce script supprime cette ambiguïté : il regarde NODE_ENV et choisit le
// schema en conséquence, à chaque "npm install", sans dépendre d'un flag
// externe qu'on pourrait oublier.

const { execSync } = require('child_process')
const path = require('path')

const isProd = process.env.NODE_ENV === 'production'
const schema = isProd ? 'prisma/schema.production.prisma' : 'prisma/schema.prisma'

console.log(`[postinstall] NODE_ENV=${process.env.NODE_ENV || '(non défini)'} → génération du client Prisma avec ${schema}`)

try {
  execSync(`npx prisma generate --schema=${schema}`, {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
  })
} catch (err) {
  console.error('[postinstall] Échec de la génération du client Prisma.')
  process.exit(1)
}

// Migrations SQL ADDITIVES (api/prisma/sql/*.sql — création seulement, jamais de `prisma db push`),
// PILOTÉES PAR VARIABLES D'ENVIRONNEMENT : uniquement si NODE_ENV=production ET RUN_DB_PUSH=1, via
// DIRECT_URL (connexion Neon sans pooler, même base).
// Ça tourne dans `npm install`, donc quelle que soit la « Build Command » configurée sur Render
// (même le simple `npm install` par défaut) — rien à recopier dans le dashboard.
// Un échec est signalé mais ne bloque pas le build (migrations additives + filet de sécurité au démarrage de l'API).
const { migrateIfEnabled } = require('./db-migrate')
const migrationCode = migrateIfEnabled()
if (migrationCode !== 0) {
  // Non bloquant : ces migrations sont ADDITIVES (aucune perte possible) et l'API recrée de toute façon les
  // tables manquantes à son démarrage (schema-bootstrap.service.js). On ne bloque donc pas un déploiement
  // pour une simple erreur de configuration (DIRECT_URL absente/mauvaise…) — mais on le dit clairement.
  console.warn('[postinstall] ⚠️  Migration au déploiement non appliquée (voir [db-migrate] ci-dessus). Le build continue ; l\'API créera les tables manquantes à son démarrage. Corrige DIRECT_URL pour supprimer cet avertissement.')
}
