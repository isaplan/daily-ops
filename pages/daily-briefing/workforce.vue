<template>
  <div class="space-y-6">
    <header class="space-y-1">
      <h1 class="text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
        Workforce
      </h1>
      <p class="text-sm text-gray-600">
        Planned vs actual roster — click a member for profile
      </p>
    </header>

    <PersonnelSharedChrome />

    <div class="flex min-w-0 items-stretch gap-4">
      <div class="min-w-0 flex-1 space-y-4">
        <div class="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div
            v-for="card in kpiCards"
            :key="card.label"
            class="rounded-lg border-2 border-gray-900 bg-white p-4"
          >
            <p class="text-xs font-semibold uppercase tracking-wide text-gray-500">
              {{ card.label }}
            </p>
            <p class="mt-1 text-2xl font-semibold tabular-nums text-gray-900">
              {{ card.value }}
            </p>
            <p v-if="card.sub" class="mt-1 text-xs tabular-nums" :class="card.subClass">
              {{ card.sub }}
            </p>
          </div>
        </div>

        <PersonnelWorkerTable
          compare
          :live-open-day="liveOpenDay"
          :rows="rows"
          :total="total"
          :pending="pending"
          :error="errorMsg"
          :gap-note="gapNote"
          @select="openMember"
        />
      </div>
      <PersonnelProfileDrawer :member-id="memberId" @close="closeMember" />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyBriefingWorkforcePage
 * @created: 2026-11-08T15:40:00.000Z
 * @last-modified: 2026-11-08T15:55:00.000Z
 * @description: Daily Briefing Workforce — planned vs actual; Today = Started/Active
 * @last-fix: [2026-11-08] Open-day check-ins Started/Active/Live columns
 * @adr-ref: ADR-010, ADR-020, ADR-023, ADR-024
 * @imports-data-from: GET /api/daily-briefing/personnel/schedule
 * @exports-to:
 * ✓ layouts/briefing.vue
 * ✓ components/AppSidebar.vue
 */
import PersonnelSharedChrome from '~/components/staffBriefing/personnel/PersonnelSharedChrome.vue'
import PersonnelWorkerTable from '~/components/staffBriefing/personnel/PersonnelWorkerTable.vue'
import PersonnelProfileDrawer from '~/components/staffBriefing/personnel/PersonnelProfileDrawer.vue'
import type { PersonnelSheetResponse } from '~/types/daily-briefing-personnel'

definePageMeta({
  layout: 'briefing',
})

const { businessDate, locationId, team, memberId, setPersonnelContext } = usePersonnelBriefingContext()

const { data, pending, error } = await useAsyncData(
  'workforce-schedule',
  () => $fetch<PersonnelSheetResponse>('/api/daily-briefing/personnel/schedule', {
    query: {
      date: businessDate.value,
      locationId: locationId.value,
      team: team.value,
      skip: 0,
      limit: 100,
    },
  }),
  { watch: [businessDate, locationId, team] },
)

const rows = computed(() => data.value?.rows ?? [])
const total = computed(() => data.value?.pagination.total ?? 0)
const gapNote = computed(() => data.value?.meta.gapNote ?? null)
const errorMsg = computed(() => (error.value ? 'Failed to load workforce schedule.' : null))
const totals = computed(() => data.value?.totals)
const liveOpenDay = computed(() => data.value?.meta.liveOpenDay === true)

const kpiCards = computed(() => {
  const t = totals.value
  const live = liveOpenDay.value
  if (!t) {
    return [
      { label: 'Headcount', value: '—', sub: null as string | null, subClass: '' },
      { label: live ? 'Active' : 'Hours', value: '—', sub: null, subClass: '' },
      { label: live ? 'Live €' : 'Loaded €', value: '—', sub: null, subClass: '' },
      { label: 'Δ vs plan', value: '—', sub: null, subClass: '' },
    ]
  }
  const hSign = t.hoursDelta > 0 ? '+' : ''
  const cSign = t.costDelta > 0 ? '+' : ''
  return [
    {
      label: 'Headcount',
      value: String(t.headcount),
      sub: live ? `Active ${t.activeCount}` : null as string | null,
      subClass: 'text-gray-500',
    },
    {
      label: live ? 'Live hours' : 'Hours',
      value: `${t.actualHours.toFixed(1)} h`,
      sub: `Plan ${t.plannedHours.toFixed(1)} h`,
      subClass: 'text-gray-500',
    },
    {
      label: live ? 'Live €' : 'Loaded €',
      value: `€${t.actualLoadedCost.toFixed(0)}`,
      sub: `Plan €${t.plannedLoadedCost.toFixed(0)}`,
      subClass: 'text-gray-500',
    },
    {
      label: 'Δ vs plan',
      value: `${hSign}${t.hoursDelta.toFixed(1)} h`,
      sub: `${cSign}€${t.costDelta.toFixed(0)}`,
      subClass: t.costDelta > 0.5 ? 'text-amber-800' : t.costDelta < -0.5 ? 'text-emerald-800' : 'text-gray-500',
    },
  ]
})

function openMember (id: string) {
  void setPersonnelContext({ member: id })
}
function closeMember () {
  void setPersonnelContext({ member: null })
}

useHead({ title: 'Workforce · Daily Briefing' })
</script>
