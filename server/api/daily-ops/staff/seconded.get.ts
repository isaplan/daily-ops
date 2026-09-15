/**
 * @registry-id: dailyOpsStaffSecondedGet
 * @created: 2026-09-03T17:18:00.000Z
 * @last-modified: 2026-09-03T17:18:00.000Z
 * @description: FT staff who worked ≥2 venues in a calendar month
 * @last-fix: [2026-09-03] Phase 1 seconded month rollup
 * @adr-ref: ADR-004
 * @data-source: direct-db
 * @read-cache-json: none
 *
 * @imports-from:
 *   - server/utils/dailyOpsStaff/buildSecondedStaff.ts
 * @exports-to:
 *   ✓ composables/useDailyOpsStaffSeconded.ts
 */

import { getDb } from '../../../utils/db'
import {
  buildSecondedStaff,
  parseMonth,
} from '../../../utils/dailyOpsStaff/buildSecondedStaff'
import type { DailyOpsStaffSecondedDto } from '~/types/daily-ops-staff'
import { amsterdamOpenRegisterBusinessDateYmd } from '~/utils/dailyOpsBusinessDate'

function monthFromAnchor (anchor: string): string {
  return anchor.slice(0, 7)
}

export default defineEventHandler(async (event): Promise<DailyOpsStaffSecondedDto> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const query = getQuery(event)
  const rawMonth = typeof query.month === 'string' ? query.month : null
  const anchor =
    typeof query.anchor === 'string' ? query.anchor : amsterdamOpenRegisterBusinessDateYmd()
  const month = rawMonth && parseMonth(rawMonth) ? rawMonth : monthFromAnchor(anchor)
  if (!parseMonth(month)) {
    throw createError({ statusCode: 400, statusMessage: 'month must be YYYY-MM' })
  }

  try {
    const db = await getDb()
    return await buildSecondedStaff(db, { month })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to build seconded staff'
    if (msg.includes('month must be')) {
      throw createError({ statusCode: 400, statusMessage: msg })
    }
    throw createError({ statusCode: 500, statusMessage: msg })
  }
})
