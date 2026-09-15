<template>
  <article class="rounded-lg border-2 border-gray-900 bg-white">
    <button
      type="button"
      class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50"
      :aria-expanded="open"
      @click="open = !open"
    >
      <div class="min-w-0">
        <p class="truncate text-base font-bold text-gray-900">{{ person.userName }}</p>
        <p class="text-xs text-gray-500">
          {{ person.locationCount }} venues · {{ person.contractType }}
        </p>
      </div>
      <p class="shrink-0 text-lg font-bold tabular-nums text-gray-900">
        {{ fmtHours(person.totalHours) }}h
      </p>
    </button>

    <div v-if="open" class="border-t-2 border-gray-900 px-4 py-3">
      <div
        v-for="loc in person.locations"
        :key="loc.locationId"
        class="mb-4 last:mb-0"
      >
        <div class="mb-2 flex items-baseline justify-between gap-2">
          <h3 class="text-sm font-semibold text-gray-900">{{ loc.locationName }}</h3>
          <span class="text-sm font-semibold tabular-nums text-gray-700">{{ fmtHours(loc.hours) }}h</span>
        </div>
        <ul class="divide-y divide-gray-100 rounded-md border border-gray-200">
          <li
            v-for="team in loc.teams"
            :key="`${loc.locationId}-${team.teamName}`"
            class="flex flex-col"
          >
            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50"
              :aria-expanded="isTeamOpen(loc.locationId, team.teamName)"
              @click="toggleTeam(loc.locationId, loc.locationName, team.teamName)"
            >
              <span class="font-medium text-gray-800 underline-offset-2 hover:underline">
                {{ team.teamName }}
              </span>
              <span class="tabular-nums font-semibold text-gray-900">{{ fmtHours(team.hours) }}h</span>
            </button>
            <div
              v-if="isTeamOpen(loc.locationId, team.teamName)"
              class="border-t border-gray-100 bg-gray-50 px-3 py-2"
            >
              <p v-if="daysPendingKey === teamKey(loc.locationId, team.teamName)" class="text-xs text-gray-500">
                Loading days…
              </p>
              <p v-else-if="daysErrorKey === teamKey(loc.locationId, team.teamName)" class="text-xs text-red-600">
                {{ daysErrorMsg }}
              </p>
              <ul v-else-if="daysFor(loc.locationId, team.teamName)?.length" class="space-y-1">
                <li
                  v-for="d in daysFor(loc.locationId, team.teamName)"
                  :key="d.date"
                  class="flex justify-between text-xs tabular-nums text-gray-700"
                >
                  <span>{{ d.date }}</span>
                  <span class="font-semibold">{{ fmtHours(d.hours) }}h</span>
                </li>
              </ul>
              <p v-else class="text-xs text-gray-500">No day rows</p>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffSecondedPersonRow
 * @created: 2026-09-03T17:26:00.000Z
 * @last-modified: 2026-09-03T17:26:00.000Z
 * @description: One FT seconded person — locations/teams + day expand
 * @last-fix: [2026-09-03] Phase 2 person row with team day drill-down
 */
import type {
  DailyOpsStaffSecondedDayDto,
  DailyOpsStaffSecondedPersonDto,
  DailyOpsStaffSecondedTeamDaysDto,
} from '~/types/daily-ops-staff'

const props = defineProps<{
  person: DailyOpsStaffSecondedPersonDto
  fetchTeamDays: (input: {
    userId: string
    locationId: string
    teamName: string
  }) => Promise<DailyOpsStaffSecondedTeamDaysDto>
}>()

const open = ref(true)
const openTeamKey = ref<string | null>(null)
const daysCache = ref<Record<string, DailyOpsStaffSecondedDayDto[]>>({})
const daysPendingKey = ref<string | null>(null)
const daysErrorKey = ref<string | null>(null)
const daysErrorMsg = ref('')

function fmtHours (n: number): string {
  return Number.isFinite(n) ? (Math.round(n * 100) / 100).toFixed(2) : '0.00'
}

function teamKey (locationId: string, teamName: string): string {
  return `${locationId}::${teamName}`
}

function isTeamOpen (locationId: string, teamName: string): boolean {
  return openTeamKey.value === teamKey(locationId, teamName)
}

function daysFor (locationId: string, teamName: string): DailyOpsStaffSecondedDayDto[] | undefined {
  return daysCache.value[teamKey(locationId, teamName)]
}

async function toggleTeam (locationId: string, _locationName: string, teamName: string) {
  const key = teamKey(locationId, teamName)
  if (openTeamKey.value === key) {
    openTeamKey.value = null
    return
  }
  openTeamKey.value = key
  if (daysCache.value[key]) return

  daysPendingKey.value = key
  daysErrorKey.value = null
  daysErrorMsg.value = ''
  try {
    const res = await props.fetchTeamDays({
      userId: props.person.userId,
      locationId,
      teamName,
    })
    daysCache.value = { ...daysCache.value, [key]: res.days }
  } catch (e) {
    daysErrorKey.value = key
    daysErrorMsg.value = e instanceof Error ? e.message : 'Failed to load days'
  } finally {
    daysPendingKey.value = null
  }
}
</script>
