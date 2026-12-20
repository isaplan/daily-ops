<template>
  <div class="min-w-0 max-w-full space-y-6 overflow-x-hidden">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Peak days
        </h1>
        <p class="mt-1 text-sm text-gray-600">
          Days ≥ €{{ thresholdLabel }} incl. VAT · Bea &amp; Van Kinsbergen · vs last year
        </p>
      </div>
      <nav
        aria-label="Peak days venue"
        class="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-md border-2 border-gray-900 bg-white p-1"
      >
        <button
          v-for="opt in venueOptions"
          :key="opt.value"
          type="button"
          class="rounded px-3 py-1.5 text-sm font-semibold transition-colors"
          :class="venue === opt.value
            ? 'bg-gray-900 text-white'
            : 'text-gray-700 hover:bg-gray-100'"
          :aria-current="venue === opt.value ? 'page' : undefined"
          @click="venue = opt.value"
        >
          {{ opt.label }}
        </button>
      </nav>
    </div>

    <UAlert
      v-if="fetchError"
      color="error"
      variant="soft"
      title="Could not load peak days"
      :description="fetchError"
    />

    <div v-else-if="pending && !data" class="space-y-4">
      <div class="h-28 animate-pulse rounded-lg border-2 border-gray-900 bg-white" />
      <div class="h-80 animate-pulse rounded-lg border-2 border-gray-900 bg-white" />
    </div>

    <template v-else-if="data && summary">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="tile in kpiTiles"
          :key="tile.label"
          class="rounded-lg border-2 border-gray-900 bg-white px-4 py-3"
        >
          <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            {{ tile.label }}
          </p>
          <p class="mt-1 text-xl font-bold tabular-nums text-gray-900">
            {{ tile.value }}
          </p>
          <p v-if="tile.sub" class="mt-0.5 text-xs text-gray-500">
            {{ tile.sub }}
          </p>
        </div>
      </div>

      <div class="rounded-lg border-2 border-gray-900 bg-white px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
          Insight
        </p>
        <p class="mt-1 text-sm leading-relaxed text-gray-800">
          {{ summary.tip }}
        </p>
        <p class="mt-2 text-xs text-gray-500">
          YoY window {{ data.yearPrior }}–{{ data.yearCurrent }} · Jan 1 → {{ data.compareEndMd }}
          (as of {{ data.asOfBusinessDate }}) · sealed snapshot revenue · Lamour excluded
        </p>
      </div>

      <div class="overflow-x-auto rounded-lg border-2 border-gray-900 bg-white">
        <table class="min-w-full text-left text-sm">
          <thead class="border-b-2 border-gray-900 bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
            <tr>
              <th class="px-4 py-3 font-semibold">Month</th>
              <th v-if="showBea" class="px-4 py-3 font-semibold tabular-nums">Bea</th>
              <th v-if="showBea" class="px-4 py-3 font-semibold tabular-nums text-gray-500">Bea LY</th>
              <th v-if="showVkb" class="px-4 py-3 font-semibold tabular-nums">VKB</th>
              <th v-if="showVkb" class="px-4 py-3 font-semibold tabular-nums text-gray-500">VKB LY</th>
              <th v-if="venue === 'All'" class="px-4 py-3 font-semibold tabular-nums">Total</th>
              <th v-if="venue === 'All'" class="px-4 py-3 font-semibold tabular-nums text-gray-500">Total LY</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in tableRows"
              :key="row.month"
              class="border-b border-gray-100 last:border-0"
            >
              <td class="px-4 py-2.5 font-medium text-gray-900">{{ row.month }}</td>
              <td v-if="showBea" class="px-4 py-2.5 tabular-nums text-gray-900">{{ row.bea }}</td>
              <td v-if="showBea" class="px-4 py-2.5 tabular-nums text-gray-500">
                {{ row.beaLy ?? '—' }}
              </td>
              <td v-if="showVkb" class="px-4 py-2.5 tabular-nums text-gray-900">{{ row.vkb }}</td>
              <td v-if="showVkb" class="px-4 py-2.5 tabular-nums text-gray-500">
                {{ row.vkbLy ?? '—' }}
              </td>
              <td v-if="venue === 'All'" class="px-4 py-2.5 tabular-nums font-semibold text-gray-900">
                {{ row.total }}
              </td>
              <td v-if="venue === 'All'" class="px-4 py-2.5 tabular-nums text-gray-500">
                {{ row.totalLy ?? '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyBriefingPeakDaysPage
 * @created: 2026-11-24T12:56:02.000Z
 * @last-modified: 2026-11-24T12:56:02.000Z
 * @description: Daily Briefing Peak days — monthly ≥€10k inc VAT counts + YoY insight
 * @last-fix: [2026-11-24] Initial page right of Profit & Losses
 * @adr-ref: ADR-004, ADR-013, ADR-023
 * @data-source: GET /api/daily-briefing/peak-day-insight
 * @exports-to:
 * ✓ layouts/briefing.vue
 */
import type {
  PeakDayMonthlyInsightPayload,
  PeakDayVenueId,
} from '~/server/utils/dailyBriefing/buildPeakDayMonthlyInsight'

definePageMeta({
  layout: 'briefing',
})

useHead({
  title: 'Peak days · Daily Briefing',
})

const venue = ref<PeakDayVenueId>('All')

const venueOptions: Array<{ value: PeakDayVenueId; label: string }> = [
  { value: 'All', label: 'Total' },
  { value: 'VKB', label: 'VK' },
  { value: 'Bea', label: 'Bea' },
]

const { data, pending, error } = await useFetch<PeakDayMonthlyInsightPayload>(
  '/api/daily-briefing/peak-day-insight',
  { key: 'daily-briefing-peak-day-insight' },
)

const fetchError = computed(() => {
  if (!error.value) return null
  return error.value.message || 'Request failed'
})

const summary = computed(() => data.value?.summaries?.[venue.value] ?? null)

const thresholdLabel = computed(() =>
  new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(
    data.value?.thresholdIncVat ?? 10_000,
  ),
)

const showBea = computed(() => venue.value === 'All' || venue.value === 'Bea')
const showVkb = computed(() => venue.value === 'All' || venue.value === 'VKB')

const tableRows = computed(() => {
  const rows = data.value?.months ?? []
  const yCur = data.value?.yearCurrent
  if (yCur == null) return rows
  // Prefer current-year months first (with LY cols); prior-year-only months after if needed
  const cur = rows.filter((r) => r.month.startsWith(String(yCur)))
  return cur.length ? cur : rows
})

function eur (n: number): string {
  return new Intl.NumberFormat('nl-NL', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n)
}

const kpiTiles = computed(() => {
  const s = summary.value
  const d = data.value
  if (!s || !d) return []
  const dayDelta = s.deltaDays >= 0 ? `+${s.deltaDays}` : `${s.deltaDays}`
  const gap = s.deltaPeakRevenue
  return [
    {
      label: `Peak days ${d.yearCurrent}`,
      value: String(s.peakDays),
      sub: `vs ${s.peakDaysLy} in ${d.yearPrior} (${dayDelta})`,
    },
    {
      label: 'Peak-day revenue',
      value: eur(s.peakRevenue),
      sub: `vs ${eur(s.peakRevenueLy)} LY`,
    },
    {
      label: 'Δ peak revenue',
      value: `${gap >= 0 ? '+' : ''}${eur(gap)}`,
      sub: 'Sum of ≥€10k days YoY',
    },
    {
      label: 'Est. gap (day count)',
      value: `${s.estGapFromPeakDays >= 0 ? '+' : ''}${eur(s.estGapFromPeakDays)}`,
      sub: 'Δ days × avg peak day',
    },
  ]
})
</script>
