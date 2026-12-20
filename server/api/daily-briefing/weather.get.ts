/**
 * @registry-id: dailyBriefingWeatherGet
 * @created: 2026-11-07T15:30:00.000Z
 * @last-modified: 2026-11-07T15:50:00.000Z
 * @description: Den Haag weather range for Daily Briefing home tile
 * @last-fix: [2026-11-07] Drop missing logger import
 * @adr-ref: ADR-015, ADR-023
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 */
import { getDb } from '~/server/utils/db'
import { getWeatherForRange } from '~/server/utils/dailyOpsWeather/getWeatherForRange'

function isYmd (v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
}

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const start = q.start
  const end = q.end
  if (!isYmd(start) || !isYmd(end)) {
    throw createError({ statusCode: 400, statusMessage: 'start and end required as YYYY-MM-DD' })
  }
  if (start > end) {
    throw createError({ statusCode: 400, statusMessage: 'start must be ≤ end' })
  }
  const db = await getDb()
  const weather = await getWeatherForRange(db, start, end)
  return { ok: true as const, weather }
})
