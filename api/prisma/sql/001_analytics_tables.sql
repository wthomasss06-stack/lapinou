-- api/prisma/sql/001_analytics_tables.sql
-- Migration ADDITIVE et IDEMPOTENTE : analytique maison (VisitorSession, VisitorEvent).
--
-- Pourquoi du SQL et pas `prisma db push` : la base Neon visée contient aussi les tables
-- d'une autre application. `db push` aligne TOUTE la base sur le schéma de Rabbit, donc il
-- voulait supprimer ces tables (menu_items, orders, restaurants, users…). Ici on ne fait
-- que CRÉER ce qui manque. Rien n'est jamais supprimé ni modifié (db-migrate.js refuse
-- d'exécuter un fichier qui contient DROP, TRUNCATE, DELETE FROM, UPDATE … SET, RENAME…).
--
-- Colonnes, types, défauts et noms d'index = ceux que Prisma génère pour les deux modèles
-- de schema.production.prisma (api/test/db-migrate.test.js vérifie qu'ils ne divergent pas).
-- Rejouable sans risque : chaque déploiement le relance, il ne fait rien si tout existe déjà.

-- Garde : on n'agit que sur la base de Rabbit (elle contient la table "Rabbit"). Si DIRECT_URL
-- pointe vers une autre base, on s'arrête AVANT d'avoir touché quoi que ce soit.
DO $$
BEGIN
  IF to_regclass('"Rabbit"') IS NULL THEN
    RAISE EXCEPTION 'Base inattendue : la table "Rabbit" est absente. DIRECT_URL pointe sans doute vers une autre base que DATABASE_URL (meme base, meme nom, seulement l''hote sans -pooler). Rien n''a ete modifie.';
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "VisitorSession" (
    "id" TEXT NOT NULL,
    "visitorKey" TEXT NOT NULL,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "source" TEXT NOT NULL DEFAULT 'direct',
    "landingPath" TEXT,
    "device" TEXT,
    "browser" TEXT,
    "arrivalAlertSentAt" TIMESTAMP(3),

    CONSTRAINT "VisitorSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "VisitorEvent" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "path" TEXT,
    "target" TEXT,
    "durationSeconds" INTEGER,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitorEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VisitorSession_visitorKey_key" ON "VisitorSession"("visitorKey");
CREATE INDEX IF NOT EXISTS "VisitorSession_firstSeenAt_idx" ON "VisitorSession"("firstSeenAt");
CREATE INDEX IF NOT EXISTS "VisitorSession_lastSeenAt_idx" ON "VisitorSession"("lastSeenAt");
CREATE INDEX IF NOT EXISTS "VisitorSession_source_firstSeenAt_idx" ON "VisitorSession"("source", "firstSeenAt");
CREATE INDEX IF NOT EXISTS "VisitorSession_country_region_city_idx" ON "VisitorSession"("country", "region", "city");
CREATE INDEX IF NOT EXISTS "VisitorEvent_sessionId_occurredAt_idx" ON "VisitorEvent"("sessionId", "occurredAt");
CREATE INDEX IF NOT EXISTS "VisitorEvent_type_occurredAt_idx" ON "VisitorEvent"("type", "occurredAt");

-- Clé étrangère (PostgreSQL n'a pas « ADD CONSTRAINT IF NOT EXISTS » : on teste d'abord).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VisitorEvent_sessionId_fkey') THEN
    ALTER TABLE "VisitorEvent" ADD CONSTRAINT "VisitorEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "VisitorSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;
