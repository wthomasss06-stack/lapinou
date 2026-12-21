// api/src/lib/pricing.js
// ═══════════════════════════════════════════════════════════════════
//  Tarification
//
//  Depuis décembre 2026 le prix d'un lapin n'est PLUS déduit de son poids :
//  l'admin saisit le montant (FCFA) à la main sur chaque fiche, et c'est ce
//  montant qui est enregistré (cf. rabbits.service.js). Le poids reste un champ
//  purement informatif (affiché sur la fiche), validé ici par parseWeightKg.
//
//  Règle commerciale : un lapin vaut 15 000 FCFA (prix de référence) ; on peut
//  le réduire jusqu'à 10 000 FCFA (plancher), jamais en dessous. Le plancher est
//  appliqué ici, côté serveur, à tout prix saisi (rabbits.service.js).
//  ⚠️ Miroir front : web/lib/pricing.ts (PRICE_REFERENCE / PRICE_FLOOR) — un test
//  vérifie que les deux valeurs restent identiques.
//
//  Ce qui subsiste du tarif au kilo (6 000 FCFA/kg) est OBSOLÈTE : plus aucune
//  page publique ne l'affiche (simulateur et grille masqués). Il ne sert plus
//  qu'à la route GET /api/pricing et ne doit jamais écraser un prix saisi.
// ═══════════════════════════════════════════════════════════════════

/** Prix de référence d'un lapin, en FCFA. */
const PRICE_REFERENCE = 15000
/** Plancher : réduction possible jusqu'à ce prix par lapin, jamais en dessous. */
const PRICE_FLOOR = 10000

const DEFAULT_PRICE_PER_KG = 6000 // FCFA / kg (obsolète)

// Bornes de validation d'un poids saisi en admin (information, plus un prix). 15 kg couvre largement le
// Géant des Flandres (race la plus lourde du catalogue) avec de la marge.
const MIN_WEIGHT_KG = 0.1
const MAX_WEIGHT_KG = 15

function resolvePricePerKg(raw) {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_PRICE_PER_KG
}

const PRICE_PER_KG = resolvePricePerKg(process.env.PRICE_PER_KG)

function badRequest(message) {
  const err = new Error(message)
  err.status = 400
  return err
}

/**
 * Convertit une saisie de poids en nombre de kg.
 * Accepte un nombre ou une chaîne (virgule ou point décimal : "1,5" / "1.5").
 * Retourne null si le champ est vide (= pas de poids renseigné).
 * Lève une erreur 400 claire si la valeur est invalide ou hors bornes.
 */
function parseWeightKg(value) {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' && value.trim() === '') return null

  const kg = typeof value === 'string'
    ? Number(value.trim().replace(',', '.'))
    : Number(value)

  if (!Number.isFinite(kg)) {
    throw badRequest('Poids invalide : saisissez un nombre en kg (ex : 1,5).')
  }
  if (kg < MIN_WEIGHT_KG || kg > MAX_WEIGHT_KG) {
    throw badRequest(`Poids hors limites : entre ${MIN_WEIGHT_KG} et ${MAX_WEIGHT_KG} kg.`)
  }
  // Arrondi au gramme : évite les 1.2000000000000002 issus d'un calcul flottant
  return Math.round(kg * 1000) / 1000
}

/** Prix en FCFA (entier) pour un poids en kg. */
function priceForWeight(kg, pricePerKg = PRICE_PER_KG) {
  return Math.round(kg * pricePerKg)
}

/**
 * Normalise le champ `weight` d'un payload de fiche lapin — SANS toucher au prix.
 *
 *  - poids renseigné  → normalisé (virgule acceptée, arrondi au gramme, bornes vérifiées)
 *  - poids vide       → `weight: null` (champ facultatif)
 *  - clé `weight` absente du payload (PATCH partiel) → rien n'est touché
 */
function normalizeWeight(data) {
  if (!data || !Object.prototype.hasOwnProperty.call(data, 'weight')) return data
  return { ...data, weight: parseWeightKg(data.weight) }
}

/** Infos publiques exposées par GET /api/pricing (lecture du tarif en vigueur). */
function getPublicPricing() {
  return {
    pricePerKg: PRICE_PER_KG,
    currency: 'XOF',
    minWeightKg: MIN_WEIGHT_KG,
    maxWeightKg: MAX_WEIGHT_KG,
  }
}

module.exports = {
  PRICE_REFERENCE,
  PRICE_FLOOR,
  DEFAULT_PRICE_PER_KG,
  PRICE_PER_KG,
  MIN_WEIGHT_KG,
  MAX_WEIGHT_KG,
  resolvePricePerKg,
  parseWeightKg,
  priceForWeight,
  normalizeWeight,
  getPublicPricing,
}
