/**
 * @registry-id: pnlTopicNarrative
 * @created: 2026-11-23T18:26:00.000Z
 * @last-modified: 2026-11-24T12:35:00.000Z
 * @description: Briefing PnL topic blurbs — titled paragraphs MoM / Year on Year / median
 * @last-fix: [2026-11-24] Labor blurb: FT/Flex/ZZP headcount + Labor €/h
 * @adr-ref: ADR-022, ADR-023
 *
 * @exports-to:
 * ✓ pages/daily-briefing/pnl.vue
 * ✓ components/daily-ops/finance/PnlAnalyticsTrendChart.vue
 */

import type {
  AccountingPnlAnalyticsPoint,
  AccountingPnlAnalyticsStaffPoint,
} from '~/types/accounting-pnl-analytics'
import { formatAccountingPnlCompact } from '~/utils/accountingPnlFormat'
import {
  chartPeriodMedian,
  chartRollingMedianSeries,
  chartTrendSeries,
} from '~/utils/dailyOpsStaffChartMedians'

export type PnlTopicId = 'revenue' | 'cogs' | 'labor' | 'fixed' | 'result'

export type PnlNarrativeSection = {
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

function dirWord (pct: number, goodUp: boolean): string {
  if (Math.abs(pct) < 1.5) return 'flat'
  const up = pct > 0
  if (goodUp) return up ? 'up' : 'down'
  return up ? 'up (worse)' : 'down (better)'
}

function toneOverall (pctVsMedian: number | null, goodUp: boolean): string {
  if (pctVsMedian == null) return 'mixed'
  if (Math.abs(pctVsMedian) < 3) return 'steady'
  const better = goodUp ? pctVsMedian > 0 : pctVsMedian < 0
  if (better && Math.abs(pctVsMedian) >= 8) return 'strong'
  if (better) return 'healthy'
  if (Math.abs(pctVsMedian) >= 8) return 'soft'
  return 'a bit soft'
}

/** Sat + Sun count in calendar month (1–12). */
export function weekendDaysInMonth (year: number, month: number): number {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  let n = 0
  for (let d = 1; d <= days; d += 1) {
    const wd = new Date(Date.UTC(year, month - 1, d)).getUTCDay()
    if (wd === 0 || wd === 6) n += 1
  }
  return n
}

function seriesRows (
  series: AccountingPnlAnalyticsPoint[],
  pick: (p: AccountingPnlAnalyticsPoint) => number,
): Array<{ date: string; value: number }> {
  return series.map((p) => ({ date: p.date, value: pick(p) }))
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

function weekendSection (
  latest: AccountingPnlAnalyticsPoint,
  prior: AccountingPnlAnalyticsPoint | null,
): PnlNarrativeSection {
  const cur = weekendDaysInMonth(latest.year, latest.month)
  if (!prior) {
    return { title: 'Calendar', body: `${latest.label} has ${cur} weekend days.` }
  }
  const prev = weekendDaysInMonth(prior.year, prior.month)
  if (cur === prev) {
    return {
      title: 'Calendar',
      body: `${latest.label} has ${cur} weekend days — same as ${prior.label}.`,
    }
  }
  const delta = cur - prev
  return {
    title: 'Calendar',
    body: `${latest.label} has ${cur} weekend days (${delta > 0 ? '+' : ''}${delta} vs ${prior.label}).`,
  }
}

function overallSection (
  label: string,
  current: number,
  priorMonth: number | null,
  priorYear: number | null,
  rows: Array<{ date: string; value: number }>,
  goodUp: boolean,
): PnlNarrativeSection[] {
  const sections: PnlNarrativeSection[] = []
  const med = chartPeriodMedian(rows)
  const vsMed = med.sampleCount > 0 ? pctDelta(current, med.median) : null
  const tone = toneOverall(vsMed, goodUp)

  sections.push({
    title: 'Overall',
    body:
      `${label} is ${tone} at ${formatAccountingPnlCompact(current)}`
      + (vsMed != null
        ? ` (${vsMed >= 0 ? '+' : ''}${vsMed.toFixed(0)}% vs history median ${formatAccountingPnlCompact(med.median)}).`
        : '.'),
  })

  if (priorMonth != null) {
    const mom = pctDelta(current, priorMonth)
    if (mom != null) {
      sections.push({
        title: 'Last month',
        body: `${dirWord(mom, goodUp)} ${Math.abs(mom).toFixed(0)}% vs last month (${formatAccountingPnlCompact(priorMonth)} → ${formatAccountingPnlCompact(current)}).`,
      })
    }
  }

  if (priorYear != null) {
    const yoy = pctDelta(current, priorYear)
    if (yoy != null) {
      sections.push({
        title: 'Year on Year (YoY)',
        body: `${dirWord(yoy, goodUp)} ${Math.abs(yoy).toFixed(0)}% vs the same month last year (${formatAccountingPnlCompact(priorYear)} → ${formatAccountingPnlCompact(current)}).`,
      })
    }
  }

  const trend = chartTrendSeries(rows)
  if (trend.sampleCount >= 4 && Math.abs(trend.slopePerBucket) >= 200) {
    const slope = trend.slopePerBucket
    const gloss = goodUp
      ? (slope >= 0 ? 'improving' : 'drifting down')
      : (slope <= 0 ? 'easing' : 'climbing')
    sections.push({
      title: 'Trend',
      body: `About ${slope >= 0 ? '+' : ''}${formatAccountingPnlCompact(slope)} per month — ${gloss}.`,
    })
  }

  const rolling = chartRollingMedianSeries(rows, 'month', 365)
  const rollLast = [...rolling].reverse().find((p) => Number.isFinite(p.value))
  if (rollLast && med.sampleCount > 0) {
    const vsRoll = pctDelta(current, rollLast.value)
    if (vsRoll != null && Math.abs(vsRoll) >= 3) {
      sections.push({
        title: '12-month rolling',
        body: `Rolling median ${formatAccountingPnlCompact(rollLast.value)}; now ${vsRoll >= 0 ? '+' : ''}${vsRoll.toFixed(0)}% vs that line.`,
      })
    }
  }

  return sections
}

function foodBevSections (
  latest: AccountingPnlAnalyticsPoint,
  priorMonth: AccountingPnlAnalyticsPoint | null,
  series: AccountingPnlAnalyticsPoint[],
  kind: 'revenue' | 'cogs',
): PnlNarrativeSection[] {
  const foodKey = kind === 'revenue' ? 'revenue_food' : 'cogs_food'
  const bevKey = kind === 'revenue' ? 'revenue_bev' : 'cogs_bev'
  const foodTitle = kind === 'revenue' ? 'Kitchen (food)' : 'Food COGS'
  const bevTitle = kind === 'revenue' ? 'Drinks' : 'Beverage COGS'

  const foodRows = seriesRows(series, (p) => p[foodKey])
  const bevRows = seriesRows(series, (p) => p[bevKey])
  const foodMed = chartPeriodMedian(foodRows)
  const bevMed = chartPeriodMedian(bevRows)
  const foodNow = latest[foodKey]
  const bevNow = latest[bevKey]
  const foodVsMed = foodMed.sampleCount ? pctDelta(foodNow, foodMed.median) : null
  const bevVsMed = bevMed.sampleCount ? pctDelta(bevNow, bevMed.median) : null

  const out: PnlNarrativeSection[] = []

  if (foodVsMed != null) {
    const stable = Math.abs(foodVsMed) < 4
    out.push({
      title: foodTitle,
      body: stable
        ? `Stable vs median at ${formatAccountingPnlCompact(foodNow)}.`
        : `${foodVsMed >= 0 ? 'Above' : 'Below'} median by ${Math.abs(foodVsMed).toFixed(0)}% (${formatAccountingPnlCompact(foodNow)}).`,
    })
  }

  if (bevVsMed != null) {
    out.push({
      title: bevTitle,
      body: `${bevVsMed >= 0 ? 'Above' : 'Below'} median by ${Math.abs(bevVsMed).toFixed(0)}% (${formatAccountingPnlCompact(bevNow)}).`,
    })
  }

  if (priorMonth) {
    const foodMom = pctDelta(foodNow, priorMonth[foodKey])
    const bevMom = pctDelta(bevNow, priorMonth[bevKey])
    if (foodMom != null && bevMom != null && Math.abs(bevMom - foodMom) >= 4) {
      const eur = bevNow - priorMonth[bevKey]
      out.push({
        title: 'Food vs drinks',
        body: `Drinks moved ${bevMom >= 0 ? '+' : ''}${bevMom.toFixed(0)}% vs last month (${eur >= 0 ? '+' : ''}${formatAccountingPnlCompact(eur)}) while food was ${foodMom >= 0 ? '+' : ''}${foodMom.toFixed(0)}%.`,
      })
    }
  }

  return out
}

/** Titled paragraphs for a Briefing PnL topic card. */
export function buildPnlTopicNarrativeSections (
  topic: PnlTopicId,
  series: AccountingPnlAnalyticsPoint[],
  staffSeries: AccountingPnlAnalyticsStaffPoint[] = [],
): PnlNarrativeSection[] {
  if (!series.length) {
    return [{ title: 'Overall', body: 'No sealed months yet.' }]
  }
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date))
  const latest = sorted[sorted.length - 1]!
  const priorMonth = findPriorMonth(sorted, latest)
  const priorYear = findPriorYear(sorted, latest)
  const staffByDate = new Map(staffSeries.map((s) => [s.date, s]))
  const latestStaff = staffByDate.get(latest.date) ?? null
  const priorStaff = priorMonth ? staffByDate.get(priorMonth.date) ?? null : null

  const sections: PnlNarrativeSection[] = []

  if (topic === 'revenue') {
    sections.push(...overallSection(
      'Revenue',
      latest.revenue,
      priorMonth?.revenue ?? null,
      priorYear?.revenue ?? null,
      seriesRows(sorted, (p) => p.revenue),
      true,
    ))
    sections.push(...foodBevSections(latest, priorMonth, sorted, 'revenue'))
    sections.push(weekendSection(latest, priorMonth))
  } else if (topic === 'cogs') {
    sections.push(...overallSection(
      'COGS',
      latest.cogs,
      priorMonth?.cogs ?? null,
      priorYear?.cogs ?? null,
      seriesRows(sorted, (p) => p.cogs),
      false,
    ))
    sections.push(...foodBevSections(latest, priorMonth, sorted, 'cogs'))
    if (latest.cogs_pct != null) {
      sections.push({
        title: 'Share of sales',
        body: `COGS is ${latest.cogs_pct.toFixed(0)}% of sales.`,
      })
    }
  } else if (topic === 'labor') {
    sections.push(...overallSection(
      'Staff costs',
      latest.labor,
      priorMonth?.labor ?? null,
      priorYear?.labor ?? null,
      seriesRows(sorted, (p) => p.labor),
      false,
    ))
    sections.push({
      title: 'Contract mix (€)',
      body: `Contract ${formatAccountingPnlCompact(latest.labor_contract)}, flex ${formatAccountingPnlCompact(latest.labor_flex)}, ZZP ${formatAccountingPnlCompact(latest.labor_zzp)}, additional ${formatAccountingPnlCompact(latest.labor_additional)}.`
        + (latest.labor_pct != null ? ` Staff ${latest.labor_pct.toFixed(0)}% of sales.` : ''),
    })
    if (latestStaff) {
      sections.push({
        title: 'Headcount (worked)',
        body: `FT ${latestStaff.ft}, Flex ${latestStaff.pt}, ZZP ${latestStaff.zzp} (unique active this month)`
          + (priorStaff
            ? ` — vs last month FT ${priorStaff.ft}, Flex ${priorStaff.pt}, ZZP ${priorStaff.zzp}.`
            : '.'),
      })
      if (latestStaff.hours > 0) {
        const prod = Math.round(latest.revenue / latestStaff.hours)
        const priorProd = priorMonth && priorStaff && priorStaff.hours > 0
          ? Math.round(priorMonth.revenue / priorStaff.hours)
          : null
        sections.push({
          title: 'Labor €/h',
          body: `€${prod}/h (revenue ÷ gewerkt hours)`
            + (priorProd != null ? ` vs €${priorProd}/h last month.` : '.'),
        })
      }
    }
  } else if (topic === 'fixed') {
    sections.push(...overallSection(
      'Fixed',
      latest.fixed,
      priorMonth?.fixed ?? null,
      priorYear?.fixed ?? null,
      seriesRows(sorted, (p) => p.fixed),
      false,
    ))
  } else {
    sections.push(...overallSection(
      'Net result',
      latest.result,
      priorMonth?.result ?? null,
      priorYear?.result ?? null,
      seriesRows(sorted, (p) => p.result),
      true,
    ))
    if (latest.result_pct != null) {
      sections.push({
        title: 'Margin',
        body: `${latest.result_pct.toFixed(0)}% of sales.`,
      })
    }
    sections.push(weekendSection(latest, priorMonth))
  }

  return sections
}

/** Flat string (tests / fallback). */
export function buildPnlTopicNarrative (
  topic: PnlTopicId,
  series: AccountingPnlAnalyticsPoint[],
  staffSeries: AccountingPnlAnalyticsStaffPoint[] = [],
): string {
  return buildPnlTopicNarrativeSections(topic, series, staffSeries)
    .map((s) => `${s.title}: ${s.body}`)
    .join(' ')
}
