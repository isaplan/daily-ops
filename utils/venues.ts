/**
 * Venue registry — the one place that says which venues exist and which are active.
 *
 * Every venue list in the app (venue strip, filters, crons, cache writers) derives from here.
 * To bring a venue back: clear its `activeUntil` (or set a later date). Its metadata, Bork/Eitje
 * mappings and archived data stay addressable by `locationId`.
 *
 * Dates are register business dates (YYYY-MM-DD, 08:00 → 07:59 Amsterdam).
 */

export type VenueShort = 'VKB' | 'BEA' | 'LAT'

export type VenueDef = {
  locationId: string
  name: string
  short: VenueShort
  /** Chart colour (also seeded into Mongo for older charts). */
  color: string
  /** Last business day the venue is operated by us; null = still active. */
  activeUntil: string | null
}

export const VENUES: readonly VenueDef[] = [
  { locationId: '69d6cfa63d2adf93b79d1ae7', name: 'Van Kinsbergen', short: 'VKB', color: '#2563eb', activeUntil: null },
  // Sold — operated until 31 Dec 2026. Data archived; keep the entry so history and mappings resolve.
  { locationId: '69d6cfa63d2adf93b79d1ae6', name: 'Bar Bea', short: 'BEA', color: '#059669', activeUntil: '2026-12-31' },
  // Sold — Bork feed ended 8 Oct 2026.
  { locationId: '69d6cfa73d2adf93b79d1ae8', name: "l'Amour Toujours", short: 'LAT', color: '#d97706', activeUntil: '2026-10-08' },
] as const

/** Today's register business date in Amsterdam (08:00 cut-over), without importing server utils. */
function registerTodayYmd (now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  const ymd = `${get('year')}-${get('month')}-${get('day')}`
  if (Number(get('hour')) >= 8) return ymd
  const [y = 0, m = 1, d = 1] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}

export function isVenueActiveOn (venue: VenueDef, businessDate: string): boolean {
  return venue.activeUntil == null || businessDate <= venue.activeUntil
}

/** Venues we operate on the given business date (default: the open register day). */
export function activeVenues (businessDate: string = registerTodayYmd(new Date())): VenueDef[] {
  return VENUES.filter((v) => isVenueActiveOn(v, businessDate))
}

export function activeVenueIds (businessDate?: string): string[] {
  return activeVenues(businessDate).map((v) => v.locationId)
}

export function venueById (locationId: string | null | undefined): VenueDef | undefined {
  return VENUES.find((v) => v.locationId === String(locationId ?? ''))
}
