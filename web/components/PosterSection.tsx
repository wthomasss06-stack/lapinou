// Affiche « Grille tarifaire » — juste après Témoignages, avant la FAQ.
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
            srcSet="/IMAGES/affiche-grille-tarifaire-mobile.webp"
            type="image/webp"
          />

          {/* Affiche paysage pour PC */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/IMAGES/affiche-grille-tarifaire-pc.webp"
            alt="Grille tarifaire Chez Florence, Azaguié Gare : lapin jeune à 10 000 FCFA au lieu de 15 000 FCFA ; prix resto, 5 lapins de plus de 2 kg, à 45 000 FCFA au lieu de 65 000 FCFA. Retrait à Azaguié Gare ou livraison selon la zone, réservation par WhatsApp."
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
