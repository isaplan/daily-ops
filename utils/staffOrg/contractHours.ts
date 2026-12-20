/**
 * @registry-id: staffOrgContractHours
 * @created: 2026-07-22T22:30:00.000Z
 * @last-modified: 2026-11-30T18:10:00.000Z
 * @description: Split weekly contract hours across planned days; suggest day count
 * @last-fix: [2026-11-30] Mike Van Asperen default 4d (newborn leave)
 * @adr-ref: ADR-016
 *
 * @exports-to:
 * ✓ components/staffOrg/StaffOrgBoard.vue
 * ✓ components/staffOrg/StaffOrgStaffCard.vue
 * ✓ server/utils/staffOrg/scenarioRepo.ts
 * ✓ utils/staffOrg/contractLabor.ts
 * ✓ utils/staffOrg/teamOrgMetrics.ts
 */

import type { StaffOrgPlacement, StaffOrgRosterMember } from '~/types/staff-org'

/** Assumed shift length when estimating how many days fit a contract. */
export const STAFF_ORG_TYPICAL_DAY_HOURS = 8

/** Known planner day targets when roster has no override yet (match on display name). */
const PLANNER_DAY_NAME_DEFAULTS: Array<{ match: RegExp; days: number }> = [
  { match: /eric\s+falter/i, days: 3 },
  { match: /\binna\b/i, days: 4 },
  { match: /yetkin/i, days: 2 },
  { match: /hannah\s+lipman/i, days: 4 },
  /** Newborn leave — 1 extra free day → 4d/w */
  { match: /mike\s+van\s+asperen/i, days: 4 },
]

export function suggestedDaysForContract (weeklyContractHours: number | null | undefined): number | null {
  if (weeklyContractHours == null || weeklyContractHours <= 0) return null
  return Math.max(1, Math.round(weeklyContractHours / STAFF_ORG_TYPICAL_DAY_HOURS))
}

/** Contract / PT desired pool before MT subtraction. */
export function weeklyHoursPool (member: StaffOrgRosterMember): number | null {
  const h = member.desiredWeeklyHours ?? member.weeklyContractHours
  if (h == null || !Number.isFinite(h) || h <= 0) return null
  return h
}

export function managementWeeklyHoursOf (member: StaffOrgRosterMember): number {
  const m = member.managementWeeklyHours
  if (m == null || !Number.isFinite(m) || m <= 0) return 0
  return Math.round(m * 10) / 10
}

/** Max MT ≈ 1 day/w (pool ÷ days, else typical 8u). */
export function maxManagementWeeklyHours (member: StaffOrgRosterMember): number {
  const pool = weeklyHoursPool(member) ?? 0
  if (pool <= 0) return STAFF_ORG_TYPICAL_DAY_HOURS
  const days = suggestedDaysForMember(member)
  if (days != null && days > 0) {
    return Math.round((pool / days) * 10) / 10
  }
  return Math.min(pool, STAFF_ORG_TYPICAL_DAY_HOURS)
}

/** Floor / rosterable weekly hours after MT. */
export function weeklyFloorHours (member: StaffOrgRosterMember): number | null {
  const pool = weeklyHoursPool(member)
  if (pool == null) return null
  return Math.max(0, Math.round((pool - managementWeeklyHoursOf(member)) * 10) / 10)
}

/** Prefer planner day override, else hours ÷ 8. */
export function suggestedDaysForMember (member: StaffOrgRosterMember): number | null {
  const d = member.desiredWeeklyDays
  if (d != null && Number.isFinite(d) && d > 0) {
    return Math.min(7, Math.max(1, Math.round(d)))
  }
  const hours = weeklyHoursPool(member)
  return suggestedDaysForContract(hours)
}

/** Apply name defaults only when desiredWeeklyDays was never set. */
export function applyPlannerDayNameDefaults (
  roster: StaffOrgRosterMember[],
): StaffOrgRosterMember[] {
  return roster.map((m) => {
    if (m.desiredWeeklyDays !== undefined) return m
    const hit = PLANNER_DAY_NAME_DEFAULTS.find((row) => row.match.test(m.name))
    if (!hit) return m
    return { ...m, desiredWeeklyDays: hit.days }
  })
}

/**
 * Hours per roster day.
 * Prefer planner day target (desiredWeeklyDays) so 38u ÷ 4d = 9.5u/d;
 * fall back to placed-day count when no day target.
 */
export function hoursPerDayFromContract (
  weeklyContractHours: number | null | undefined,
  dayDivisor: number,
): number | null {
  if (weeklyContractHours == null || weeklyContractHours <= 0 || dayDivisor <= 0) return null
  return Math.round((weeklyContractHours / dayDivisor) * 10) / 10
}

/**
 * Stamp each placement with hours/day = weekly ÷ desiredWeeklyDays (or ÷ placed days).
 * Does not force week total = contract when placed days ≠ target days.
 */
export function rebalanceContractHours (
  placements: StaffOrgPlacement[],
  roster: StaffOrgRosterMember[],
  memberIds?: string[],
): StaffOrgPlacement[] {
  const rosterById = new Map(roster.map((m) => [m.memberId, m]))
  const targets = memberIds?.length
    ? new Set(memberIds)
    : new Set(placements.map((p) => p.memberId))

  const byMember = new Map<string, StaffOrgPlacement[]>()
  for (const p of placements) {
    if (!targets.has(p.memberId)) continue
    const arr = byMember.get(p.memberId) ?? []
    arr.push(p)
    byMember.set(p.memberId, arr)
  }

  const hoursByKey = new Map<string, number>()
  for (const [memberId, list] of byMember) {
    const member = rosterById.get(memberId)
    const floor = member ? weeklyFloorHours(member) : null
    if (floor == null || floor <= 0 || list.length === 0) continue
    const divisor = suggestedDaysForMember(member!) ?? list.length
    const perDay = hoursPerDayFromContract(floor, divisor)
    if (perDay == null) continue
    for (const p of list) {
      hoursByKey.set(placementKey(p), perDay)
    }
  }

  return placements.map((p) => {
    const h = hoursByKey.get(placementKey(p))
    if (h == null) return p
    return { ...p, hours: h }
  })
}

function placementKey (p: StaffOrgPlacement): string {
  return `${p.memberId}|${p.locationId}|${p.team}|${p.weekday}|${p.slot}`
}
