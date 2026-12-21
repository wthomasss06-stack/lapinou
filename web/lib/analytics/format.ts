// Mise en forme des durées et des dates pour l'onglet Analytics du back-office (pur : utilisable partout).

/** 75 → « 1 min 15 s » ; 3 725 → « 1 h 02 min ». */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  if (total < 60) return `${total} s`
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = total % 60
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')} min`
  return rest === 0 ? `${minutes} min` : `${minutes} min ${String(rest).padStart(2, '0')} s`
}

/** Heure d'Abidjan (UTC+0, sans changement d'heure). */
export function formatAbidjanDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Abidjan' }).format(date)
}

/** « 2026-11-25 » → « 25 nov. » (avec `long` : « mer. 25 nov. 2026 »). Les jours sont des jours UTC (Abidjan). */
export function formatShortDay(day: string, long = false): string {
  const date = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  return new Intl.DateTimeFormat(
    'fr-FR',
    long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' },
  ).format(date)
}
