<template>
  <div class="flex flex-col rounded-lg border-2 border-teal-500 bg-white p-3">
    <div class="mb-2 min-w-0">
      <h3 class="text-sm font-semibold text-gray-900">
        Hours
        <span class="font-normal text-gray-600">· {{ venueLabel }}</span>
      </h3>
      <p class="text-xs text-gray-600">
        Per day · Open = clocks (+ derived u). Start / Clean = staff u.
      </p>
    </div>

    <div class="min-h-0 flex-1 space-y-3 overflow-y-auto md:max-h-[calc(100vh-18rem)]">
      <div
        v-for="row in local"
        :key="row.kind"
        class="rounded border border-gray-200 bg-gray-50/80 p-2"
      >
        <div class="mb-1.5 flex items-baseline justify-between gap-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-700">
            {{ STAFF_ORG_DAY_PHASE_LABELS[row.kind] }}
          </p>
          <p class="text-[11px] tabular-nums text-gray-600">
            Total
            <span class="font-semibold text-gray-900">{{ phaseWeeklyTotal(row) }}u/w</span>
          </p>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full min-w-[22rem] border-collapse text-[10px]">
            <thead>
              <tr>
                <th class="sticky left-0 bg-gray-50/80 px-1 py-0.5 text-left font-semibold text-gray-600" />
                <th
                  v-for="wd in STAFF_ORG_WEEKDAYS"
                  :key="wd"
                  class="px-0.5 py-0.5 text-center font-semibold text-gray-700"
                >
                  {{ STAFF_ORG_WEEKDAY_SHORT[wd] }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="phase in STAFF_ORG_DAY_PHASE_FIELDS"
                :key="phase.field"
              >
                <th
                  class="sticky left-0 bg-gray-50/80 px-1 py-0.5 text-left font-medium text-gray-600"
                >
                  {{ phase.label }}
                </th>
                <td
                  v-for="wd in STAFF_ORG_WEEKDAYS"
                  :key="`${phase.field}-${wd}`"
                  class="px-0.5 py-0.5 align-top"
                >
                  <div class="flex flex-col items-center gap-0.5">
                    <template v-if="phase.field === 'openHours'">
                      <input
                        :value="cellFor(row, wd).openAt ?? ''"
                        type="time"
                        class="w-[4.5rem] rounded border border-teal-200 bg-white px-0.5 py-0.5 text-[9px] tabular-nums"
                        title="Open time"
                        @change="setClock(row.kind, wd, 'openAt', ($event.target as HTMLInputElement).value)"
                      >
                      <input
                        :value="cellFor(row, wd).closeAt ?? ''"
                        type="time"
                        class="w-[4.5rem] rounded border border-teal-200 bg-white px-0.5 py-0.5 text-[9px] tabular-nums"
                        title="Close time"
                        @change="setClock(row.kind, wd, 'closeAt', ($event.target as HTMLInputElement).value)"
                      >
                      <span class="tabular-nums text-[9px] text-gray-600">
                        {{ cellFor(row, wd).openHours }}u
                      </span>
                    </template>
                    <input
                      v-else
                      :value="cellFor(row, wd)[phase.field]"
                      type="number"
                      min="0"
                      step="0.5"
                      class="w-10 rounded border border-gray-300 px-0.5 py-0.5 text-center text-[10px] tabular-nums"
                      @change="setField(row.kind, wd, phase.field, Number(($event.target as HTMLInputElement).value))"
                    >
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <button
          type="button"
          class="mt-1 text-[10px] font-medium text-teal-800 hover:underline"
          @click="reseedOpen(row.kind)"
        >
          Reset open from schedule
        </button>
      </div>
    </div>

    <p
      v-if="saving"
      class="mt-2 text-[10px] text-teal-700"
    >
      Saving…
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffOrgDayPhasesAside
 * @created: 2026-11-26T19:00:00.000Z
 * @last-modified: 2026-11-26T20:10:00.000Z
 * @description: TeamBuilder aside — Start / Open clocks / Clean
 * @last-fix: [2026-11-26] Drop Close staff-u row (close = closeAt)
 * @adr-ref: ADR-016
 */

import type {
  StaffOrgDayPhaseDayCell,
  StaffOrgDayPhaseKind,
  StaffOrgLocationDayPhases,
  StaffOrgWeekday,
} from '~/types/staff-org'
import {
  applyDayClock,
  dayPhasesForLocation,
  normalizeDayPhasesRow,
  phaseWeeklyTotal,
  scheduleWindowForKind,
  STAFF_ORG_DAY_PHASE_FIELDS,
  STAFF_ORG_DAY_PHASE_LABELS,
  STAFF_ORG_WEEKDAY_SHORT,
  STAFF_ORG_WEEKDAYS,
  type StaffOrgDayPhaseField,
} from '~/utils/staffOrg/dayPhases'

const props = defineProps<{
  locationId: string
  venueLabel: string
  phases: StaffOrgLocationDayPhases[]
  slotHours: unknown[]
  saving?: boolean
}>()

const emit = defineEmits<{
  'update:phases': [phases: StaffOrgLocationDayPhases[]]
}>()

const syncLock = ref(false)

function buildLocal (): StaffOrgLocationDayPhases[] {
  return dayPhasesForLocation(props.phases, props.locationId).map((row) =>
    normalizeDayPhasesRow(row, props.locationId, row.kind),
  )
}

const local = ref<StaffOrgLocationDayPhases[]>(buildLocal())

watch(
  () => [props.locationId, props.phases] as const,
  () => {
    if (syncLock.value) return
    local.value = buildLocal()
  },
  { deep: true },
)

watch(
  () => props.saving,
  (saving, was) => {
    if (was && !saving) syncLock.value = false
  },
)

function emptyCell (weekday: StaffOrgWeekday): StaffOrgDayPhaseDayCell {
  return {
    weekday,
    startupHours: 0,
    openHours: 0,
    closeHours: 0,
    cleanHours: 0,
    openAt: null,
    closeAt: null,
  }
}

function cellFor (row: StaffOrgLocationDayPhases, weekday: StaffOrgWeekday) {
  return row.days.find((d) => d.weekday === weekday) ?? emptyCell(weekday)
}

function push (next: StaffOrgLocationDayPhases[]) {
  local.value = next
  syncLock.value = true
  emit('update:phases', next)
}

function setField (
  kind: StaffOrgDayPhaseKind,
  weekday: StaffOrgWeekday,
  field: StaffOrgDayPhaseField,
  value: number,
) {
  const n = Number.isFinite(value) && value >= 0 ? Math.round(value * 10) / 10 : 0
  push(
    local.value.map((row) => {
      if (row.kind !== kind) return row
      return {
        ...row,
        days: row.days.map((cell) =>
          cell.weekday === weekday ? { ...cell, [field]: n } : cell,
        ),
      }
    }),
  )
}

function setClock (
  kind: StaffOrgDayPhaseKind,
  weekday: StaffOrgWeekday,
  which: 'openAt' | 'closeAt',
  raw: string,
) {
  const nextVal = raw.trim() === '' ? null : raw
  push(
    local.value.map((row) => {
      if (row.kind !== kind) return row
      return {
        ...row,
        days: row.days.map((cell) =>
          cell.weekday === weekday
            ? applyDayClock(cell, { [which]: nextVal })
            : cell,
        ),
      }
    }),
  )
}

function reseedOpen (kind: StaffOrgDayPhaseKind) {
  push(
    local.value.map((row) => {
      if (row.kind !== kind) return row
      return {
        ...row,
        days: row.days.map((cell) => {
          const win = scheduleWindowForKind(props.locationId, kind, cell.weekday)
          if (!win) {
            return applyDayClock(cell, { openAt: null, closeAt: null })
          }
          return applyDayClock(cell, { openAt: win.open, closeAt: win.close })
        }),
      }
    }),
  )
}
</script>
