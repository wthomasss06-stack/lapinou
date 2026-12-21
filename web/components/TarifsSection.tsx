'use client'
import { useEffect, useRef } from 'react'
import { useTilt3D } from '@/lib/useTilt3D'
import RainbowText from './RainbowText'
import ArrowButton from './ArrowButton'
import CharSplitHeading from './CharSplitHeading'
import SectionHead from './SectionHead'
import PriceSimulator from './PriceSimulator'
import { CHEZ_FLORENCE_IMAGE_POOL } from '@/lib/chezFlorenceLetters'
import { RABBIT_PROJECTILE_POOL, wireRabbitProjectiles } from '@/lib/rabbitProjectiles'
import { PRICE_PER_KG, PRICE_FORMATS, PROMO_OFFERS, SIM_MIN_KG, SIM_MAX_KG, formatFcfa, formatKg, formatNumber, formatRabbits } from '@/lib/pricing'

// Section Tarifs.
//
//  Affichage actuel : deux cartes à prix barré (PROMO_OFFERS dans lib/pricing.ts)
//    • Lapin jeune : 15 000 barré → 10 000 FCFA
//    • Prix resto  : 5 lapins de plus de 2 kg, 75 000 barré → 50 000 FCFA
//    (déduits de PRICE_REFERENCE 15 000 et PRICE_FLOOR 10 000 : jamais sous 10 000 par lapin)
//  Mêmes cartes que l'ancienne grille : tilt 3D, bouton Commander (→ #contact),
//  et au survol (souris) / toucher (doigt) des lapins-projectiles partent du
//  point de contact : 1 pour le lapin jeune, 5 pour le lot resto
//  (voir lib/rabbitProjectiles.ts).
//
//  OBSOLÈTES — masqués, et à NE PAS réactiver tel quel : ils reposent sur l'ancien tarif
//  au kilo (6 000 FCFA/kg), abandonné en décembre 2026 (prix saisi à la main, 15 000 de
//  référence, plancher 10 000). Le code est conservé uniquement comme base si une balance
//  revient un jour :
//    • SHOW_SIMULATOR : la balance 3D (PriceSimulator) qui calcule le prix d'un
//      poids de 1 à 3 kg.
//    • SHOW_FORMATS   : l'ancienne grille des formats (À l'unité / Duo / Lot
//      restaurateur) en remise sur le prix au kilo — elle n'a de sens qu'avec la balance.
const SHOW_SIMULATOR = false
const SHOW_FORMATS = false

const OFFERS = PROMO_OFFERS.map((o) => ({
  ...o,
  saving: o.oldPrice - o.price,
}))

const PLANS = PRICE_FORMATS.map((f) => ({
  ...f,
  badge: f.id === 'duo' ? 'Le plus demandé' : null,
  // Remise affichée en grand : « 0 », « −1 000 », « −3 500 » (en FCFA, sur le total)
  amount: f.discount > 0 ? `\u2212${formatNumber(f.discount)}` : '0',
  features: [formatRabbits(f.rabbits), f.formula, 'Selon le poids'],
}))

export default function TarifsSection() {
  const gridRef = useRef<HTMLDivElement>(null)
  const formatsRef = useRef<HTMLDivElement>(null)
  useTilt3D(gridRef)
  useTilt3D(formatsRef)

  // Lapins-projectiles : autant de lapins que de lapins dans l'offre
  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const cards = grid.querySelectorAll<HTMLElement>('.price-card')
    const cleanups = OFFERS.map((offer, i) =>
      cards[i] ? wireRabbitProjectiles(cards[i], offer.rabbits, RABBIT_PROJECTILE_POOL) : () => {}
    )
    return () => cleanups.forEach((fn) => fn())
  }, [])

  // Idem pour l'ancienne grille des formats, si elle est réactivée
  useEffect(() => {
    const grid = formatsRef.current
    if (!SHOW_FORMATS || !grid) return
    const cards = grid.querySelectorAll<HTMLElement>('.price-card')
    const cleanups = PLANS.map((plan, i) =>
      cards[i] ? wireRabbitProjectiles(cards[i], plan.rabbits, RABBIT_PROJECTILE_POOL) : () => {}
    )
    return () => cleanups.forEach((fn) => fn())
  }, [])

  return (
    <section id="tarifs" data-theme="rust">
      <SectionHead
        number={3}
        eyebrow="Tarifs"
        title={(
          <CharSplitHeading
            lines={SHOW_SIMULATOR ? ['Un Seul Prix,', 'Au Kilo'] : ['Nos Tarifs,', 'Prix Réduits']}
            images={CHEZ_FLORENCE_IMAGE_POOL}
            as="h2"
            className="section-title reveal-text"
          />
        )}
        desc={(
          <RainbowText
            text={
              SHOW_SIMULATOR
                ? `Un tarif unique : ${formatFcfa(PRICE_PER_KG)} le kilo. Choisissez un poids de ${formatKg(SIM_MIN_KG)} à ${formatKg(SIM_MAX_KG)}, le prix se calcule tout seul.`
                : 'Un lapin jeune ou un lot pour restaurateur : deux offres, des prix réduits.'
            }
            variant="white"
            className="section-desc"
          />
        )}
      />

      {SHOW_SIMULATOR && <PriceSimulator />}

      <div
        className="pricing-grid pricing-grid--offers"
        ref={gridRef}
        style={SHOW_SIMULATOR ? { marginTop: 'clamp(28px, 4vw, 44px)' } : undefined}
      >
        {OFFERS.map((offer) => (
          <div key={offer.id} className="price-card reveal-text" data-tilt data-base-scale="1">
            <div className="price-tag"><span aria-hidden="true">{offer.icon}</span> {offer.label}</div>
            <del className="price-old">
              <span className="sr-only">Ancien prix : </span>
              {formatNumber(offer.oldPrice)}<span>FCFA</span>
            </del>
            <div className="price-amount">
              <span className="sr-only">Prix actuel : </span>
              {formatNumber(offer.price)}<span>FCFA</span>
            </div>
            <div className="price-sub">{`Économie de ${formatFcfa(offer.saving)}`}</div>
            <ArrowButton href="#contact" solid block className="price-cta">
              Commander
            </ArrowButton>
            <ul className="price-features">
              {offer.details.map((d) => <li key={d}>{d}</li>)}
            </ul>
          </div>
        ))}
      </div>

      {SHOW_FORMATS && (
        <div className="pricing-grid" ref={formatsRef} style={{ marginTop: 'clamp(28px, 4vw, 44px)' }}>
          {PLANS.map((plan) => (
            <div key={plan.id} className={`price-card reveal-text${plan.badge ? ' featured' : ''}`} data-tilt data-base-scale={plan.badge ? '1.03' : '1'}>
              {plan.badge && <div className="price-badge">{plan.badge}</div>}
              <div className="price-tag"><span aria-hidden="true">{plan.icon}</span> {plan.label}</div>
              <div className="price-amount" style={plan.discount === 0 ? { opacity: 0.55 } : undefined}>
                {plan.amount}<span>FCFA</span>
              </div>
              <div className="price-sub">de remise sur le total</div>
              <ArrowButton href="#contact" solid block className="price-cta">
                Commander
              </ArrowButton>
              <ul className="price-features">
                {plan.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
