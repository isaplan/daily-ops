/**
 * @registry-id: dailyBriefingBuildPersonnelSchedule
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:55:00.000Z
 * @description: Workforce schedule — planned vs actual; Today = check-ins Started/Active
 * @last-fix: [2026-11-08] Open-day check_ins overlay for Started/Active + live hours
 * @adr-ref: ADR-004, ADR-006, ADR-010, ADR-013, ADR-020, ADR-023, ADR-024
 * @data-source: warm planning + period-cache / open-day time agg + check_ins
 *
 * @exports-to:
 * ✓ server/api/daily-briefing/personnel/schedule.get.ts
 */

import type { Db } from 'mongodb'
import { isOpenRegisterBusinessDate } from '~/utils/dailyOpsBusinessDate'
import { elapsedOpenShiftHours, loadedCostFromCph } from '~/utils/dailyOpsOpenShiftLabor'
import {
  loadMemberCompensationForStaffRows,
  resolveMemberCompensationHit,
} from '~/server/utils/eitjeAggCompensationEnrich'
import { loadPeriodDayNodesForRange } from '~/server/utils/dailyOpsPeriodCache/loadPeriodDayNodesForRange'
import { fetchVenueStripCheckIns } from '~/server/utils/venueStrip/checkIns'
import { VENUE_STRIP_LOCATIONS } from '~/server/utils/venueStrip/constants'
import type {
  PersonnelSheetResponse,
  PersonnelSheetTotals,
  PersonnelWorkerRow,
} from '~/types/daily-briefing-personnel'
import {
  matchesPersonnelTeamFilter,
  type PersonnelTeamFilter,
} from '~/utils/personnelTeamFilter'
import {
  buildEitjeUserToMemberIdMap,
  memberIdForUser,
} from './personnelMemberLookup'

const AMSTERDAM_TZ = 'Europe/Amsterdam'

function formatAmsterdamTime (value: Date): string {
  return new Intl.DateTimeFormat('nl-NL', {
    timeZone: AMSTERDAM_TZ,
    hour: '2-digit',
    minute: '2-digit',
  }).format(value)
}

const VENUE_IDS = VENUE_STRIP_LOCATIONS.map((v) => v.locationId)
const VENUE_NAME = new Map(VENUE_STRIP_LOCATIONS.map((v) => [v.locationId, v.locationName]))

function round2 (n: number): number {
  return Math.round(n * 100) / 100
}

function rowKey (userId: string, locationId: string, teamName: string): string {
  return `${userId}|${locationId}|${teamName.toLowerCase()}`
}

function emptyRow (
  partial: Pick<PersonnelWorkerRow, 'userId' | 'employeeName' | 'teamName' | 'locationId' | 'locationName'>,
  status: PersonnelWorkerRow['status'] = 'planned',
): PersonnelWorkerRow {
  return {
    memberId: null,
    ...partial,
    hours: 0,
    plannedHours: 0,
    plannedLoadedCost: 0,
    actualLoadedCost: 0,
    hoursDelta: 0,
    costDelta: 0,
    startedLabel: null,
    active: false,
    status,
  }
}

function finalizeRow (row: PersonnelWorkerRow): void {
  row.hours = round2(row.hours)
  row.plannedHours = round2(row.plannedHours)
  row.plannedLoadedCost = round2(row.plannedLoadedCost)
  row.actualLoadedCost = round2(row.actualLoadedCost)
  row.hoursDelta = round2(row.hours - row.plannedHours)
  row.costDelta = round2(row.actualLoadedCost - row.plannedLoadedCost)
}

function sumTotals (rows: PersonnelWorkerRow[]): PersonnelSheetTotals {
  const head = new Set<string>()
  let plannedHours = 0
  let actualHours = 0
  let plannedLoadedCost = 0
  let actualLoadedCost = 0
  let activeCount = 0
  for (const r of rows) {
    plannedHours += r.plannedHours
    actualHours += r.hours
    plannedLoadedCost += r.plannedLoadedCost
    actualLoadedCost += r.actualLoadedCost
    if (r.active) activeCount += 1
    if (r.userId) head.add(r.userId)
  }
  return {
    plannedHours: round2(plannedHours),
    actualHours: round2(actualHours),
    hoursDelta: round2(actualHours - plannedHours),
    plannedLoadedCost: round2(plannedLoadedCost),
    actualLoadedCost: round2(actualLoadedCost),
    costDelta: round2(actualLoadedCost - plannedLoadedCost),
    headcount: head.size,
    activeCount,
  }
}

function findRowForUserLocation (
  into: Map<string, PersonnelWorkerRow>,
  userId: string,
  locationId: string,
): PersonnelWorkerRow | undefined {
  for (const row of into.values()) {
    if (row.userId === userId && row.locationId === locationId) return row
  }
  return undefined
}

/** Open day: overlay Eitje check_ins → Started / Active / live elapsed hours. */
async function overlayOpenDayCheckIns (
  db: Db,
  businessDate: string,
  locationIds: string[],
  into: Map<string, PersonnelWorkerRow>,
): Promise<boolean> {
  const checkIns = await fetchVenueStripCheckIns(db, businessDate, locationIds)
  if (checkIns.length === 0) return false

  const comp = await loadMemberCompensationForStaffRows(db, checkIns)
  const now = new Date()

  for (const ci of checkIns) {
    if (!ci.userId || !ci.locationId) continue
    const hoursWorked = elapsedOpenShiftHours(ci.checkInStart, now)
    const hit = resolveMemberCompensationHit(ci.userId, ci.userName, comp)
    const liveCost = loadedCostFromCph(hoursWorked, hit?.costPerHour ?? 0)
    const startedLabel = formatAmsterdamTime(ci.checkInStart)

    let row = findRowForUserLocation(into, ci.userId, ci.locationId)
    if (!row) {
      const teamName = String(ci.teamName ?? '').trim() || '—'
      const key = rowKey(ci.userId, ci.locationId, teamName)
      row = emptyRow({
        userId: ci.userId,
        employeeName: String(ci.userName ?? '').trim() || ci.userId,
        teamName,
        locationId: ci.locationId,
        locationName: VENUE_NAME.get(ci.locationId) ?? ci.locationId,
      }, 'active')
      into.set(key, row)
    }

    row.active = true
    row.status = 'active'
    row.startedLabel = startedLabel
    if (hoursWorked > row.hours) {
      row.hours = round2(hoursWorked)
      row.actualLoadedCost = round2(liveCost)
    }
    if ((!row.employeeName || row.employeeName === ci.userId) && ci.userName) {
      row.employeeName = ci.userName.trim()
    }
  }
  return true
}

export type BuildPersonnelScheduleInput = {
  businessDate: string
  locationId: string
  team: PersonnelTeamFilter
  skip: number
  limit: number
}

type AggDoc = {
  userId?: string
  user_name?: string
  team_name?: string
  locationId?: string
  location_name?: string
  total_hours?: number
  total_cost_loaded?: number
  total_loaded_cost?: number
}

async function loadPlanned (
  db: Db,
  businessDate: string,
  locationIds: string[],
  into: Map<string, PersonnelWorkerRow>,
): Promise<boolean> {
  const docs = (await db
    .collection('eitje_planning_registration_aggregation')
    .find({
      period_type: 'day',
      period: businessDate,
      locationId: { $in: locationIds },
    })
    .project({
      userId: 1,
      user_name: 1,
      team_name: 1,
      locationId: 1,
      location_name: 1,
      total_hours: 1,
      total_cost_loaded: 1,
    })
    .toArray()) as AggDoc[]

  let any = false
  for (const d of docs) {
    const userId = String(d.userId ?? '').trim()
    const locationId = String(d.locationId ?? '').trim()
    const teamName = String(d.team_name ?? '').trim() || '—'
    if (!userId || !locationId) continue
    const hours = Number(d.total_hours ?? 0)
    const cost = Number(d.total_cost_loaded ?? 0)
    if ((!Number.isFinite(hours) || hours <= 0) && (!Number.isFinite(cost) || cost <= 0)) continue
    any = true
    const key = rowKey(userId, locationId, teamName)
    const row = into.get(key) ?? emptyRow({
      userId,
      employeeName: String(d.user_name ?? '').trim() || userId,
      teamName,
      locationId,
      locationName: VENUE_NAME.get(locationId) ?? String(d.location_name ?? locationId),
    })
    row.plannedHours = round2(row.plannedHours + (Number.isFinite(hours) ? hours : 0))
    row.plannedLoadedCost = round2(row.plannedLoadedCost + (Number.isFinite(cost) ? cost : 0))
    if (!row.employeeName || row.employeeName === userId) {
      const name = String(d.user_name ?? '').trim()
      if (name) row.employeeName = name
    }
    into.set(key, row)
  }
  return any
}

async function loadActualOpenDay (
  db: Db,
  businessDate: string,
  locationIds: string[],
  into: Map<string, PersonnelWorkerRow>,
): Promise<boolean> {
  const docs = (await db
    .collection('eitje_time_registration_aggregation')
    .find({
      period_type: 'day',
      period: businessDate,
      locationId: { $in: locationIds },
    })
    .project({
      userId: 1,
      user_name: 1,
      team_name: 1,
      locationId: 1,
      location_name: 1,
      total_hours: 1,
      total_cost_loaded: 1,
      total_loaded_cost: 1,
    })
    .toArray()) as AggDoc[]

  let any = false
  for (const d of docs) {
    const userId = String(d.userId ?? '').trim()
    const locationId = String(d.locationId ?? '').trim()
    const teamName = String(d.team_name ?? '').trim() || '—'
    if (!userId || !locationId) continue
    const hours = Number(d.total_hours ?? 0)
    const cost = Number(d.total_cost_loaded ?? d.total_loaded_cost ?? 0)
    if ((!Number.isFinite(hours) || hours <= 0) && (!Number.isFinite(cost) || cost <= 0)) continue
    any = true
    const key = rowKey(userId, locationId, teamName)
    const row = into.get(key) ?? emptyRow({
      userId,
      employeeName: String(d.user_name ?? '').trim() || userId,
      teamName,
      locationId,
      locationName: VENUE_NAME.get(locationId) ?? String(d.location_name ?? locationId),
    })
    row.hours = round2(row.hours + (Number.isFinite(hours) ? hours : 0))
    row.actualLoadedCost = round2(row.actualLoadedCost + (Number.isFinite(cost) ? cost : 0))
    if (!row.employeeName || row.employeeName === userId) {
      const name = String(d.user_name ?? '').trim()
      if (name) row.employeeName = name
    }
    into.set(key, row)
  }
  return any
}

async function loadActualSealed (
  db: Db,
  businessDate: string,
  locationIds: string[],
  into: Map<string, PersonnelWorkerRow>,
): Promise<boolean> {
  let anyNode = false
  for (const locationId of locationIds) {
    const nodes = await loadPeriodDayNodesForRange(db, {
      startDate: businessDate,
      endDate: businessDate,
      locationId,
    })
    const node = nodes[0]
    if (!node) continue
    anyNode = true
    const locationName = VENUE_NAME.get(locationId) ?? locationId
    for (const w of node.staff?.workers ?? []) {
      const userId = String(w.memberId ?? '').trim()
      const teamName = String(w.team ?? '').trim() || '—'
      const hours = Number(w.hours ?? 0)
      const cost = Number(w.loadedCost ?? w.wage ?? 0)
      if (!userId || ((!Number.isFinite(hours) || hours <= 0) && (!Number.isFinite(cost) || cost <= 0))) {
        continue
      }
      const key = rowKey(userId, locationId, teamName)
      const row = into.get(key) ?? emptyRow({
        userId,
        employeeName: String(w.userName ?? '').trim() || userId,
        teamName,
        locationId,
        locationName,
      })
      row.hours = round2(row.hours + (Number.isFinite(hours) ? hours : 0))
      row.actualLoadedCost = round2(row.actualLoadedCost + (Number.isFinite(cost) ? cost : 0))
      if ((!row.employeeName || row.employeeName === userId) && w.userName) {
        row.employeeName = String(w.userName).trim()
      }
      into.set(key, row)
    }
  }
  return anyNode
}

/** Planned vs actual roster for one business day. */
export async function buildPersonnelSchedule (
  db: Db,
  input: BuildPersonnelScheduleInput,
): Promise<PersonnelSheetResponse> {
  const locationFilter =
    input.locationId && input.locationId !== 'all' ? input.locationId : null
  const locationIds = locationFilter ? [locationFilter] : [...VENUE_IDS]
  const into = new Map<string, PersonnelWorkerRow>()

  const hasPlanned = await loadPlanned(db, input.businessDate, locationIds, into)
  const open = isOpenRegisterBusinessDate(input.businessDate)

  let hasActual = false
  let hasLiveCheckIns = false
  let actualSource: PersonnelSheetResponse['meta']['actualSource'] = 'none'

  if (open) {
    hasActual = await loadActualOpenDay(db, input.businessDate, locationIds, into)
    hasLiveCheckIns = await overlayOpenDayCheckIns(db, input.businessDate, locationIds, into)
    if (hasLiveCheckIns) actualSource = 'open-day-check-ins'
    else if (hasActual) actualSource = 'open-day-time-agg'
  } else {
    hasActual = await loadActualSealed(db, input.businessDate, locationIds, into)
    if (hasActual) actualSource = 'period-cache'
    for (const row of into.values()) {
      row.status = 'sealed'
      row.active = false
      row.startedLabel = null
    }
  }

  const teamFilter = input.team ?? 'all'
  const unsorted = [...into.values()].filter((r) =>
    matchesPersonnelTeamFilter(r.teamName, teamFilter),
  )
  const memberMap = await buildEitjeUserToMemberIdMap(
    db,
    unsorted.map((r) => r.userId),
  )
  for (const row of unsorted) {
    row.memberId = memberIdForUser(memberMap, row.userId)
    if (open && !row.active && row.status !== 'active') row.status = 'planned'
    finalizeRow(row)
  }

  unsorted.sort((a, b) => {
    if (open && a.active !== b.active) return a.active ? -1 : 1
    const byLoc = a.locationName.localeCompare(b.locationName)
    if (byLoc !== 0) return byLoc
    const byTeam = a.teamName.localeCompare(b.teamName)
    if (byTeam !== 0) return byTeam
    return a.employeeName.localeCompare(b.employeeName)
  })

  const totals = sumTotals(unsorted)
  const total = unsorted.length
  const skip = Math.max(0, input.skip)
  const limit = Math.min(200, Math.max(1, input.limit))
  const rows = unsorted.slice(skip, skip + limit)
  const dataGap = unsorted.length === 0

  let gapNote: string | null = null
  if (dataGap) {
    gapNote = 'No planned or worked rows for this day. Rebuild planning agg / period-cache if unexpected.'
  } else if (!hasPlanned) {
    gapNote = 'No planned shifts in planning aggregation for this day.'
  } else if (open && !hasLiveCheckIns && !hasActual) {
    gapNote = 'Nobody clocked in yet (open day). Planned roster shown; Actual fills from check-ins / worked time.'
  } else if (!open && !hasActual) {
    gapNote = 'No sealed worked hours in period-cache for this day.'
  }

  return {
    ok: true,
    meta: {
      businessDate: input.businessDate,
      locationId: locationFilter ?? 'all',
      source: 'schedule-compare',
      actualSource,
      liveOpenDay: open,
      dataGap,
      gapNote,
    },
    totals,
    rows,
    pagination: { skip, limit, total },
  }
}
