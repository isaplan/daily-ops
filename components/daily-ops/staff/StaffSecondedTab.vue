<template>
  <section class="space-y-6">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-[34px] font-extrabold leading-tight tracking-[-0.02em] text-gray-900">
          Seconded
        </h1>
        <p class="text-base text-gray-600">
          Gedetacheerd · FT contract workers at 2+ venues · {{ monthLabel }}
        </p>
      </div>
      <div class="flex flex-col items-stretch gap-2 sm:items-end">
        <div class="flex items-center gap-2">
          <UButton size="sm" color="neutral" variant="outline" @click="prevMonth">Prev</UButton>
          <span class="min-w-[10rem] text-center text-sm font-semibold text-gray-900">
            {{ monthLabel }}
          </span>
          <UButton size="sm" color="neutral" variant="outline" @click="nextMonth">Next</UButton>
        </div>
        <div v-if="payload && payload.staffCount > 0" class="flex flex-wrap items-center justify-end gap-2">
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            :loading="exportBusy === 'compact'"
            @click="downloadVariant('compact')"
          >
            Download compact
          </UButton>
          <UButton
            size="sm"
            color="neutral"
            variant="solid"
            :loading="exportBusy === 'extended'"
            @click="downloadVariant('extended')"
          >
            Download extended
          </UButton>
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            :loading="exportBusy === 'copy'"
            @click="copyExtended"
          >
            {{ copyLabel }}
          </UButton>
        </div>
      </div>
    </header>

    <div v-if="pending" class="grid gap-3">
      <USkeleton v-for="i in 4" :key="`sk-${i}`" class="h-24 w-full rounded-lg" />
    </div>

    <UAlert v-else-if="error" color="error" :title="String(error)" />

    <template v-else-if="payload">
      <div class="grid gap-3 sm:grid-cols-2">
        <div class="rounded-lg border-2 border-gray-900 bg-white p-4">
          <p class="text-xs font-semibold uppercase text-gray-500">FT seconded</p>
          <p class="mt-1 text-2xl font-bold tabular-nums text-gray-900">{{ payload.staffCount }}</p>
        </div>
        <div class="rounded-lg border-2 border-gray-900 bg-white p-4">
          <p class="text-xs font-semibold uppercase text-gray-500">Total hours</p>
          <p class="mt-1 text-2xl font-bold tabular-nums text-gray-900">
            {{ fmtHours(totalHours) }}h
          </p>
        </div>
      </div>

      <p v-if="payload.staffCount === 0" class="text-sm text-gray-600">
        No FT contract workers worked at more than one venue this month.
      </p>

      <div v-else class="grid gap-3">
        <StaffSecondedPersonRow
          v-for="person in payload.staff"
          :key="person.userId"
          :person="person"
          :fetch-team-days="fetchTeamDays"
        />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffSecondedTab
 * @created: 2026-09-03T17:26:00.000Z
 * @last-modified: 2026-09-03T17:55:00.000Z
 * @description: Staff Seconded (Gedetacheerd) month list — FT multi-venue
 * @last-fix: [2026-09-03] Compact + extended .txt download / copy
 * @adr-ref: ADR-004
 * @data-source: direct-db
 * @read-cache-json: none
 * @imports-data-from: composables/useDailyOpsStaffSeconded.ts
 */
import StaffSecondedPersonRow from '~/components/daily-ops/staff/StaffSecondedPersonRow.vue'
import {
  copyText,
  downloadTextFile,
  formatSecondedCompact,
  formatSecondedExtended,
} from '~/utils/dailyOpsStaffSecondedExport'

const {
  payload,
  month,
  monthLabel,
  pending,
  error,
  prevMonth,
  nextMonth,
  fetchTeamDays,
} = useDailyOpsStaffSeconded()

const totalHours = computed(() =>
  (payload.value?.staff ?? []).reduce((s, p) => s + p.totalHours, 0),
)

const exportBusy = ref<'compact' | 'extended' | 'copy' | null>(null)
const copyLabel = ref('Copy extended')

function fmtHours (n: number): string {
  return Number.isFinite(n) ? (Math.round(n * 100) / 100).toFixed(2) : '0.00'
}

function fileBase (): string {
  return `seconded-ft-${month.value}`
}

function downloadVariant (kind: 'compact' | 'extended') {
  const data = payload.value
  if (!data) return
  exportBusy.value = kind
  try {
    const text =
      kind === 'compact'
        ? formatSecondedCompact(data, monthLabel.value)
        : formatSecondedExtended(data, monthLabel.value)
    downloadTextFile(`${fileBase()}-${kind}.txt`, text)
  } finally {
    exportBusy.value = null
  }
}

async function copyExtended () {
  const data = payload.value
  if (!data) return
  exportBusy.value = 'copy'
  const ok = await copyText(formatSecondedExtended(data, monthLabel.value))
  copyLabel.value = ok ? 'Copied' : 'Copy failed'
  exportBusy.value = null
  window.setTimeout(() => {
    copyLabel.value = 'Copy extended'
  }, 1600)
}
</script>
