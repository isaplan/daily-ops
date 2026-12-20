/**
 * @registry-id: dailyOpsVenueStripConstants
 * @created: 2026-05-28T00:00:00.000Z
 * @last-modified: 2026-11-05T21:00:00.000Z
 * @description: Fixed venue-strip location IDs (active venues; LAT sold)
 * @last-fix: [2026-11-05] Hide l'Amour Toujours after sale
 * @adr-ref: ADR-004
 */

import { activeVenues } from '~/utils/venues'

type VenueStripLocation = { locationId: string; locationName: string }

const currentVenueStrip = (): VenueStripLocation[] =>
  activeVenues().map((v) => ({ locationId: v.locationId, locationName: v.name }))

/**
 * Active venues (registry: utils/venues.ts). Re-evaluated on every access, so a venue that is
 * switched off by date (e.g. sold on 1 Jan) drops out without a server restart.
 */
export const VENUE_STRIP_LOCATIONS: ReadonlyArray<VenueStripLocation> = new Proxy([] as VenueStripLocation[], {
  get (_target, prop) {
    const live = currentVenueStrip()
    const value = Reflect.get(live, prop, live)
    return typeof value === 'function' ? value.bind(live) : value
  },
  has (_target, prop) {
    return Reflect.has(currentVenueStrip(), prop)
  },
  ownKeys () {
    return Reflect.ownKeys(currentVenueStrip())
  },
  getOwnPropertyDescriptor (_target, prop) {
    return Reflect.getOwnPropertyDescriptor(currentVenueStrip(), prop)
  },
})
