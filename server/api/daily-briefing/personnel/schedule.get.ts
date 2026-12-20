/**
 * @registry-id: dailyBriefingPersonnelScheduleGet
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:30:00.000Z
 * @description: GET Personnel Schedule — planned vs actual compare (ADR-024)
 * @last-fix: [2026-11-08] Accept team filter
 * @adr-ref: ADR-004, ADR-006, ADR-013, ADR-023, ADR-024
 * @data-source: warm planning + period-cache / open-day
 * @exports-to:
 * ✓ pages/daily-briefing/workforce.vue
 */
import { getDb } from '~/server/utils/db'
import { buildPersonnelSchedule } from '~/server/utils/dailyBriefing/buildPersonnelSchedule'
import { VENUE_STRIP_LOCATIONS } from '~/server/utils/venueStrip/constants'
import { isPersonnelTeamFilter } from '~/utils/personnelTeamFilter'

const YMD = /^\d{4}-\d{2}-\d{2}$/
const VENUE_SET = new Set(VENUE_STRIP_LOCATIONS.map((v) => v.locationId))

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const date = q.date
  if (typeof date !== 'string' || !YMD.test(date)) {
    throw createError({ statusCode: 400, statusMessage: 'date required as YYYY-MM-DD' })
  }
  const rawLoc = typeof q.locationId === 'string' ? q.locationId : 'all'
  const locationId = rawLoc === 'all' || VENUE_SET.has(rawLoc) ? rawLoc : 'all'
  const team = isPersonnelTeamFilter(q.team) ? q.team : 'all'
  const skip = Math.max(0, parseInt(String(q.skip ?? '0'), 10) || 0)
  const limit = Math.min(200, Math.max(1, parseInt(String(q.limit ?? '100'), 10) || 100))

  const db = await getDb()
  return await buildPersonnelSchedule(db, { businessDate: date, locationId, team, skip, limit })
})
