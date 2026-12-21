import ArrowButton from './ArrowButton'

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP?.replace(/\D/g, '') || ''

// Port direct de .sticky-cta-mobile (index.html) — remplace .nav-center
// et .btn-outline sous 900px. Stratégie mobile du design : un seul CTA
// permanent plutôt qu'un menu hamburger.
export default function StickyMobileCta() {
  if (!WHATSAPP) return null
  return (
    <ArrowButton
      href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Bonjour Chez Florence, je suis intéressé par vos lapins.')}`}
      external
      solid
      block
      className="sticky-cta-mobile"
      track="sticky_cta"
    >
      Commander sur WhatsApp
    </ArrowButton>
  )
}
