// api/src/server.js
const app    = require('./app')
const config = require('./config/env')
const { bootstrapSchema } = require('./services/schema-bootstrap.service')

app.listen(config.port, () => {
  console.log(`🐇 rabbit-shop API — http://localhost:${config.port}`)
  console.log(`   Env: ${config.nodeEnv}`)

  // Crée les tables manquantes (analytique…) avec du SQL additif contrôlé — ne bloque ni ne fait échouer le démarrage.
  bootstrapSchema().catch((err) => console.warn(`[schema] ✗ ${err.message}`))
})

// Trigger restart: schema columns (stock/quantity) synchronized.

