// lib/faq-data.js
// FAQ courte de la home (6 questions) — extraite de components/FaqSection.tsx
// pour être partagée avec le schema JSON-LD FAQPage (app/page.tsx) sans
// dupliquer le texte à deux endroits.
import { PROMO_OFFERS, formatFcfa } from './pricing'

const JEUNE = PROMO_OFFERS.find((o) => o.id === 'jeune')
const RESTO = PROMO_OFFERS.find((o) => o.id === 'resto')

export const HOME_FAQS = [
  { q: "Quel est le prix d'un lapin à Azaguié ?", a: `Chez Florence, deux offres à prix réduit : le lapin jeune à ${formatFcfa(JEUNE.price)} au lieu de ${formatFcfa(JEUNE.oldPrice)}, et le prix resto (${RESTO.rabbits} lapins de plus de 2 kg) à ${formatFcfa(RESTO.price)} au lieu de ${formatFcfa(RESTO.oldPrice)}.` },
  { q: 'Comment commander un lapin ?', a: 'La commande se fait exclusivement via WhatsApp au +225 01 42 50 77 50. Envoyez-nous un message avec la race et le format souhaité. Nous confirmons la disponibilité et organisons le retrait ou la livraison.' },
  { q: 'Les lapins sont-ils sains ?', a: 'Oui. Chaque lapin est examiné avant la vente : poids vérifié, pelage contrôlé, comportement observé. Nous ne vendons aucun animal malade. Un suivi après-vente est également proposé.' },
  { q: 'Où puis-je retirer ma commande ?', a: 'Le retrait se fait sur place à Azaguié Gare. La livraison est également possible selon votre zone à Abidjan. Contactez-nous sur WhatsApp pour organiser la livraison.' },
  { q: 'Quels modes de paiement acceptez-vous ?', a: 'Nous acceptons le paiement en espèces au retrait, ainsi que les transferts Mobile Money (Orange Money, MTN Mobile Money, Wave). Le paiement se fait à la livraison ou au retrait.' },
  { q: "Proposez-vous des conseils d'élevage ?", a: 'Oui, nous proposons un suivi après-vente avec des conseils de conservation et d\u2019élevage. Nous accompagnons également les éleveurs débutants dans la mise en place de leur élevage.' },
]
