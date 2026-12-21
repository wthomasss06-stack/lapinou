import { NextResponse } from 'next/server'
import { classifySource, geoFromHeaders, parseUserAgent, referrerHost, sanitizeTrackPath } from '@/lib/analytics/classify'
import { isTrackTarget } from '@/lib/analytics/events'
import { forwardToApi, getClientIp, hashIp, isSameOrigin, mayCollect, readJsonBody } from '@/lib/analytics/server'
import { parseTrackBody } from '@/lib/analytics/validate'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Collecte d'un événement de l'analytique maison. Ordre des garde-fous : origine, mesure activée, consentement, robot,
 * taille et forme du corps (liste fermée), puis relais à l'API. Ni l'adresse IP ni le user-agent ne sont conservés :
 * seul leur résultat grossier (pays/région/ville, appareil, provenance) part vers l'API.
 */
export async function POST(request: Request) {
  const ignored = NextResponse.json({ recorded: false })
  if (!isSameOrigin(request)) return NextResponse.json({ recorded: false, error: 'origin' }, { status: 403 })
  if (!mayCollect(request.headers)) return ignored

  const parsed = parseTrackBody(await readJsonBody(request))
  if (parsed.ok === false) return NextResponse.json({ recorded: false, error: parsed.error }, { status: 400 })
  const body = parsed.value

  const path = body.path ? sanitizeTrackPath(body.path) : null
  // Une page jamais mesurée (back-office, API) ne crée rien, pas même une visite.
  if ((body.type === 'page_view' || body.type === 'rabbit_view') && !path) return ignored
  if (body.type === 'click' && !isTrackTarget(body.target)) return ignored

  const device = parseUserAgent(request.headers.get('user-agent'))
  const source = classifySource({
    utmSource: body.utmSource ?? null,
    referrerHost: referrerHost(body.referrer, request.headers.get('host')),
    inApp: device.inAppSource,
  })

  const recorded = await forwardToApi(
    '/analytics/collect',
    {
      visitorKey: body.visitorKey,
      type: body.type,
      path,
      target: body.target ?? null,
      seconds: body.seconds ?? null,
      source,
      geo: geoFromHeaders(request.headers),
      device: device.device,
      browser: device.browser,
    },
    hashIp(getClientIp(request)),
  )
  return NextResponse.json({ recorded })
}
