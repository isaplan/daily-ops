<template>
  <div class="space-y-6 p-4 md:p-6">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <NuxtLink to="/staff-org" class="text-sm text-gray-600 hover:text-gray-900">← Scenarios</NuxtLink>
        <h1 class="mt-1 text-2xl font-bold text-gray-900">{{ scenario?.name ?? 'Staff Org' }}</h1>
        <p class="text-sm text-gray-600">
          Team first, then roster.
          <span v-if="scenario" class="ml-1 text-gray-500">
            · {{ (scenario.orgAssignments ?? []).length }} on org
            · {{ scenario.placements.length }} placements
          </span>
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UButton size="sm" variant="outline" :loading="refreshingRoster" @click="refreshRoster">
          Sync roster from members
        </UButton>
      </div>
    </header>

    <div v-if="pending" class="text-sm text-gray-500">Loading…</div>
    <div v-else-if="!scenario" class="text-sm text-red-600">Scenario not found.</div>
    <template v-else>
      <div class="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        <button
          v-for="t in mainTabs"
          :key="t.id"
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium"
          :class="mainTab === t.id
            ? 'bg-gray-900 text-white'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'"
          @click="mainTab = t.id"
        >
          {{ t.label }}
        </button>
      </div>

      <div v-if="mainTab === 'roster'" class="flex flex-wrap gap-2">
        <button
          v-for="v in openVenues"
          :key="v.locationId"
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium"
          :class="locationId === v.locationId
            ? 'bg-gray-900 text-white'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'"
          @click="locationId = v.locationId"
        >
          {{ v.short }}
        </button>
      </div>

      <StaffOrgTeamBuilder
        v-if="mainTab === 'team'"
        :venues="scenario.venues ?? []"
        :roster="scenario.roster"
        :org-assignments="scenario.orgAssignments ?? []"
        :executive-assignments="scenario.executiveAssignments ?? []"
        :inactive-member-ids="scenario.inactiveMemberIds ?? []"
        :hidden-member-ids="scenario.hiddenMemberIds ?? []"
        :targets="scenario.locationTargets ?? []"
        :month-plans="scenario.monthPlans ?? []"
        :day-phases="scenario.locationDayPhases ?? []"
        :rules="scenario.locationRules"
        :slot-hours="slotHours"
        :benchmarks="laborBenchmarks"
        :saving-targets="savingTargets"
        :saving-rules="savingRules"
        :saving-month-plans="savingMonthPlans"
        :saving-day-phases="savingDayPhases"
        :scenario-name="scenario.name"
        @update:org="onOrg"
        @update:executive="onExecutive"
        @update:inactive="onInactive"
        @update:hidden="onHidden"
        @update:venues="onVenues"
        @update:desired-hours="onDesiredHours"
        @update:desired-days="onDesiredDays"
        @update:management-hours="onManagementHours"
        @save-targets="onSaveTargets"
        @save-rules="onSaveRules"
        @save-month-plans="onSaveMonthPlans"
        @save-day-phases="onSaveDayPhases"
      />

      <StaffOrgBoard
        v-else
        :location-id="locationId"
        :roster="rosterForBoard"
        :full-roster="scenario.roster"
        :org-assignments="scenario.orgAssignments ?? []"
        :placements="scenario.placements"
        :metrics="metrics"
        :slot-hours="slotHours"
        :day-phases="scenario.locationDayPhases ?? []"
        :location-targets="scenario.locationTargets ?? []"
        :inactive-member-ids="scenario.inactiveMemberIds ?? []"
        :hidden-member-ids="scenario.hiddenMemberIds ?? []"
        :weekday-shares="weekdayShares"
        :month-plans="scenario.monthPlans ?? []"
        :print-title="scenario.name"
        :location-label="activeVenueLabel"
        @update:placements="onPlacements"
        @update:inactive="onInactive"
        @update:hidden="onHidden"
        @update:desired-days="onDesiredDays"
        @update:desired-hours="onDesiredHours"
        @update:management-hours="onManagementHours"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: pages/staff-org/[id]
 * @created: 2026-07-22T18:00:00.000Z
 * @last-modified: 2026-12-01T16:15:00.000Z
 * @description: Staff Org — TeamBuilder + RosterPlanner tabs
 * @last-fix: [2026-12-01] Pass monthPlans into RosterPlanner metrics
 * @adr-ref: ADR-016
 */

import type {
  StaffOrgAssignment,
  StaffOrgCellMetrics,
  StaffOrgExecutiveAssignment,
  StaffOrgLaborBenchmark,
  StaffOrgLocationRule,
  StaffOrgLocationTargets,
  StaffOrgPlacement,
  StaffOrgScenario,
  StaffOrgSlotHours,
  StaffOrgLocationDayPhases,
  StaffOrgVenue,
  StaffOrgVenueMonthPlan,
} from '~/types/staff-org'
import { defaultStaffOrgVenues } from '~/utils/staffOrg/defaultVenues'
import { buildSlotMetrics } from '~/utils/staffOrg/buildSlotMetrics'
import { rebalanceContractHours } from '~/utils/staffOrg/contractHours'
import { roleFromContractType } from '~/utils/staffOrg/seedOrgAssignments'
import { classifyStaffContractType } from '~/utils/dailyOpsStaffContractBuckets'
import {
  isNeedMemberId,
  needBucketFromMemberId,
} from '~/utils/staffOrg/rosterPlaceholders'

definePageMeta({ keepalive: false })

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))

type BoardPayload = {
  scenario: StaffOrgScenario
  slotHours: StaffOrgSlotHours[]
  metrics: StaffOrgCellMetrics[]
}

const { data, pending, refresh } = await useAsyncData(
  () => `staff-org-scenario-${id.value}`,
  () => $fetch<{ success: boolean; data: BoardPayload }>(`/api/staff-org/scenarios/${id.value}`),
  { watch: [id] },
)

const scenario = computed(() => data.value?.data.scenario ?? null)
const slotHours = computed(() => data.value?.data.slotHours ?? [])
const metrics = computed(() => data.value?.data.metrics ?? [])

onMounted(() => {
  void refresh()
})

const mainTabs = [
  { id: 'team' as const, label: '1. TeamBuilder' },
  { id: 'roster' as const, label: '2. RosterPlanner' },
]
const mainTab = ref<'team' | 'roster'>('team')

const openVenues = computed(() =>
  (scenario.value?.venues?.length ? scenario.value.venues : defaultStaffOrgVenues())
    .filter((v) => v.status === 'open'),
)
const locationId = ref('')
const activeVenueLabel = computed(() => {
  const v = openVenues.value.find((x) => x.locationId === locationId.value)
  return v?.short ?? v?.name ?? ''
})
watch(
  openVenues,
  (list) => {
    if (!list.length) return
    if (!list.some((v) => v.locationId === locationId.value)) {
      locationId.value = list[0]!.locationId
    }
  },
  { immediate: true },
)
/**
 * RosterPlanner pool: ZZP always; FT/PT only if on an open-venue org row
 * or home is an open venue (drops sold LAT orphans with no open assignment).
 * Inactive still included for the Not-active panel; hidden out.
 */
const rosterForBoard = computed(() => {
  const s = scenario.value
  if (!s) return []
  const inactive = new Set(s.inactiveMemberIds ?? [])
  const hidden = new Set(s.hiddenMemberIds ?? [])
  const openVenueIds = new Set(
    (s.venues?.length ? s.venues : defaultStaffOrgVenues())
      .filter((v) => v.status === 'open')
      .map((v) => v.locationId),
  )
  const assignedHere = new Set(
    (s.orgAssignments ?? [])
      .filter((a) => a.locationId === locationId.value)
      .map((a) => a.memberId),
  )
  const assignedAtOpen = new Set(
    (s.orgAssignments ?? [])
      .filter((a) => openVenueIds.has(a.locationId))
      .map((a) => a.memberId),
  )
  return s.roster.filter((m) => {
    if (hidden.has(m.memberId)) return false
    if (inactive.has(m.memberId)) return true
    // ZZP fill gaps at any venue — ignore home-org location
    if (classifyStaffContractType(m.contractType) === 'zzp') return true
    if (assignedHere.has(m.memberId)) return true
    // Assigned only at another open venue → stay off this location's pool
    if (assignedAtOpen.has(m.memberId)) return false
    const home = m.homeLocationId?.trim() || null
    // Truly unassigned FT/PT: only if home is still an open scenario venue
    return Boolean(home && openVenueIds.has(home))
  })
})

/** Selected Period plan months for this venue → prior-year weekday mix. */
const planningPlanMonths = computed(() => {
  const plan = (scenario.value?.monthPlans ?? []).find(
    (p) => p.locationId === locationId.value,
  )
  const selected = (plan?.months ?? [])
    .filter((m) => m.selected !== false)
    .map((m) => m.month)
    .filter(Boolean)
    .sort()
  return selected
})

const planningMonthsKey = computed(() => planningPlanMonths.value.join(',') || 'none')

const { data: shareData } = await useAsyncData(
  () => `staff-org-wd-share-${locationId.value}-${planningMonthsKey.value}`,
  () => {
    const months = planningPlanMonths.value
    if (!months.length) {
      return Promise.resolve({
        success: true as const,
        data: { shares: [] as Array<{ weekday: number; share: number }> },
      })
    }
    const qs = new URLSearchParams({
      locationId: locationId.value,
      months: months.join(','),
    })
    return $fetch<{
      success: boolean
      data: { shares: Array<{ weekday: number; share: number }> }
    }>(`/api/staff-org/weekday-revenue-share?${qs.toString()}`)
  },
  { watch: [locationId, planningMonthsKey] },
)

const weekdayShares = computed(() => {
  const raw = shareData.value?.data.shares ?? []
  const mapped = raw.map((s) => ({
    weekday: s.weekday as 0 | 1 | 2 | 3 | 4 | 5 | 6,
    share: s.share,
  }))
  const sum = mapped.reduce((a, s) => a + s.share, 0)
  if (sum > 0.01) return mapped
  // No period months / no history yet — flat week so Rev.Est still shows
  return ([0, 1, 2, 3, 4, 5, 6] as const).map((weekday) => ({
    weekday,
    share: 1 / 7,
  }))
})

const { data: benchmarkData } = await useAsyncData(
  'staff-org-labor-benchmarks',
  () => $fetch<{
    success: boolean
    data: { year: number; venues: StaffOrgLaborBenchmark[] }
  }>('/api/staff-org/labor-benchmarks'),
)

const laborBenchmarks = computed(() => benchmarkData.value?.data.venues ?? [])

const toast = useToast()
const SAVE_TOAST_ID = 'staff-org-save'

const savingRules = ref(false)
const savingTargets = ref(false)
const savingMonthPlans = ref(false)
const savingDayPhases = ref(false)
const refreshingRoster = ref(false)
let saveTimer: ReturnType<typeof setTimeout> | null = null
let patchChain: Promise<void> = Promise.resolve()
/** Bumped on every local board edit + each PATCH start; stale responses ignored. */
let saveGen = 0

function clearSaveTimer() {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
}

function showSaveToast(
  title: string,
  color: 'neutral' | 'green' | 'red' = 'neutral',
  duration = 2000,
) {
  const existing = toast.toasts.value.some((t) => t.id === SAVE_TOAST_ID)
  if (existing) {
    toast.update(SAVE_TOAST_ID, { title, color, duration })
  } else {
    toast.add({ id: SAVE_TOAST_ID, title, color, duration })
  }
}

function recomputeLocalMetrics() {
  const payload = data.value?.data
  if (!payload?.scenario) return
  payload.metrics = buildSlotMetrics({
    placements: payload.scenario.placements,
    rules: payload.scenario.locationRules,
    roster: payload.scenario.roster,
    slotHours: payload.slotHours,
    orgAssignments: payload.scenario.orgAssignments,
  })
}

function prunePlacementsToOrg() {
  const s = data.value?.data.scenario
  if (!s) return
  const inactive = new Set(s.inactiveMemberIds ?? [])
  const allowed = new Set(
    (s.orgAssignments ?? []).map((a) => `${a.memberId}|${a.locationId}|${a.team}`),
  )
  s.placements = s.placements.filter((p) => {
    if (inactive.has(p.memberId)) return false
    if (isNeedMemberId(p.memberId)) return true
    return allowed.has(`${p.memberId}|${p.locationId}|${p.team}`)
  })
}

/** Latest board fields from local scenario (avoids stale closures). */
function boardPatchBody(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const s = data.value?.data.scenario
  if (!s) return { ...extra }
  const rosterDesiredHours = s.roster
    .filter((m) => m.desiredWeeklyHours !== undefined)
    .map((m) => ({
      memberId: m.memberId,
      desiredWeeklyHours: m.desiredWeeklyHours ?? null,
    }))
  const rosterDesiredDays = s.roster
    .filter((m) => m.desiredWeeklyDays !== undefined)
    .map((m) => ({
      memberId: m.memberId,
      desiredWeeklyDays: m.desiredWeeklyDays ?? null,
    }))
  const rosterManagementHours = s.roster
    .filter((m) => m.managementWeeklyHours !== undefined)
    .map((m) => ({
      memberId: m.memberId,
      managementWeeklyHours: m.managementWeeklyHours ?? null,
    }))
  return {
    orgAssignments: s.orgAssignments ?? [],
    executiveAssignments: s.executiveAssignments ?? [],
    placements: s.placements ?? [],
    inactiveMemberIds: s.inactiveMemberIds ?? [],
    hiddenMemberIds: s.hiddenMemberIds ?? [],
    venues: s.venues,
    ...(rosterDesiredHours.length ? { rosterDesiredHours } : {}),
    ...(rosterDesiredDays.length ? { rosterDesiredDays } : {}),
    ...(rosterManagementHours.length ? { rosterManagementHours } : {}),
    ...extra,
  }
}

function scheduleBoardSave() {
  saveGen += 1
  const targetId = id.value
  clearSaveTimer()
  saveTimer = setTimeout(() => {
    if (targetId !== id.value) return
    void flushBoardSave()
  }, 400)
}

async function flushBoardSave(extra: Record<string, unknown> = {}) {
  clearSaveTimer()
  const targetId = id.value
  if (!data.value?.data.scenario || targetId !== id.value) return
  await patchScenario(boardPatchBody(extra), targetId)
}

function onOrg(orgAssignments: StaffOrgAssignment[]) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.orgAssignments = orgAssignments
  const orgIds = new Set(orgAssignments.map((a) => a.memberId))
  data.value.data.scenario.executiveAssignments = (
    data.value.data.scenario.executiveAssignments ?? []
  ).filter((e) => !orgIds.has(e.memberId))
  prunePlacementsToOrg()
  recomputeLocalMetrics()
  scheduleBoardSave()
}

function onDesiredHours(memberId: string, hours: number | null) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.roster = data.value.data.scenario.roster.map((m) =>
    m.memberId === memberId ? { ...m, desiredWeeklyHours: hours } : m,
  )
  scheduleBoardSave()
}

function onDesiredDays (memberId: string, days: number | null) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.roster = data.value.data.scenario.roster.map((m) =>
    m.memberId === memberId ? { ...m, desiredWeeklyDays: days } : m,
  )
  data.value.data.scenario.placements = rebalanceContractHours(
    data.value.data.scenario.placements,
    data.value.data.scenario.roster,
    [memberId],
  )
  recomputeLocalMetrics()
  scheduleBoardSave()
}

function onManagementHours (memberId: string, hours: number | null) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.roster = data.value.data.scenario.roster.map((m) =>
    m.memberId === memberId ? { ...m, managementWeeklyHours: hours } : m,
  )
  // Rebalance placements so cell hours use floor remainder
  data.value.data.scenario.placements = rebalanceContractHours(
    data.value.data.scenario.placements,
    data.value.data.scenario.roster,
    [memberId],
  )
  recomputeLocalMetrics()
  scheduleBoardSave()
}

function onExecutive(executiveAssignments: StaffOrgExecutiveAssignment[]) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.executiveAssignments = executiveAssignments
  const execIds = new Set(executiveAssignments.map((e) => e.memberId))
  data.value.data.scenario.orgAssignments = (data.value.data.scenario.orgAssignments ?? [])
    .filter((a) => !execIds.has(a.memberId))
  prunePlacementsToOrg()
  recomputeLocalMetrics()
  scheduleBoardSave()
}

function onVenues(venues: StaffOrgVenue[]) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.venues = venues
  const closed = new Set(venues.filter((v) => v.status === 'closed').map((v) => v.locationId))
  data.value.data.scenario.orgAssignments = (data.value.data.scenario.orgAssignments ?? [])
    .filter((a) => !closed.has(a.locationId))
  prunePlacementsToOrg()
  recomputeLocalMetrics()
  scheduleBoardSave()
}

function onInactive(inactiveMemberIds: string[]) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.inactiveMemberIds = inactiveMemberIds
  data.value.data.scenario.orgAssignments = (data.value.data.scenario.orgAssignments ?? [])
    .filter((a) => !inactiveMemberIds.includes(a.memberId))
  data.value.data.scenario.executiveAssignments = (
    data.value.data.scenario.executiveAssignments ?? []
  ).filter((a) => !inactiveMemberIds.includes(a.memberId))
  data.value.data.scenario.placements = data.value.data.scenario.placements.filter(
    (p) => !inactiveMemberIds.includes(p.memberId),
  )
  recomputeLocalMetrics()
  scheduleBoardSave()
}

function onHidden (hiddenMemberIds: string[]) {
  if (!data.value?.data.scenario) return
  data.value.data.scenario.hiddenMemberIds = hiddenMemberIds
  const inactive = new Set([
    ...(data.value.data.scenario.inactiveMemberIds ?? []),
    ...hiddenMemberIds,
  ])
  data.value.data.scenario.inactiveMemberIds = [...inactive]
  data.value.data.scenario.orgAssignments = (data.value.data.scenario.orgAssignments ?? [])
    .filter((a) => !inactive.has(a.memberId))
  data.value.data.scenario.executiveAssignments = (
    data.value.data.scenario.executiveAssignments ?? []
  ).filter((a) => !inactive.has(a.memberId))
  data.value.data.scenario.placements = data.value.data.scenario.placements.filter(
    (p) => !inactive.has(p.memberId),
  )
  recomputeLocalMetrics()
  scheduleBoardSave()
}

async function patchScenario(body: Record<string, unknown>, targetId: string) {
  const seq = ++saveGen
  showSaveToast('Saving…', 'neutral', 0)

  const run = async () => {
    try {
      const res = await $fetch<{ success: boolean; data: BoardPayload }>(
        `/api/staff-org/scenarios/${targetId}`,
        { method: 'PATCH', body },
      )
      // Stale response — local edits happened while this PATCH was in flight
      if (seq !== saveGen || targetId !== id.value) return
      data.value = res
      showSaveToast('Saved', 'green', 1800)
    } catch {
      if (seq !== saveGen || targetId !== id.value) return
      showSaveToast('Save failed', 'red', 4000)
      await refresh()
    }
  }

  patchChain = patchChain.then(run, run)
  await patchChain
}

function onPlacements(placements: StaffOrgPlacement[]) {
  if (!data.value?.data.scenario) return
  const s = data.value.data.scenario
  s.placements = placements

  /**
   * Ensure TeamBuilder org rows for every placement team.
   * FT may split week across teams (e.g. 3× bar + 1× bediening) — do NOT wipe
   * other-team org rows or server placementsForOrg drops the rest of the week.
   */
  let org = [...(s.orgAssignments ?? [])]
  let orgChanged = false
  const rosterById = new Map(s.roster.map((m) => [m.memberId, m]))
  const lid = locationId.value

  for (const p of placements) {
    if (p.locationId !== lid) continue
    if (isNeedMemberId(p.memberId)) continue
    const has = org.some(
      (a) => a.memberId === p.memberId && a.locationId === p.locationId && a.team === p.team,
    )
    if (has) continue
    const member = rosterById.get(p.memberId)
    const role = roleFromContractType(member?.contractType ?? '')
      || (needBucketFromMemberId(p.memberId) === 'zzp' ? 'zzp' : 'ft')
    org.push({
      memberId: p.memberId,
      locationId: p.locationId,
      team: p.team,
      role,
    })
    orgChanged = true
  }

  // Drop org teams at this venue that no longer have any placement (split moved away).
  const neededTeam = new Set(
    placements
      .filter((p) => p.locationId === lid && !isNeedMemberId(p.memberId))
      .map((p) => `${p.memberId}|${p.team}`),
  )
  const pruned = org.filter((a) => {
    if (a.locationId !== lid) return true
    const memberPlacedHere = placements.some(
      (p) => p.memberId === a.memberId && p.locationId === lid,
    )
    // Keep TeamBuilder-only org when not on roster board yet
    if (!memberPlacedHere) return true
    return neededTeam.has(`${a.memberId}|${a.team}`)
  })
  if (pruned.length !== org.length) {
    org = pruned
    orgChanged = true
  }

  if (orgChanged) {
    s.orgAssignments = org
    const orgIds = new Set(org.map((a) => a.memberId))
    s.executiveAssignments = (s.executiveAssignments ?? []).filter((e) => !orgIds.has(e.memberId))
  }

  recomputeLocalMetrics()
  scheduleBoardSave()
}

async function onSaveRules(rules: StaffOrgLocationRule[]) {
  savingRules.value = true
  try {
    const sample = rules[0]
    if (!sample) return
    const others = (scenario.value?.locationRules ?? []).filter(
      (r) => !(r.locationId === sample.locationId && r.team === sample.team),
    )
    const forBoard = rules.filter(
      (r) => r.locationId === sample.locationId && r.team === sample.team,
    )
    const locationRules = [...others, ...forBoard]
    if (data.value?.data.scenario) {
      data.value.data.scenario.locationRules = locationRules
      recomputeLocalMetrics()
    }
    // Flush board + rules together so pending DnD is not dropped
    await flushBoardSave({ locationRules })
  } finally {
    savingRules.value = false
  }
}

async function onSaveTargets(locationTargets: StaffOrgLocationTargets[]) {
  savingTargets.value = true
  try {
    if (data.value?.data.scenario) {
      data.value.data.scenario.locationTargets = locationTargets
    }
    await flushBoardSave({ locationTargets })
    showSaveToast('Budget targets saved', 'green', 2200)
  } finally {
    savingTargets.value = false
  }
}

async function onSaveMonthPlans (payload: {
  monthPlans: StaffOrgVenueMonthPlan[]
  locationTargets: StaffOrgLocationTargets[]
}) {
  savingMonthPlans.value = true
  try {
    if (data.value?.data.scenario) {
      data.value.data.scenario.monthPlans = payload.monthPlans
      data.value.data.scenario.locationTargets = payload.locationTargets
    }
    await flushBoardSave({
      monthPlans: payload.monthPlans,
      locationTargets: payload.locationTargets,
    })
  } finally {
    savingMonthPlans.value = false
  }
}

async function onSaveDayPhases (locationDayPhases: StaffOrgLocationDayPhases[]) {
  savingDayPhases.value = true
  try {
    if (data.value?.data.scenario) {
      data.value.data.scenario.locationDayPhases = locationDayPhases
    }
    await flushBoardSave({ locationDayPhases })
  } finally {
    savingDayPhases.value = false
  }
}

async function refreshRoster() {
  refreshingRoster.value = true
  try {
    await flushBoardSave({ refreshRoster: true })
  } finally {
    refreshingRoster.value = false
  }
}

watch(id, () => {
  clearSaveTimer()
  saveGen += 1
  void refresh()
})

onBeforeUnmount(() => {
  clearSaveTimer()
  saveGen += 1
})
</script>
