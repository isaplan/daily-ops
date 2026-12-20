/**
 * @registry-id: staffOrgScenarioRepo
 * @created: 2026-07-22T18:00:00.000Z
 * @last-modified: 2026-11-30T19:10:00.000Z
 * @description: Mongo CRUD for staff_org_scenarios
 * @last-fix: [2026-11-30] Ensure org rows for every placement team before prune
 * @adr-ref: ADR-016
 *
 * @exports-to:
 * ✓ server/api/staff-org/scenarios/*
 * ✓ utils/staffOrg/locationTargets.ts
 * ✓ utils/staffOrg/monthPlan.ts
 * ✓ utils/staffOrg/dayPhases.ts
 */

import type { Db } from 'mongodb'
import { ObjectId } from 'mongodb'
import type {
  StaffOrgAssignment,
  StaffOrgExecutiveArea,
  StaffOrgExecutiveAssignment,
  StaffOrgLocationRule,
  StaffOrgLocationTargets,
  StaffOrgPlacement,
  StaffOrgRosterMember,
  StaffOrgScenario,
  StaffOrgScenarioListItem,
  StaffOrgScenarioStatus,
  StaffOrgSlot,
  StaffOrgTeam,
  StaffOrgLocationDayPhases,
  StaffOrgVenue,
  StaffOrgVenueMonthPlan,
  StaffOrgWeekday,
} from '~/types/staff-org'
import { seedRosterFromMembers } from '~/server/utils/staffOrg/seedRosterFromMembers'
import {
  dedupeOrgAssignments,
  mergeOrgAssignmentsFromRoster,
  rebuildOrgAssignmentsFromRoster,
  roleFromContractType,
} from '~/utils/staffOrg/seedOrgAssignments'
import { defaultStaffOrgVenues, normalizeStaffOrgVenues } from '~/utils/staffOrg/defaultVenues'
import {
  defaultLocationTargets,
  normalizeLocationTargets,
} from '~/utils/staffOrg/locationTargets'
import { normalizeMonthPlans } from '~/utils/staffOrg/monthPlan'
import { normalizeLocationDayPhases } from '~/utils/staffOrg/dayPhases'
import { buildOpeningSlotHours } from '~/utils/staffOrg/buildOpeningSlots'
import { DAILY_OPS_VENUE_OPENING_HOURS } from '~/utils/dailyOpsVenueOpeningHours'
import { applyPlannerDayNameDefaults } from '~/utils/staffOrg/contractHours'
import { isNeedMemberId } from '~/utils/staffOrg/rosterPlaceholders'

/** Bump when org seed rules change (home-location placement, PT/ZZP). */
const ORG_SEED_VERSION = 9

const COLLECTION = 'staff_org_scenarios'
const ALL_TEAMS: StaffOrgTeam[] = ['afwas', 'bediening', 'keuken', 'bar']
const ALL_ROLES = ['manager', 'floor_manager', 'ft', 'pt_sr', 'pt', 'zzp'] as const
const EXEC_AREAS: StaffOrgExecutiveArea[] = ['general', 'keuken', 'operations']

function normalizeExecutive(raw: unknown): StaffOrgExecutiveAssignment[] {
  if (!Array.isArray(raw)) return []
  const byMember = new Map<string, StaffOrgExecutiveAssignment>()
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue
    const r = row as Record<string, unknown>
    const memberId = String(r.memberId ?? '').trim()
    const area = String(r.area ?? '') as StaffOrgExecutiveArea
    if (!memberId || !EXEC_AREAS.includes(area)) continue
    byMember.set(memberId, { memberId, area })
  }
  return [...byMember.values()]
}

function defaultRules(): StaffOrgLocationRule[] {
  const rules: StaffOrgLocationRule[] = []
  const slots: StaffOrgSlot[] = ['day', 'evening']
  const weekdays = [0, 1, 2, 3, 4, 5, 6] as StaffOrgWeekday[]
  for (const v of DAILY_OPS_VENUE_OPENING_HOURS) {
    for (const team of ALL_TEAMS) {
      for (const weekday of weekdays) {
        for (const slot of slots) {
          rules.push({
            locationId: v.locationId,
            team,
            weekday,
            slot,
            minStaff: 0,
            maxStaff: 8,
          })
        }
      }
    }
  }
  return rules
}

function openVenueIds(venues: StaffOrgVenue[]): string[] {
  return venues.filter((v) => v.status === 'open').map((v) => v.locationId)
}

function normalizeAssignments(raw: unknown): StaffOrgAssignment[] {
  if (!Array.isArray(raw)) return []
  const normalized = raw
    .map((row) => {
      if (!row || typeof row !== 'object') return null
      const a = row as Record<string, unknown>
      const memberId = String(a.memberId ?? '')
      const locationId = String(a.locationId ?? '')
      const teamRaw = String(a.team ?? '')
      const team = (ALL_TEAMS.includes(teamRaw as StaffOrgTeam)
        ? teamRaw
        : null) as StaffOrgTeam | null
      let role = String(a.role ?? '')
      if (role === 'pt_zzp') role = 'pt'
      // Bar has no top manager — treat legacy bar managers as Bar Hoofd
      if (team === 'bar' && role === 'manager') role = 'floor_manager'
      if (!memberId || !locationId || !team) return null
      if (!(ALL_ROLES as readonly string[]).includes(role)) return null
      return {
        memberId,
        locationId,
        team,
        role: role as StaffOrgAssignment['role'],
      }
    })
    .filter((a): a is StaffOrgAssignment => Boolean(a))
  return dedupeOrgAssignments(normalized)
}

function placementsForOrg(
  placements: StaffOrgPlacement[],
  orgAssignments: StaffOrgAssignment[],
  inactiveMemberIds: string[],
): StaffOrgPlacement[] {
  const inactive = new Set(inactiveMemberIds)
  const allowed = new Set(
    orgAssignments.map((a) => `${a.memberId}|${a.locationId}|${a.team}`),
  )
  return placements.filter((p) => {
    if (inactive.has(p.memberId)) return false
    // TBD need-FT/PT/ZZP — no org row; keep on board
    if (isNeedMemberId(p.memberId)) return true
    return allowed.has(`${p.memberId}|${p.locationId}|${p.team}`)
  })
}

/**
 * FT may split the week across teams (bar + bediening). Before placementsForOrg,
 * ensure an org row exists for every real placement team so a partial org patch
 * cannot wipe the rest of the week.
 */
function ensureOrgForPlacements(
  orgAssignments: StaffOrgAssignment[],
  placements: StaffOrgPlacement[],
  roster: StaffOrgRosterMember[],
): StaffOrgAssignment[] {
  const rosterById = new Map(roster.map((m) => [m.memberId, m]))
  let next = [...orgAssignments]
  let changed = false
  for (const p of placements) {
    if (isNeedMemberId(p.memberId)) continue
    const key = `${p.memberId}|${p.locationId}|${p.team}`
    if (next.some((a) => `${a.memberId}|${a.locationId}|${a.team}` === key)) continue
    const member = rosterById.get(p.memberId)
    next.push({
      memberId: p.memberId,
      locationId: p.locationId,
      team: p.team,
      role: roleFromContractType(member?.contractType ?? ''),
    })
    changed = true
  }
  return changed ? dedupeOrgAssignments(next) : orgAssignments
}

/** Move Afwas* cards off Keuken onto the Afwas RosterPlanner lane. */
function migrateAfwasLane (
  roster: StaffOrgRosterMember[],
  orgAssignments: StaffOrgAssignment[],
  placements: StaffOrgPlacement[],
): {
  roster: StaffOrgRosterMember[]
  orgAssignments: StaffOrgAssignment[]
  placements: StaffOrgPlacement[]
} {
  const afwasMembers = roster.filter(
    (m) => /^afwas\b/i.test(m.name) || m.teamHint === 'afwas',
  )
  const afwasIds = new Set(afwasMembers.map((m) => m.memberId))
  if (!afwasIds.size) {
    return { roster, orgAssignments, placements }
  }
  const nextRoster = roster.map((m) =>
    afwasIds.has(m.memberId) ? { ...m, teamHint: 'afwas' as const } : m,
  )
  let nextOrg = orgAssignments.map((a) =>
    afwasIds.has(a.memberId) && a.team === 'keuken'
      ? { ...a, team: 'afwas' as const }
      : a,
  )
  // Ensure each Afwas card has an afwas org row at home (so lane drops stick).
  for (const m of afwasMembers) {
    const loc = m.homeLocationId?.trim()
    if (!loc) continue
    const has = nextOrg.some(
      (a) => a.memberId === m.memberId && a.locationId === loc && a.team === 'afwas',
    )
    if (has) continue
    nextOrg = nextOrg.filter(
      (a) => !(a.memberId === m.memberId && a.locationId === loc && a.team === 'keuken'),
    )
    nextOrg.push({
      memberId: m.memberId,
      locationId: loc,
      team: 'afwas',
      role: 'zzp',
    })
  }
  const nextPlacements = placements.map((p) =>
    afwasIds.has(p.memberId) && p.team === 'keuken'
      ? { ...p, team: 'afwas' as const }
      : p,
  )
  return {
    roster: nextRoster,
    orgAssignments: nextOrg,
    placements: nextPlacements,
  }
}

function serialize(doc: Record<string, unknown>): StaffOrgScenario {
  const id = doc._id instanceof ObjectId ? doc._id.toHexString() : String(doc._id)
  const roster = applyPlannerDayNameDefaults(
    Array.isArray(doc.roster) ? (doc.roster as StaffOrgRosterMember[]) : [],
  )
  const inactiveMemberIds = Array.isArray(doc.inactiveMemberIds)
    ? (doc.inactiveMemberIds as string[]).map(String)
    : Array.isArray(doc.excludedMemberIds)
      ? (doc.excludedMemberIds as string[]).map(String)
      : []
  const hiddenMemberIds = Array.isArray(doc.hiddenMemberIds)
    ? (doc.hiddenMemberIds as string[]).map(String)
    : []
  const venues = normalizeStaffOrgVenues(doc.venues)
  const closedIds = new Set(venues.filter((v) => v.status === 'closed').map((v) => v.locationId))
  let orgAssignments = normalizeAssignments(doc.orgAssignments)
  if (
    orgAssignments.length === 0
    && roster.length > 0
    && (!Array.isArray(doc.orgAssignments) || (doc.orgAssignments as unknown[]).length === 0)
  ) {
    orgAssignments = rebuildOrgAssignmentsFromRoster({
      roster,
      inactiveMemberIds,
      openVenueIds: openVenueIds(venues),
    })
  }
  orgAssignments = orgAssignments.filter((a) => !closedIds.has(a.locationId))
  const executiveAssignments = normalizeExecutive(doc.executiveAssignments)
    .filter((e) => !inactiveMemberIds.includes(e.memberId))
  // Executive staff leave venue org
  const execIds = new Set(executiveAssignments.map((e) => e.memberId))
  orgAssignments = orgAssignments.filter((a) => !execIds.has(a.memberId))
  let placements = Array.isArray(doc.placements)
    ? (doc.placements as StaffOrgPlacement[]).filter((p) => !closedIds.has(p.locationId))
    : []
  const migrated = migrateAfwasLane(roster, orgAssignments, placements)
  return {
    _id: id,
    name: String(doc.name ?? ''),
    status: (doc.status as StaffOrgScenarioStatus) ?? 'draft',
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt ?? ''),
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt ?? ''),
    venues,
    locationRules: Array.isArray(doc.locationRules) ? (doc.locationRules as StaffOrgLocationRule[]) : [],
    locationTargets: normalizeLocationTargets(doc.locationTargets),
    monthPlans: normalizeMonthPlans(
      doc.monthPlans as StaffOrgVenueMonthPlan[] | undefined,
      venues.map((v) => v.locationId),
    ),
    locationDayPhases: normalizeLocationDayPhases(
      doc.locationDayPhases as StaffOrgLocationDayPhases[] | undefined,
      venues.map((v) => v.locationId),
      buildOpeningSlotHours(),
    ),
    placements: migrated.placements,
    roster: migrated.roster,
    orgAssignments: migrated.orgAssignments,
    executiveAssignments,
    inactiveMemberIds,
    hiddenMemberIds,
  }
}

export async function listStaffOrgScenarios(db: Db): Promise<StaffOrgScenarioListItem[]> {
  const rows = await db
    .collection(COLLECTION)
    .find({})
    .sort({ updatedAt: -1 })
    .limit(100)
    .toArray()

  return rows.map((doc) => {
    const s = serialize(doc)
    return {
      _id: s._id,
      name: s.name,
      status: s.status,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      placementCount: s.placements.length,
      rosterCount: s.roster.length,
    }
  })
}

export async function createStaffOrgScenario(
  db: Db,
  name: string,
): Promise<StaffOrgScenario> {
  const now = new Date()
  const roster = await seedRosterFromMembers(db)
  const venues = defaultStaffOrgVenues()
  const orgAssignments = rebuildOrgAssignmentsFromRoster({
    roster,
    inactiveMemberIds: [],
    openVenueIds: openVenueIds(venues),
  })
  const doc = {
    name: name.trim(),
    status: 'draft' as const,
    createdAt: now,
    updatedAt: now,
    venues,
    locationRules: defaultRules(),
    locationTargets: defaultLocationTargets(),
    monthPlans: normalizeMonthPlans(null, venues.map((v) => v.locationId)),
    locationDayPhases: normalizeLocationDayPhases(
      null,
      venues.map((v) => v.locationId),
      buildOpeningSlotHours(),
    ),
    placements: [] as StaffOrgPlacement[],
    roster,
    orgAssignments,
    executiveAssignments: [] as StaffOrgExecutiveAssignment[],
    inactiveMemberIds: [] as string[],
    hiddenMemberIds: [] as string[],
    orgSeedVersion: ORG_SEED_VERSION,
  }
  const result = await db.collection(COLLECTION).insertOne(doc)
  return serialize({ ...doc, _id: result.insertedId })
}

export async function getStaffOrgScenario(
  db: Db,
  id: string,
): Promise<StaffOrgScenario | null> {
  if (!ObjectId.isValid(id)) return null
  const doc = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) })
  if (!doc) return null

  const seedVersion = typeof doc.orgSeedVersion === 'number' ? doc.orgSeedVersion : 0
  // One-time roster upgrade — merge new people; keep planner org/executive moves
  if (seedVersion < ORG_SEED_VERSION) {
    const venues = normalizeStaffOrgVenues(doc.venues)
    const inactiveMemberIds = Array.isArray(doc.inactiveMemberIds)
      ? (doc.inactiveMemberIds as string[]).map(String)
      : []
    const executiveAssignments = normalizeExecutive(doc.executiveAssignments)
      .filter((e) => !inactiveMemberIds.includes(e.memberId))
    const execIds = new Set(executiveAssignments.map((e) => e.memberId))
    const roster = preserveDesiredHoursFromExisting(
      await seedRosterFromMembers(db),
      Array.isArray(doc.roster) ? (doc.roster as StaffOrgRosterMember[]) : [],
    )
    const existingOrg = normalizeAssignments(doc.orgAssignments)
    const closedIds = new Set(venues.filter((v) => v.status === 'closed').map((v) => v.locationId))
    const orgAssignments = (
      existingOrg.length > 0
        ? mergeOrgAssignmentsFromRoster({
            roster,
            existing: existingOrg,
            inactiveMemberIds,
            openVenueIds: openVenueIds(venues),
          })
        : rebuildOrgAssignmentsFromRoster({
            roster,
            inactiveMemberIds,
            openVenueIds: openVenueIds(venues),
          })
    ).filter((a) => !execIds.has(a.memberId) && !closedIds.has(a.locationId))
    const placements = placementsForOrg(
      Array.isArray(doc.placements) ? (doc.placements as StaffOrgPlacement[]) : [],
      orgAssignments,
      inactiveMemberIds,
    )
    await db.collection(COLLECTION).updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          venues,
          roster,
          orgAssignments,
          executiveAssignments,
          placements,
          orgSeedVersion: ORG_SEED_VERSION,
          updatedAt: new Date(),
        },
      },
    )
    const fresh = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) })
    return fresh ? serialize(fresh as Record<string, unknown>) : null
  }

  const serialized = serialize(doc)
  const $persist: Record<string, unknown> = {}
  if (!Array.isArray(doc.venues) || (doc.venues as unknown[]).length === 0) {
    $persist.venues = serialized.venues
  }
  if (!Array.isArray(doc.orgAssignments) || (doc.orgAssignments as unknown[]).length === 0) {
    if (serialized.orgAssignments.length > 0) $persist.orgAssignments = serialized.orgAssignments
  }
  if (Object.keys($persist).length > 0) {
    $persist.updatedAt = new Date()
    await db.collection(COLLECTION).updateOne({ _id: new ObjectId(id) }, { $set: $persist })
  }
  return serialized
}

export type StaffOrgRosterDesiredHoursPatch = {
  memberId: string
  desiredWeeklyHours: number | null
}

export type StaffOrgRosterDesiredDaysPatch = {
  memberId: string
  desiredWeeklyDays: number | null
}

export type StaffOrgRosterManagementHoursPatch = {
  memberId: string
  managementWeeklyHours: number | null
}

export type StaffOrgScenarioPatch = {
  name?: string
  status?: StaffOrgScenarioStatus
  venues?: StaffOrgVenue[]
  locationRules?: StaffOrgLocationRule[]
  locationTargets?: StaffOrgLocationTargets[]
  monthPlans?: StaffOrgVenueMonthPlan[]
  locationDayPhases?: StaffOrgLocationDayPhases[]
  placements?: StaffOrgPlacement[]
  orgAssignments?: StaffOrgAssignment[]
  executiveAssignments?: StaffOrgExecutiveAssignment[]
  inactiveMemberIds?: string[]
  /** Permanently hide from Not active / Unassigned UI. */
  hiddenMemberIds?: string[]
  /** Merge PT/PT Sr available hours onto scenario roster (by memberId). */
  rosterDesiredHours?: StaffOrgRosterDesiredHoursPatch[]
  /** Merge planner days/week onto scenario roster (by memberId). */
  rosterDesiredDays?: StaffOrgRosterDesiredDaysPatch[]
  /** Merge FT management / MT hours onto scenario roster (by memberId). */
  rosterManagementHours?: StaffOrgRosterManagementHoursPatch[]
  refreshRoster?: boolean
}

function mergeDesiredHoursOntoRoster(
  roster: StaffOrgRosterMember[],
  patches: StaffOrgRosterDesiredHoursPatch[],
): StaffOrgRosterMember[] {
  if (!patches.length) return roster
  const byId = new Map(
    patches.map((p) => [
      p.memberId,
      p.desiredWeeklyHours == null || !Number.isFinite(p.desiredWeeklyHours)
        ? null
        : Math.max(0, Math.round(Number(p.desiredWeeklyHours) * 10) / 10),
    ]),
  )
  return roster.map((m) => {
    if (!byId.has(m.memberId)) return m
    return { ...m, desiredWeeklyHours: byId.get(m.memberId) ?? null }
  })
}

function mergeDesiredDaysOntoRoster (
  roster: StaffOrgRosterMember[],
  patches: StaffOrgRosterDesiredDaysPatch[],
): StaffOrgRosterMember[] {
  if (!patches.length) return roster
  const byId = new Map(
    patches.map((p) => [
      p.memberId,
      p.desiredWeeklyDays == null || !Number.isFinite(p.desiredWeeklyDays)
        ? null
        : Math.min(7, Math.max(1, Math.round(Number(p.desiredWeeklyDays)))),
    ]),
  )
  return roster.map((m) => {
    if (!byId.has(m.memberId)) return m
    return { ...m, desiredWeeklyDays: byId.get(m.memberId) ?? null }
  })
}

function mergeManagementHoursOntoRoster (
  roster: StaffOrgRosterMember[],
  patches: StaffOrgRosterManagementHoursPatch[],
): StaffOrgRosterMember[] {
  if (!patches.length) return roster
  const byId = new Map(
    patches.map((p) => [
      p.memberId,
      p.managementWeeklyHours == null || !Number.isFinite(p.managementWeeklyHours)
        ? null
        : Math.max(0, Math.round(Number(p.managementWeeklyHours) * 10) / 10),
    ]),
  )
  return roster.map((m) => {
    if (!byId.has(m.memberId)) return m
    return { ...m, managementWeeklyHours: byId.get(m.memberId) ?? null }
  })
}

function preserveDesiredHoursFromExisting(
  next: StaffOrgRosterMember[],
  existing: StaffOrgRosterMember[],
): StaffOrgRosterMember[] {
  const prevH = new Map(
    existing
      .filter((m) => m.desiredWeeklyHours != null && Number.isFinite(m.desiredWeeklyHours))
      .map((m) => [m.memberId, m.desiredWeeklyHours as number]),
  )
  const prevD = new Map(
    existing
      .filter((m) => m.desiredWeeklyDays !== undefined)
      .map((m) => [m.memberId, m.desiredWeeklyDays as number | null]),
  )
  const prevM = new Map(
    existing
      .filter((m) => m.managementWeeklyHours != null && Number.isFinite(m.managementWeeklyHours))
      .map((m) => [m.memberId, m.managementWeeklyHours as number]),
  )
  if (!prevH.size && !prevD.size && !prevM.size) return applyPlannerDayNameDefaults(next)
  return applyPlannerDayNameDefaults(next.map((m) => {
    let out = m
    const hours = prevH.get(m.memberId)
    if (hours != null) out = { ...out, desiredWeeklyHours: hours }
    if (prevD.has(m.memberId)) {
      out = { ...out, desiredWeeklyDays: prevD.get(m.memberId) ?? null }
    }
    const mt = prevM.get(m.memberId)
    if (mt != null) out = { ...out, managementWeeklyHours: mt }
    return out
  }))
}

export async function patchStaffOrgScenario(
  db: Db,
  id: string,
  patch: StaffOrgScenarioPatch,
): Promise<StaffOrgScenario | null> {
  if (!ObjectId.isValid(id)) return null
  const existing = await db.collection(COLLECTION).findOne(
    { _id: new ObjectId(id) },
    {
      projection: {
        placements: 1,
        inactiveMemberIds: 1,
        hiddenMemberIds: 1,
        orgAssignments: 1,
        executiveAssignments: 1,
        roster: 1,
        venues: 1,
      },
    },
  )
  if (!existing) return null

  const $set: Record<string, unknown> = { updatedAt: new Date() }
  if (typeof patch.name === 'string' && patch.name.trim()) $set.name = patch.name.trim()
  if (patch.status) $set.status = patch.status
  if (Array.isArray(patch.locationRules)) $set.locationRules = patch.locationRules
  if (Array.isArray(patch.locationTargets)) $set.locationTargets = patch.locationTargets

  let venues = Array.isArray(patch.venues)
    ? normalizeStaffOrgVenues(patch.venues)
    : normalizeStaffOrgVenues(existing.venues)
  if (Array.isArray(patch.venues)) $set.venues = venues

  if (Array.isArray(patch.monthPlans)) {
    $set.monthPlans = normalizeMonthPlans(
      patch.monthPlans,
      venues.map((v) => v.locationId),
    )
  }
  if (Array.isArray(patch.locationDayPhases)) {
    $set.locationDayPhases = normalizeLocationDayPhases(
      patch.locationDayPhases,
      venues.map((v) => v.locationId),
      buildOpeningSlotHours(),
    )
  }

  const closedIds = new Set(venues.filter((v) => v.status === 'closed').map((v) => v.locationId))

  let inactive = Array.isArray(patch.inactiveMemberIds)
    ? [...new Set(patch.inactiveMemberIds.map(String))]
    : Array.isArray(existing.inactiveMemberIds)
      ? (existing.inactiveMemberIds as string[]).map(String)
      : []

  let hidden = Array.isArray(patch.hiddenMemberIds)
    ? [...new Set(patch.hiddenMemberIds.map(String))]
    : Array.isArray(existing.hiddenMemberIds)
      ? (existing.hiddenMemberIds as string[]).map(String)
      : []

  let orgAssignments = Array.isArray(patch.orgAssignments)
    ? normalizeAssignments(patch.orgAssignments)
    : normalizeAssignments(existing.orgAssignments)

  let executiveAssignments = Array.isArray(patch.executiveAssignments)
    ? normalizeExecutive(patch.executiveAssignments)
    : normalizeExecutive(existing.executiveAssignments)

  if (Array.isArray(patch.inactiveMemberIds)) {
    $set.inactiveMemberIds = inactive
  }
  if (Array.isArray(patch.hiddenMemberIds)) {
    // Hidden implies inactive for board pruning
    inactive = [...new Set([...inactive, ...hidden])]
    $set.hiddenMemberIds = hidden
    $set.inactiveMemberIds = inactive
  }

  const inactiveSet = new Set(inactive)

  if (
    Array.isArray(patch.orgAssignments)
    || Array.isArray(patch.venues)
    || Array.isArray(patch.inactiveMemberIds)
    || Array.isArray(patch.executiveAssignments)
  ) {
    orgAssignments = orgAssignments
      .filter((a) => !inactiveSet.has(a.memberId) && !closedIds.has(a.locationId))
    orgAssignments = dedupeOrgAssignments(orgAssignments)
    executiveAssignments = executiveAssignments.filter((e) => !inactiveSet.has(e.memberId))

    // Mutual exclusion: venue ↔ executive
    const execIds = new Set(executiveAssignments.map((e) => e.memberId))
    if (Array.isArray(patch.executiveAssignments)) {
      orgAssignments = orgAssignments.filter((a) => !execIds.has(a.memberId))
    }
    if (Array.isArray(patch.orgAssignments)) {
      const orgIds = new Set(orgAssignments.map((a) => a.memberId))
      executiveAssignments = executiveAssignments.filter((e) => !orgIds.has(e.memberId))
    }

    $set.orgAssignments = orgAssignments
    $set.executiveAssignments = executiveAssignments
  }

  if (patch.refreshRoster) {
    const existingRoster = Array.isArray(existing.roster)
      ? (existing.roster as StaffOrgRosterMember[])
      : []
    const roster = preserveDesiredHoursFromExisting(
      await seedRosterFromMembers(db),
      existingRoster,
    )
    $set.roster = roster
    const execIds = new Set(executiveAssignments.map((e) => e.memberId))
    // Merge only — never rebuild (keeps manager / floor / chef lanes)
    orgAssignments = mergeOrgAssignmentsFromRoster({
      roster,
      existing: orgAssignments,
      inactiveMemberIds: inactive,
      openVenueIds: openVenueIds(venues),
    }).filter((a) => !execIds.has(a.memberId))
    $set.orgAssignments = orgAssignments
    $set.orgSeedVersion = ORG_SEED_VERSION
  } else if (
    (Array.isArray(patch.rosterDesiredHours) && patch.rosterDesiredHours.length > 0)
    || (Array.isArray(patch.rosterDesiredDays) && patch.rosterDesiredDays.length > 0)
    || (Array.isArray(patch.rosterManagementHours) && patch.rosterManagementHours.length > 0)
  ) {
    let existingRoster = Array.isArray(existing.roster)
      ? (existing.roster as StaffOrgRosterMember[])
      : []
    if (Array.isArray(patch.rosterDesiredHours) && patch.rosterDesiredHours.length > 0) {
      existingRoster = mergeDesiredHoursOntoRoster(existingRoster, patch.rosterDesiredHours)
    }
    if (Array.isArray(patch.rosterDesiredDays) && patch.rosterDesiredDays.length > 0) {
      existingRoster = mergeDesiredDaysOntoRoster(existingRoster, patch.rosterDesiredDays)
    }
    if (Array.isArray(patch.rosterManagementHours) && patch.rosterManagementHours.length > 0) {
      existingRoster = mergeManagementHoursOntoRoster(existingRoster, patch.rosterManagementHours)
    }
    $set.roster = existingRoster
  }

  let placements = Array.isArray(patch.placements)
    ? patch.placements
    : Array.isArray(existing.placements)
      ? (existing.placements as StaffOrgPlacement[])
      : []

  if (
    Array.isArray(patch.placements)
    || Array.isArray(patch.orgAssignments)
    || Array.isArray(patch.inactiveMemberIds)
    || Array.isArray(patch.venues)
    || Array.isArray(patch.executiveAssignments)
    || patch.refreshRoster
  ) {
    const rosterForOrg = Array.isArray($set.roster)
      ? ($set.roster as StaffOrgRosterMember[])
      : Array.isArray(existing.roster)
        ? (existing.roster as StaffOrgRosterMember[])
        : []
    const orgBefore = orgAssignments
    orgAssignments = ensureOrgForPlacements(orgAssignments, placements, rosterForOrg)
    if (orgAssignments !== orgBefore) {
      $set.orgAssignments = orgAssignments
    }
    placements = placementsForOrg(placements, orgAssignments, inactive)
      .filter((p) => !closedIds.has(p.locationId))
    $set.placements = placements
  }

  const result = await db.collection(COLLECTION).findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set },
    { returnDocument: 'after' },
  )
  if (!result) return null
  return serialize(result as Record<string, unknown>)
}

export async function deleteStaffOrgScenario(db: Db, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  const result = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) })
  return result.deletedCount === 1
}
