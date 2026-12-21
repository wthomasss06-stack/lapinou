import { NextResponse } from 'next/server'
import { forwardToApi, getClientIp, hashIp, isSameOrigin, readJsonBody } from '@/lib/analytics/server'
import { parseVisitorKeyBody } from '@/lib/analytics/validate'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Appelée quand le visiteur REFUSE la mesure après l'avoir acceptée : efface ce qui a été enregistré pour son
 * navigateur. N'exige pas le consentement (au contraire : elle s'exécute au retrait) ; l'identifiant est aléatoire
 * (128 bits) et ne permet de supprimer que la ligne du navigateur qui le présente.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ erased: false }, { status: 403 })

  const parsed = parseVisitorKeyBody(await readJsonBody(request))
  if (!parsed.ok) return NextResponse.json({ erased: false }, { status: 400 })

  const erased = await forwardToApi('/analytics/forget', { visitorKey: parsed.value.visitorKey }, hashIp(getClientIp(request)))
  return NextResponse.json({ erased })
}
