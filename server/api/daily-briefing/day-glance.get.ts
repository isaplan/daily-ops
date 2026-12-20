/**
 * @registry-id: dailyBriefingDayGlanceGet
 * @created: 2026-11-07T19:55:00.000Z
 * @last-modified: 2026-11-07T19:55:00.000Z
 * @description: Briefing Today/Yesterday glance — venue-strip + averages (no invent-on-GET)
 * @last-fix: [2026-11-07] Initial GET for landing Today/Yesterday cards
 * @adr-ref: ADR-004, ADR-010, ADR-013, ADR-023
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 */
import { getDb } from '~/server/utils/db'
import {
  buildDayGlance,
  type BriefingDayPeriod,
} from '~/server/utils/dailyBriefing/buildDayGlance'

function isPeriod (v: unknown): v is BriefingDayPeriod {
  return v === 'today' || v === 'yesterday'
}

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const period = q.period
  if (!isPeriod(period)) {
    throw createError({ statusCode: 400, statusMessage: 'period must be today or yesterday' })
  }
  const db = await getDb()
  return await buildDayGlance(db, period)
})
