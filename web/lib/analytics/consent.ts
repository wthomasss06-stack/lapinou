import { CONSENT_BROWSER_EVENT, CONSENT_COOKIE_DAYS, CONSENT_COOKIE_NAME, CONSENT_STORAGE_KEY } from '@/lib/analytics/events'

// Consentement aux statistiques de visite. Deux copies du même choix :
//  • localStorage (historique du bandeau, clé `lapinou_cookie_consent`) ;
//  • un cookie `lapinou_consent` que le SERVEUR peut lire : la route /api/track vérifie le consentement elle-même
//    et ne se fie pas au navigateur (un navigateur qui a refusé n'envoie rien, mais on ne le suppose pas).

export type ConsentState = 'granted' | 'denied' | null

function parseValue(value: string | null | undefined): ConsentState {
  return value === 'granted' || value === 'denied' ? value : null
}

/** Lecture côté serveur (en-tête `cookie` de la requête). */
export function readConsentFromCookieHeader(header: string | null | undefined): ConsentState {
  if (!header) return null
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === CONSENT_COOKIE_NAME) return parseValue(rest.join('='))
  }
  return null
}

function readLegacyStorage(): ConsentState {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { accepted?: unknown }
    return parsed.accepted === true ? 'granted' : parsed.accepted === false ? 'denied' : null
  } catch {
    return null
  }
}

function setConsentCookie(state: 'granted' | 'denied'): void {
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${CONSENT_COOKIE_NAME}=${state}; Path=/; Max-Age=${CONSENT_COOKIE_DAYS * 24 * 60 * 60}; SameSite=Lax${secure}`
  } catch {
    /* cookies bloqués : la mesure restera simplement inactive */
  }
}

/**
 * Choix courant du visiteur (null = pas encore répondu). Un choix « accepté » enregistré avant l'arrivée de la mesure
 * détaillée n'existe qu'en localStorage : on le recopie une fois dans le cookie pour que le serveur puisse le lire.
 */
export function readConsent(): ConsentState {
  if (typeof window === 'undefined') return null
  const fromCookie = readConsentFromCookieHeader(document.cookie)
  if (fromCookie) return fromCookie
  const legacy = readLegacyStorage()
  if (legacy) setConsentCookie(legacy)
  return legacy
}

/** Enregistre le choix (localStorage + cookie) et prévient les composants de la page. */
export function writeConsent(accepted: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ accepted, timestamp: Date.now() }))
  } catch {
    /* stockage indisponible : le cookie suffit */
  }
  setConsentCookie(accepted ? 'granted' : 'denied')
  window.dispatchEvent(new CustomEvent(CONSENT_BROWSER_EVENT, { detail: { accepted } }))
}
