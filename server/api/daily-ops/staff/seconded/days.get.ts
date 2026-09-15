/**
 * @registry-id: dailyOpsStaffSecondedDaysGet
 * @created: 2026-09-03T17:18:00.000Z
 * @last-modified: 2026-09-03T17:18:00.000Z
 * @description: Day-level hours for one FT seconded person × location × team
 * @last-fix: [2026-09-03] Phase 1 team drill-down
 * @adr-ref: ADR-004
 * @data-source: direct-db
 * @read-cache-json: none
 *
 * @imports-from:
 *   - server/utils/dailyOpsStaff/buildSecondedStaff.ts
 * @exports-to:
 *   ✓ composables/useDailyOpsStaffSeconded.ts
 */

import { getDb } from '../../../../utils/db'
import {
  buildSecondedTeamDays,
  parseMonth,
} from '../../../../utils/dailyOpsStaff/buildSecondedStaff'
import type { DailyOpsStaffSecondedTeamDaysDto } from '~/types/daily-ops-staff'

export default defineEventHandler(async (event): Promise<DailyOpsStaffSecondedTeamDaysDto> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const query = getQuery(event)
  const month = typeof query.month === 'string' ? query.month : ''
  const userId = typeof query.userId === 'string' ? query.userId : ''
  const locationId = typeof query.locationId === 'string' ? query.locationId : ''
  const teamName = typeof query.teamName === 'string' ? query.teamName : ''

  if (!parseMonth(month)) {
    throw createError({ statusCode: 400, statusMessage: 'month must be YYYY-MM' })
  }
  if (!userId || !locationId || !teamName) {
    throw createError({
      statusCode: 400,
      statusMessage: 'userId, locationId, and teamName are required',
    })
  }

  try {
    const db = await getDb()
    return await buildSecondedTeamDays(db, { month, userId, locationId, teamName })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to build seconded team days'
    if (msg.includes('required') || msg.includes('month must be')) {
      throw createError({ statusCode: 400, statusMessage: msg })
    }
    throw createError({ statusCode: 500, statusMessage: msg })
  }
})
