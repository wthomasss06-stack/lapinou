'use client'
import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import CharSplitHeading from './CharSplitHeading'
import ArrowButton from './ArrowButton'
import { CHEZ_FLORENCE_IMAGE_POOL } from '@/lib/chezFlorenceLetters'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP?.replace(/\D/g, '') || '2250142507750'
const WHATSAPP_URL = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Bonjour Chez Florence, je souhaite réserver un lapin.")}`

// Section 07 — vrai CTA de fin de page : photo plein cadre d'un lapin de
// l'élevage en arrière-plan (fondu vers le fond de la page), titre géant, UN
// bouton principal (choisir son lapin) + un secours WhatsApp, et trois
// assurances qui lèvent les derniers freins (délai, retrait, livraison).
// Photos : web/public/IMAGES/cta-lapin.webp (desktop) et
// cta-lapin-mobile.webp (recadrage portrait centré sur le lapin).
const ASSURANCES = ['Réponse sous 24 h', 'Retrait à Azaguié Gare', 'Livraison encadrée']

export default function CtaSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const photoRef = useRef<HTMLImageElement>(null)

  useGSAP(() => {
    const mm = gsap.matchMedia()

    // Mouvement uniquement si le visiteur ne l'a pas désactivé (prefers-reduced-motion).
    // Transform/opacity seulement : pas de reflow, fluide sur mobile.
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (photoRef.current) {
        gsap.fromTo(
          photoRef.current,
          { yPercent: -5, scale: 1.1 },
          {
            yPercent: 5,
            scale: 1.1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          },
        )
      }

      gsap.from('.cta-reveal', {
        y: 28,
        autoAlpha: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.12,
        scrollTrigger: { trigger: '.cta-inner', start: 'top 82%', once: true },
      })
    })
  }, { scope: sectionRef })

  return (
    <section
      id="cta-reservation"
      ref={sectionRef}
      data-theme="dark"
      className="cta-section"
      aria-labelledby="cta-title"
    >
      <div className="cta-bg">
        <picture>
          <source media="(max-width: 768px)" srcSet="/IMAGES/cta-lapin-mobile.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={photoRef}
            src="/IMAGES/cta-lapin.webp"
            alt="Lapin brun assis sur un tabouret en bois, élevage Chez Florence à Azaguié Gare"
            width={1920}
            height={1081}
            loading="lazy"
            decoding="async"
          />
        </picture>
      </div>

      <div className="cta-inner">
        <p className="cta-kicker cta-reveal">
          <span className="cta-kicker__num" aria-hidden="true">07</span>
          Réservation en ligne
        </p>

        <div className="cta-reveal">
          <CharSplitHeading
            lines={['Prêt à Réserver', 'Votre Lapin ?']}
            images={CHEZ_FLORENCE_IMAGE_POOL}
            as="h2"
            className="section-title elastic-title cta-title"
          />
        </div>

        <p className="cta-desc cta-reveal">
          Choisissez votre race, indiquez votre quantité. Nous vous recontactons sous 24h pour
          confirmer le retrait à Azaguié Gare ou la livraison vers votre zone.
        </p>

        <div className="cta-btns cta-reveal">
          <ArrowButton href="/rabbits" solid track="cta_reserve">
            Choisir mon lapin
          </ArrowButton>
          <ArrowButton href={WHATSAPP_URL} external track="cta_whatsapp">
            Écrire sur WhatsApp
          </ArrowButton>
        </div>

        <ul className="cta-assurances cta-reveal" aria-label="Nos engagements">
          {ASSURANCES.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
