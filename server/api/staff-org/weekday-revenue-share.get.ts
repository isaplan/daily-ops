/**
 * @registry-id: api/staff-org/weekday-revenue-share.get
 * @created: 2026-07-22T23:00:00.000Z
 * @last-modified: 2026-11-30T19:45:00.000Z
 * @description: GET weekday revenue share — Period plan months or legacy month/years
 * @last-fix: [2026-11-30] months=YYYY-MM → prior-year pool (Period plan wire)
 * @adr-ref: ADR-016
 */

import { getDb } from '~/server/utils/db'
import {
  buildWeekdayRevenueShares,
  buildWeekdayRevenueSharesForPlanMonths,
} from '~/server/utils/staffOrg/weekdayRevenueShare'
import { isValidPlanMonth } from '~/utils/staffOrg/monthPlan'

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const locationId = typeof q.locationId === 'string' ? q.locationId : ''
  if (!locationId) {
    throw createError({ statusCode: 400, statusMessage: 'locationId required' })
  }

  const planMonths = String(q.months ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(isValidPlanMonth)
  const uniquePlanMonths = [...new Set(planMonths)].slice(0, 24)

  const db = await getDb()

  if (uniquePlanMonths.length) {
    const shares = await buildWeekdayRevenueSharesForPlanMonths(db, {
      locationId,
      planMonths: uniquePlanMonths,
    })
    return {
      success: true,
      data: {
        locationId,
        planMonths: uniquePlanMonths,
        source: 'prior-year-plan-months',
        shares,
      },
    }
  }

  const month = Number(q.month) || 9
  const yearsRaw = typeof q.years === 'string' ? q.years : '2024,2025'
  const years = yearsRaw.split(',').map((y) => Number(y.trim())).filter((y) => y >= 2020)
  const shares = await buildWeekdayRevenueShares(db, {
    locationId,
    month,
    years: years.length ? years : [2024, 2025],
  })

  return {
    success: true,
    data: { locationId, month, years, source: 'legacy-month-years', shares },
  }
})
