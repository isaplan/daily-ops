/**
 * @registry-id: staffOrgDayPhases
 * @created: 2026-11-26T19:00:00.000Z
 * @last-modified: 2026-11-30T17:05:00.000Z
 * @description: Normalize + seed per-weekday day phases (start/open/clean + clocks)
 * @last-fix: [2026-11-30] phaseDayTotalFor — roster Afwas u/day from Hours
 * @adr-ref: ADR-016
 *
 * @exports-to:
 * ✓ components/staffOrg/StaffOrgDayPhasesAside.vue
 * ✓ components/staffOrg/StaffOrgTeamBuilder.vue
 * ✓ components/staffOrg/StaffOrgBoard.vue
 * ✓ server/utils/staffOrg/scenarioRepo.ts
 * ✓ utils/staffOrg/teamOrgMetrics.ts
 * ✓ pages/staff-org/[id].vue
 */

import type {
  StaffOrgDayPhaseDayCell,
  StaffOrgDayPhaseKind,
  StaffOrgLocationDayPhases,
  StaffOrgSlotHours,
  StaffOrgTeam,
  StaffOrgWeekday,
} from '~/types/staff-org'
import { hoursBetween } from '~/utils/staffOrg/buildOpeningSlots'
import {
  venueOpeningHoursFor,
  type VenueDayHours,
  type VenueWeekdayIndex,
} from '~/utils/dailyOpsVenueOpeningHours'

export const STAFF_ORG_DAY_PHASE_KINDS: readonly StaffOrgDayPhaseKind[] = [
  'kitchen',
  'afwas',
  'service',
] as const

export const STAFF_ORG_DAY_PHASE_LABELS: Record<StaffOrgDayPhaseKind, string> = {
  kitchen: 'Kitchen',
  afwas: 'Afwas',
  service: 'Service (Bediening + Bar)',
}

/** Monday = 0 … Sunday = 6 (matches StaffOrgWeekday). */
export const STAFF_ORG_WEEKDAY_SHORT: Record<StaffOrgWeekday, string> = {
  0: 'Ma',
  1: 'Di',
  2: 'Wo',
  3: 'Do',
  4: 'Vr',
  5: 'Za',
  6: 'Zo',
}

export const STAFF_ORG_WEEKDAYS: readonly StaffOrgWeekday[] = [
  0, 1, 2, 3, 4, 5, 6,
] as const

export type StaffOrgDayPhaseField =
  | 'startupHours'
  | 'openHours'
  | 'closeHours'
  | 'cleanHours'

/** UI rows — Close staff-u dropped (guest close = closeAt clock). */
export const STAFF_ORG_DAY_PHASE_FIELDS: readonly {
  field: StaffOrgDayPhaseField
  label: string
}[] = [
  { field: 'startupHours', label: 'Start' },
  { field: 'openHours', label: 'Open' },
  { field: 'cleanHours', label: 'Clean' },
] as const

const HHMM_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/

function num (v: unknown, fallback = 0): number {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return fallback
  return Math.round(n * 10) / 10
}

/** Normalize to HH:mm or null. */
export function parseHhmm (raw: unknown): string | null {
  if (raw == null) return null
  const s = String(raw).trim()
  if (!s) return null
  const m = HHMM_RE.exec(s)
  if (!m) return null
  return `${String(m[1]).padStart(2, '0')}:${m[2]}`
}

export function openHoursFromClock (openAt: string | null, closeAt: string | null): number {
  if (!openAt || !closeAt) return 0
  return Math.round(hoursBetween(openAt, closeAt) * 10) / 10
}

/** Guest open/close clock SSOT for a kind × weekday (kitchen often ends 22:00). */
export function scheduleWindowForKind (
  locationId: string,
  kind: StaffOrgDayPhaseKind,
  weekday: StaffOrgWeekday,
): VenueDayHours | null {
  const cfg = venueOpeningHoursFor(locationId)
  if (!cfg) return null
  const weekly = kind === 'service' ? cfg.service : cfg.kitchen
  return weekly[weekday as VenueWeekdayIndex] ?? null
}

export function seedOpenHoursForDay (
  locationId: string,
  kind: StaffOrgDayPhaseKind,
  weekday: StaffOrgWeekday,
): number {
  const win = scheduleWindowForKind(locationId, kind, weekday)
  if (!win) return 0
  return openHoursFromClock(win.open, win.close)
}

export function dayCellTotal (cell: StaffOrgDayPhaseDayCell): number {
  return Math.round(
    (cell.startupHours + cell.openHours + cell.closeHours + cell.cleanHours) * 10,
  ) / 10
}

/** Hours for one venue × kind × weekday from Hours planning (Start+Open+Clean). */
export function phaseDayTotalFor (
  phases: StaffOrgLocationDayPhases[],
  locationId: string,
  kind: StaffOrgDayPhaseKind,
  weekday: StaffOrgWeekday,
): number {
  const row = phases.find((p) => p.locationId === locationId && p.kind === kind)
  const cell = row?.days?.find((d) => d.weekday === weekday)
  return cell ? dayCellTotal(cell) : 0
}

export function phaseWeeklyTotal (row: StaffOrgLocationDayPhases): number {
  const sum = (row.days ?? []).reduce((acc, d) => acc + dayCellTotal(d), 0)
  return Math.round(sum * 10) / 10
}

/**
 * Apply openAt/closeAt and recompute openHours from the window.
 * Clear either clock → closed day (openHours = 0).
 */
export function applyDayClock (
  cell: StaffOrgDayPhaseDayCell,
  patch: { openAt?: string | null; closeAt?: string | null },
): StaffOrgDayPhaseDayCell {
  const openAt = patch.openAt !== undefined ? parseHhmm(patch.openAt) : cell.openAt
  const closeAt = patch.closeAt !== undefined ? parseHhmm(patch.closeAt) : cell.closeAt
  const both = openAt != null && closeAt != null
  return {
    ...cell,
    openAt: both ? openAt : (openAt ?? null),
    closeAt: both ? closeAt : (closeAt ?? null),
    openHours: both ? openHoursFromClock(openAt, closeAt) : 0,
  }
}

function normalizeDayCell (
  raw: Partial<StaffOrgDayPhaseDayCell> | null | undefined,
  weekday: StaffOrgWeekday,
  seeded: VenueDayHours | null,
): StaffOrgDayPhaseDayCell {
  const startupHours = num(raw?.startupHours)
  /** Close staff-u retired — guest close is `closeAt`. */
  const closeHours = 0
  const cleanHours = num(raw?.cleanHours)
  const seededOpenAt = seeded?.open ?? null
  const seededCloseAt = seeded?.close ?? null
  const seededOpen = seeded ? openHoursFromClock(seeded.open, seeded.close) : 0

  const rawOpenAt = raw?.openAt !== undefined ? parseHhmm(raw.openAt) : undefined
  const rawCloseAt = raw?.closeAt !== undefined ? parseHhmm(raw.closeAt) : undefined
  const clocksUntouched =
    rawOpenAt === undefined
    && rawCloseAt === undefined
  const openAt = clocksUntouched ? seededOpenAt : (rawOpenAt ?? null)
  const closeAt = clocksUntouched ? seededCloseAt : (rawCloseAt ?? null)

  const storedOpen = raw != null && raw.openHours != null ? num(raw.openHours) : null
  const hoursUntouched =
    storedOpen == null
    || (storedOpen === 0
      && startupHours === 0
      && closeHours === 0
      && cleanHours === 0
      && seededOpen > 0
      && clocksUntouched)

  const both = openAt != null && closeAt != null
  const derived = both ? openHoursFromClock(openAt, closeAt) : 0
  const openHours = hoursUntouched
    ? derived
    : (storedOpen ?? derived)

  return {
    weekday,
    startupHours,
    openHours: both ? openHours : 0,
    closeHours,
    cleanHours,
    openAt: both ? openAt : null,
    closeAt: both ? closeAt : null,
  }
}

type DayPhasesRaw = Partial<StaffOrgLocationDayPhases> & {
  /** Legacy weekly shape (pre per-day). */
  startupHours?: number
  openHours?: number
  closeHours?: number
  cleanHours?: number
}

/** Legacy weekly-total docs (no `days`) → reseed from schedule. */
function isLegacyWeeklyRow (raw: DayPhasesRaw | null | undefined): boolean {
  if (!raw) return false
  if (Array.isArray(raw.days) && raw.days.length > 0) return false
  return (
    raw.startupHours != null
    || raw.openHours != null
    || raw.closeHours != null
    || raw.cleanHours != null
  )
}

export function normalizeDayPhasesRow (
  raw: DayPhasesRaw | null | undefined,
  locationId: string,
  kind: StaffOrgDayPhaseKind,
): StaffOrgLocationDayPhases {
  const byWd = new Map<StaffOrgWeekday, Partial<StaffOrgDayPhaseDayCell>>()
  if (!isLegacyWeeklyRow(raw) && Array.isArray(raw?.days)) {
    for (const cell of raw.days) {
      const wd = Number(cell?.weekday) as StaffOrgWeekday
      if (!STAFF_ORG_WEEKDAYS.includes(wd)) continue
      byWd.set(wd, cell)
    }
  }
  const days = STAFF_ORG_WEEKDAYS.map((weekday) => {
    const seeded = scheduleWindowForKind(locationId, kind, weekday)
    return normalizeDayCell(byWd.get(weekday), weekday, seeded)
  })
  return { locationId, kind, days }
}

export function normalizeLocationDayPhases (
  raw: StaffOrgLocationDayPhases[] | null | undefined,
  locationIds: string[],
  _slotHours: StaffOrgSlotHours[] = [],
): StaffOrgLocationDayPhases[] {
  const byKey = new Map<string, StaffOrgLocationDayPhases>()
  for (const row of Array.isArray(raw) ? raw : []) {
    const lid = String(row?.locationId || '').trim()
    const kind = row?.kind
    if (!lid || !STAFF_ORG_DAY_PHASE_KINDS.includes(kind as StaffOrgDayPhaseKind)) continue
    byKey.set(
      `${lid}|${kind}`,
      normalizeDayPhasesRow(row, lid, kind as StaffOrgDayPhaseKind),
    )
  }
  const out: StaffOrgLocationDayPhases[] = []
  for (const lid of locationIds.map((id) => String(id || '').trim()).filter(Boolean)) {
    for (const kind of STAFF_ORG_DAY_PHASE_KINDS) {
      const key = `${lid}|${kind}`
      out.push(byKey.get(key) || normalizeDayPhasesRow(null, lid, kind))
    }
  }
  return out
}

export function dayPhasesForLocation (
  phases: StaffOrgLocationDayPhases[],
  locationId: string,
): StaffOrgLocationDayPhases[] {
  return STAFF_ORG_DAY_PHASE_KINDS.map((kind) => {
    const hit = phases.find((p) => p.locationId === locationId && p.kind === kind)
    return hit || normalizeDayPhasesRow(null, locationId, kind)
  })
}

/** Map organogram team → phase kind. */
export function dayPhaseKindForTeam (team: StaffOrgTeam): StaffOrgDayPhaseKind {
  if (team === 'keuken') return 'kitchen'
  if (team === 'afwas') return 'afwas'
  return 'service'
}

/**
 * Weekly available hours for a TeamBuilder team from day phases.
 * Service total is shared by bediening+bar via guest-open share.
 */
export function weeklyAvailableFromDayPhases (args: {
  locationId: string
  team: StaffOrgTeam
  phases: StaffOrgLocationDayPhases[]
  /** Guest-open weekly per team — used to split service pot. */
  guestOpenByTeam: Partial<Record<StaffOrgTeam, number>>
}): number | null {
  const kind = dayPhaseKindForTeam(args.team)
  const row = args.phases.find(
    (p) => p.locationId === args.locationId && p.kind === kind,
  )
  if (!row) return null
  const total = phaseWeeklyTotal(row)
  if (kind !== 'service') return total

  const bed = args.guestOpenByTeam.bediening ?? 0
  const bar = args.guestOpenByTeam.bar ?? 0
  const sum = bed + bar
  if (sum <= 0) return Math.round((total / 2) * 10) / 10
  const share = args.team === 'bar' ? bar / sum : bed / sum
  return Math.round(total * share * 10) / 10
}

/** @deprecated Prefer seedOpenHoursForDay — kept for call-site compatibility. */
export function seedOpenHoursForKind (
  _slotHours: StaffOrgSlotHours[],
  locationId: string,
  kind: StaffOrgDayPhaseKind,
): number {
  return STAFF_ORG_WEEKDAYS.reduce(
    (sum, wd) => sum + seedOpenHoursForDay(locationId, kind, wd),
    0,
  )
}
