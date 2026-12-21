'use client'

import { useEffect, useState } from 'react'
import { readConsent, type ConsentState } from '@/lib/analytics/consent'
import { CONSENT_BROWSER_EVENT } from '@/lib/analytics/events'

/**
 * Choix de consentement du visiteur, mis à jour quand le bandeau ou la page confidentialité l'enregistre.
 * `undefined` tant que la lecture côté navigateur n'a pas eu lieu (premier rendu) ; null = pas encore répondu.
 */
export function useConsent(): ConsentState | undefined {
  const [consent, setConsent] = useState<ConsentState | undefined>(undefined)

  useEffect(() => {
    setConsent(readConsent())
    const onChange = () => setConsent(readConsent())
    window.addEventListener(CONSENT_BROWSER_EVENT, onChange)
    return () => window.removeEventListener(CONSENT_BROWSER_EVENT, onChange)
  }, [])

  return consent
}
