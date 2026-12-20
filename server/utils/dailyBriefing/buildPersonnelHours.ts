/**
 * @registry-id: dailyBriefingBuildPersonnelHours
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:00:00.000Z
 * @description: Personnel Hours — period-cache workers; Today = open-day time agg
 * @last-fix: [2026-11-08] Align row/totals DTO with Schedule compare shape
 * @adr-ref: ADR-004, ADR-010, ADR-013, ADR-023, ADR-024
 * @data-source: period-cache | open-day eitje_time_registration_aggregation
 *
 * @exports-to:
 * ✓ server/api/daily-briefing/personnel/hours.get.ts
 */

import type { Db } from 'mongodb'
import { isOpenRegisterBusinessDate } from '~/utils/dailyOpsBusinessDate'
import { loadPeriodDayNodesForRange } from '~/server/utils/dailyOpsPeriodCache/loadPeriodDayNodesForRange'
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

const VENUE_IDS = VENUE_STRIP_LOCATIONS.map((v) => v.locationId)
const VENUE_NAME = new Map(VENUE_STRIP_LOCATIONS.map((v) => [v.locationId, v.locationName]))

function round2 (n: number): number {
  return Math.round(n * 100) / 100
}

function hoursOnlyRow (partial: {
  userId: string
  employeeName: string
  teamName: string
  locationId: string
  locationName: string
  hours: number
  actualLoadedCost?: number
}): PersonnelWorkerRow {
  const hours = round2(partial.hours)
  const actualLoadedCost = round2(partial.actualLoadedCost ?? 0)
  return {
    memberId: null,
    userId: partial.userId,
    employeeName: partial.employeeName,
    teamName: partial.teamName,
    locationId: partial.locationId,
    locationName: partial.locationName,
    hours,
    plannedHours: 0,
    plannedLoadedCost: 0,
    actualLoadedCost,
    hoursDelta: hours,
    costDelta: actualLoadedCost,
    startedLabel: null,
    active: false,
    status: 'sealed',
  }
}

function sumTotals (rows: PersonnelWorkerRow[]): PersonnelSheetTotals {
  const head = new Set<string>()
  let actualHours = 0
  let actualLoadedCost = 0
  for (const r of rows) {
    actualHours += r.hours
    actualLoadedCost += r.actualLoadedCost
    if (r.userId) head.add(r.userId)
  }
  return {
    plannedHours: 0,
    actualHours: round2(actualHours),
    hoursDelta: round2(actualHours),
    plannedLoadedCost: 0,
    actualLoadedCost: round2(actualLoadedCost),
    costDelta: round2(actualLoadedCost),
    headcount: head.size,
    activeCount: 0,
  }
}

export type BuildPersonnelHoursInput = {
  businessDate: string
  locationId: string
  team: PersonnelTeamFilter
  skip: number
  limit: number
}

type LiveAggDoc = {
  userId?: string
  user_name?: string
  team_name?: string
  locationId?: string
  location_name?: string
  total_hours?: number
  total_cost_loaded?: number
  total_loaded_cost?: number
}

function sortRows (rows: PersonnelWorkerRow[]): void {
  rows.sort((a, b) => {
    const byLoc = a.locationName.localeCompare(b.locationName)
    if (byLoc !== 0) return byLoc
    const byTeam = a.teamName.localeCompare(b.teamName)
    if (byTeam !== 0) return byTeam
    return a.employeeName.localeCompare(b.employeeName)
  })
}

function paginate (
  unsorted: PersonnelWorkerRow[],
  skipIn: number,
  limitIn: number,
): { rows: PersonnelWorkerRow[]; skip: number; limit: number; total: number } {
  const total = unsorted.length
  const skip = Math.max(0, skipIn)
  const limit = Math.min(200, Math.max(1, limitIn))
  return { rows: unsorted.slice(skip, skip + limit), skip, limit, total }
}

async function attachMemberIds (db: Db, rows: PersonnelWorkerRow[]): Promise<void> {
  const map = await buildEitjeUserToMemberIdMap(
    db,
    rows.map((r) => r.userId),
  )
  for (const row of rows) {
    row.memberId = memberIdForUser(map, row.userId)
  }
}

async function buildOpenDayHours (
  db: Db,
  input: BuildPersonnelHoursInput,
  locationIds: string[],
  locationFilter: string | null,
): Promise<PersonnelSheetResponse> {
  const docs = (await db
    .collection('eitje_time_registration_aggregation')
    .find({
      period_type: 'day',
      period: input.businessDate,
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
    .toArray()) as LiveAggDoc[]

  const rolled = new Map<string, PersonnelWorkerRow>()
  for (const d of docs) {
    const userId = String(d.userId ?? '').trim()
    const locationId = String(d.locationId ?? '').trim()
    const teamName = String(d.team_name ?? '').trim() || '—'
    if (!userId || !locationId) continue
    const hours = Number(d.total_hours ?? 0)
    const cost = Number(d.total_cost_loaded ?? d.total_loaded_cost ?? 0)
    if (!Number.isFinite(hours) || hours <= 0) continue
    const key = `${userId}|${locationId}|${teamName.toLowerCase()}`
    const prev = rolled.get(key)
    if (prev) {
      prev.hours = round2(prev.hours + hours)
      prev.actualLoadedCost = round2(prev.actualLoadedCost + (Number.isFinite(cost) ? cost : 0))
      prev.hoursDelta = prev.hours
      prev.costDelta = prev.actualLoadedCost
      continue
    }
    rolled.set(key, hoursOnlyRow({
      userId,
      employeeName: String(d.user_name ?? '').trim() || userId,
      teamName,
      locationId,
      locationName: VENUE_NAME.get(locationId) ?? String(d.location_name ?? locationId),
      hours,
      actualLoadedCost: Number.isFinite(cost) ? cost : 0,
    }))
  }

  const teamFilter = input.team ?? 'all'
  const unsorted = [...rolled.values()].filter((r) =>
    matchesPersonnelTeamFilter(r.teamName, teamFilter),
  )
  await attachMemberIds(db, unsorted)
  sortRows(unsorted)
  const totals = sumTotals(unsorted)
  const page = paginate(unsorted, input.skip, input.limit)
  const dataGap = page.total === 0

  return {
    ok: true,
    meta: {
      businessDate: input.businessDate,
      locationId: locationFilter ?? 'all',
      source: 'open-day-time-agg',
      actualSource: 'open-day-time-agg',
      liveOpenDay: true,
      dataGap,
      gapNote: dataGap ? 'No worked hours yet for the open register day.' : null,
    },
    totals,
    rows: page.rows,
    pagination: { skip: page.skip, limit: page.limit, total: page.total },
  }
}

async function buildSealedHours (
  db: Db,
  input: BuildPersonnelHoursInput,
  locationIds: string[],
  locationFilter: string | null,
): Promise<PersonnelSheetResponse> {
  const rolled = new Map<string, PersonnelWorkerRow>()
  let anyNode = false

  for (const locationId of locationIds) {
    const nodes = await loadPeriodDayNodesForRange(db, {
      startDate: input.businessDate,
      endDate: input.businessDate,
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
      if (!userId || !Number.isFinite(hours) || hours <= 0) continue
      const key = `${userId}|${locationId}|${teamName.toLowerCase()}`
      const prev = rolled.get(key)
      if (prev) {
        prev.hours = round2(prev.hours + hours)
        prev.actualLoadedCost = round2(prev.actualLoadedCost + (Number.isFinite(cost) ? cost : 0))
        prev.hoursDelta = prev.hours
        prev.costDelta = prev.actualLoadedCost
        continue
      }
      rolled.set(key, hoursOnlyRow({
        userId,
        employeeName: String(w.userName ?? '').trim() || userId,
        teamName,
        locationId,
        locationName,
        hours,
        actualLoadedCost: Number.isFinite(cost) ? cost : 0,
      }))
    }
  }

  const teamFilter = input.team ?? 'all'
  const unsorted = [...rolled.values()].filter((r) =>
    matchesPersonnelTeamFilter(r.teamName, teamFilter),
  )
  await attachMemberIds(db, unsorted)
  sortRows(unsorted)
  const totals = sumTotals(unsorted)
  const page = paginate(unsorted, input.skip, input.limit)
  const dataGap = !anyNode || page.total === 0

  return {
    ok: true,
    meta: {
      businessDate: input.businessDate,
      locationId: locationFilter ?? 'all',
      source: 'period-cache',
      actualSource: 'period-cache',
      liveOpenDay: false,
      dataGap,
      gapNote: dataGap
        ? 'No worked hours in period-cache for this day. Rebuild snapshot/period-cache if unexpected.'
        : null,
    },
    totals,
    rows: page.rows,
    pagination: { skip: page.skip, limit: page.limit, total: page.total },
  }
}

/** Worked hours for one business day — sealed cache or open-day live time agg. */
export async function buildPersonnelHours (
  db: Db,
  input: BuildPersonnelHoursInput,
): Promise<PersonnelSheetResponse> {
  const locationFilter =
    input.locationId && input.locationId !== 'all' ? input.locationId : null
  const locationIds = locationFilter ? [locationFilter] : [...VENUE_IDS]

  if (isOpenRegisterBusinessDate(input.businessDate)) {
    return buildOpenDayHours(db, input, locationIds, locationFilter)
  }
  return buildSealedHours(db, input, locationIds, locationFilter)
}
