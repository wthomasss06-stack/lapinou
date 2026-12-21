'use client'
import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import HoverFadeText from './HoverFadeText'
import { readConsent, writeConsent } from '@/lib/analytics/consent'
import { clearVisitorCookie, peekVisitorKey } from '@/lib/analytics/client'
import { TRACK_FORGET_API_PATH } from '@/lib/analytics/events'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'

// Bandeau de consentement — enregistre le choix accepter/refuser pour les
// statistiques de visite anonymisées. Le choix est gardé en localStorage ET dans
// un cookie (lib/analytics/consent.ts) : la route /api/track relit le cookie côté
// serveur et ne collecte rien sans « accepté ». Le compteur global accepté/refusé
// (VisitStats côté API) est conservé tel quel.
// Ne déclenche AUCUNE permission navigateur (géolocalisation, son, etc.) :
// ces actions doivent rester déclenchées par un geste explicite de
// l'utilisateur au moment où elles sont réellement utiles (ex: bouton
// "Localiser" dans MapView), jamais en arrière-plan depuis ce bandeau.
export default function CookieBanner() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (readConsent() === null) setShow(true)
  }, [])

  const saveConsent = async (accepted) => {
    try {
      // Refus : on efface ce qui aurait déjà été enregistré pour ce navigateur, puis son identifiant.
      if (!accepted) {
        const visitorKey = peekVisitorKey()
        if (visitorKey) {
          fetch(TRACK_FORGET_API_PATH, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ visitorKey }),
            keepalive: true,
          }).catch(() => {})
        }
        clearVisitorCookie()
      }
      writeConsent(accepted)
      await fetch(`${API_URL}/analytics/consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accepted }),
      })
    } catch (err) {
      console.error('Erreur enregistrement consentement:', err)
    } finally {
      setShow(false)
    }
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 50 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-sm z-50"
        >
          <div className="glass border border-brand-border/60 bg-brand-darker/95 backdrop-blur-md rounded-2xl p-5 shadow-2xl">
            <div className="flex items-start gap-3 mb-4">
              <div className="p-2 rounded-xl bg-caramel/20 text-caramel shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-white">Cookies</h3>
                <p className="text-[11px] text-white/50 mt-0.5 leading-relaxed">
                  Nous mesurons les visites de façon anonyme (pays, appareil, pages vues) pour améliorer le site. Aucune adresse IP conservée, aucun tracking publicitaire.
                </p>
              </div>
            </div>

            <div className="flex gap-2 text-xs">
              <button
                onClick={() => saveConsent(false)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-white/15 text-white/60 hover:text-white hover:bg-white/5 transition-colors font-medium text-center"
              >
                <HoverFadeText>Refuser</HoverFadeText>
              </button>
              <button
                onClick={() => saveConsent(true)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-caramel hover:bg-caramel-hover text-brand-darker font-bold text-center transition-all duration-300 shadow-lg shadow-caramel/20"
              >
                <HoverFadeText>Accepter</HoverFadeText>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
