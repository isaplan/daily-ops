/**
 * @registry-id: staffOrgProductivity
 * @created: 2026-07-22T22:45:00.000Z
 * @last-modified: 2026-11-30T20:30:00.000Z
 * @description: Weekly revenue + FT hour budget; day-aware via weekday rev shares
 * @last-fix: [2026-11-30] Prefer under-gap (need PT/ZZP to hit min €/h)
 * @adr-ref: ADR-016
 *
 * @exports-to:
 * ✓ components/staffOrg/StaffOrgBoard.vue
 * ✓ components/staffOrg/StaffOrgMetricsBar.vue
 * ✓ components/staffOrg/StaffOrgVenueBudgetCard.vue
 */

import type {
  StaffOrgAssignment,
  StaffOrgLocationTargets,
  StaffOrgPlacement,
  StaffOrgRole,
  StaffOrgRosterMember,
  StaffOrgTeam,
  StaffOrgWeekday,
} from '~/types/staff-org'
import { STAFF_ORG_WEEKS_PER_MONTH } from '~/types/staff-org'
import {
  isContractFtMember,
  revenueTeamForStaffTeam,
  sumFtPlacementHours,
} from '~/utils/staffOrg/contractLabor'

export type StaffOrgWeekdayShareInput = {
  weekday: StaffOrgWeekday
  share: number
}

export type StaffOrgProductivityView = {
  monthlyRevenue: number
  weeklyRevenue: number
  /** Team slice of monthly (keuken = food; bediening/bar = beverage pot). */
  teamMonthlyRevenue: number
  teamWeeklyRevenue: number
  keukenRevenueShare: number
  bedieningRevenueShare: number
  minLaborProductivity: number
  /** Max FT hours this week to still hit min €/h (on team weekly rev). */
  hourBudget: number | null
  plannedHours: number
  /**
   * Day-aware gap: −under when lean (need PT/ZZP toward min €/h);
   * +over only when day overages dominate.
   */
  hoursOverBudget: number | null
  /** Hours above per-day budgets (sum of daily overages). */
  hoursOverDayBudgets: number
  /** Hours still available on days under their day budget. */
  hoursUnderDayBudgets: number
  /** week hourBudget − planned FT hours (≥0) — flex hours to hit min €/h. */
  hoursToMinProductivity: number | null
  /** Weekdays with FT hours where day €/h &lt; min. */
  daysBelowMinProductivity: number
  daysWithFtHours: number
  impliedProductivity: number | null
  meetsMinProductivity: boolean | null
}

export function weeklyRevenueFromMonthly (monthly: number): number {
  if (!Number.isFinite(monthly) || monthly <= 0) return 0
  return monthly / STAFF_ORG_WEEKS_PER_MONTH
}

export function teamRevenueShare (
  t: StaffOrgLocationTargets | undefined,
  team: StaffOrgTeam | 'all',
): number {
  if (!t || team === 'all') return 1
  const pot = revenueTeamForStaffTeam(team)
  return pot === 'keuken'
    ? (t.keukenRevenueShare ?? 0.5)
    : (t.bedieningRevenueShare ?? 0.5)
}

function ftHoursByWeekday (args: {
  locationId: string
  placements: StaffOrgPlacement[]
  roster: StaffOrgRosterMember[]
  orgAssignments?: StaffOrgAssignment[]
  team?: StaffOrgTeam
}): number[] {
  const rosterById = new Map(args.roster.map((m) => [m.memberId, m]))
  const roleByKey = new Map<string, StaffOrgRole>()
  for (const a of args.orgAssignments ?? []) {
    roleByKey.set(`${a.memberId}|${a.locationId}|${a.team}`, a.role)
  }
  const byWd = new Array(7).fill(0) as number[]
  for (const p of args.placements) {
    if (p.locationId !== args.locationId) continue
    if (args.team != null && p.team !== args.team) continue
    const member = rosterById.get(p.memberId)
    if (!member) continue
    const role = roleByKey.get(`${p.memberId}|${p.locationId}|${p.team}`)
    if (!isContractFtMember(member, role)) continue
    const h = typeof p.hours === 'number' && Number.isFinite(p.hours) ? p.hours : 0
    const wd = p.weekday
    if (wd >= 0 && wd <= 6) byWd[wd]! += h
  }
  return byWd
}

function normalizeShares (shares: StaffOrgWeekdayShareInput[] | undefined): number[] {
  const out = new Array(7).fill(0) as number[]
  for (const s of shares ?? []) {
    if (s.weekday < 0 || s.weekday > 6) continue
    out[s.weekday]! += Math.max(0, s.share)
  }
  const sum = out.reduce((a, b) => a + b, 0)
  if (sum < 0.01) return new Array(7).fill(1 / 7) as number[]
  return out.map((x) => x / sum)
}

export function buildProductivityView (args: {
  locationId: string
  targets: StaffOrgLocationTargets[]
  placements: StaffOrgPlacement[]
  roster?: StaffOrgRosterMember[]
  orgAssignments?: StaffOrgAssignment[]
  /** If set, only count this team's hours + team revenue slice. */
  team?: StaffOrgTeam
  /** Period-plan weekday rev mix (Mon=0…Sun=6). */
  weekdayShares?: StaffOrgWeekdayShareInput[]
}): StaffOrgProductivityView {
  const t = args.targets.find((x) => x.locationId === args.locationId)
  const monthlyRevenue = t?.estimatedMonthlyRevenue ?? 0
  const minLaborProductivity = t?.minLaborProductivity ?? 0
  const keukenRevenueShare = t?.keukenRevenueShare ?? 0.5
  const bedieningRevenueShare = t?.bedieningRevenueShare ?? 0.5
  const share = teamRevenueShare(t, args.team ?? 'all')
  const teamMonthlyRevenue = monthlyRevenue * share
  const weeklyRevenue = weeklyRevenueFromMonthly(monthlyRevenue)
  const teamWeeklyRevenue = weeklyRevenueFromMonthly(teamMonthlyRevenue)

  const plannedHours = args.roster
    ? sumFtPlacementHours({
        locationId: args.locationId,
        placements: args.placements,
        roster: args.roster,
        orgAssignments: args.orgAssignments,
        team: args.team,
      })
    : args.placements
      .filter((p) =>
        p.locationId === args.locationId
        && (args.team == null || p.team === args.team),
      )
      .reduce((s, p) => s + (typeof p.hours === 'number' ? p.hours : 0), 0)

  const budgetBase = args.team != null ? teamWeeklyRevenue : weeklyRevenue
  const hourBudget = minLaborProductivity > 0 && budgetBase > 0
    ? Math.round((budgetBase / minLaborProductivity) * 10) / 10
    : null

  const impliedProductivity = plannedHours > 0 && budgetBase > 0
    ? Math.round((budgetBase / plannedHours) * 10) / 10
    : null

  const round1 = (n: number) => Math.round(n * 10) / 10
  let hoursOverDayBudgets = 0
  let hoursUnderDayBudgets = 0
  let daysBelowMinProductivity = 0
  let daysWithFtHours = 0

  if (minLaborProductivity > 0 && budgetBase > 0 && args.roster) {
    const shares = normalizeShares(args.weekdayShares)
    const ftByWd = ftHoursByWeekday({
      locationId: args.locationId,
      placements: args.placements,
      roster: args.roster,
      orgAssignments: args.orgAssignments,
      team: args.team,
    })
    for (let wd = 0; wd < 7; wd++) {
      const dayRev = budgetBase * shares[wd]!
      const dayBudget = dayRev / minLaborProductivity
      const dayFt = ftByWd[wd]!
      hoursOverDayBudgets += Math.max(0, dayFt - dayBudget)
      hoursUnderDayBudgets += Math.max(0, dayBudget - dayFt)
      if (dayFt > 0.05) {
        daysWithFtHours += 1
        const dayImplied = dayRev / dayFt
        if (dayImplied < minLaborProductivity) daysBelowMinProductivity += 1
      }
    }
    hoursOverDayBudgets = round1(hoursOverDayBudgets)
    hoursUnderDayBudgets = round1(hoursUnderDayBudgets)
  } else if (hourBudget != null) {
    // No day mix / roster — fall back to flat week gap
    const flat = round1(plannedHours - hourBudget)
    if (flat > 0) hoursOverDayBudgets = flat
    else hoursUnderDayBudgets = round1(-flat)
  }

  /**
   * Prefer “under” when net lean (high €/h / burnout risk): need PT/ZZP to hit min €/h.
   * Only flag over when overages dominate under-capacity.
   */
  const hoursOverBudget = hourBudget == null
    ? null
    : hoursUnderDayBudgets >= hoursOverDayBudgets && hoursUnderDayBudgets > 0.5
      ? round1(-hoursUnderDayBudgets)
      : hoursOverDayBudgets > 0.5
        ? hoursOverDayBudgets
        : 0

  /** Hours still needed at min €/h (week) after current FT plan — fill with PT/ZZP. */
  const hoursToMinProductivity = hourBudget != null
    ? round1(Math.max(0, hourBudget - plannedHours))
    : null

  const meetsMinProductivity = daysWithFtHours > 0 && minLaborProductivity > 0
    ? daysBelowMinProductivity === 0
      && (impliedProductivity == null || impliedProductivity >= minLaborProductivity)
    : impliedProductivity != null && minLaborProductivity > 0
      ? impliedProductivity >= minLaborProductivity
      : null

  return {
    monthlyRevenue,
    weeklyRevenue,
    teamMonthlyRevenue: Math.round(teamMonthlyRevenue),
    teamWeeklyRevenue: Math.round(teamWeeklyRevenue * 10) / 10,
    keukenRevenueShare,
    bedieningRevenueShare,
    minLaborProductivity,
    hourBudget,
    plannedHours: Math.round(plannedHours * 10) / 10,
    hoursOverBudget,
    hoursOverDayBudgets,
    hoursUnderDayBudgets,
    hoursToMinProductivity,
    daysBelowMinProductivity,
    daysWithFtHours,
    impliedProductivity,
    meetsMinProductivity,
  }
}
