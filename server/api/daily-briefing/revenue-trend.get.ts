/**
 * @registry-id: dailyBriefingRevenueTrendGet
 * @created: 2026-11-08T00:50:00.000Z
 * @last-modified: 2026-11-08T01:05:00.000Z
 * @description: Briefing drawer — selected week days + SMA-13/26 pace refs (period-cache)
 * @last-fix: [2026-11-08] One-week day series; SMA not plotted as history
 * @adr-ref: ADR-004, ADR-013, ADR-023
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 * ✓ components/staffBriefing/StaffBriefingRevenueTrendChart.vue
 */
import { getDb } from '~/server/utils/db'
import {
  buildRevenueTrend,
  type BriefingTrendVenue,
} from '~/server/utils/dailyBriefing/buildRevenueTrend'

function isVenue (v: unknown): v is BriefingTrendVenue {
  return v === 'All' || v === 'VKB' || v === 'Bea'
}

function isYmd (v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
}

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  if (!isVenue(q.venue)) {
    throw createError({ statusCode: 400, statusMessage: 'venue must be All, VKB, or Bea' })
  }
  if (!isYmd(q.endDate)) {
    throw createError({ statusCode: 400, statusMessage: 'endDate required as YYYY-MM-DD' })
  }
  const db = await getDb()
  return await buildRevenueTrend(db, { venueId: q.venue, endDate: q.endDate })
})
