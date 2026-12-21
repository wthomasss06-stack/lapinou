'use client'

import { useConsent } from './useConsent'
import { writeConsent } from '@/lib/analytics/consent'
import { clearVisitorCookie, peekVisitorKey } from '@/lib/analytics/client'
import { TRACK_FORGET_API_PATH } from '@/lib/analytics/events'

// Bloc « Gérer mon choix » de la page confidentialité : permet de retirer (ou donner) son consentement aux
// statistiques de visite à tout moment. Le retrait efface ce qui a déjà été enregistré pour ce navigateur.
export default function ConsentChoice() {
  const consent = useConsent()
  if (consent === undefined) return null // lecture côté navigateur pas encore faite : on n'affiche rien plutôt qu'un état faux

  const withdraw = () => {
    const visitorKey = peekVisitorKey()
    if (visitorKey) {
      void fetch(TRACK_FORGET_API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorKey }),
        keepalive: true,
      }).catch(() => undefined)
    }
    clearVisitorCookie()
    writeConsent(false)
  }

  return (
    <div className="consent-choice" role="group" aria-labelledby="consent-choice-title">
      <h3 id="consent-choice-title">Gérer mon choix</h3>
      <p>
        {consent === 'granted'
          ? 'Vous avez accepté les statistiques de visite anonymes.'
          : consent === 'denied'
            ? 'Vous avez refusé les statistiques de visite : rien n’est mesuré.'
            : 'Vous n’avez pas encore répondu au bandeau : rien n’est mesuré tant que vous n’avez pas accepté.'}
      </p>
      {consent === 'granted' ? (
        <button type="button" onClick={withdraw}>Retirer mon consentement et effacer mes données</button>
      ) : (
        <button type="button" onClick={() => writeConsent(true)}>Accepter les statistiques</button>
      )}
    </div>
  )
}
