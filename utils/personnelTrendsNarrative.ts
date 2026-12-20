/**
 * @registry-id: personnelTrendsNarrative
 * @created: 2026-11-24T13:15:00.000Z
 * @last-modified: 2026-11-24T13:15:00.000Z
 * @description: Insights Personnel Trends — headcount/cost/hours/€/h + BE-needed €/h
 * @last-fix: [2026-11-24] Initial analysis for Insights Personnel Trends tab
 * @adr-ref: ADR-019, ADR-022
 *
 * @exports-to:
 * ✓ components/daily-ops/insights/PersonnelTrendsInsights.vue
 */

import type {
  AccountingPnlAnalyticsPoint,
  AccountingPnlAnalyticsStaffPoint,
} from '~/types/accounting-pnl-analytics'
import { breakEvenFromTotals } from '~/utils/accountingPnlBreakEvenMath'
import { formatAccountingPnlCompact } from '~/utils/accountingPnlFormat'
import { chartPeriodMedian } from '~/utils/dailyOpsStaffChartMedians'

export type PersonnelTrendsSection = {
  title: string
  body: string
}

function round1 (n: number): number {
  return Math.round(n * 10) / 10
}

function pctDelta (current: number, prior: number): number | null {
  if (!Number.isFinite(prior) || prior === 0) return null
  return round1(((current - prior) / Math.abs(prior)) * 100)
}

function dirPlain (pct: number): string {
  if (Math.abs(pct) < 1.5) return 'flat'
  return pct > 0 ? 'up' : 'down'
}

function findPriorYear (
  series: AccountingPnlAnalyticsPoint[],
  latest: AccountingPnlAnalyticsPoint,
): AccountingPnlAnalyticsPoint | null {
  const key = `${latest.year - 1}-${String(latest.month).padStart(2, '0')}`
  return series.find((p) => p.date === key) ?? null
}

function findPriorMonth (
  series: AccountingPnlAnalyticsPoint[],
  latest: AccountingPnlAnalyticsPoint,
): AccountingPnlAnalyticsPoint | null {
  const idx = series.findIndex((p) => p.date === latest.date)
  if (idx <= 0) return null
  return series[idx - 1] ?? null
}

/** BE €/h needed for zero profit at this month’s COGS/flex/fixed mix (ADR-019). */
export function neededLaborProdPerHour (
  row: AccountingPnlAnalyticsPoint,
  hours: number,
): number | null {
  if (!(hours > 0) || !(row.revenue > 0)) return null
  const fixedLabor = row.labor_contract + row.labor_additional
  const flexLabor = row.labor_flex + row.labor_zzp
  const be = breakEvenFromTotals(row.revenue, row.cogs, fixedLabor, flexLabor, row.fixed)
  if (be == null || !(be > 0)) return null
  return round1(be / hours)
}

export type PersonnelTrendsSnapshot = {
  latest: AccountingPnlAnalyticsPoint
  priorMonth: AccountingPnlAnalyticsPoint | null
  priorYear: AccountingPnlAnalyticsPoint | null
  latestStaff: AccountingPnlAnalyticsStaffPoint | null
  priorStaff: AccountingPnlAnalyticsStaffPoint | null
  laborProd: number | null
  priorLaborProd: number | null
  neededProd: number | null
  medianProd: number | null
}

export function buildPersonnelTrendsSnapshot (
  series: AccountingPnlAnalyticsPoint[],
  staffSeries: AccountingPnlAnalyticsStaffPoint[],
): PersonnelTrendsSnapshot | null {
  if (!series.length) return null
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date))
  const latest = sorted[sorted.length - 1]!
  const priorMonth = findPriorMonth(sorted, latest)
  const priorYear = findPriorYear(sorted, latest)
  const staffByDate = new Map(staffSeries.map((s) => [s.date, s]))
  const latestStaff = staffByDate.get(latest.date) ?? null
  const priorStaff = priorMonth ? staffByDate.get(priorMonth.date) ?? null : null

  const laborProd = latestStaff && latestStaff.hours > 0
    ? round1(latest.revenue / latestStaff.hours)
    : null
  const priorLaborProd = priorMonth && priorStaff && priorStaff.hours > 0
    ? round1(priorMonth.revenue / priorStaff.hours)
    : null
  const neededProd = latestStaff
    ? neededLaborProdPerHour(latest, latestStaff.hours)
    : null

  const prodRows = sorted.map((p) => {
    const s = staffByDate.get(p.date)
    const h = s?.hours ?? 0
    return { date: p.date, value: h > 0 ? p.revenue / h : 0 }
  })
  const med = chartPeriodMedian(prodRows)

  return {
    latest,
    priorMonth,
    priorYear,
    latestStaff,
    priorStaff,
    laborProd,
    priorLaborProd,
    neededProd,
    medianProd: med.sampleCount > 0 ? med.median : null,
  }
}

/** Plain-language analysis for Personnel Trends. */
export function buildPersonnelTrendsSections (
  series: AccountingPnlAnalyticsPoint[],
  staffSeries: AccountingPnlAnalyticsStaffPoint[],
): PersonnelTrendsSection[] {
  const snap = buildPersonnelTrendsSnapshot(series, staffSeries)
  if (!snap) return [{ title: 'Overall', body: 'No sealed months yet.' }]

  const {
    latest,
    priorMonth,
    priorYear,
    latestStaff,
    priorStaff,
    laborProd,
    priorLaborProd,
    neededProd,
    medianProd,
  } = snap

  const sections: PersonnelTrendsSection[] = []

  sections.push({
    title: 'Overall',
    body: `${latest.label}: staff costs ${formatAccountingPnlCompact(latest.labor)}`
      + (latest.labor_pct != null ? ` (${latest.labor_pct.toFixed(0)}% of sales)` : '')
      + (laborProd != null ? `, labor productivity €${Math.round(laborProd)}/h.` : '.'),
  })

  if (latestStaff && priorStaff && priorMonth) {
    const headPct = pctDelta(latestStaff.staff_count, priorStaff.staff_count)
    const costPct = pctDelta(latest.labor, priorMonth.labor)
    const hoursPct = pctDelta(latestStaff.hours, priorStaff.hours)
    const wageProxy = latestStaff.hours > 0 && priorStaff.hours > 0
      ? pctDelta(latest.labor / latestStaff.hours, priorMonth.labor / priorStaff.hours)
      : null

    const bits: string[] = []
    if (headPct != null) {
      bits.push(`Headcount ${dirPlain(headPct)} ${Math.abs(headPct).toFixed(0)}% (${priorStaff.staff_count} → ${latestStaff.staff_count}).`)
    }
    if (hoursPct != null) {
      bits.push(`Hours ${dirPlain(hoursPct)} ${Math.abs(hoursPct).toFixed(0)}%.`)
    }
    if (costPct != null) {
      bits.push(`Staff costs ${dirPlain(costPct)} ${Math.abs(costPct).toFixed(0)}%.`)
    }
    if (
      headPct != null
      && costPct != null
      && headPct < -3
      && Math.abs(costPct) < Math.abs(headPct) * 0.55
    ) {
      bits.push(
        `Fewer people had little cost relief`
        + (wageProxy != null && wageProxy > 2
          ? ` — loaded wage/h was ${dirPlain(wageProxy)} ${Math.abs(wageProxy).toFixed(0)}%.`
          : ' — remaining hours/cost mix offset the cut.'),
      )
    } else if (
      headPct != null
      && costPct != null
      && headPct > 3
      && costPct > headPct + 3
    ) {
      bits.push('Costs rose faster than headcount — wage mix or overtime is the driver.')
    }

    sections.push({
      title: 'Last month',
      body: bits.join(' ') || 'Little change vs last month.',
    })
  }

  if (priorYear) {
    const yoyCost = pctDelta(latest.labor, priorYear.labor)
    if (yoyCost != null) {
      sections.push({
        title: 'Year on Year (YoY)',
        body: `Staff costs ${dirPlain(yoyCost)} ${Math.abs(yoyCost).toFixed(0)}% vs ${priorYear.label} (${formatAccountingPnlCompact(priorYear.labor)} → ${formatAccountingPnlCompact(latest.labor)}).`,
      })
    }
  }

  if (latestStaff) {
    sections.push({
      title: 'Contracts (worked)',
      body: `FT ${latestStaff.ft}, Flex ${latestStaff.pt}, ZZP ${latestStaff.zzp} unique actives`
        + (priorStaff
          ? ` — last month FT ${priorStaff.ft}, Flex ${priorStaff.pt}, ZZP ${priorStaff.zzp}.`
          : '.'),
    })
  }

  if (laborProd != null) {
    const bits: string[] = [`Now €${Math.round(laborProd)}/h.`]
    if (medianProd != null) {
      const vsMed = pctDelta(laborProd, medianProd)
      if (vsMed != null) {
        bits.push(
          `History median €${Math.round(medianProd)}/h (${vsMed >= 0 ? '+' : ''}${vsMed.toFixed(0)}%).`,
        )
      }
    }
    if (priorLaborProd != null) {
      const mom = pctDelta(laborProd, priorLaborProd)
      if (mom != null) {
        bits.push(`Vs last month ${dirPlain(mom)} ${Math.abs(mom).toFixed(0)}%.`)
      }
    }
    if (neededProd != null) {
      const gap = laborProd - neededProd
      if (gap >= 5) {
        bits.push(
          `With current COGS/flex/fixed, break-even needs ~€${Math.round(neededProd)}/h — you are ~€${Math.round(gap)}/h above that.`,
        )
      } else if (gap <= -5) {
        bits.push(
          `With current COGS/flex/fixed, break-even needs ~€${Math.round(neededProd)}/h — about €${Math.round(Math.abs(gap))}/h short of profitable.`,
        )
      } else {
        bits.push(
          `Break-even needs ~€${Math.round(neededProd)}/h at this cost mix — roughly on the line.`,
        )
      }
    }
    sections.push({ title: 'Labor €/h', body: bits.join(' ') })
  }

  return sections
}
