import { NextResponse } from 'next/server'
import { forwardToApi, getClientIp, hashIp, isSameOrigin, mayCollect, readJsonBody } from '@/lib/analytics/server'
import { parseVisitorKeyBody } from '@/lib/analytics/validate'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Signale l'arrivée d'un navigateur qui a accepté la mesure : l'API crée alors (une seule fois par navigateur, avec
 * un plafond par jour) l'alerte « Nouvelle visite » envoyée à l'administrateur.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ outcome: 'forbidden' }, { status: 403 })
  if (!mayCollect(request.headers)) return NextResponse.json({ outcome: 'ignored' })

  const parsed = parseVisitorKeyBody(await readJsonBody(request))
  if (!parsed.ok) return NextResponse.json({ outcome: 'invalid' }, { status: 400 })

  await forwardToApi('/analytics/arrival', { visitorKey: parsed.value.visitorKey }, hashIp(getClientIp(request)))
  return NextResponse.json({ outcome: 'sent' })
}
