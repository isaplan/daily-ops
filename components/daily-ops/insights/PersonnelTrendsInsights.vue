<template>
  <div class="min-w-0 max-w-full space-y-6 overflow-x-hidden">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-[34px] font-extrabold leading-tight tracking-[-0.02em] text-gray-900">
          Personnel Trends
        </h1>
        <p class="mt-1 text-base text-gray-600">
          Contracts, costs, hours &amp; labor €/h — sealed months
          <span class="text-gray-400">·</span>
          {{ venueLabel }}
        </p>
      </div>
      <nav
        aria-label="Personnel trends venue"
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
    </header>

    <UAlert
      v-if="fetchError"
      color="error"
      variant="soft"
      title="Could not load personnel trends"
      :description="fetchError"
    />

    <div v-else-if="pending && !pnl" class="space-y-4">
      <USkeleton class="h-28 w-full rounded-lg" />
      <USkeleton class="h-80 w-full rounded-lg" />
    </div>

    <template v-else-if="pnl">
      <div
        v-if="analysisSections.length"
        class="rounded-lg border-2 border-gray-900 bg-white p-4"
      >
        <div class="space-y-3">
          <div
            v-for="block in analysisSections"
            :key="block.title"
          >
            <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              {{ block.title }}
            </p>
            <p class="mt-0.5 text-sm leading-relaxed text-gray-800">
              {{ block.body }}
            </p>
          </div>
        </div>
      </div>

      <div
        v-if="kpiTiles.length"
        class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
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

      <p class="text-xs text-gray-500">
        {{ pnl.range_label }} · {{ pnl.month_count }} sealed months
      </p>

      <div class="grid min-w-0 gap-4 lg:grid-cols-2">
        <DailyOpsFinancePnlAnalyticsTrendChart
          :series="pnl.series"
          :staff-series="staffSeries"
          :venue="venue"
          title="Headcount · FT / Flex / ZZP"
          :metric-keys="['staff_ft', 'staff_flex', 'staff_zzp', 'staff']"
          :initial-metrics="['staff_ft', 'staff_flex', 'staff_zzp']"
        />
        <DailyOpsFinancePnlAnalyticsTrendChart
          :series="pnl.series"
          :staff-series="staffSeries"
          :venue="venue"
          title="Hours · gewerkt"
          :metric-keys="['hours']"
          :initial-metrics="['hours']"
        />
        <DailyOpsFinancePnlAnalyticsTrendChart
          :series="pnl.series"
          :staff-series="staffSeries"
          :venue="venue"
          title="Staff costs · contract / flex / ZZP"
          :metric-keys="['labor', 'labor_contract', 'labor_flex', 'labor_zzp', 'labor_additional']"
          :initial-metrics="['labor_contract', 'labor_flex', 'labor_zzp']"
        />
        <DailyOpsFinancePnlAnalyticsTrendChart
          :series="pnl.series"
          :staff-series="staffSeries"
          :venue="venue"
          title="Labor productivity · €/h"
          :metric-keys="['labor_prod']"
          :initial-metrics="['labor_prod']"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: personnelTrendsInsights
 * @created: 2026-11-24T13:15:00.000Z
 * @last-modified: 2026-11-24T13:15:00.000Z
 * @description: Insights tab — personnel contracts/costs/hours/€/h + BE analysis
 * @last-fix: [2026-11-24] Initial Personnel Trends insights tab
 * @adr-ref: ADR-004, ADR-019, ADR-022
 * @data-source: GET /api/daily-ops/finance/analytics (+ /staff)
 * @exports-to:
 * ✓ components/daily-ops/insights/DailyOpsPerformanceInsights.vue
 */
import type {
  AccountingPnlAnalyticsDto,
  AccountingPnlAnalyticsStaffPoint,
  AccountingPnlAnalyticsVenue,
} from '~/types/accounting-pnl-analytics'
import {
  ACCOUNTING_PNL_LOCATION_ID_TO_VENUE,
} from '~/utils/accountingPnlData'
import { formatAccountingPnlCompact } from '~/utils/accountingPnlFormat'
import {
  buildPersonnelTrendsSections,
  buildPersonnelTrendsSnapshot,
} from '~/utils/personnelTrendsNarrative'

const props = defineProps<{
  locationId?: string | null
}>()

const venue = ref<AccountingPnlAnalyticsVenue>(
  props.locationId
    ? (ACCOUNTING_PNL_LOCATION_ID_TO_VENUE[props.locationId] ?? 'combined')
    : 'combined',
)

watch(
  () => props.locationId,
  (id) => {
    if (!id) {
      venue.value = 'combined'
      return
    }
    venue.value = ACCOUNTING_PNL_LOCATION_ID_TO_VENUE[id] ?? 'combined'
  },
)

const venueOptions: Array<{ value: AccountingPnlAnalyticsVenue; label: string }> = [
  { value: 'combined', label: 'Total' },
  { value: 'vkb', label: 'VK' },
  { value: 'bea', label: 'Bea' },
]

const venueLabel = computed(() =>
  venueOptions.find((o) => o.value === venue.value)?.label ?? 'Total',
)

const query = computed(() => ({ venue: venue.value }))

const {
  data: pnl,
  pending,
  error: fetchErr,
} = useFetch<AccountingPnlAnalyticsDto>('/api/daily-ops/finance/analytics', {
  query,
  watch: [query],
})

const { data: staffPayload } = useFetch<{ staff_series: AccountingPnlAnalyticsStaffPoint[] }>(
  '/api/daily-ops/finance/analytics/staff',
  { query, watch: [query] },
)

const staffSeries = computed(() => staffPayload.value?.staff_series ?? [])

const fetchError = computed(() => {
  if (!fetchErr.value) return null
  return fetchErr.value.message ?? 'Unknown error'
})

const analysisSections = computed(() =>
  buildPersonnelTrendsSections(pnl.value?.series ?? [], staffSeries.value),
)

const snap = computed(() =>
  buildPersonnelTrendsSnapshot(pnl.value?.series ?? [], staffSeries.value),
)

const kpiTiles = computed(() => {
  const s = snap.value
  if (!s) return []
  const staff = s.latestStaff
  return [
    {
      label: 'FT',
      value: staff ? String(staff.ft) : '—',
      sub: staff && s.priorStaff ? `was ${s.priorStaff.ft}` : null as string | null,
    },
    {
      label: 'Flex',
      value: staff ? String(staff.pt) : '—',
      sub: staff && s.priorStaff ? `was ${s.priorStaff.pt}` : null,
    },
    {
      label: 'ZZP',
      value: staff ? String(staff.zzp) : '—',
      sub: staff && s.priorStaff ? `was ${s.priorStaff.zzp}` : null,
    },
    {
      label: 'Hours',
      value: staff ? `${Math.round(staff.hours)}h` : '—',
      sub: null,
    },
    {
      label: 'Staff costs',
      value: formatAccountingPnlCompact(s.latest.labor),
      sub: s.latest.labor_pct != null ? `${s.latest.labor_pct.toFixed(0)}% of sales` : null,
    },
    {
      label: 'Labor €/h',
      value: s.laborProd != null ? `€${Math.round(s.laborProd)}/h` : '—',
      sub: s.medianProd != null ? `median €${Math.round(s.medianProd)}/h` : null,
    },
    {
      label: 'Needed €/h',
      value: s.neededProd != null ? `€${Math.round(s.neededProd)}/h` : '—',
      sub: 'to break even (current COGS mix)',
    },
    {
      label: 'Gap',
      value: s.laborProd != null && s.neededProd != null
        ? `${s.laborProd - s.neededProd >= 0 ? '+' : ''}€${Math.round(s.laborProd - s.neededProd)}/h`
        : '—',
      sub: 'actual vs needed',
    },
  ]
})
</script>
