/**
 * @registry-id: dailyBriefingBuildDayGlance
 * @created: 2026-11-07T19:55:00.000Z
 * @last-modified: 2026-11-08T13:05:00.000Z
 * @description: Map venue-strip + revenue averages → Briefing Today/Yesterday glance
 * @last-fix: [2026-11-08] Avg4 = trailing 4 same weekdays (match revenue-trend chart)
 * @adr-ref: ADR-004, ADR-010, ADR-013, ADR-020, ADR-023
 * @exports-to:
 * ✓ server/api/daily-briefing/day-glance.get.ts
 */
import type { Db } from 'mongodb'
import type { VenueStripCardDto } from '~/types/daily-ops-dashboard'
import { parseDailyOpsMetricsQuery } from '~/server/utils/dailyOpsMetrics/context'
import { fetchRevenueAverages } from '~/server/utils/dailyOpsMetrics/fetchRevenueAverages'
import { assembleVenueStripFromPeriodCache } from '~/server/utils/dailyOpsPeriodCache/assembleDashboardBundleFromPeriodCache'
import { isOpenRegisterTodayContext } from '~/server/utils/dailyOpsSnapshot/loadDashboardBundleForGet'
import { buildVenueStripResponse } from '~/server/utils/dailyOpsVenueStrip'

export type BriefingDayPeriod = 'today' | 'yesterday'

export type BriefingDayGlanceVenue = {
  venueId: 'All' | 'VKB' | 'Bea'
  /** Ex VAT (SSOT headline). */
  revenue: number
  /** Incl VAT (display aid only). */
  revenueIncVat: number
  food: number
  beverage: number
  laborCostTotal: number
  laborCostKitchen: number
  laborCostService: number
  laborCostOther: number
  laborPct: number | null
  prodTotal: number | null
  prodKitchen: number | null
  prodService: number | null
  avg4Revenue: number | null
  yearAgoRevenue: number | null
  hasRevenue: boolean
  hasLabor: boolean
}

export type BriefingDayGlancePayload = {
  ok: true
  period: BriefingDayPeriod
  businessDate: string
  isLive: boolean
  lastUpdatedAt: string
  venues: Record<'All' | 'VKB' | 'Bea', BriefingDayGlanceVenue>
}

function round2 (n: number): number {
  return Math.round(n * 100) / 100
}

function mapVenueKey (locationName: string): 'VKB' | 'Bea' | null {
  const n = locationName.toLowerCase()
  if (n.includes('kinsbergen') || n === 'vkb') return 'VKB'
  if (n.includes('bea')) return 'Bea'
  return null
}

function emptyVenue (venueId: 'All' | 'VKB' | 'Bea'): BriefingDayGlanceVenue {
  return {
    venueId,
    revenue: 0,
    revenueIncVat: 0,
    food: 0,
    beverage: 0,
    laborCostTotal: 0,
    laborCostKitchen: 0,
    laborCostService: 0,
    laborCostOther: 0,
    laborPct: null,
    prodTotal: null,
    prodKitchen: null,
    prodService: null,
    avg4Revenue: null,
    yearAgoRevenue: null,
    hasRevenue: false,
    hasLabor: false,
  }
}

function fromStripCard (
  venueId: 'VKB' | 'Bea',
  card: VenueStripCardDto,
  avg4: number | null,
  yearAgo: number | null,
): BriefingDayGlanceVenue {
  const laborPct =
    card.labor.all.laborPctOfRevenue != null
      ? card.labor.all.laborPctOfRevenue
      : card.revenue.total > 0 && card.labor.all.loaded > 0
        ? round2((card.labor.all.loaded / card.revenue.total) * 100)
        : null
  return {
    venueId,
    revenue: round2(card.revenue.total),
    revenueIncVat: round2(card.revenue.totalIncVat),
    food: round2(card.revenue.food),
    beverage: round2(card.revenue.beverage),
    laborCostTotal: round2(card.labor.all.loaded),
    laborCostKitchen: round2(card.labor.keuken.loaded),
    laborCostService: round2(card.labor.bediening.loaded),
    laborCostOther: round2(card.labor.other.loaded),
    laborPct,
    prodTotal: card.productivity.totalPerHour,
    prodKitchen: card.productivity.keukenPerHour,
    prodService: card.productivity.bedieningPerHour,
    avg4Revenue: avg4 != null && avg4 > 0 ? round2(avg4) : null,
    yearAgoRevenue: yearAgo != null && yearAgo > 0 ? round2(yearAgo) : null,
    hasRevenue: card.coverage.hasRevenue || card.revenue.total > 0,
    hasLabor: card.coverage.hasLabor || card.labor.all.hours > 0,
  }
}

function sumVenues (a: BriefingDayGlanceVenue, b: BriefingDayGlanceVenue): BriefingDayGlanceVenue {
  const revenue = round2(a.revenue + b.revenue)
  const revenueIncVat = round2(a.revenueIncVat + b.revenueIncVat)
  const laborCostTotal = round2(a.laborCostTotal + b.laborCostTotal)
  const food = round2(a.food + b.food)
  const beverage = round2(a.beverage + b.beverage)
  const laborCostKitchen = round2(a.laborCostKitchen + b.laborCostKitchen)
  const laborCostService = round2(a.laborCostService + b.laborCostService)
  const laborCostOther = round2(a.laborCostOther + b.laborCostOther)
  const hoursProxy =
    (a.prodTotal && a.prodTotal > 0 ? a.revenue / a.prodTotal : 0) +
    (b.prodTotal && b.prodTotal > 0 ? b.revenue / b.prodTotal : 0)
  const kitHours =
    (a.prodKitchen && a.prodKitchen > 0 ? a.food / a.prodKitchen : 0) +
    (b.prodKitchen && b.prodKitchen > 0 ? b.food / b.prodKitchen : 0)
  const svcHours =
    (a.prodService && a.prodService > 0 ? a.beverage / a.prodService : 0) +
    (b.prodService && b.prodService > 0 ? b.beverage / b.prodService : 0)
  return {
    venueId: 'All',
    revenue,
    revenueIncVat,
    food,
    beverage,
    laborCostTotal,
    laborCostKitchen,
    laborCostService,
    laborCostOther,
    laborPct: revenue > 0 ? round2((laborCostTotal / revenue) * 100) : null,
    prodTotal: hoursProxy > 0 ? Math.round(revenue / hoursProxy) : null,
    prodKitchen: kitHours > 0 ? Math.round(food / kitHours) : null,
    prodService: svcHours > 0 ? Math.round(beverage / svcHours) : null,
    avg4Revenue:
      a.avg4Revenue != null || b.avg4Revenue != null
        ? round2((a.avg4Revenue ?? 0) + (b.avg4Revenue ?? 0))
        : null,
    yearAgoRevenue:
      a.yearAgoRevenue != null || b.yearAgoRevenue != null
        ? round2((a.yearAgoRevenue ?? 0) + (b.yearAgoRevenue ?? 0))
        : null,
    hasRevenue: a.hasRevenue || b.hasRevenue,
    hasLabor: a.hasLabor || b.hasLabor,
  }
}

export async function buildDayGlance (
  db: Db,
  period: BriefingDayPeriod,
): Promise<BriefingDayGlancePayload> {
  const ctx = parseDailyOpsMetricsQuery({ period })
  const isLive = isOpenRegisterTodayContext(ctx)

  const strip = isLive
    ? await buildVenueStripResponse(db, ctx)
    : await assembleVenueStripFromPeriodCache(db, ctx)

  // Avg4 SSOT with chart: trailing 4 same weekdays (Daily Ops strip stays at 6)
  const averages = await fetchRevenueAverages(db, { period, weekdayLookback: 4 })
  const avgByLoc = new Map(
    (averages.byVenue ?? []).map((v) => [
      v.locationId,
      {
        avg4: v.average?.revenue ?? null,
        yearAgo: v.yearAgo?.revenue ?? null,
      },
    ]),
  )

  let vkb = emptyVenue('VKB')
  let bea = emptyVenue('Bea')
  for (const card of strip.venues ?? []) {
    const key = mapVenueKey(card.locationName)
    if (!key) continue
    const cmp = avgByLoc.get(card.locationId) ?? { avg4: null, yearAgo: null }
    const mapped = fromStripCard(key, card, cmp.avg4, cmp.yearAgo)
    if (key === 'VKB') vkb = mapped
    else bea = mapped
  }

  // Prefer combined averages for All when present
  const all = sumVenues(vkb, bea)
  if (averages.combined?.average?.revenue != null) {
    all.avg4Revenue = round2(averages.combined.average.revenue)
  }
  if (averages.combined?.yearAgo?.revenue != null) {
    all.yearAgoRevenue = round2(averages.combined.yearAgo.revenue)
  }

  return {
    ok: true,
    period,
    businessDate: ctx.startDate,
    isLive,
    lastUpdatedAt: new Date().toISOString(),
    venues: { All: all, VKB: vkb, Bea: bea },
  }
}
