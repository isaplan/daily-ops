/**
 * @registry-id: dailyOpsStaffBuildSeconded
 * @created: 2026-09-03T17:18:00.000Z
 * @last-modified: 2026-09-03T17:18:00.000Z
 * @description: FT multi-venue month rollup from eitje_time_registration_aggregation
 * @last-fix: [2026-09-03] Phase 1 — FT-only ≥2 locations + team day drill-down
 * @adr-ref: ADR-004
 * @data-source: direct-db
 * @read-cache-json: none
 *
 * @exports-to:
 * ✓ server/api/daily-ops/staff/seconded.get.ts
 * ✓ server/api/daily-ops/staff/seconded/days.get.ts
 */

import type { Db } from 'mongodb'
import { classifyStaffContractType } from '~/utils/dailyOpsStaffContractBuckets'
import { VENUE_STRIP_LOCATIONS } from '../venueStrip/constants'
import type {
  DailyOpsStaffSecondedDto,
  DailyOpsStaffSecondedPersonDto,
  DailyOpsStaffSecondedTeamDaysDto,
} from '~/types/daily-ops-staff'

function round2 (n: number): number {
  return Math.round(n * 100) / 100
}

function normName (s: unknown): string {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function idKeys (id: unknown): string[] {
  if (id == null || id === '') return []
  const s = String(id).trim()
  const out = new Set<string>([s])
  const n = Number(s)
  if (!Number.isNaN(n)) out.add(String(n))
  return [...out]
}

function venueName (locationId: string, fallback: string): string {
  const hit = VENUE_STRIP_LOCATIONS.find((v) => v.locationId === locationId)
  return hit?.locationName ?? (fallback.trim() || locationId)
}

export function parseMonth (month: string): { startDate: string; endDate: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null
  const [ys, ms] = month.split('-')
  const y = Number(ys)
  const m = Number(ms)
  if (!y || !m || m < 1 || m > 12) return null
  const startDate = `${ys}-${ms}-01`
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const endDate = `${ys}-${ms}-${String(lastDay).padStart(2, '0')}`
  return { startDate, endDate }
}

type FtMember = {
  name: string
  contractType: string
  ids: Set<string>
  nameKey: string
}

async function loadFtMembers (db: Db): Promise<FtMember[]> {
  const rows = await db
    .collection('members')
    .find({ contract_type: { $exists: true, $nin: [null, ''] } })
    .project({
      name: 1,
      contract_type: 1,
      support_id: 1,
      eitje_id: 1,
      eitje_ids: 1,
    })
    .toArray()

  const out: FtMember[] = []
  for (const m of rows) {
    const contractType = String(m.contract_type ?? '').trim()
    if (classifyStaffContractType(contractType) !== 'ft') continue
    const name = String(m.name ?? '').trim()
    if (!name) continue
    const ids = new Set<string>()
    for (const k of idKeys(m.support_id)) ids.add(k)
    for (const k of idKeys(m.eitje_id)) ids.add(k)
    for (const x of (m.eitje_ids as unknown[] | undefined) ?? []) {
      for (const k of idKeys(x)) ids.add(k)
    }
    out.push({ name, contractType, ids, nameKey: normName(name) })
  }
  return out
}

function resolveFt (
  userId: string,
  userName: string,
  ftById: Map<string, FtMember>,
  ftByName: Map<string, FtMember>,
): FtMember | null {
  for (const k of idKeys(userId)) {
    const hit = ftById.get(k)
    if (hit) return hit
  }
  return ftByName.get(normName(userName)) ?? null
}

type AggDoc = {
  period?: string
  locationId?: unknown
  location_name?: string
  userId?: unknown
  user_name?: string
  team_name?: string
  total_hours?: number
}

type LocTeamBucket = {
  locationId: string
  locationName: string
  teams: Map<string, number>
}

type PersonAcc = {
  userId: string
  userName: string
  contractType: string
  locations: Map<string, LocTeamBucket>
}

function addHours (acc: PersonAcc, doc: AggDoc): void {
  const hours = Number(doc.total_hours ?? 0)
  if (hours <= 0) return
  const locationId = String(doc.locationId ?? '').trim()
  if (!locationId) return
  const teamName = String(doc.team_name ?? '').trim() || '—'
  const loc =
    acc.locations.get(locationId) ??
    {
      locationId,
      locationName: venueName(locationId, String(doc.location_name ?? '')),
      teams: new Map<string, number>(),
    }
  loc.teams.set(teamName, round2((loc.teams.get(teamName) ?? 0) + hours))
  acc.locations.set(locationId, loc)
}

function finalizePerson (acc: PersonAcc): DailyOpsStaffSecondedPersonDto | null {
  if (acc.locations.size < 2) return null
  const locations = [...acc.locations.values()]
    .map((loc) => {
      const teams = [...loc.teams.entries()]
        .map(([teamName, hours]) => ({ teamName, hours: round2(hours) }))
        .filter((t) => t.hours > 0)
        .sort((a, b) => b.hours - a.hours || a.teamName.localeCompare(b.teamName))
      const hours = round2(teams.reduce((s, t) => s + t.hours, 0))
      return {
        locationId: loc.locationId,
        locationName: loc.locationName,
        hours,
        teams,
      }
    })
    .filter((l) => l.hours > 0)
    .sort((a, b) => b.hours - a.hours || a.locationName.localeCompare(b.locationName))

  if (locations.length < 2) return null
  return {
    userId: acc.userId,
    userName: acc.userName,
    contractType: acc.contractType,
    locationCount: locations.length,
    totalHours: round2(locations.reduce((s, l) => s + l.hours, 0)),
    locations,
  }
}

export async function buildSecondedStaff (
  db: Db,
  input: { month: string },
): Promise<DailyOpsStaffSecondedDto> {
  const range = parseMonth(input.month)
  if (!range) throw new Error('month must be YYYY-MM')

  const locationIds = VENUE_STRIP_LOCATIONS.map((v) => v.locationId)
  const [ftMembers, docs] = await Promise.all([
    loadFtMembers(db),
    db
      .collection<AggDoc>('eitje_time_registration_aggregation')
      .find({
        period_type: 'day',
        period: { $gte: range.startDate, $lte: range.endDate },
        locationId: { $in: locationIds },
        total_hours: { $gt: 0 },
      })
      .project({
        period: 1,
        locationId: 1,
        location_name: 1,
        userId: 1,
        user_name: 1,
        team_name: 1,
        total_hours: 1,
      })
      .toArray(),
  ])

  const ftById = new Map<string, FtMember>()
  const ftByName = new Map<string, FtMember>()
  for (const m of ftMembers) {
    ftByName.set(m.nameKey, m)
    for (const id of m.ids) ftById.set(id, m)
  }

  const byPerson = new Map<string, PersonAcc>()
  for (const doc of docs) {
    const userId = String(doc.userId ?? '').trim()
    const userName = String(doc.user_name ?? '').trim() || 'Unknown'
    const ft = resolveFt(userId, userName, ftById, ftByName)
    if (!ft) continue

    const key = userId || ft.nameKey
    const acc =
      byPerson.get(key) ??
      {
        userId: userId || ft.nameKey,
        userName: ft.name,
        contractType: ft.contractType,
        locations: new Map(),
      }
    if (userName && !acc.userName) acc.userName = ft.name
    addHours(acc, doc)
    byPerson.set(key, acc)
  }

  const staff = [...byPerson.values()]
    .map(finalizePerson)
    .filter((p): p is DailyOpsStaffSecondedPersonDto => p != null)
    .sort((a, b) => a.userName.localeCompare(b.userName))

  return {
    month: input.month,
    range,
    staffCount: staff.length,
    staff,
  }
}

export async function buildSecondedTeamDays (
  db: Db,
  input: {
    month: string
    userId: string
    locationId: string
    teamName: string
  },
): Promise<DailyOpsStaffSecondedTeamDaysDto> {
  const range = parseMonth(input.month)
  if (!range) throw new Error('month must be YYYY-MM')

  const userId = String(input.userId ?? '').trim()
  const locationId = String(input.locationId ?? '').trim()
  const teamName = String(input.teamName ?? '').trim()
  if (!userId || !locationId || !teamName) {
    throw new Error('userId, locationId, and teamName are required')
  }

  const ftMembers = await loadFtMembers(db)
  const ftById = new Map<string, FtMember>()
  const ftByName = new Map<string, FtMember>()
  for (const m of ftMembers) {
    ftByName.set(m.nameKey, m)
    for (const id of m.ids) ftById.set(id, m)
  }

  const userIdVariants = idKeys(userId)
  const docs = await db
    .collection<AggDoc>('eitje_time_registration_aggregation')
    .find({
      period_type: 'day',
      period: { $gte: range.startDate, $lte: range.endDate },
      locationId,
      team_name: teamName,
      $or: [
        { userId: { $in: userIdVariants } },
        ...(userIdVariants.some((k) => !Number.isNaN(Number(k)))
          ? [{ userId: { $in: userIdVariants.map(Number).filter((n) => !Number.isNaN(n)) } }]
          : []),
      ],
      total_hours: { $gt: 0 },
    })
    .project({
      period: 1,
      locationId: 1,
      location_name: 1,
      userId: 1,
      user_name: 1,
      team_name: 1,
      total_hours: 1,
    })
    .toArray()

  const byDay = new Map<string, number>()
  let userName = ''
  let locationName = venueName(locationId, '')
  for (const doc of docs) {
    const ft = resolveFt(String(doc.userId ?? ''), String(doc.user_name ?? ''), ftById, ftByName)
    if (!ft) continue
    const date = String(doc.period ?? '')
    const hours = Number(doc.total_hours ?? 0)
    if (!date || hours <= 0) continue
    byDay.set(date, round2((byDay.get(date) ?? 0) + hours))
    userName = ft.name
    locationName = venueName(locationId, String(doc.location_name ?? ''))
  }

  const days = [...byDay.entries()]
    .map(([date, hours]) => ({ date, hours: round2(hours) }))
    .sort((a, b) => a.date.localeCompare(b.date))

  return {
    month: input.month,
    userId,
    userName: userName || userId,
    locationId,
    locationName,
    teamName,
    totalHours: round2(days.reduce((s, d) => s + d.hours, 0)),
    days,
  }
}
