/**
 * @registry-id: staffOrgWeekdayRevenueShare
 * @created: 2026-07-22T23:00:00.000Z
 * @last-modified: 2026-11-30T19:45:00.000Z
 * @description: Historical weekday revenue share from sealed daily snapshots
 * @last-fix: [2026-11-30] Pool prior-year months from Period plan (rev-weighted)
 * @adr-ref: ADR-016
 *
 * @exports-to:
 * ✓ server/api/staff-org/weekday-revenue-share.get.ts
 * ✓ components/staffOrg/StaffOrgBoard.vue
 */

import type { Db } from 'mongodb'
import type { StaffOrgWeekday } from '~/types/staff-org'
import { amsterdamWeekdayMon0 } from '~/utils/dailyOpsVenueOpeningHours'
import { isValidPlanMonth, priorYearMonth } from '~/utils/staffOrg/monthPlan'

export type WeekdayRevenueShare = {
  weekday: StaffOrgWeekday
  /** Share of period revenue (sums ~1 across open days). */
  share: number
  sampleDays: number
  avgDailyRevenue: number
}

type DateRange = { $gte: string; $lte: string }

function monthYearRange (year: number, month: number): DateRange | null {
  if (month < 1 || month > 12 || year < 2020) return null
  const mm = String(month).padStart(2, '0')
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    $gte: `${year}-${mm}-01`,
    $lte: `${year}-${mm}-${String(last).padStart(2, '0')}`,
  }
}

/** Plan months 2026-01,2026-02 → prior sealed windows 2025-01, 2025-02. */
export function priorHistoryRangesFromPlanMonths (planMonths: string[]): DateRange[] {
  const ranges: DateRange[] = []
  const seen = new Set<string>()
  for (const plan of planMonths) {
    if (!isValidPlanMonth(plan)) continue
    const prior = priorYearMonth(plan)
    if (!prior || seen.has(prior)) continue
    seen.add(prior)
    const year = Number(prior.slice(0, 4))
    const month = Number(prior.slice(5, 7))
    const range = monthYearRange(year, month)
    if (range) ranges.push(range)
  }
  return ranges
}

async function sharesFromRanges (
  db: Db,
  locationId: string,
  ranges: DateRange[],
): Promise<WeekdayRevenueShare[]> {
  if (!ranges.length) return emptyShares()

  const docs = await db.collection('daily_ops_snapshot_section_revenue').find({
    locationId,
    $or: ranges.map((businessDate) => ({ businessDate })),
  }, {
    projection: { businessDate: 1, 'totals.ex_vat': 1 },
  }).toArray()

  const sumByWd = new Array(7).fill(0) as number[]
  const countByWd = new Array(7).fill(0) as number[]

  for (const doc of docs) {
    const ymd = String(doc.businessDate ?? '')
    if (!ymd) continue
    const rev = Number((doc.totals as { ex_vat?: number } | undefined)?.ex_vat) || 0
    if (rev <= 0) continue
    const wd = amsterdamWeekdayMon0(ymd)
    sumByWd[wd] += rev
    countByWd[wd] += 1
  }

  const total = sumByWd.reduce((a, b) => a + b, 0)
  return ([0, 1, 2, 3, 4, 5, 6] as StaffOrgWeekday[]).map((weekday) => ({
    weekday,
    share: total > 0 ? sumByWd[weekday]! / total : 0,
    sampleDays: countByWd[weekday]!,
    avgDailyRevenue: countByWd[weekday]! > 0
      ? Math.round((sumByWd[weekday]! / countByWd[weekday]!) * 100) / 100
      : 0,
  }))
}

/**
 * Weekday mix for Period plan months: pool prior-year same months
 * (2026-01+02+03 → Jan–Mar 2025 daily ex_vat). Revenue-weighted Mon–Sun %.
 */
export async function buildWeekdayRevenueSharesForPlanMonths (
  db: Db,
  args: {
    locationId: string
    planMonths: string[]
  },
): Promise<WeekdayRevenueShare[]> {
  const ranges = priorHistoryRangesFromPlanMonths(args.planMonths)
  return sharesFromRanges(db, args.locationId, ranges)
}

/**
 * Legacy: single calendar month × years (e.g. Sept 2024+2025).
 */
export async function buildWeekdayRevenueShares (
  db: Db,
  args: {
    locationId: string
    month: number
    years: number[]
  },
): Promise<WeekdayRevenueShare[]> {
  const month = args.month
  if (month < 1 || month > 12) return emptyShares()
  const ranges = args.years
    .map((y) => monthYearRange(y, month))
    .filter((r): r is DateRange => Boolean(r))
  return sharesFromRanges(db, args.locationId, ranges)
}

function emptyShares (): WeekdayRevenueShare[] {
  return ([0, 1, 2, 3, 4, 5, 6] as StaffOrgWeekday[]).map((weekday) => ({
    weekday,
    share: 0,
    sampleDays: 0,
    avgDailyRevenue: 0,
  }))
}
