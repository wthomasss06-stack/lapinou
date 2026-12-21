// api/scripts/upload-images-to-cloudinary.js
// Upload les nouveaux fichiers de web/public/IMAGES/ vers Cloudinary, en
// conservant exactement la même arborescence et sans écraser les assets existants.
//
// Lance depuis le dossier api/ :
//   node scripts/upload-images-to-cloudinary.js
//
// Pré-requis : CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET
// dans le .env à la racine du projet.
//
// Sûr à relancer : les assets déjà présents sont ignorés.

const path = require('path')
const fs = require('fs')

function loadEnvFile(filePath) {
  if (fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf-8')
    content.split(/\r?\n/).forEach(line => {
      line = line.trim()
      if (!line || line.startsWith('#')) return
      const match = line.match(/^([^=]+)=(.*)$/)
      if (match) {
        const key = match[1].trim()
        let val = match[2].trim()
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.substring(1, val.length - 1)
        }
        process.env[key] = val
      }
    })
  }
}

const envProdPath = path.resolve(__dirname, '../../.env.production')
const envDevPath = path.resolve(__dirname, '../../.env')

// Doit rester identique à BASE_FOLDER dans web/lib/cloudinary.js.
const BASE_FOLDER = 'chez-florence/IMAGES'
const SOURCE_DIR = path.resolve(__dirname, '../../web/public/IMAGES')
const VIDEO_EXT = new Set(['.webm', '.mp4', '.mov'])

function walk(dir, base = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  let files = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    const rel = base ? `${base}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      files = files.concat(walk(full, rel))
    } else if (!entry.name.startsWith('.')) {
      files.push({ full, rel })
    }
  }
  return files.sort((a, b) => a.rel.localeCompare(b.rel))
}

function assetInfo(rel) {
  const ext = path.extname(rel).toLowerCase()
  const withoutExt = ext ? rel.slice(0, -ext.length) : rel
  return {
    publicId: `${BASE_FOLDER}/${withoutExt}`,
    resourceType: VIDEO_EXT.has(ext) ? 'video' : 'image',
  }
}

async function listExistingPublicIds(client, resourceType) {
  const publicIds = new Set()
  let nextCursor

  do {
    const options = {
      type: 'upload',
      prefix: BASE_FOLDER,
      resource_type: resourceType,
      max_results: 500,
    }
    if (nextCursor) options.next_cursor = nextCursor

    const result = await client.api.resources(options)
    for (const resource of result.resources || []) {
      if (resource.public_id === BASE_FOLDER || resource.public_id.startsWith(`${BASE_FOLDER}/`)) {
        publicIds.add(resource.public_id)
      }
    }
    nextCursor = result.next_cursor
  } while (nextCursor)

  return publicIds
}

async function uploadOne({ full, rel }, client) {
  const { publicId, resourceType } = assetInfo(rel)

  const options = {
    public_id: publicId,
    resource_type: resourceType,
    overwrite: false,
  }

  // Pré-génère une version optimisée en arrière-plan pour les vidéos —
  // évite l'erreur "too large to process synchronously" au tout premier
  // visiteur si un des .webm est un peu lourd.
  if (resourceType === 'video') {
    options.eager = [{ fetch_format: 'auto', quality: 'auto' }]
    options.eager_async = true
  }

  return client.uploader.upload(full, options)
}

async function uploadMissingFiles(files, client, log = console.log) {
  const filesByType = new Map()
  for (const file of files) {
    const { resourceType } = assetInfo(file.rel)
    if (!filesByType.has(resourceType)) filesByType.set(resourceType, [])
    filesByType.get(resourceType).push(file)
  }

  const pending = []
  for (const [resourceType, typedFiles] of filesByType) {
    const existing = await listExistingPublicIds(client, resourceType)
    for (const file of typedFiles) {
      const { publicId } = assetInfo(file.rel)
      if (existing.has(publicId)) {
        log(`  = ${file.rel} (déjà présent, ignoré)`)
      } else {
        pending.push(file)
      }
    }
  }

  pending.sort((a, b) => a.rel.localeCompare(b.rel))
  let uploaded = 0
  let failed = 0

  for (const file of pending) {
    try {
      await uploadOne(file, client)
      log(`  ✓ ${file.rel}`)
      uploaded++
    } catch (err) {
      log(`  ✗ ${file.rel} — ${err.message}`)
      failed++
    }
  }

  return { uploaded, skipped: files.length - pending.length, failed }
}

async function main() {
  if (fs.existsSync(envProdPath)) {
    loadEnvFile(envProdPath)
  } else if (fs.existsSync(envDevPath)) {
    loadEnvFile(envDevPath)
  }

  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    console.error("❌ Variables CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET manquantes.")
    console.error("   Vérifie ton .env à la racine du projet (rabbit-shop/.env).")
    return 1
  }

  const client = require('cloudinary').v2
  client.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  })

  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`❌ Dossier introuvable : ${SOURCE_DIR}`)
    console.error("   Ce script doit être lancé depuis TON projet réel (celui qui contient")
    console.error("   web/public/IMAGES avec les vrais fichiers) — pas depuis un zip livré par Claude.")
    return 1
  }

  const files = walk(SOURCE_DIR)
  if (files.length === 0) {
    console.error(`❌ Aucun fichier trouvé dans ${SOURCE_DIR}`)
    return 1
  }

  console.log(`📁 ${files.length} fichier(s) trouvé(s) dans web/public/IMAGES`)
  console.log(`☁️  Cloud : ${process.env.CLOUDINARY_CLOUD_NAME} — dossier cible : ${BASE_FOLDER}\n`)

  const result = await uploadMissingFiles(files, client, console.log)
  console.log(`\n${result.failed === 0 ? '✅' : '⚠️ '} Terminé : ${result.uploaded} nouveau(x) envoyé(s), ${result.skipped} déjà présent(s), ${result.failed} échec(s).`)
  return result.failed > 0 ? 1 : 0
}

if (require.main === module) {
  main()
    .then((code) => { process.exitCode = code })
    .catch((err) => {
      console.error(`❌ Échec Cloudinary : ${err.message}`)
      process.exitCode = 1
    })
}

module.exports = { BASE_FOLDER, assetInfo, listExistingPublicIds, uploadMissingFiles, walk }
