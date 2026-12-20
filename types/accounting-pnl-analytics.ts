/**
 * @registry-id: accountingPnlAnalyticsTypes
 * @created: 2026-08-11T12:55:00.000Z
 * @last-modified: 2026-11-23T18:10:00.000Z
 * @description: Finance Analytics DTO — sealed monthly P&L series + narrative
 * @last-fix: [2026-11-23] Labor € splits: contract / flex / zzp / additional
 * @adr-ref: ADR-022, ADR-004
 *
 * @exports-to:
 * ✓ server/utils/accountingPnl/buildPnlAnalytics.ts
 * ✓ server/api/daily-ops/finance/analytics.get.ts
 * ✓ server/api/daily-ops/finance/analytics/staff.get.ts
 * ✓ pages/daily-ops/finance/analytics.vue
 * ✓ pages/daily-briefing/pnl.vue
 * ✓ components/daily-ops/finance/PnlAnalyticsTrendChart.vue
 */

import type { AccountingPnlVenueId } from '~/utils/accountingPnlData'

export type AccountingPnlAnalyticsVenue = AccountingPnlVenueId | 'combined'

export type AccountingPnlAnalyticsPoint = {
  date: string
  label: string
  year: number
  month: number
  revenue: number
  revenue_food: number
  revenue_bev: number
  labor: number
  /** FT lonen (salaris + overig lonen). */
  labor_contract: number
  /** Inhuur F&B / keuken / afwas / stewarding (flex PT pool). */
  labor_flex: number
  /** Inhuur overhead — ZZP / agency overhead bucket when present. */
  labor_zzp: number
  /** Sociale lasten + pensioen + labor overig. */
  labor_additional: number
  cogs: number
  cogs_food: number
  cogs_bev: number
  fixed: number
  result: number
  labor_pct: number | null
  cogs_pct: number | null
  result_pct: number | null
}

/** Unique active workers + gewerkt hours in the month (period-cache), split by contract. */
export type AccountingPnlAnalyticsStaffPoint = {
  date: string
  staff_count: number
  ft: number
  pt: number
  zzp: number
  hours: number
  hours_ft: number
  hours_pt: number
  hours_zzp: number
}

export type AccountingPnlAnalyticsVerdict = {
  headline: string
  bullets: string[]
}

export type AccountingPnlAnalyticsSeasonal = {
  month: number
  month_label: string
  current_year: number
  prior_year: number
  current_revenue: number
  prior_revenue: number
  revenue_pct: number | null
  note: string
}

export type AccountingPnlAnalyticsDto = {
  venue: AccountingPnlAnalyticsVenue
  range_label: string
  month_count: number
  series: AccountingPnlAnalyticsPoint[]
  staff_series: AccountingPnlAnalyticsStaffPoint[]
  verdict: AccountingPnlAnalyticsVerdict
  seasonal: AccountingPnlAnalyticsSeasonal[]
  latest: AccountingPnlAnalyticsPoint | null
  prior_month: AccountingPnlAnalyticsPoint | null
  prior_year_same_month: AccountingPnlAnalyticsPoint | null
}
