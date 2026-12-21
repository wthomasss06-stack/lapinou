// api/test/pricing.test.js — lancer avec : npm test
// Couvre le prix des lapins (chemin financier critique) : depuis décembre 2026 le
// prix est SAISI à la main en admin (plus déduit du poids), et le poids est un
// champ informatif. On vérifie aussi ce qu'il reste du tarif au kilo (simulateur
// public + seed) et le branchement dans rabbits.service (création / mise à jour).
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

// ─── Stub Prisma : aucun accès DB, on capture ce qui serait écrit ───────────
const calls = []
const fakePrisma = {
  rabbit: {
    create: async (args) => { calls.push({ op: 'create', ...args }); return { id: 'r1', ...args.data } },
    update: async (args) => { calls.push({ op: 'update', ...args }); return { id: args.where.id, ...args.data } },
  },
}
const prismaPath = require.resolve(path.join('..', 'src', 'config', 'prisma'))
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: fakePrisma }

delete process.env.PRICE_PER_KG // on teste le tarif par défaut : 6 000 FCFA/kg
const pricing = require('../src/lib/pricing')
const svc = require('../src/services/rabbits.service')

test.beforeEach(() => { calls.length = 0 })

// ─── lib/pricing ────────────────────────────────────────────────────────────
test('tarif par défaut : 6 000 FCFA / kg', () => {
  assert.equal(pricing.PRICE_PER_KG, 6000)
})

test('prix = poids × 6 000 FCFA', () => {
  assert.equal(pricing.priceForWeight(1.5), 9000)
  assert.equal(pricing.priceForWeight(2), 12000)
  assert.equal(pricing.priceForWeight(9), 54000)
})

test('PRICE_PER_KG surchargeable par variable d\'environnement, valeurs invalides ignorées', () => {
  assert.equal(pricing.resolvePricePerKg('6500'), 6500)
  for (const bad of ['', 'abc', '0', '-5', undefined]) {
    assert.equal(pricing.resolvePricePerKg(bad), 6000)
  }
})

test('bornes du simulateur 1 → 3 kg, sans artefact flottant', () => {
  assert.equal(pricing.priceForWeight(1), 6000)
  assert.equal(pricing.priceForWeight(3), 18000)
  assert.equal(pricing.priceForWeight(1.1), 6600)
  assert.equal(pricing.priceForWeight(2.3), 13800)
  for (let tenth = 10; tenth <= 30; tenth++) {
    const price = pricing.priceForWeight(tenth / 10)
    assert.ok(Number.isInteger(price), `prix entier pour ${tenth / 10} kg`)
    assert.equal(price, tenth * 600)
  }
})

test('parseWeightKg : virgule, point, vide, invalide, hors bornes', () => {
  assert.equal(pricing.parseWeightKg('1,5'), 1.5)
  assert.equal(pricing.parseWeightKg('1.5'), 1.5)
  assert.equal(pricing.parseWeightKg(2), 2)
  assert.equal(pricing.parseWeightKg(''), null)
  assert.equal(pricing.parseWeightKg(null), null)
  assert.equal(pricing.parseWeightKg(undefined), null)
  for (const bad of ['abc', 0, -1, 16, NaN]) {
    assert.throws(() => pricing.parseWeightKg(bad), (err) => err.status === 400, `rejette ${String(bad)}`)
  }
})

test('normalizeWeight : normalise le poids SANS toucher au prix', () => {
  const out = pricing.normalizeWeight({ weight: '1,5', price: 1 })
  assert.equal(out.weight, 1.5)
  assert.equal(out.price, 1)
})

test('normalizeWeight : sans clé weight (PATCH partiel) rien ne bouge', () => {
  const data = { name: 'Rex', price: 9000 }
  assert.deepEqual(pricing.normalizeWeight(data), data)
})

test('normalizeWeight : poids vidé → null, prix conservé', () => {
  const out = pricing.normalizeWeight({ weight: '', price: 9000 })
  assert.equal(out.weight, null)
  assert.equal(out.price, 9000)
})

test('applyWeightPricing n\'existe plus (le poids ne calcule plus le prix)', () => {
  assert.equal(pricing.applyWeightPricing, undefined)
})

// ─── rabbits.service ────────────────────────────────────────────────────────
test('create : le prix saisi est enregistré tel quel, même avec un poids', async () => {
  await svc.create({ name: 'Rex', slug: 'rex-1', breed: 'Rex', color: 'Gris', gender: 'male', weight: 2, price: '15500', stock: 4 })
  assert.equal(calls[0].data.price, 15500) // 2 kg × 6 000 = 12 000 : le poids n'écrase plus rien
  assert.equal(calls[0].data.weight, 2)
  assert.equal(calls[0].data.status, 'available')
})

test('create : sans poids, le prix saisi est utilisé', async () => {
  await svc.create({ name: 'Rex', slug: 'rex-2', breed: 'Rex', color: 'Gris', gender: 'male', price: '12000', stock: 1 })
  assert.equal(calls[0].data.price, 12000)
  assert.equal(calls[0].data.weight, undefined)
})

test('create : prix arrondi à l\'entier (FCFA, pas de centimes)', async () => {
  await svc.create({ name: 'Rex', slug: 'rex-2b', breed: 'Rex', color: 'Gris', gender: 'male', price: '12000.6', stock: 1 })
  assert.equal(calls[0].data.price, 12001)
})

test('create : prix manquant → erreur 400 claire, même avec un poids', async () => {
  for (const extra of [{}, { weight: 2 }, { price: '' }, { price: 'abc' }, { price: -5 }]) {
    await assert.rejects(
      svc.create({ name: 'Rex', slug: 'rex-3', breed: 'Rex', color: 'Gris', gender: 'male', stock: 1, ...extra }),
      (err) => err.status === 400 && /prix/i.test(err.message),
      `rejette ${JSON.stringify(extra)}`
    )
  }
  assert.equal(calls.length, 0)
})

test('create : poids invalide → erreur 400, rien n\'est écrit', async () => {
  await assert.rejects(
    svc.create({ name: 'Rex', slug: 'rex-4', breed: 'Rex', color: 'Gris', gender: 'male', weight: 'beaucoup', price: 12000, stock: 1 }),
    (err) => err.status === 400
  )
  assert.equal(calls.length, 0)
})

test('update : nouveau poids → le prix existant n\'est PAS recalculé', async () => {
  await svc.update('r1', { weight: 1.5 })
  assert.equal(calls[0].data.weight, 1.5)
  assert.equal('price' in calls[0].data, false)
})

test('update : prix saisi → enregistré tel quel (poids envoyé ou non)', async () => {
  await svc.update('r1', { weight: 1.5, price: 99999 })
  assert.equal(calls[0].data.price, 99999)
})

test('update : prix invalide → erreur 400, rien n\'est écrit', async () => {
  await assert.rejects(svc.update('r1', { price: 'gratuit' }), (err) => err.status === 400)
  assert.equal(calls.length, 0)
})

test('update : modification sans prix ni poids → ni l\'un ni l\'autre n\'est touché', async () => {
  await svc.update('r1', { description: 'plus doux' })
  assert.equal('price' in calls[0].data, false)
  assert.equal('weight' in calls[0].data, false)
})

// ─── Règle commerciale : 15 000 de référence, plancher 10 000 ──────────────
test('constantes : référence 15 000, plancher 10 000, identiques côté site (web/lib/pricing.ts)', () => {
  assert.equal(pricing.PRICE_REFERENCE, 15000)
  assert.equal(pricing.PRICE_FLOOR, 10000)
  const ts = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', '..', 'web', 'lib', 'pricing.ts'), 'utf8')
  assert.equal(Number(ts.match(/export const PRICE_REFERENCE = (\d+)/)[1]), pricing.PRICE_REFERENCE)
  assert.equal(Number(ts.match(/export const PRICE_FLOOR = (\d+)/)[1]), pricing.PRICE_FLOOR)
})

test('create : en dessous du plancher → 400 ; au plancher et au-dessus (même > 15 000) → accepté', async () => {
  await assert.rejects(
    svc.create({ name: 'Rex', slug: 'rex-5', breed: 'Rex', color: 'Gris', gender: 'male', price: 9999, stock: 1 }),
    (err) => err.status === 400 && /minimum est 10 000 FCFA/.test(err.message)
  )
  assert.equal(calls.length, 0)
  await svc.create({ name: 'Rex', slug: 'rex-6', breed: 'Rex', color: 'Gris', gender: 'male', price: 10000, stock: 1 })
  await svc.create({ name: 'Rex', slug: 'rex-7', breed: 'Rex', color: 'Gris', gender: 'male', price: 18000, stock: 1 })
  assert.deepEqual(calls.map((c) => c.data.price), [10000, 18000])
})

test('create : 9 999,6 arrondi à 10 000 → accepté (le plancher s\'applique au prix enregistré)', async () => {
  await svc.create({ name: 'Rex', slug: 'rex-8', breed: 'Rex', color: 'Gris', gender: 'male', price: '9999.6', stock: 1 })
  assert.equal(calls[0].data.price, 10000)
})

test('update : prix sous le plancher → 400, rien n\'est écrit ; au plancher → accepté', async () => {
  await assert.rejects(svc.update('r1', { price: 9000 }), (err) => err.status === 400 && /minimum/.test(err.message))
  assert.equal(calls.length, 0)
  await svc.update('r1', { price: 10000 })
  assert.equal(calls[0].data.price, 10000)
})

test('update : sans prix dans la requête, l\'ancien prix (même sous le plancher) n\'est pas touché', async () => {
  await svc.update('r1', { description: 'doux' })
  assert.equal('price' in calls[0].data, false)
})
