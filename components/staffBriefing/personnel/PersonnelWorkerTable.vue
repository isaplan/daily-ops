<template>
  <div class="space-y-3">
    <UAlert v-if="gapNote" color="warning" :title="gapNote" />
    <div v-if="pending" class="space-y-2 rounded-lg border-2 border-gray-900 bg-white p-4">
      <div v-for="i in 6" :key="i" class="h-9 animate-pulse rounded bg-gray-100" />
    </div>
    <UAlert v-else-if="error" color="error" :title="error" />
    <div
      v-else-if="rows.length"
      class="overflow-hidden rounded-lg border-2 border-gray-900 bg-white"
    >
      <div class="scrollbar-hide max-h-[calc(100dvh-18rem)] overflow-auto">
        <table
          class="w-full border-separate border-spacing-0 text-left text-sm"
          :class="compare ? (liveOpenDay ? 'min-w-[58rem]' : 'min-w-[52rem]') : 'min-w-[36rem]'"
        >
          <thead>
            <tr class="text-gray-700">
              <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-4 py-3 font-semibold">
                Employee
              </th>
              <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-4 py-3 font-semibold">
                Team / location
              </th>
              <template v-if="compare">
                <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 text-right font-semibold">
                  Planned h
                </th>
                <template v-if="liveOpenDay">
                  <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 font-semibold">
                    Started
                  </th>
                  <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 font-semibold">
                    Active
                  </th>
                  <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 text-right font-semibold">
                    Live h
                  </th>
                </template>
                <th
                  v-else
                  class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 text-right font-semibold"
                >
                  Actual h
                </th>
                <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 text-right font-semibold">
                  Δ h
                </th>
                <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 text-right font-semibold">
                  Planned €
                </th>
                <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 text-right font-semibold">
                  {{ liveOpenDay ? 'Live €' : 'Actual €' }}
                </th>
                <th class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-3 py-3 text-right font-semibold">
                  Δ €
                </th>
              </template>
              <th
                v-else
                class="sticky top-0 z-10 border-b-2 border-gray-900 bg-gray-50 px-4 py-3 text-right font-semibold"
              >
                {{ hoursLabel }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, idx) in rows"
              :key="`${row.userId}-${row.locationId}-${row.teamName}-${idx}`"
              class="border-b border-gray-100 hover:bg-gray-50"
              :class="row.memberId ? 'cursor-pointer' : 'cursor-default opacity-80'"
              @click="onRow(row)"
            >
              <td class="px-4 py-2.5 font-medium text-gray-900">
                {{ row.employeeName }}
              </td>
              <td class="px-4 py-2.5 text-gray-600">
                {{ row.teamName }} · {{ row.locationName }}
              </td>
              <template v-if="compare">
                <td class="px-3 py-2.5 text-right tabular-nums text-gray-900">
                  {{ formatHours(row.plannedHours) }}
                </td>
                <template v-if="liveOpenDay">
                  <td class="px-3 py-2.5 tabular-nums text-gray-900">
                    {{ row.startedLabel ?? '—' }}
                  </td>
                  <td class="px-3 py-2.5">
                    <span
                      class="inline-flex rounded px-1.5 py-0.5 text-xs font-semibold"
                      :class="row.active
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-gray-100 text-gray-600'"
                    >
                      {{ row.active ? 'Yes' : 'No' }}
                    </span>
                  </td>
                  <td class="px-3 py-2.5 text-right tabular-nums font-semibold text-gray-900">
                    {{ formatHours(row.hours) }}
                  </td>
                </template>
                <td
                  v-else
                  class="px-3 py-2.5 text-right tabular-nums font-semibold text-gray-900"
                >
                  {{ formatHours(row.hours) }}
                </td>
                <td
                  class="px-3 py-2.5 text-right tabular-nums font-semibold"
                  :class="deltaClass(row.hoursDelta)"
                >
                  {{ formatDeltaHours(row.hoursDelta) }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-gray-900">
                  {{ formatEur(row.plannedLoadedCost) }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums font-semibold text-gray-900">
                  {{ formatEur(row.actualLoadedCost) }}
                </td>
                <td
                  class="px-3 py-2.5 text-right tabular-nums font-semibold"
                  :class="deltaClass(row.costDelta)"
                >
                  {{ formatDeltaEur(row.costDelta) }}
                </td>
              </template>
              <td v-else class="px-4 py-2.5 text-right tabular-nums font-semibold text-gray-900">
                {{ formatHours(row.hours) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="total > rows.length" class="border-t border-gray-200 px-4 py-2 text-xs text-gray-500">
        Showing {{ rows.length }} of {{ total }}
      </p>
    </div>
    <p v-else class="rounded-lg border-2 border-dashed border-gray-300 bg-white px-4 py-8 text-center text-sm text-gray-500">
      No rows for this day.
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: personnelWorkerTable
 * @created: 2026-11-08T14:05:00.000Z
 * @last-modified: 2026-11-08T15:55:00.000Z
 * @description: Workforce table — sealed Actual, or open-day Started/Active/Live
 * @last-fix: [2026-11-08] Open-day Started/Active/Live columns
 * @adr-ref: ADR-010, ADR-020, ADR-023, ADR-024
 * @exports-to:
 * ✓ pages/daily-briefing/workforce.vue
 */
import type { PersonnelWorkerRow } from '~/types/daily-briefing-personnel'

withDefaults(defineProps<{
  rows: PersonnelWorkerRow[]
  total: number
  pending?: boolean
  error?: string | null
  gapNote?: string | null
  hoursLabel?: string
  compare?: boolean
  /** Open register day — show Started / Active / Live h. */
  liveOpenDay?: boolean
}>(), {
  pending: false,
  error: null,
  gapNote: null,
  hoursLabel: 'Hours',
  compare: false,
  liveOpenDay: false,
})

const emit = defineEmits<{
  select: [memberId: string]
}>()

function formatHours (n: number): string {
  return `${n.toFixed(1)} h`
}

function formatDeltaHours (n: number): string {
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(1)} h`
}

function formatEur (n: number): string {
  return `€${n.toFixed(0)}`
}

function formatDeltaEur (n: number): string {
  const sign = n > 0 ? '+' : ''
  return `${sign}€${n.toFixed(0)}`
}

function deltaClass (n: number): string {
  if (n > 0.05) return 'text-amber-800'
  if (n < -0.05) return 'text-emerald-800'
  return 'text-gray-700'
}

function onRow (row: PersonnelWorkerRow) {
  if (!row.memberId) return
  emit('select', row.memberId)
}
</script>
