// web/lib/pricing.ts
// ═══════════════════════════════════════════════════════════════════
//  Tarification — SOURCE DE VÉRITÉ côté front (affichage)
//
//  Règle commerciale : un lapin vaut 15 000 FCFA (PRICE_REFERENCE) ; on peut
//  le réduire jusqu'à 10 000 FCFA (PRICE_FLOOR), jamais en dessous.
//
//  • PROMO_OFFERS (en bas de fichier) : les deux offres à prix barré de la
//    landing, DÉDUITES de ces deux constantes — lapin jeune (15 000 → 10 000),
//    prix resto (5 lapins : 75 000 → 50 000, soit 10 000 par lapin au plus bas).
//    Le ticker, la FAQ, le JSON-LD et les CGV s'en déduisent.
//  • Le prix de chaque fiche du catalogue est SAISI à la main en admin
//    (api/src/lib/pricing.js applique le même plancher côté serveur).
//
//  ⚠️ Miroir API : api/src/lib/pricing.js (PRICE_REFERENCE / PRICE_FLOOR) —
//  api/test/pricing.test.js vérifie que les valeurs restent identiques.
//
//  OBSOLÈTE : le tarif au kilo (PRICE_PER_KG, simulateur, grille des formats)
//  n'est plus affiché nulle part (masqué dans TarifsSection). Ne pas le
//  réactiver tel quel : il afficherait un prix qui n'existe plus.
// ═══════════════════════════════════════════════════════════════════

/** Prix de référence d'un lapin, en FCFA. */
export const PRICE_REFERENCE = 15000
/** Plancher : réduction possible jusqu'à ce prix par lapin, jamais en dessous. */
export const PRICE_FLOOR = 10000

const DEFAULT_PRICE_PER_KG = 6000 // FCFA / kg (obsolète)

const envPrice = Number(process.env.NEXT_PUBLIC_PRICE_PER_KG)
export const PRICE_PER_KG: number = Number.isFinite(envPrice) && envPrice > 0 ? envPrice : DEFAULT_PRICE_PER_KG

// Plage du simulateur de la landing
export const SIM_MIN_KG = 1
export const SIM_MAX_KG = 3
export const SIM_STEP_KG = 0.1
export const SIM_DEFAULT_KG = 1.5
export const SIM_QUICK_PICKS_KG = [1, 1.5, 2, 2.5, 3]

/** Prix en FCFA (entier) pour un poids en kg — même règle que l'API. */
export function priceForKg(kg: number, pricePerKg: number = PRICE_PER_KG): number {
  return Math.round(kg * pricePerKg)
}

/** Ramène une valeur de slider au pas de 0,1 kg (évite 2.3000000000000003). */
export function snapKg(kg: number): number {
  const snapped = Math.round(kg / SIM_STEP_KG) * SIM_STEP_KG
  return Math.round(snapped * 10) / 10
}

/** 6000 → « 6 000 » (espace insécable : jamais de retour à la ligne dans un prix). */
export function formatNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0')
}

/** 9000 → « 9 000 FCFA » */
export function formatFcfa(n: number): string {
  return `${formatNumber(n)}\u00A0FCFA`
}

/** 1.5 → « 1,5 kg » ; 3 → « 3 kg » */
export function formatKg(kg: number): string {
  const text = (Math.round(kg * 10) / 10).toString().replace('.', ',')
  return `${text}\u00A0kg`
}

// ─── Formats de vente (la « grille ») ─────────────────────────────────────────
// Le prix d'un format n'est pas fixe : il dépend du poids.
//   total = poids total × PRICE_PER_KG − remise
// La remise est un montant en FCFA retiré du total (0 pour l'unité).
export type PriceFormat = {
  id: 'unite' | 'duo' | 'resto'
  icon: string
  label: string
  /** Nombre de lapins du format */
  rabbits: number
  /** Remise en FCFA sur le total (0 = aucune) */
  discount: number
  /** « Poids × 6 000 FCFA » / « Poids total × 6 000 FCFA » */
  formula: string
}

function buildFormat(id: PriceFormat['id'], icon: string, label: string, rabbits: number, discount: number): PriceFormat {
  const weightWord = rabbits === 1 ? 'Poids' : 'Poids total'
  return { id, icon, label, rabbits, discount, formula: `${weightWord}\u00A0×\u00A0${formatFcfa(PRICE_PER_KG)}` }
}

export const PRICE_FORMATS: PriceFormat[] = [
  buildFormat('unite', '🐇', "À l'unité", 1, 0),
  buildFormat('duo', '🐇🐇', 'Duo', 2, 1000),
  buildFormat('resto', '📦', 'Lot restaurateur', 6, 3500),
]

/** Accès direct par id (JSON-LD, CGV, ticker, FAQ…) */
export function getFormat(id: PriceFormat['id']): PriceFormat {
  return PRICE_FORMATS.find((f) => f.id === id) as PriceFormat
}

/** Total d'une commande d'un format donné pour un poids total en kg. */
export function totalForFormat(format: PriceFormat, totalKg: number): number {
  return Math.max(0, priceForKg(totalKg) - format.discount)
}

/** « 1 lapin » / « 2 lapins » */
export function formatRabbits(n: number): string {
  return `${n}\u00A0lapin${n > 1 ? 's' : ''}`
}

/** « −1 000 FCFA » (vrai signe moins), « 0 FCFA » si aucune remise. */
export function formatDiscount(discount: number): string {
  return discount > 0 ? `\u2212${formatFcfa(discount)}` : formatFcfa(0)
}

// ─── Offres à prix barré (section Tarifs de la landing) ───────────────────────
// Déduites de PRICE_REFERENCE (prix barré) et PRICE_FLOOR (vrai prix) : jamais
// plus bas que le plancher par lapin. Affichage uniquement.
const RESTO_RABBITS = 5
export type PromoOffer = {
  id: 'jeune' | 'resto'
  icon: string
  label: string
  /** Nombre de lapins de l'offre */
  rabbits: number
  /** Ancien prix (affiché barré), en FCFA */
  oldPrice: number
  /** Vrai prix, en FCFA */
  price: number
  /** Points affichés sous le bouton */
  details: string[]
}

export const PROMO_OFFERS: PromoOffer[] = [
  {
    id: 'jeune',
    icon: '🐇',
    label: 'Lapin jeune',
    rabbits: 1,
    oldPrice: PRICE_REFERENCE,
    price: PRICE_FLOOR,
    details: ['1 lapin jeune', 'Retrait ou livraison'],
  },
  {
    id: 'resto',
    icon: '📦',
    label: 'Prix resto',
    rabbits: RESTO_RABBITS,
    oldPrice: RESTO_RABBITS * PRICE_REFERENCE,
    price: RESTO_RABBITS * PRICE_FLOOR,
    details: [`${RESTO_RABBITS} lapins`, 'Plus de 2\u00A0kg chacun', 'Retrait ou livraison'],
  },
]

// ─── Affiche « Grille tarifaire » ──────────────────────────────────────────────
// Images : public/IMAGES/affiche-grille-tarifaire-{pc,mobile}.webp (paysage 1672×941 / portrait 941×1672),
// générées avec les prix de PROMO_OFFERS ci-dessus. ⚠️ Elles sont des IMAGES : si PRICE_REFERENCE,
// PRICE_FLOOR ou les offres changent, il faut REFAIRE les deux fichiers (même noms) et monter
// POSTER_VERSION pour que les navigateurs ne gardent pas l'ancienne affiche en cache.
export const POSTER_VERSION = '2026-12-21'

/** Texte alternatif de l'affiche : suit toujours les vrais prix. */
export const PRICE_POSTER_ALT = `Grille tarifaire Chez Florence, Azaguié Gare : lapin jeune à ${formatFcfa(PROMO_OFFERS[0].price)} au lieu de ${formatFcfa(PROMO_OFFERS[0].oldPrice)} ; prix resto, ${formatRabbits(PROMO_OFFERS[1].rabbits)} de plus de 2 kg, à ${formatFcfa(PROMO_OFFERS[1].price)} au lieu de ${formatFcfa(PROMO_OFFERS[1].oldPrice)}. Retrait à Azaguié Gare ou livraison selon la zone, réservation par WhatsApp.`

