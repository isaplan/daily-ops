/**
 * @registry-id: dailyBriefingBuildPeakDayMonthlyInsight
 * @created: 2026-11-24T12:56:02.000Z
 * @last-modified: 2026-11-24T12:56:02.000Z
 * @description: Monthly count of days ≥ €10k inc VAT (Bea / VKB) + YoY € gap insight
 * @last-fix: [2026-11-24] Initial peak-day monthly insight from sealed revenue snapshots
 * @adr-ref: ADR-004, ADR-013, ADR-023
 * @exports-to:
 * ✓ server/api/daily-briefing/peak-day-insight.get.ts
 */
import type { Db } from 'mongodb'
import { amsterdamOpenRegisterBusinessDateYmd } from '~/utils/dailyOpsBusinessDate'
import { activeVenues } from '~/utils/venues'

/** Sealed snapshot locationIds — Lamour excluded. */
export const PEAK_DAY_LOCATIONS = activeVenues()
  .filter((v) => v.short === 'VKB' || v.short === 'BEA')
  .map((v) => ({
    locationId: v.locationId,
    venueId: (v.short === 'VKB' ? 'VKB' : 'Bea') as 'VKB' | 'Bea',
    label: v.name,
  }))

export type PeakDayVenueId = 'All' | 'VKB' | 'Bea'

/** Incl. VAT threshold (till-talk peak day). */
export const PEAK_DAY_INC_VAT_THRESHOLD = 10_000

export type PeakDayMonthRow = {
  month: string
  bea: number
  vkb: number
  total: number
  /** Same month prior year (null if no LY data). */
  beaLy: number | null
  vkbLy: number | null
  totalLy: number | null
}

export type PeakDayVenueSummary = {
  venueId: PeakDayVenueId
  label: string
  /** Peak days in compare window this year. */
  peakDays: number
  peakDaysLy: number
  deltaDays: number
  /** Sum of ≥threshold day revenue (inc VAT) this year / LY. */
  peakRevenue: number
  peakRevenueLy: number
  deltaPeakRevenue: number
  /** Est. gap from lost/gained peak days × current-year avg peak day. */
  estGapFromPeakDays: number
  tip: string
}

export type PeakDayMonthlyInsightPayload = {
  ok: true
  thresholdIncVat: number
  asOfBusinessDate: string
  /** Inclusive YMD window used for YoY (same MD range both years). */
  compareStartMd: string
  compareEndMd: string
  yearCurrent: number
  yearPrior: number
  months: PeakDayMonthRow[]
  summaries: Record<PeakDayVenueId, PeakDayVenueSummary>
}

function round0 (n: number): number {
  return Math.round(n)
}

function monthKey (ymd: string): string {
  return ymd.slice(0, 7)
}

function mdOf (ymd: string): string {
  return ymd.slice(5)
}

function tipFor (
  venueId: PeakDayVenueId,
  deltaDays: number,
  deltaPeakRevenue: number,
): string {
  const eur = new Intl.NumberFormat('nl-NL', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.abs(deltaPeakRevenue))
  if (venueId === 'Bea') {
    if (deltaDays >= 0) {
      return `Peak days are up vs LY — if revenue still soft, look at weekdays (not €10k+ weekends).`
    }
    return `Fewer €10k+ days vs LY (~${eur} less in peak-day revenue). Check Fri–Sat pace.`
  }
  if (venueId === 'VKB') {
    if (deltaDays < 0) {
      return `Main drag: ${Math.abs(deltaDays)} fewer €10k+ days vs LY (~${eur} peak-day gap). Weekends + monster days first.`
    }
    return `Peak-day count holds vs LY — look elsewhere for softness.`
  }
  if (deltaDays < 0) {
    return `Combined: ${Math.abs(deltaDays)} fewer €10k+ days YoY (~${eur} peak-day revenue). Mostly Van Kinsbergen.`
  }
  return `Combined peak-day count is flat/up vs LY.`
}

type DayAgg = { loc: 'Bea' | 'VKB'; ymd: string; revInc: number }

export async function buildPeakDayMonthlyInsight (
  db: Db,
  opts?: { asOfBusinessDate?: string; thresholdIncVat?: number },
): Promise<PeakDayMonthlyInsightPayload> {
  const asOf = opts?.asOfBusinessDate ?? amsterdamOpenRegisterBusinessDateYmd()
  const threshold = opts?.thresholdIncVat ?? PEAK_DAY_INC_VAT_THRESHOLD
  const yearCurrent = Number(asOf.slice(0, 4))
  const yearPrior = yearCurrent - 1
  const endMd = mdOf(asOf)
  const startYmd = `${yearPrior}-01-01`
  const endYmd = asOf

  const locationIds = PEAK_DAY_LOCATIONS.map((l) => l.locationId)
  const locById = new Map(PEAK_DAY_LOCATIONS.map((l) => [l.locationId, l.venueId]))

  const raw = await db
    .collection('daily_ops_snapshot_section_revenue')
    .aggregate<{ _id: { d: string; loc: string }; revInc: number }>([
      {
        $match: {
          locationId: { $in: locationIds },
          businessDate: { $gte: startYmd, $lte: endYmd },
        },
      },
      {
        $group: {
          _id: { d: '$businessDate', loc: '$locationId' },
          revInc: { $max: { $ifNull: ['$totals.inc_vat', 0] } },
        },
      },
    ])
    .toArray()

  const days: DayAgg[] = []
  for (const r of raw) {
    const venue = locById.get(r._id.loc)
    if (!venue) continue
    days.push({ loc: venue, ymd: r._id.d, revInc: Number(r.revInc) || 0 })
  }

  const allPeak = days.filter((d) => d.revInc >= threshold)

  /** YoY window: Jan 1 → asOf MD, both years. */
  const inCompareWindow = (ymd: string): boolean => {
    const y = Number(ymd.slice(0, 4))
    const md = mdOf(ymd)
    return (y === yearCurrent || y === yearPrior) && md >= '01-01' && md <= endMd
  }

  const comparePeak = allPeak.filter((d) => inCompareWindow(d.ymd))

  const monthSet = new Set<string>()
  for (const d of days) {
    const y = Number(d.ymd.slice(0, 4))
    if (y === yearCurrent || y === yearPrior) monthSet.add(monthKey(d.ymd))
  }
  const monthsSorted = [...monthSet].sort()

  const countPeakInMonth = (month: string, loc: 'Bea' | 'VKB', throughMd?: string): number =>
    allPeak.filter((d) => {
      if (monthKey(d.ymd) !== month || d.loc !== loc) return false
      if (throughMd != null && mdOf(d.ymd) > throughMd) return false
      return true
    }).length

  const months: PeakDayMonthRow[] = monthsSorted.map((month) => {
    const y = Number(month.slice(0, 4))
    const isCurrentMonth = month === asOf.slice(0, 7)
    const throughMd = isCurrentMonth ? endMd : undefined
    const bea = countPeakInMonth(month, 'Bea', throughMd)
    const vkb = countPeakInMonth(month, 'VKB', throughMd)
    const lyMonth = y === yearCurrent ? `${yearPrior}-${month.slice(5)}` : null
    const beaLy =
      lyMonth != null ? countPeakInMonth(lyMonth, 'Bea', isCurrentMonth ? endMd : undefined) : null
    const vkbLy =
      lyMonth != null ? countPeakInMonth(lyMonth, 'VKB', isCurrentMonth ? endMd : undefined) : null
    return {
      month,
      bea,
      vkb,
      total: bea + vkb,
      beaLy,
      vkbLy,
      totalLy: beaLy != null && vkbLy != null ? beaLy + vkbLy : null,
    }
  })

  function venueStats (loc: 'Bea' | 'VKB' | 'All'): PeakDayVenueSummary {
    const cur = comparePeak.filter(
      (d) => Number(d.ymd.slice(0, 4)) === yearCurrent && (loc === 'All' || d.loc === loc),
    )
    const ly = comparePeak.filter(
      (d) => Number(d.ymd.slice(0, 4)) === yearPrior && (loc === 'All' || d.loc === loc),
    )
    const peakDaysN = cur.length
    const peakDaysLy = ly.length
    const deltaDays = peakDaysN - peakDaysLy
    const peakRevenue = round0(cur.reduce((s, d) => s + d.revInc, 0))
    const peakRevenueLy = round0(ly.reduce((s, d) => s + d.revInc, 0))
    const deltaPeakRevenue = peakRevenue - peakRevenueLy
    const avgPeak = peakDaysN > 0 ? peakRevenue / peakDaysN : peakRevenueLy > 0 && peakDaysLy > 0 ? peakRevenueLy / peakDaysLy : threshold
    const estGapFromPeakDays = round0(deltaDays * avgPeak)
    const venueId: PeakDayVenueId = loc === 'All' ? 'All' : loc
    const label = loc === 'All' ? 'Total' : loc === 'Bea' ? 'Bar Bea' : 'Van Kinsbergen'
    return {
      venueId,
      label,
      peakDays: peakDaysN,
      peakDaysLy,
      deltaDays,
      peakRevenue,
      peakRevenueLy,
      deltaPeakRevenue,
      estGapFromPeakDays,
      tip: tipFor(venueId, deltaDays, deltaPeakRevenue),
    }
  }

  return {
    ok: true,
    thresholdIncVat: threshold,
    asOfBusinessDate: asOf,
    compareStartMd: '01-01',
    compareEndMd: endMd,
    yearCurrent,
    yearPrior,
    months,
    summaries: {
      All: venueStats('All'),
      VKB: venueStats('VKB'),
      Bea: venueStats('Bea'),
    },
  }
}
