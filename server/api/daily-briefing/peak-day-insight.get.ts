/**
 * @registry-id: dailyBriefingPeakDayInsightGet
 * @created: 2026-11-24T12:56:02.000Z
 * @last-modified: 2026-11-24T12:56:02.000Z
 * @description: GET monthly ≥€10k inc VAT peak-day counts + YoY gap (Bea / VKB)
 * @last-fix: [2026-11-24] Initial peak-day insight API for Briefing page
 * @adr-ref: ADR-004, ADR-013, ADR-023
 * @exports-to:
 * ✓ pages/daily-briefing/peak-days.vue
 */
import { getDb } from '~/server/utils/db'
import { buildPeakDayMonthlyInsight } from '~/server/utils/dailyBriefing/buildPeakDayMonthlyInsight'

export default defineEventHandler(async () => {
  const db = await getDb()
  return await buildPeakDayMonthlyInsight(db)
})
