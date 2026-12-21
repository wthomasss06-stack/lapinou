'use client'
// Onglet « Analytics » du back-office — port de l'analytique du site de Meera, aux couleurs de Chez Florence.
// Données : visiteurs ayant ACCEPTÉ les statistiques (cf. CookieBanner). Aucune IP, aucun nom, aucun téléphone.
import { useCallback, useEffect, useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { ChevronLeft, ChevronRight, RefreshCw, X, MousePointerClick, Eye, Flag, Clock } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { formatDuration, formatAbidjanDateTime, formatShortDay } from '@/lib/analytics/format'

const PERIODS = [
  { label: '7j', value: 7 },
  { label: '30j', value: 30 },
  { label: '90j', value: 90 },
]

// Chaque indicateur est aussi un sélecteur : il pilote la courbe du dessous.
const METRICS = [
  { key: 'visitors', label: 'Visiteurs', color: 'var(--admin-green)', format: (v) => v },
  { key: 'visits', label: 'Visites', color: 'var(--lime)', format: (v) => v },
  { key: 'pageViews', label: 'Pages vues', color: 'var(--rust)', format: (v) => v },
  { key: 'avgVisitSeconds', label: 'Durée moyenne', color: 'var(--caramel, #B8834A)', format: (v) => formatDuration(v) },
]

const panel = 'bg-[var(--panel)] border border-white/[0.08] rounded-2xl p-4'
const pixel = { fontFamily: 'var(--font-pixel)' }

function KpiTile({ metric, value, sub, active, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`text-left bg-[var(--panel)] border rounded-2xl p-5 transition-all hover:-translate-y-0.5 ${
        active ? 'border-[var(--rust)] shadow-[0_0_0_1px_var(--rust)]' : 'border-white/[0.08] hover:border-[var(--rust)]/40'
      }`}
    >
      <div className="text-[0.68rem] uppercase font-bold tracking-wide text-white/40 mb-3">{metric.label}</div>
      <div className="text-2xl text-white" style={pixel}>{value}</div>
      {sub ? <div className="text-[0.7rem] text-white/45 mt-2">{sub}</div> : null}
    </button>
  )
}

/** Classement avec barres proportionnelles au premier. */
function RankList({ title, rows, empty = 'Aucune donnée sur cette période.' }) {
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0) || 1
  return (
    <div className={panel}>
      <h3 className="text-sm font-bold text-white/70 mb-4">{title}</h3>
      {rows.length === 0 ? (
        <div className="text-white/30 text-xs text-center py-8">{empty}</div>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="flex items-baseline justify-between gap-3 text-xs mb-1">
                <span className="text-white/80 truncate" title={row.label}>{row.label}</span>
                <span className="text-white/50 tabular-nums shrink-0">{row.count}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div className="h-full rounded-full bg-[var(--rust)]" style={{ width: `${Math.max(4, (row.count / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Funnel({ steps }) {
  const top = steps[0]?.visitors || 0
  return (
    <div className={panel}>
      <h3 className="text-sm font-bold text-white/70 mb-1">Parcours de réservation</h3>
      <p className="text-[0.7rem] text-white/35 mb-4">Visiteurs distincts à chaque étape.</p>
      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={step.key}>
            <div className="flex items-baseline justify-between gap-3 text-xs mb-1">
              <span className="text-white/80">{i + 1}. {step.label}</span>
              <span className="text-white/60 tabular-nums">
                {step.visitors}
                {step.fromPrevious !== null ? <span className="text-[var(--rust)] ml-2">{step.fromPrevious}% de l’étape précédente</span> : null}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
              <div className="h-full rounded-full bg-[var(--admin-green)]" style={{ width: `${top ? Math.max(step.visitors ? 4 : 0, (step.visitors / top) * 100) : 0}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

const STEP_ICONS = { visit_start: Flag, page_view: Eye, click: MousePointerClick, rabbit_view: Eye, reserve_started: Flag, reservation_submitted: Flag }

/** Parcours d'un visiteur, du premier au dernier geste. */
function JourneyDrawer({ id, onClose }) {
  const [state, setState] = useState({ loading: true, error: null, data: null })

  useEffect(() => {
    let cancelled = false
    setState({ loading: true, error: null, data: null })
    adminApi.analytics.journey(id)
      .then((data) => !cancelled && setState({ loading: false, error: null, data }))
      .catch((err) => !cancelled && setState({ loading: false, error: err.message, data: null }))
    return () => { cancelled = true }
  }, [id])

  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-black/60" role="dialog" aria-modal="true" aria-label="Parcours du visiteur" onClick={onClose}>
      <aside className="w-full max-w-md h-full overflow-y-auto bg-[var(--maroon)] border-l border-white/10 p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <div className="text-[0.68rem] font-bold uppercase tracking-widest text-[var(--rust)] mb-1">Parcours</div>
            <h3 className="text-lg font-bold text-white" style={pixel}>{state.data?.visitor.place || 'Visiteur'}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10"><X size={18} /></button>
        </div>

        {state.loading && <div className="text-white/40 text-sm py-10 text-center">Chargement…</div>}
        {state.error && <div className="text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl p-4">{state.error}</div>}

        {state.data && (
          <>
            <dl className="grid grid-cols-2 gap-3 text-xs mb-6">
              {[
                ['Provenance', state.data.visitor.source],
                ['Appareil', `${state.data.visitor.device} · ${state.data.visitor.browser}`],
                ['Première visite', formatAbidjanDateTime(state.data.visitor.firstSeenAt)],
                ['Temps passé', formatDuration(state.data.visitor.durationSeconds)],
              ].map(([k, v]) => (
                <div key={k} className="bg-white/[0.04] rounded-xl p-3">
                  <dt className="text-white/40 mb-1">{k}</dt>
                  <dd className="text-white/90 break-words">{v}</dd>
                </div>
              ))}
            </dl>

            <ol className="relative border-l border-white/10 ml-2 space-y-4">
              {state.data.steps.map((step) => {
                const Icon = STEP_ICONS[step.type] || Eye
                const highlight = step.type === 'reservation_submitted'
                return (
                  <li key={step.id} className="pl-5 relative">
                    <span className={`absolute -left-[9px] top-0.5 w-4 h-4 rounded-full grid place-items-center ${highlight ? 'bg-[var(--admin-green)] text-[var(--ink)]' : 'bg-[var(--panel)] border border-white/20 text-white/60'}`}>
                      <Icon size={9} />
                    </span>
                    <div className="text-xs text-white/85 font-semibold">{step.label}</div>
                    {step.detail ? <div className="text-xs text-white/55 break-all">{step.detail}</div> : null}
                    <div className="text-[0.68rem] text-white/35 mt-0.5">
                      {formatAbidjanDateTime(step.occurredAt)}
                      {step.durationSeconds ? ` · ${formatDuration(step.durationSeconds)}` : ''}
                    </div>
                  </li>
                )
              })}
            </ol>
          </>
        )}
      </aside>
    </div>
  )
}

function VisitorsTable({ days, onOpen }) {
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ loading: true, error: null, data: null })

  useEffect(() => { setPage(1) }, [days])

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    adminApi.analytics.visitors(days, page)
      .then((data) => !cancelled && setState({ loading: false, error: null, data }))
      .catch((err) => !cancelled && setState({ loading: false, error: err.message, data: null }))
    return () => { cancelled = true }
  }, [days, page])

  const data = state.data
  return (
    <div className={panel}>
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <h3 className="text-sm font-bold text-white/70">Derniers visiteurs</h3>
        {data ? <span className="text-[0.7rem] text-white/35">{data.total} sur la période</span> : null}
      </div>

      {state.error && <div className="text-xs text-red-300">{state.error}</div>}
      {!state.error && !data && <div className="text-white/30 text-xs text-center py-8">Chargement…</div>}
      {data && data.rows.length === 0 && <div className="text-white/30 text-xs text-center py-8">Aucun visiteur sur cette période.</div>}

      {data && data.rows.length > 0 && (
        <>
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-xs min-w-[640px]">
              <thead>
                <tr className="text-left text-white/35 uppercase tracking-wide text-[0.65rem]">
                  <th className="px-2 py-2 font-bold">Dernière activité</th>
                  <th className="px-2 py-2 font-bold">Zone</th>
                  <th className="px-2 py-2 font-bold">Provenance</th>
                  <th className="px-2 py-2 font-bold">Appareil</th>
                  <th className="px-2 py-2 font-bold text-right">Durée</th>
                  <th className="px-2 py-2 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.id} className="border-t border-white/[0.06] hover:bg-white/[0.03] cursor-pointer" onClick={() => onOpen(row.id)}>
                    <td className="px-2 py-2.5 text-white/70 whitespace-nowrap">{formatAbidjanDateTime(row.lastSeenAt)}</td>
                    <td className="px-2 py-2.5 text-white/90">{row.place}</td>
                    <td className="px-2 py-2.5 text-white/70">{row.source}</td>
                    <td className="px-2 py-2.5 text-white/70">{row.device}</td>
                    <td className="px-2 py-2.5 text-white/70 text-right tabular-nums">{formatDuration(row.durationSeconds)}</td>
                    <td className="px-2 py-2.5 text-right">
                      <button type="button" className="text-[var(--rust)] font-semibold hover:underline" onClick={(e) => { e.stopPropagation(); onOpen(row.id) }}>
                        Voir ({row.eventCount})
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.pageCount > 1 && (
            <div className="flex items-center justify-between mt-4 text-xs text-white/50">
              <span>Page {data.page} / {data.pageCount}</span>
              <div className="flex gap-1.5">
                <button type="button" disabled={data.page <= 1 || state.loading} onClick={() => setPage((p) => p - 1)} aria-label="Page précédente" className="p-2 rounded-lg bg-white/[0.05] disabled:opacity-30 hover:bg-white/10"><ChevronLeft size={14} /></button>
                <button type="button" disabled={data.page >= data.pageCount || state.loading} onClick={() => setPage((p) => p + 1)} aria-label="Page suivante" className="p-2 rounded-lg bg-white/[0.05] disabled:opacity-30 hover:bg-white/10"><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function AnalyticsPanel() {
  const [days, setDays] = useState(30)
  const [metricKey, setMetricKey] = useState('visitors')
  const [state, setState] = useState({ loading: true, error: null, data: null })
  const [openVisitor, setOpenVisitor] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const load = useCallback(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    adminApi.analytics.overview(days)
      .then((data) => !cancelled && setState({ loading: false, error: null, data }))
      .catch((err) => !cancelled && setState({ loading: false, error: err.message || 'Impossible de charger les statistiques', data: null }))
    return () => { cancelled = true }
  }, [days])

  useEffect(() => load(), [load, reloadKey])

  const { data, loading, error } = state
  const metric = METRICS.find((m) => m.key === metricKey) || METRICS[0]
  const chart = data ? data.series[metric.key].map((p) => ({ ...p, label: formatShortDay(p.day) })) : []

  const values = data && {
    visitors: data.visitors,
    visits: data.visits,
    pageViews: data.pageViews,
    avgVisitSeconds: data.avgVisitSeconds === null ? '—' : formatDuration(data.avgVisitSeconds),
  }
  const subs = data && {
    visitors: `${data.newVisitors} nouveaux · ${data.returningVisitors} de retour`,
    visits: 'Une nouvelle visite après 30 min d’inactivité',
    pageViews: data.visits ? `≈ ${(data.pageViews / data.visits).toFixed(1)} pages par visite` : null,
    avgVisitSeconds: 'Temps actif par visite',
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-[0.68rem] font-bold uppercase tracking-widest text-[var(--rust)] mb-1.5">Audience du site</div>
          <h2 className="text-2xl font-bold text-white uppercase" style={pixel}>Analytics</h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} aria-label="Actualiser" className="p-2.5 rounded-xl bg-[var(--panel)] border border-white/[0.08] text-white/55 hover:text-white">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <div className="flex gap-1.5 bg-[var(--panel)] rounded-xl p-1 border border-white/[0.08]">
            {PERIODS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDays(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${days === opt.value ? 'bg-[var(--rust)] text-[var(--ink)]' : 'text-white/50 hover:text-white'}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="text-[0.72rem] text-white/40 leading-relaxed -mt-3">
        Seuls les visiteurs qui ont accepté les statistiques sont comptés. Aucune adresse IP n’est conservée ; la zone est approximative
        (pays, région, ville). Le détail est supprimé après {data?.retentionDays ?? 90} jours.
      </p>

      {error && (
        <div className="text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-2xl p-5" role="alert">{error}</div>
      )}
      {loading && !data && !error && <div className="text-white/40 text-sm py-12 text-center">Chargement des statistiques…</div>}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {METRICS.map((m) => (
              <KpiTile key={m.key} metric={m} value={values[m.key]} sub={subs[m.key]} active={metricKey === m.key} onSelect={() => setMetricKey(m.key)} />
            ))}
          </div>

          {data.visitors === 0 && !loading ? (
            <div className={`${panel} text-center py-10`}>
              <Clock size={20} className="mx-auto text-white/30 mb-3" />
              <p className="text-sm text-white/60">Aucune visite mesurée sur cette période.</p>
              <p className="text-xs text-white/35 mt-1">Elles apparaissent dès qu’un visiteur accepte les statistiques dans le bandeau cookies.</p>
            </div>
          ) : (
            <div className={panel}>
              <h3 className="text-sm font-bold text-white/70 mb-4">{metric.label} par jour ({days}j)</h3>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={chart} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="analyticsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={metric.color} stopOpacity={0.45} />
                      <stop offset="100%" stopColor={metric.color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#ffffff60" fontSize={11} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis stroke="#ffffff60" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={metric.key === 'avgVisitSeconds' ? (v) => `${v}s` : undefined} />
                  <Tooltip
                    contentStyle={{ background: 'var(--dark)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: '#fff' }}
                    formatter={(value) => [metric.format(value), metric.label]}
                    labelFormatter={(_, payload) => (payload?.[0] ? formatShortDay(payload[0].payload.day, true) : '')}
                  />
                  <Area type="monotone" dataKey="value" stroke={metric.color} fill="url(#analyticsGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Funnel steps={data.funnel} />
            <RankList title="Provenance des visites" rows={data.sources} />
            <RankList title="Pays" rows={data.countries} />
            <RankList title="Villes" rows={data.cities} />
            <RankList title="Appareils" rows={data.devices} />
            <RankList title="Navigateurs" rows={data.browsers} />
            <RankList title="Pages les plus vues" rows={data.topPages} />
            <RankList title="Boutons les plus touchés" rows={data.topClicks} empty="Aucun bouton touché sur cette période." />
          </div>

          <VisitorsTable key={reloadKey} days={days} onOpen={setOpenVisitor} />
        </>
      )}

      {openVisitor && <JourneyDrawer id={openVisitor} onClose={() => setOpenVisitor(null)} />}
    </div>
  )
}
