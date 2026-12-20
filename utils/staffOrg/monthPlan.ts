/**
 * @registry-id: staffOrgMonthPlan
 * @created: 2026-11-24T16:50:00.000Z
 * @last-modified: 2026-12-01T15:50:00.000Z
 * @description: Normalize venue month plans; averages → locationTargets
 * @last-fix: [2026-12-01] Base = sealed same-month (LY fallback) — docs only
 * @adr-ref: ADR-016
 *
 * @exports-to:
 * ✓ components/staffOrg/StaffOrgPeriodPlanAside.vue
 * ✓ components/staffOrg/StaffOrgTeamBuilder.vue
 * ✓ server/utils/staffOrg/scenarioRepo.ts
 * ✓ pages/staff-org/[id].vue
 */

import type {
  StaffOrgLocationTargets,
  StaffOrgMonthPlanRow,
  StaffOrgVenueMonthPlan,
} from '~/types/staff-org'
import {
  DEFAULT_LABOR_PCT_BAD_MIN,
  DEFAULT_LABOR_PCT_GREAT_MAX,
  DEFAULT_MIN_LABOR_PRODUCTIVITY,
  normalizeLocationTargets,
} from '~/utils/staffOrg/locationTargets'

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

export function isValidPlanMonth (month: string): boolean {
  return MONTH_RE.test(String(month || '').trim())
}

/** LY fallback when selected month has no sealed Finance: 2026-03 → 2025-03. */
export function priorYearMonth (month: string): string {
  const m = String(month || '').trim()
  if (!isValidPlanMonth(m)) return ''
  const y = Number(m.slice(0, 4)) - 1
  return `${y}${m.slice(4)}`
}

export function computeTargetFromPrior (priorRevenue: number, growthPct: number): number {
  const p = Number.isFinite(priorRevenue) ? Math.max(0, priorRevenue) : 0
  const g = Number.isFinite(growthPct) ? growthPct : 0
  return Math.round(p * (1 + g / 100))
}

export function normalizeMonthPlanRow (
  raw: Partial<StaffOrgMonthPlanRow> | null | undefined,
  defaultGrowthPct = 0,
  defaultProd = DEFAULT_MIN_LABOR_PRODUCTIVITY,
): StaffOrgMonthPlanRow | null {
  const month = String(raw?.month || '').trim()
  if (!isValidPlanMonth(month)) return null
  const priorRevenue = Math.max(0, Number(raw?.priorRevenue) || 0)
  const growthPct = Number.isFinite(Number(raw?.growthPct))
    ? Number(raw?.growthPct)
    : defaultGrowthPct
  const targetFromGrowth = computeTargetFromPrior(priorRevenue, growthPct)
  const targetRevenue = Number.isFinite(Number(raw?.targetRevenue))
    ? Math.max(0, Number(raw?.targetRevenue))
    : targetFromGrowth
  const targetProdEurPerHour = Number.isFinite(Number(raw?.targetProdEurPerHour))
    ? Math.max(1, Number(raw?.targetProdEurPerHour))
    : defaultProd
  return {
    month,
    priorRevenue,
    growthPct,
    targetRevenue,
    targetProdEurPerHour,
    selected: raw?.selected !== false,
  }
}

function clampPctBand (n: unknown, fallback: number): number {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return fallback
  return Math.round(Math.min(100, v) * 10) / 10
}

export function normalizeVenueMonthPlan (
  raw: Partial<StaffOrgVenueMonthPlan> | null | undefined,
  locationId: string,
): StaffOrgVenueMonthPlan {
  const lid = String(raw?.locationId || locationId || '').trim()
  const defaultGrowthPct = Number.isFinite(Number(raw?.defaultGrowthPct))
    ? Number(raw?.defaultGrowthPct)
    : 0
  const defaultProdEurPerHour = Number.isFinite(Number(raw?.defaultProdEurPerHour))
    && Number(raw?.defaultProdEurPerHour) > 0
    ? Math.round(Number(raw!.defaultProdEurPerHour) * 10) / 10
    : DEFAULT_MIN_LABOR_PRODUCTIVITY
  let laborPctGreatMax = clampPctBand(raw?.laborPctGreatMax, DEFAULT_LABOR_PCT_GREAT_MAX)
  let laborPctBadMin = clampPctBand(raw?.laborPctBadMin, DEFAULT_LABOR_PCT_BAD_MIN)
  if (laborPctGreatMax > laborPctBadMin) {
    laborPctGreatMax = DEFAULT_LABOR_PCT_GREAT_MAX
    laborPctBadMin = DEFAULT_LABOR_PCT_BAD_MIN
  }
  const seen = new Set<string>()
  const months: StaffOrgMonthPlanRow[] = []
  for (const row of Array.isArray(raw?.months) ? raw!.months! : []) {
    const n = normalizeMonthPlanRow(row, defaultGrowthPct, defaultProdEurPerHour)
    if (!n || seen.has(n.month)) continue
    seen.add(n.month)
    months.push(n)
  }
  months.sort((a, b) => a.month.localeCompare(b.month))
  return {
    locationId: lid,
    defaultGrowthPct,
    defaultProdEurPerHour,
    laborPctGreatMax,
    laborPctBadMin,
    months,
  }
}

export function normalizeMonthPlans (
  raw: StaffOrgVenueMonthPlan[] | null | undefined,
  locationIds: string[],
): StaffOrgVenueMonthPlan[] {
  const byId = new Map<string, StaffOrgVenueMonthPlan>()
  for (const p of Array.isArray(raw) ? raw : []) {
    const lid = String(p?.locationId || '').trim()
    if (!lid) continue
    byId.set(lid, normalizeVenueMonthPlan(p, lid))
  }
  return locationIds
    .map((id) => String(id || '').trim())
    .filter(Boolean)
    .map((id) => byId.get(id) || normalizeVenueMonthPlan(null, id))
}

export type StaffOrgMonthPlanAverages = {
  selectedCount: number
  avgTargetRevenue: number
  avgPriorRevenue: number
  avgGrowthPct: number
  avgProdEurPerHour: number
  /** Hours budget from avg revenue / avg €/h (board labor hours). */
  hoursBudget: number
}

export function averageSelectedMonths (plan: StaffOrgVenueMonthPlan | null | undefined): StaffOrgMonthPlanAverages {
  const selected = (plan?.months || []).filter((m) => m.selected)
  const n = selected.length
  if (n === 0) {
    return {
      selectedCount: 0,
      avgTargetRevenue: 0,
      avgPriorRevenue: 0,
      avgGrowthPct: plan?.defaultGrowthPct ?? 0,
      avgProdEurPerHour: DEFAULT_MIN_LABOR_PRODUCTIVITY,
      hoursBudget: 0,
    }
  }
  const avgTargetRevenue = Math.round(
    selected.reduce((s, m) => s + m.targetRevenue, 0) / n,
  )
  const avgPriorRevenue = Math.round(
    selected.reduce((s, m) => s + m.priorRevenue, 0) / n,
  )
  const avgGrowthPct =
    Math.round((selected.reduce((s, m) => s + m.growthPct, 0) / n) * 10) / 10
  const avgProdEurPerHour =
    Math.round((selected.reduce((s, m) => s + m.targetProdEurPerHour, 0) / n) * 10) / 10
  const hoursBudget =
    avgProdEurPerHour > 0 ? Math.round(avgTargetRevenue / avgProdEurPerHour) : 0
  return {
    selectedCount: n,
    avgTargetRevenue,
    avgPriorRevenue,
    avgGrowthPct,
    avgProdEurPerHour,
    hoursBudget,
  }
}

/**
 * Merge month-plan averages into locationTargets for selected venues.
 * Only overwrites estimatedMonthlyRevenue / minLaborProductivity when selectedCount > 0.
 */
export function applyMonthPlanAveragesToTargets (
  targets: StaffOrgLocationTargets[],
  monthPlans: StaffOrgVenueMonthPlan[],
): StaffOrgLocationTargets[] {
  const planById = new Map(monthPlans.map((p) => [p.locationId, p]))
  const base = normalizeLocationTargets(targets)
  return base.map((t) => {
    const plan = planById.get(t.locationId)
    if (!plan) return t
    const avg = averageSelectedMonths(plan)
    const withBands: StaffOrgLocationTargets = {
      ...t,
      laborPctGreatMax: plan.laborPctGreatMax,
      laborPctBadMin: plan.laborPctBadMin,
    }
    if (avg.selectedCount === 0) return withBands
    return {
      ...withBands,
      estimatedMonthlyRevenue: avg.avgTargetRevenue,
      minLaborProductivity: avg.avgProdEurPerHour,
    }
  })
}

/** Horizon of selectable months (inclusive) for the picker. */
export function buildMonthPickerOptions (
  fromMonth = '2025-01',
  toMonth = '2026-12',
): string[] {
  if (!isValidPlanMonth(fromMonth) || !isValidPlanMonth(toMonth)) return []
  const out: string[] = []
  let y = Number(fromMonth.slice(0, 4))
  let m = Number(fromMonth.slice(5, 7))
  const endY = Number(toMonth.slice(0, 4))
  const endM = Number(toMonth.slice(5, 7))
  while (y < endY || (y === endY && m <= endM)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
  }
  return out
}

export function formatPlanMonthLabel (month: string): string {
  if (!isValidPlanMonth(month)) return month
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1))
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}
