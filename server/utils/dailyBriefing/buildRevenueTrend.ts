/**
 * @registry-id: dailyBriefingBuildRevenueTrend
 * @created: 2026-11-08T00:50:00.000Z
 * @last-modified: 2026-11-08T01:35:00.000Z
 * @description: Selected week days — actual / Avg4 / Avg26 / LY (ex VAT)
 * @last-fix: [2026-11-08] Keep Actual+Avg4+Avg26+LY; drop SMA-13/52
 * @adr-ref: ADR-004, ADR-013, ADR-023, PERIOD_CACHE_ADR L2
 * @exports-to:
 * ✓ server/api/daily-briefing/revenue-trend.get.ts
 */
import type { Db } from 'mongodb'
import { addCalendarDaysYmd } from '~/utils/dailyOpsBusinessDate'
import { getIsoWeekFromYmd, isoWeekMondayYmd } from '~/utils/dailyOpsPeriodBreakdownChart'
import { sameWeekdayLookbackDates } from '~/server/utils/dailyOpsMetrics/revenueAverageWindows'
import { loadPeriodDayNodesForRange } from '~/server/utils/dailyOpsPeriodCache/loadPeriodDayNodesForRange'
import { VENUE_STRIP_LOCATIONS } from '~/server/utils/venueStrip/constants'

export type BriefingTrendVenue = 'All' | 'VKB' | 'Bea'

export type BriefingRevenueTrendDay = {
  date: string
  wd: string
  /** Ex VAT that day. */
  actual: number | null
  /** Trailing 4 same weekdays (ex VAT). */
  avg4: number | null
  /** Trailing 26 same weekdays (ex VAT) — Avg26 / former SMA-26. */
  avg26: number | null
  /** Same calendar day last year (ex VAT). */
  yearAgo: number | null
}

export type BriefingRevenueTrendPayload = {
  ok: true
  venueId: BriefingTrendVenue
  locationId: string
  weekStart: string
  weekEnd: string
  periodKey: string
  days: BriefingRevenueTrendDay[]
  source: 'period-cache'
}

const VENUE_TO_LOCATION: Record<BriefingTrendVenue, string> = {
  All: 'all',
  VKB: VENUE_STRIP_LOCATIONS[0]!.locationId,
  Bea: VENUE_STRIP_LOCATIONS[1]!.locationId,
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function round2 (n: number): number {
  return Math.round(n * 100) / 100
}

function wdShort (ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const dow = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1)).getUTCDay()
  return WD[dow] ?? 'Day'
}

function meanOfDates (
  byDate: Map<string, number>,
  dates: string[],
): number | null {
  const samples = dates.map((d) => byDate.get(d)).filter((v): v is number => v != null && v > 0)
  if (!samples.length) return null
  return round2(samples.reduce((a, b) => a + b, 0) / samples.length)
}

function weekBoundsForEndDate (endDate: string): { weekStart: string; weekEnd: string; periodKey: string } {
  const periodKey = getIsoWeekFromYmd(endDate)
  const weekStart = isoWeekMondayYmd(periodKey) ?? endDate
  const weekEnd = addCalendarDaysYmd(weekStart, 6)
  return { weekStart, weekEnd, periodKey }
}

export async function buildRevenueTrend (
  db: Db,
  opts: { venueId: BriefingTrendVenue; endDate: string },
): Promise<BriefingRevenueTrendPayload> {
  const locationId = VENUE_TO_LOCATION[opts.venueId]
  const { weekStart, weekEnd, periodKey } = weekBoundsForEndDate(opts.endDate)

  // History for Avg26 same-weekday (~26×7 days) + LY window
  const histStart = addCalendarDaysYmd(weekStart, -27 * 7)
  const lyStart = addCalendarDaysYmd(weekStart, -370)
  const loadStart = histStart < lyStart ? histStart : lyStart

  const dayNodes = await loadPeriodDayNodesForRange(db, {
    locationId,
    startDate: loadStart,
    endDate: weekEnd,
  })
  const byDate = new Map(dayNodes.map((n) => [n.periodKey, round2(n.revenue?.exVat ?? 0)]))

  const days: BriefingRevenueTrendDay[] = []
  for (let i = 0; i < 7; i++) {
    const date = addCalendarDaysYmd(weekStart, i)
    const lyDate = addCalendarDaysYmd(date, -365)
    days.push({
      date,
      wd: wdShort(date),
      actual: byDate.has(date) ? (byDate.get(date) ?? null) : null,
      avg4: meanOfDates(byDate, sameWeekdayLookbackDates(date, 4)),
      avg26: meanOfDates(byDate, sameWeekdayLookbackDates(date, 26)),
      yearAgo: byDate.get(lyDate) ?? null,
    })
  }

  return {
    ok: true,
    venueId: opts.venueId,
    locationId,
    weekStart,
    weekEnd,
    periodKey,
    days,
    source: 'period-cache',
  }
}
