import { PRICE_POSTER_ALT, POSTER_VERSION } from '@/lib/pricing'

// Affiche « Grille tarifaire » (refaite le 20 déc. 2026 : lapin jeune 10 000 au lieu de 15 000, prix resto
// 50 000 au lieu de 75 000) — juste après Témoignages, avant la FAQ. Voir POSTER_VERSION dans lib/pricing.ts.
// Deux visuels selon l'écran (direction artistique via <picture>) :
//   • PC / grand écran (> 900 px) : affiche paysage 16:9  (1672 × 941)
//   • Mobile / tablette (≤ 900 px) : affiche portrait 9:16 (941 × 1672)
// Fichiers en WebP dans public/IMAGES (≈ 220-280 Ko chacun au lieu de ~2 Mo en PNG).
// Le ratio de chaque affiche est réservé en CSS (.poster-frame img) pour éviter
// tout décalage de mise en page au chargement. Lazy-loading : la section est
// sous la ligne de flottaison.
export default function PosterSection() {
  return (
    <section id="affiche" className="poster-section">
      <div className="poster-frame reveal-text">
        <picture>
          {/* Affiche portrait pour mobile / tablette */}
          <source
            media="(max-width: 900px)"
            srcSet={`/IMAGES/affiche-grille-tarifaire-mobile.webp?v=${POSTER_VERSION}`}
            type="image/webp"
          />

          {/* Affiche paysage pour PC */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/IMAGES/affiche-grille-tarifaire-pc.webp?v=${POSTER_VERSION}`}
            alt={PRICE_POSTER_ALT}
            width={1672}
            height={941}
            loading="lazy"
            decoding="async"
          />
        </picture>
      </div>
    </section>
  )
}
