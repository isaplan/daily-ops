<template>
  <div class="min-w-0 max-w-full space-y-6 overflow-x-hidden">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Profit &amp; Losses
        </h1>
        <p class="mt-1 text-sm text-gray-600">
          Sealed monthly P&amp;L — swipe topics · Total / VK / Bea
        </p>
      </div>
      <nav
        aria-label="PnL venue"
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
      title="Could not load P&L"
      :description="fetchError"
    />

    <div v-else-if="pending && !data" class="space-y-4">
      <div class="h-28 animate-pulse rounded-lg border-2 border-gray-900 bg-white" />
      <div class="h-80 animate-pulse rounded-lg border-2 border-gray-900 bg-white" />
    </div>

    <template v-else-if="data">
      <div
        v-if="latest"
        class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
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
        {{ data.range_label }} · {{ data.month_count }} sealed months · swipe topics →
      </p>

      <div
        class="scrollbar-hide flex w-full min-w-0 snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2"
        aria-label="P&L topics"
      >
        <section
          v-for="topic in topics"
          :key="topic.id"
          class="w-[min(100%,42rem)] max-w-full shrink-0 snap-start overflow-hidden sm:w-[min(100%,48rem)]"
        >
          <DailyOpsFinancePnlAnalyticsTrendChart
            :series="data.series"
            :staff-series="staffPayload?.staff_series"
            :venue="venue"
            :title="topic.title"
            :metric-keys="topic.metricKeys"
            :initial-metrics="topic.initialMetrics"
            :summary-sections="topicSummaries[topic.id]"
          />
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: dailyBriefingPnlPage
 * @created: 2026-11-23T18:10:00.000Z
 * @last-modified: 2026-11-24T12:52:00.000Z
 * @description: Daily Briefing Profit & Losses — topic-swipe sealed P&L charts
 * @last-fix: [2026-11-24] Contain topic carousel overflow (no page sideways scroll)
 * @adr-ref: ADR-022, ADR-004, ADR-023
 * @data-source: GET /api/daily-ops/finance/analytics
 * @exports-to:
 * ✓ layouts/briefing.vue
 */
import type {
  AccountingPnlAnalyticsDto,
  AccountingPnlAnalyticsStaffPoint,
  AccountingPnlAnalyticsVenue,
} from '~/types/accounting-pnl-analytics'
import type { PnlAnalyticsMetricKey } from '~/components/daily-ops/finance/PnlAnalyticsTrendChart.vue'
import { formatAccountingPnlCompact } from '~/utils/accountingPnlFormat'
import {
  buildPnlTopicNarrativeSections,
  type PnlNarrativeSection,
  type PnlTopicId,
} from '~/utils/pnlTopicNarrative'

definePageMeta({
  layout: 'briefing',
})

useHead({
  title: 'Profit & Losses · Daily Briefing',
})

const venue = ref<AccountingPnlAnalyticsVenue>('combined')

const venueOptions: Array<{ value: AccountingPnlAnalyticsVenue; label: string }> = [
  { value: 'combined', label: 'Total' },
  { value: 'vkb', label: 'VK' },
  { value: 'bea', label: 'Bea' },
]

type TopicDef = {
  id: PnlTopicId
  title: string
  metricKeys: PnlAnalyticsMetricKey[]
  initialMetrics: PnlAnalyticsMetricKey[]
}

const topics: TopicDef[] = [
  {
    id: 'revenue',
    title: 'Revenue · total / food / beverage',
    metricKeys: ['revenue', 'revenue_food', 'revenue_bev'],
    initialMetrics: ['revenue', 'revenue_food', 'revenue_bev'],
  },
  {
    id: 'cogs',
    title: 'COGS · total / food / beverage',
    metricKeys: ['cogs', 'cogs_food', 'cogs_bev'],
    initialMetrics: ['cogs', 'cogs_food', 'cogs_bev'],
  },
  {
    id: 'labor',
    title: 'Labor · headcount + €/h + costs',
    metricKeys: [
      'labor', 'labor_contract', 'labor_flex', 'labor_zzp', 'labor_additional',
      'staff', 'staff_ft', 'staff_flex', 'staff_zzp', 'hours', 'labor_prod',
    ],
    initialMetrics: ['staff_ft', 'staff_flex', 'staff_zzp'],
  },
  {
    id: 'fixed',
    title: 'Fixed costs',
    metricKeys: ['fixed'],
    initialMetrics: ['fixed'],
  },
  {
    id: 'result',
    title: 'Results · net',
    metricKeys: ['result', 'result_pct', 'labor_pct', 'cogs_pct'],
    initialMetrics: ['result'],
  },
]

const query = computed(() => ({ venue: venue.value }))

const { data, pending, error: fetchErr } = useFetch<AccountingPnlAnalyticsDto>(
  '/api/daily-ops/finance/analytics',
  { query, watch: [query] },
)

const { data: staffPayload } = useFetch<{ staff_series: AccountingPnlAnalyticsStaffPoint[] }>(
  '/api/daily-ops/finance/analytics/staff',
  { query, watch: [query] },
)

const fetchError = computed(() => {
  if (!fetchErr.value) return null
  return fetchErr.value.message ?? 'Unknown error'
})

const latest = computed(() => data.value?.latest ?? null)

const topicSummaries = computed(() => {
  const series = data.value?.series ?? []
  const staff = staffPayload.value?.staff_series ?? []
  const out = {} as Record<PnlTopicId, PnlNarrativeSection[]>
  for (const t of topics) {
    out[t.id] = buildPnlTopicNarrativeSections(t.id, series, staff)
  }
  return out
})

const kpiTiles = computed(() => {
  const row = latest.value
  if (!row) return []
  return [
    {
      label: 'Revenue',
      value: formatAccountingPnlCompact(row.revenue),
      sub: `Food ${formatAccountingPnlCompact(row.revenue_food)} · Bev ${formatAccountingPnlCompact(row.revenue_bev)}`,
    },
    {
      label: 'COGS',
      value: formatAccountingPnlCompact(row.cogs),
      sub: `Food ${formatAccountingPnlCompact(row.cogs_food)} · Bev ${formatAccountingPnlCompact(row.cogs_bev)}`,
    },
    {
      label: 'Labor',
      value: formatAccountingPnlCompact(row.labor),
      sub: `C ${formatAccountingPnlCompact(row.labor_contract)} · F ${formatAccountingPnlCompact(row.labor_flex)} · Z ${formatAccountingPnlCompact(row.labor_zzp)}`,
    },
    {
      label: 'Fixed',
      value: formatAccountingPnlCompact(row.fixed),
      sub: null as string | null,
    },
    {
      label: 'Result',
      value: formatAccountingPnlCompact(row.result),
      sub: row.result_pct != null ? `${row.result_pct.toFixed(0)}% of sales` : null,
    },
  ]
})
</script>
