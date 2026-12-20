/**
 * @registry-id: api/staff-org/prior-revenue.get
 * @created: 2026-11-24T16:50:00.000Z
 * @last-modified: 2026-12-01T15:50:00.000Z
 * @description: Sealed P&L revenue base for Staff Org month plans
 * @last-fix: [2026-12-01] Prefer same-month sealed; LY only if missing
 * @adr-ref: ADR-016
 *
 * @exports-to:
 * ✓ components/staffOrg/StaffOrgPeriodPlanAside.vue
 */

import type { AccountingPnlBenchmarkPeriodDoc } from '~/types/accounting-pnl-benchmark'
import { getDb } from '~/server/utils/db'
import { ACCOUNTING_PNL_LOCATION_ID_TO_VENUE } from '~/utils/accountingPnlData'
import { normalizeAccountingPnlRow } from '~/utils/accountingPnlRowMath'
import { isValidPlanMonth, priorYearMonth } from '~/utils/staffOrg/monthPlan'

const COLLECTION = 'accounting_pnl_benchmark'

type BaseSource = 'sealed' | 'prior-year' | 'none'

function parseYm (month: string): { year: number; month: number } {
  return {
    year: Number(month.slice(0, 4)),
    month: Number(month.slice(5, 7)),
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const q = getQuery(event)
  const monthsRaw = String(q.months ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(isValidPlanMonth)
  const months = [...new Set(monthsRaw)].slice(0, 24)
  if (!months.length) {
    throw createError({ statusCode: 400, statusMessage: 'months=YYYY-MM required' })
  }

  const locationFilter = String(q.locationId ?? '').trim()
  const locationIds = locationFilter
    ? [locationFilter]
    : Object.keys(ACCOUNTING_PNL_LOCATION_ID_TO_VENUE)

  const lookupKeys = months.flatMap((planMonth) => {
    const same = parseYm(planMonth)
    const prior = priorYearMonth(planMonth)
    const keys = [{ planMonth, sourceMonth: planMonth, ...same, role: 'same' as const }]
    if (prior) {
      keys.push({
        planMonth,
        sourceMonth: prior,
        ...parseYm(prior),
        role: 'prior' as const,
      })
    }
    return keys
  })

  const yearMonths = [...new Set(lookupKeys.map((k) => `${k.year}-${k.month}`))]
  const or = yearMonths.map((ym) => {
    const [y, m] = ym.split('-').map(Number)
    return { year: y, month: m }
  })

  const db = await getDb()
  const docs = await db
    .collection<AccountingPnlBenchmarkPeriodDoc>(COLLECTION)
    .find({ $or: or })
    .toArray()

  const sealed = new Map<string, AccountingPnlBenchmarkPeriodDoc>()
  for (const doc of docs) {
    if (doc.month == null) continue
    sealed.set(`${doc.year}-${doc.month}`, doc)
  }

  const byLocation: Record<
    string,
    Record<string, {
      priorMonth: string
      priorRevenue: number
      baseSource: BaseSource
    }>
  > = {}

  for (const locationId of locationIds) {
    const venueId = ACCOUNTING_PNL_LOCATION_ID_TO_VENUE[locationId]
    if (!venueId) continue
    const loc: Record<string, {
      priorMonth: string
      priorRevenue: number
      baseSource: BaseSource
    }> = {}

    for (const planMonth of months) {
      const same = parseYm(planMonth)
      const sameDoc = sealed.get(`${same.year}-${same.month}`)
      const sameRaw = sameDoc?.venues?.[venueId]
      const sameRev = sameRaw ? normalizeAccountingPnlRow(sameRaw).revenue : 0

      if (sameRev > 0) {
        loc[planMonth] = {
          priorMonth: planMonth,
          priorRevenue: Math.max(0, Math.round(sameRev)),
          baseSource: 'sealed',
        }
        continue
      }

      const prior = priorYearMonth(planMonth)
      if (!prior) {
        loc[planMonth] = { priorMonth: planMonth, priorRevenue: 0, baseSource: 'none' }
        continue
      }
      const ly = parseYm(prior)
      const lyDoc = sealed.get(`${ly.year}-${ly.month}`)
      const lyRaw = lyDoc?.venues?.[venueId]
      const lyRev = lyRaw ? normalizeAccountingPnlRow(lyRaw).revenue : 0
      loc[planMonth] = {
        priorMonth: prior,
        priorRevenue: Math.max(0, Math.round(lyRev)),
        baseSource: lyRev > 0 ? 'prior-year' : 'none',
      }
    }
    byLocation[locationId] = loc
  }

  return {
    success: true,
    data: { months, byLocation },
  }
})
