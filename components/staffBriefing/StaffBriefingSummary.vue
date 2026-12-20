<template>
  <div class="space-y-8">
    <div v-if="!embedded" class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight text-gray-900">Summary — €{{ target }}/h</h1>
        <p class="mt-1 max-w-2xl text-sm text-gray-600">
          Condensed view. Use <span class="font-medium text-gray-800">Results detail</span> /
          <span class="font-medium text-gray-800">Forecast detail</span> for full day tables.
        </p>
      </div>
    </div>

    <StaffBriefingWeatherCard default-week="last" class-name="max-w-lg" />

    <div class="space-y-8">
      <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 class="text-xl font-semibold tracking-tight text-gray-900">
          {{ embedded ? `Results detail — €${target}/h` : 'Results summary' }}
        </h2>
        <p class="mt-1 text-sm text-gray-600">
          {{
            embedded
              ? 'Summary KPIs & charts first; day tables below.'
              : 'Past periods — sealed / actual performance.'
          }}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="id in locFilters"
          :key="id"
          type="button"
          class="rounded-full px-2.5 py-1 text-xs font-medium"
          :class="loc === id ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'"
          @click="loc = id"
        >
          {{ id }}
        </button>
        <span class="text-gray-300">·</span>
        <button
          v-for="p in periodOptions"
          :key="p.key"
          type="button"
          class="rounded-full px-2.5 py-1 text-xs font-medium"
          :class="periodKey === p.key ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'"
          @click="periodKey = p.key"
        >
          {{ p.label }}
        </button>
        <span class="text-gray-300">·</span>
        <button
          v-for="t in teamFilters"
          :key="t.id"
          type="button"
          class="rounded-full px-2.5 py-1 text-xs font-medium"
          :class="team === t.id ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'"
          @click="team = t.id"
        >
          {{ t.label }}
        </button>
      </div>
    </div>

    <!-- KPI strip -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div
        v-for="k in kpis"
        :key="k.title"
        class="rounded-lg border bg-white p-4 shadow-sm"
        :class="
          k.tone === 'danger'
            ? 'border-red-200'
            : k.tone === 'success'
              ? 'border-emerald-200'
              : k.tone === 'warning'
                ? 'border-amber-200'
                : 'border-gray-200'
        "
      >
        <div class="flex items-start justify-between gap-2">
          <p class="text-xs font-semibold uppercase tracking-wide text-gray-500">{{ k.title }}</p>
          <span
            v-if="k.status"
            class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
            :class="
              k.tone === 'danger'
                ? 'bg-red-100 text-red-800'
                : k.tone === 'success'
                  ? 'bg-emerald-100 text-emerald-800'
                  : k.tone === 'warning'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-gray-100 text-gray-600'
            "
          >
            {{ k.status }}
          </span>
        </div>
        <p
          class="mt-2 text-xl font-semibold tabular-nums"
          :class="
            k.tone === 'danger'
              ? 'text-red-700'
              : k.tone === 'success'
                ? 'text-emerald-700'
                : k.tone === 'warning'
                  ? 'text-amber-700'
                  : 'text-gray-900'
          "
        >
          <span>{{ k.value }}</span>
          <span v-if="k.plannedValue" class="ml-1.5 text-sm font-medium text-gray-400">
            → {{ k.plannedValue }}
          </span>
        </p>
        <p v-if="k.subtitle" class="mt-1 text-xs text-gray-500">{{ k.subtitle }}</p>
        <div v-if="k.compareRows?.length" class="mt-2 space-y-0.5 border-t border-gray-100 pt-2">
          <button
            v-for="row in k.compareRows"
            :key="row.id"
            type="button"
            class="flex w-full items-baseline justify-between gap-2 rounded px-1 py-0.5 text-left text-[11px] tabular-nums transition-colors"
            :class="
              revenueCompare === row.id
                ? 'bg-gray-900 text-white'
                : 'text-gray-600 hover:bg-gray-50'
            "
            @click="revenueCompare = row.id"
          >
            <span class="min-w-0 truncate font-medium">{{ row.label }}</span>
            <span class="shrink-0">
              <span :class="revenueCompare === row.id ? 'text-white/90' : 'text-gray-800'">{{ row.value }}</span>
              <span
                class="ml-1.5"
                :class="
                  revenueCompare === row.id
                    ? 'text-white/70'
                    : row.deltaPct == null
                      ? 'text-gray-400'
                      : row.deltaPct >= 2
                        ? 'text-emerald-600'
                        : row.deltaPct <= -2
                          ? 'text-red-600'
                          : 'text-amber-600'
                "
              >
                {{ row.deltaLabel }}
              </span>
            </span>
          </button>
        </div>
        <div v-if="k.teamRows?.length" class="mt-2 space-y-0.5 border-t border-gray-100 pt-2">
          <div
            v-for="row in k.teamRows"
            :key="row.label"
            class="flex w-full items-baseline justify-between gap-2 px-1 py-0.5 text-[11px] tabular-nums text-gray-600"
          >
            <span class="min-w-0 truncate font-medium">{{ row.label }}</span>
            <span class="shrink-0">
              <span
                class="font-semibold"
                :class="
                  row.tone === 'danger'
                    ? 'text-red-700'
                    : row.tone === 'success'
                      ? 'text-emerald-700'
                      : row.tone === 'warning'
                        ? 'text-amber-700'
                        : 'text-gray-800'
                "
              >
                {{ row.value }}
              </span>
              <span v-if="row.plannedValue" class="ml-1.5 text-gray-400">→ {{ row.plannedValue }}</span>
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Insights — explain each KPI; gear opens per-card rules -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div
        v-for="tip in insights"
        :key="tip.id"
        class="rounded-lg border px-4 py-3"
        :class="
          tip.tone === 'danger'
            ? 'border-red-200 bg-red-50 text-red-900'
            : tip.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : tip.tone === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : 'border-gray-200 bg-gray-50 text-gray-800'
        "
      >
        <div class="flex items-start justify-between gap-2">
          <p class="text-sm font-semibold">{{ tip.title }}</p>
          <button
            v-if="tip.settings"
            type="button"
            class="shrink-0 rounded-md p-1 opacity-70 hover:bg-black/5 hover:opacity-100"
            :aria-expanded="openInsightSettings === tip.id"
            :aria-label="`Edit ${tip.settings} rules`"
            @click="openInsightSettings = openInsightSettings === tip.id ? null : tip.id"
          >
            <UIcon name="i-lucide-settings" class="size-3.5" />
          </button>
        </div>
        <p class="mt-1 text-xs leading-relaxed opacity-90">{{ tip.body }}</p>

        <div
          v-if="openInsightSettings === tip.id && tip.settings === 'prod'"
          class="mt-3 grid gap-2 border-t border-black/10 pt-3 sm:grid-cols-2"
        >
          <label class="block text-[11px] opacity-80">
            Win ≥ €/h
            <input
              v-model.number="rules.prodWin"
              type="number"
              class="mt-1 w-full rounded-md border border-black/15 bg-white px-2 py-1.5 text-sm text-gray-900"
            />
          </label>
          <label class="block text-[11px] opacity-80">
            Okay ≥ €/h
            <input
              v-model.number="rules.prodOk"
              type="number"
              class="mt-1 w-full rounded-md border border-black/15 bg-white px-2 py-1.5 text-sm text-gray-900"
            />
          </label>
        </div>

        <div
          v-else-if="openInsightSettings === tip.id && tip.settings === 'labor'"
          class="mt-3 grid gap-2 border-t border-black/10 pt-3 sm:grid-cols-2"
        >
          <label class="block text-[11px] opacity-80">
            Fail above %
            <input
              v-model.number="rules.laborLoss"
              type="number"
              step="0.5"
              class="mt-1 w-full rounded-md border border-black/15 bg-white px-2 py-1.5 text-sm text-gray-900"
            />
          </label>
          <label class="block text-[11px] opacity-80">
            Win at/below %
            <input
              v-model.number="rules.laborWin"
              type="number"
              step="0.5"
              class="mt-1 w-full rounded-md border border-black/15 bg-white px-2 py-1.5 text-sm text-gray-900"
            />
          </label>
        </div>
      </div>
    </div>

    <!-- Charts -->
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:col-span-2">
        <h2 class="text-sm font-semibold text-gray-900">Revenue per day</h2>
        <p class="mb-3 text-xs text-gray-500">
          Actual · 4w weekday avg · last year · {{ teamLabel }} · {{ periodLabel }}
        </p>
        <D3GroupedBarChart
          v-if="revChartData.length"
          :data="revChartData"
          :series="revSeries"
          date-granularity="week"
          :height="280"
          :show-bars="true"
          :format-bar-value="(v) => `€${Math.round(v)}`"
          :format-bucket-label="dayBucketLabel"
        />
      </section>

      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <h2 class="text-sm font-semibold text-gray-900">Productivity €/h by day</h2>
        <p class="mb-3 text-xs text-gray-500">
          Actual vs goal €{{ target }} · {{ teamLabel }} · {{ periodLabel }}
        </p>
        <D3GroupedBarChart
          v-if="prodChartData.length"
          :data="prodChartData"
          :series="prodSeries"
          :reference-lines="prodRefLines"
          date-granularity="week"
          :height="280"
          :show-bars="true"
          :format-bar-value="(v) => `€${Math.round(v)}`"
          :format-bucket-label="dayBucketLabel"
        />
      </section>

      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <h2 class="text-sm font-semibold text-gray-900">Hours planned vs actual</h2>
        <p class="mb-3 text-xs text-gray-500">{{ teamLabel }} · {{ periodLabel }}</p>
        <D3GroupedBarChart
          v-if="hoursChartData.length"
          :data="hoursChartData"
          :series="hoursSeries"
          date-granularity="week"
          :height="280"
          :show-bars="true"
          :format-bar-value="(v) => `${Math.round(v * 10) / 10}h`"
          :format-bucket-label="dayBucketLabel"
        />
      </section>

      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <h2 class="text-sm font-semibold text-gray-900">Workers actual by team</h2>
        <p class="mb-3 text-xs text-gray-500">Unique people · Total · Kitchen · Service · {{ periodLabel }}</p>
        <D3GroupedBarChart
          v-if="workersChartData.length"
          :data="workersChartData"
          :series="workersSeries"
          date-granularity="week"
          :height="280"
          :show-bars="true"
          :format-bar-value="(v) => `${Math.round(v)}`"
          :format-bucket-label="dayBucketLabel"
        />
      </section>

      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <h2 class="text-sm font-semibold text-gray-900">Labor cost % of revenue</h2>
        <p class="mb-3 text-xs text-gray-500">
          Planned vs actual · {{ laborThresholdLabel }} · green win · amber okay · red fail
        </p>
        <D3GroupedBarChart
          v-if="laborPctChartData.length"
          :data="laborPctChartData"
          :series="laborPctSeries"
          :reference-lines="laborPctRefLines"
          date-granularity="week"
          :height="280"
          :show-bars="true"
          :format-bar-value="(v) => `${Math.round(v)}%`"
          :format-bucket-label="dayBucketLabel"
        />
      </section>

      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:col-span-2">
        <h2 class="text-sm font-semibold text-gray-900">Contract mix — actual hours</h2>
        <p class="mb-3 text-xs text-gray-500">FT · PT / nul-uren · ZZP by day · {{ teamLabel }}</p>
        <D3StackedBarChart
          v-if="mixChartData.length"
          :data="mixChartData"
          :keys="mixKeys"
          :key-labels="mixLabels"
          :colors="mixColors"
          date-granularity="week"
          :height="300"
          :show-stack-totals="true"
          :format-stack-total="(v) => `${Math.round(v)}h`"
          :format-bucket-label="dayBucketLabel"
        />
      </section>
    </div>

    <div v-if="!embedded" class="flex flex-wrap gap-3 border-t border-gray-200 pt-4">
      <button
        type="button"
        class="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white"
        @click="go('results')"
      >
        Open Results detail
      </button>
    </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffBriefingSummary
 * @created: 2026-11-03T20:30:00.000Z
 * @last-modified: 2026-11-07T15:40:00.000Z
 * @description: Results KPIs + charts (standalone or embedded on Results detail)
 * @last-fix: [2026-11-07] Weather card on Results (default last week)
 * @exports-to:
 * ✓ pages/daily-briefing/index.vue
 */
import D3GroupedBarChart from '~/components/charts/D3GroupedBarChart.vue'
import type { GroupedBarReferenceLine, GroupedBarSeries } from '~/components/charts/D3GroupedBarChart.vue'
import D3StackedBarChart from '~/components/charts/D3StackedBarChart.vue'
import snapshot from '~/utils/staffBriefing/staffBriefingSnapshot.json'
import {
  staffBriefingEur,
  staffBriefingHrs,
  staffBriefingNum,
  staffBriefingPct,
} from '~/utils/staffBriefing/format'

const props = withDefaults(defineProps<{ embedded?: boolean }>(), { embedded: false })

type LocFilter = 'All' | 'VKB' | 'Bea'
type TeamFilter = 'total' | 'kitchen' | 'service'
type BriefingView = 'landing' | 'results' | 'forecast'
type RevenueCompare = 'prevWeek' | 'avg4' | 'yearAgo'
type DayRow = Record<string, number | string>
type Tone = 'danger' | 'warning' | 'success' | undefined
type PeriodBlock = {
  key: string
  label: string
  range: string
  All: { rev: number; food: number; bev: number }
  VKB: { rev: number; food: number; bev: number }
  Bea: { rev: number; food: number; bev: number }
}
type KpiRules = { prodWin: number; prodOk: number; laborLoss: number; laborWin: number }

const target = snapshot.target as number
const periodOptions = snapshot.PERIODS as PeriodBlock[]
const weekPeriods = periodOptions.filter((p) => p.key.startsWith('w'))
const planVsActual = snapshot.PLAN_VS_ACTUAL as Record<string, Record<string, DayRow[]>>
const avg4 = snapshot.AVG4 as Record<string, Record<string, { rev: number; food: number; bev: number }>>
const yearAgo = (snapshot as { YEAR_AGO?: Record<string, Record<string, { rev: number; food: number; bev: number }>> })
  .YEAR_AGO ?? {}

const embedded = computed(() => props.embedded)
const view = useState<BriefingView>('dailyBriefingView', () => 'landing')
const rules = useState<KpiRules>('dailyBriefingKpiRules', () => ({
  prodWin: 75,
  prodOk: 65,
  laborLoss: 35,
  laborWin: 32.5,
}))
const revenueCompare = useState<RevenueCompare>('dailyBriefingRevCompare', () => 'avg4')
type InsightSettings = 'prod' | 'labor'
type InsightId = 'revenue' | 'prod' | 'labor' | 'hours'
const openInsightSettings = ref<InsightId | null>(null)
const loc = ref<LocFilter>('All')
const periodKey = ref(periodOptions[0]?.key ?? 'w1')
const team = ref<TeamFilter>('total')
const locFilters: LocFilter[] = ['All', 'VKB', 'Bea']
const teamFilters: Array<{ id: TeamFilter; label: string }> = [
  { id: 'total', label: 'Total' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'service', label: 'Service' },
]

const periodLabel = computed(() => periodOptions.find((p) => p.key === periodKey.value)?.label ?? '')
const teamLabel = computed(() =>
  team.value === 'total' ? 'Total' : team.value === 'kitchen' ? 'Kitchen' : 'Service',
)
const laborThreshold = computed(() => rules.value.laborLoss)
const laborThresholdLabel = computed(
  () => `Max ${staffBriefingNum(rules.value.laborLoss, 1)}% — ≤${staffBriefingNum(rules.value.laborWin, 1)}% = win`,
)

function periodTeamRev(p: PeriodBlock, locF: LocFilter, teamF: TeamFilter): number {
  const b = p[locF]
  return teamF === 'kitchen' ? b.food : teamF === 'service' ? b.bev : b.rev
}

function scoreProd(actProd: number): Tone {
  if (actProd >= rules.value.prodWin) return 'success'
  if (actProd >= rules.value.prodOk) return 'warning'
  return 'danger'
}

function scoreLabor(pct: number): Tone {
  if (pct > rules.value.laborLoss) return 'danger'
  if (pct > rules.value.laborWin) return 'warning'
  return 'success'
}

function scoreRev(current: number, baseline: number | null): Tone {
  if (baseline == null || baseline <= 0) return undefined
  const delta = (current - baseline) / baseline
  if (delta >= 0.02) return 'success'
  if (delta <= -0.02) return 'danger'
  return 'warning'
}

function statusFromTone(tone: Tone): string | null {
  if (tone === 'success') return 'Win'
  if (tone === 'danger') return 'Fail'
  if (tone === 'warning') return 'Okay'
  return null
}

function n(v: number | string | undefined): number {
  return typeof v === 'number' ? v : Number(v) || 0
}
function s(v: number | string | undefined): string {
  return typeof v === 'string' ? v : ''
}

function dayMetrics(d: DayRow, teamF: TeamFilter) {
  const rev = teamF === 'kitchen' ? n(d.food) : teamF === 'service' ? n(d.bev) : n(d.rev)
  const planned =
    teamF === 'kitchen'
      ? n(d.kFtP) + n(d.kFxP)
      : teamF === 'service'
        ? n(d.sFtP) + n(d.sFxP)
        : n(d.kFtP) + n(d.kFxP) + n(d.sFtP) + n(d.sFxP)
  const actual =
    teamF === 'kitchen'
      ? n(d.kFtA) + n(d.kFxA)
      : teamF === 'service'
        ? n(d.sFtA) + n(d.sFxA)
        : n(d.kFtA) + n(d.kFxA) + n(d.sFtA) + n(d.sFxA)
  const costP = teamF === 'kitchen' ? n(d.kCostP) : teamF === 'service' ? n(d.sCostP) : n(d.costP)
  const costA = teamF === 'kitchen' ? n(d.kCostA) : teamF === 'service' ? n(d.sCostA) : n(d.costA)
  const workersP =
    teamF === 'kitchen' ? n(d.kWorkersP) : teamF === 'service' ? n(d.sWorkersP) : n(d.workersP)
  const workersA =
    teamF === 'kitchen' ? n(d.kWorkersA) : teamF === 'service' ? n(d.sWorkersA) : n(d.workersA)
  const ftHA =
    teamF === 'kitchen' ? n(d.kFtHA) : teamF === 'service' ? n(d.sFtHA) : n(d.ftHA)
  const ptHA =
    teamF === 'kitchen' ? n(d.kPtHA) : teamF === 'service' ? n(d.sPtHA) : n(d.ptHA)
  const zzpHA =
    teamF === 'kitchen' ? n(d.kZzpHA) : teamF === 'service' ? n(d.sZzpHA) : n(d.zzpHA)
  const laborPctP = rev > 0 ? (costP / rev) * 100 : 0
  const laborPctA = rev > 0 ? (costA / rev) * 100 : 0
  return { rev, planned, actual, costP, costA, workersP, workersA, ftHA, ptHA, zzpHA, laborPctP, laborPctA }
}

const days = computed(() => planVsActual[periodKey.value]?.[loc.value] ?? [])

function sumPeriod(teamF: TeamFilter) {
  const list = days.value
  let rev = 0
  let planned = 0
  let actual = 0
  let costA = 0
  let costP = 0
  let ftHA = 0
  let ptHA = 0
  let zzpHA = 0
  for (const d of list) {
    const m = dayMetrics(d, teamF)
    rev += m.rev
    planned += m.planned
    actual += m.actual
    costA += m.costA
    costP += m.costP
    ftHA += m.ftHA
    ptHA += m.ptHA
    zzpHA += m.zzpHA
  }
  const planProd = planned > 0 ? Math.round(rev / planned) : 0
  const actProd = actual > 0 ? Math.round(rev / actual) : 0
  const laborPct = rev > 0 ? (costA / rev) * 100 : 0
  const laborPctP = rev > 0 ? (costP / rev) * 100 : 0
  const gapH = actual - planned
  return {
    rev,
    planned,
    actual,
    costA,
    costP,
    ftHA,
    ptHA,
    zzpHA,
    planProd,
    actProd,
    laborPct,
    laborPctP,
    gapH,
  }
}

/** Follows team filter — used by revenue / labor / hours / charts. */
const totals = computed(() => sumPeriod(team.value))
/** Always all hours (kitchen+service) for Productivity headline. */
const totalsAll = computed(() => sumPeriod('total'))
const totalsKitchen = computed(() => sumPeriod('kitchen'))
const totalsService = computed(() => sumPeriod('service'))

const revenueBaselines = computed(() => {
  const key = periodKey.value
  const weekIdx = weekPeriods.findIndex((p) => p.key === key)
  const prevWeek = weekIdx >= 0 && weekIdx < weekPeriods.length - 1 ? weekPeriods[weekIdx + 1] : null
  const month = periodOptions.find((p) => p.key === 'month')
  const year = periodOptions.find((p) => p.key === 'year')

  let prev: PeriodBlock | null = null
  let prevLabel = 'Prior period'
  if (key.startsWith('w')) {
    prev = prevWeek
    prevLabel = prevWeek?.label ?? 'Prior week'
  } else if (key === 'month') {
    prev = year ?? null
    prevLabel = year?.label ?? 'Last year'
  } else if (key === 'year') {
    prev = null
    prevLabel = 'Prior year'
  }

  const prevRev = prev ? periodTeamRev(prev, loc.value, team.value) : null
  const avg4 =
    weekPeriods.reduce((s, p) => s + periodTeamRev(p, loc.value, team.value), 0) /
    Math.max(weekPeriods.length, 1)
  const ya = yearAgo[key]?.[loc.value]
  let yearRev: number | null =
    team.value === 'total' ? (ya?.rev ?? null) : team.value === 'kitchen' ? (ya?.food || null) : (ya?.bev || null)
  // When viewing last month, "last year" compare = the year period block
  if (key === 'month' && year) {
    yearRev = periodTeamRev(year, loc.value, team.value)
  }
  if (yearRev != null && yearRev <= 0) yearRev = null

  return {
    prevWeek: prevRev,
    prevLabel,
    avg4: Math.round(avg4),
    yearAgo: yearRev,
  }
})

const activeRevenueBaseline = computed(() => {
  const b = revenueBaselines.value
  if (revenueCompare.value === 'avg4') return b.avg4
  if (revenueCompare.value === 'yearAgo') return b.yearAgo
  return b.prevWeek
})

type RevenueCompareRow = {
  id: RevenueCompare
  label: string
  value: string
  amount: number | null
  deltaPct: number | null
  deltaLabel: string
}

const revenueCompareRows = computed((): RevenueCompareRow[] => {
  const b = revenueBaselines.value
  const rev = totals.value.rev
  const mk = (id: RevenueCompare, label: string, amount: number | null): RevenueCompareRow => {
    const deltaPct =
      amount != null && amount > 0 ? Math.round(((rev - amount) / amount) * 1000) / 10 : null
    return {
      id,
      label,
      value: amount != null ? staffBriefingEur(amount) : '—',
      amount,
      deltaPct,
      deltaLabel:
        deltaPct == null ? '—' : `${deltaPct > 0 ? '+' : ''}${staffBriefingNum(deltaPct, 1)}%`,
    }
  }
  return [
    mk('avg4', 'Avg 4 weeks', b.avg4),
    mk('prevWeek', b.prevLabel, b.prevWeek),
    mk('yearAgo', 'Last year', b.yearAgo),
  ]
})

type KpiTeamRow = {
  label: string
  value: string
  plannedValue: string | null
  tone: Tone
}

const kpis = computed(() => {
  const t = totals.value
  const all = totalsAll.value
  const kit = totalsKitchen.value
  const svc = totalsService.value
  const prodTone = scoreProd(all.actProd)
  const laborTone = scoreLabor(t.laborPct)
  const hoursTone: Tone =
    t.gapH < -1 ? 'success' : t.gapH > 5 ? 'danger' : t.gapH > 1 ? 'warning' : 'success'
  const base = activeRevenueBaseline.value
  const revTone = scoreRev(t.rev, base)

  const prodTeamRows: KpiTeamRow[] = [
    {
      label: 'Kitchen',
      value: `€${staffBriefingNum(kit.actProd)}/h`,
      plannedValue: `€${staffBriefingNum(kit.planProd)}/h plan`,
      tone: scoreProd(kit.actProd),
    },
    {
      label: 'Service',
      value: `€${staffBriefingNum(svc.actProd)}/h`,
      plannedValue: `€${staffBriefingNum(svc.planProd)}/h plan`,
      tone: scoreProd(svc.actProd),
    },
  ]

  return [
    {
      title: 'Revenue',
      subtitle: `${loc.value} · ${periodLabel.value} · ${teamLabel.value}`,
      value: staffBriefingEur(t.rev),
      plannedValue: null as string | null,
      compareRows: revenueCompareRows.value,
      teamRows: undefined as KpiTeamRow[] | undefined,
      status: statusFromTone(revTone),
      tone: revTone,
    },
    {
      title: 'Productivity',
      subtitle: `Total (all hours) · Win ≥€${staffBriefingNum(rules.value.prodWin)} · Okay ≥€${staffBriefingNum(rules.value.prodOk)}`,
      value: `€${staffBriefingNum(all.actProd)}/h`,
      plannedValue: `€${staffBriefingNum(all.planProd)}/h plan`,
      compareRows: undefined as RevenueCompareRow[] | undefined,
      teamRows: prodTeamRows,
      status: statusFromTone(prodTone),
      tone: prodTone,
    },
    {
      title: 'Labor cost %',
      subtitle: `Actual % · Fail >${staffBriefingNum(rules.value.laborLoss, 1)}% · Win ≤${staffBriefingNum(rules.value.laborWin, 1)}%`,
      value: staffBriefingPct(t.laborPct),
      plannedValue: `${staffBriefingPct(t.laborPctP)} plan`,
      compareRows: undefined as RevenueCompareRow[] | undefined,
      teamRows: undefined as KpiTeamRow[] | undefined,
      status: statusFromTone(laborTone),
      tone: laborTone,
    },
    {
      title: 'Hours vs plan',
      subtitle:
        t.gapH < -0.5
          ? 'Under plan = win (used fewer hours)'
          : t.gapH > 0.5
            ? 'Over plan = fail (used more hours)'
            : 'Matched plan',
      value: staffBriefingHrs(t.actual),
      plannedValue: `${staffBriefingHrs(t.planned)} plan`,
      compareRows: undefined as RevenueCompareRow[] | undefined,
      teamRows: undefined as KpiTeamRow[] | undefined,
      status: statusFromTone(hoursTone),
      tone: hoursTone,
    },
  ]
})

const insights = computed(() => {
  const t = totals.value
  const all = totalsAll.value
  const kit = totalsKitchen.value
  const svc = totalsService.value
  const b = revenueBaselines.value
  const base = activeRevenueBaseline.value
  const revTone = scoreRev(t.rev, base) ?? 'warning'
  const prodTone = scoreProd(all.actProd) ?? 'warning'
  const laborTone = scoreLabor(t.laborPct) ?? 'warning'
  const hoursTone: Tone =
    t.gapH < -1 ? 'success' : t.gapH > 5 ? 'danger' : t.gapH > 1 ? 'warning' : 'success'

  const compareName =
    revenueCompare.value === 'avg4'
      ? 'avg last 4 weeks'
      : revenueCompare.value === 'yearAgo'
        ? 'last year'
        : b.prevLabel.toLowerCase()

  const tips: Array<{
    id: InsightId
    title: string
    body: string
    tone: Tone
    settings: InsightSettings | null
  }> = []

  if (base != null && base > 0) {
    const d = t.rev - base
    tips.push({
      id: 'revenue',
      title: revTone === 'success' ? 'Revenue win' : revTone === 'danger' ? 'Revenue fail' : 'Revenue okay',
      body: `${staffBriefingEur(t.rev)} vs ${staffBriefingEur(base)} (${compareName}): ${d >= 0 ? '+' : ''}${staffBriefingEur(d)}. Pick a compare row on the Revenue KPI.`,
      tone: revTone,
      settings: null,
    })
  } else {
    tips.push({
      id: 'revenue',
      title: 'Revenue',
      body: `${staffBriefingEur(t.rev)} this period. No baseline for “${compareName}” yet — pick another compare row on the Revenue KPI.`,
      tone: 'warning',
      settings: null,
    })
  }

  tips.push({
    id: 'prod',
    title:
      prodTone === 'success'
        ? 'Productivity win'
        : prodTone === 'danger'
          ? 'Productivity fail'
          : 'Productivity okay',
    body: `Total €${staffBriefingNum(all.actProd)}/h (plan €${staffBriefingNum(all.planProd)}/h) · Kitchen €${staffBriefingNum(kit.actProd)}/h · Service €${staffBriefingNum(svc.actProd)}/h. Win ≥€${staffBriefingNum(rules.value.prodWin)} · Okay ≥€${staffBriefingNum(rules.value.prodOk)}.`,
    tone: prodTone,
    settings: 'prod',
  })

  tips.push({
    id: 'labor',
    title:
      laborTone === 'success' ? 'Labor % win' : laborTone === 'danger' ? 'Labor % fail' : 'Labor % okay',
    body: `Actual ${staffBriefingPct(t.laborPct)} (planned ${staffBriefingPct(t.laborPctP)}). ≤${staffBriefingNum(rules.value.laborWin, 1)}% = more margin (win) · >${staffBriefingNum(rules.value.laborLoss, 1)}% = fail.`,
    tone: laborTone,
    settings: 'labor',
  })

  tips.push({
    id: 'hours',
    title:
      hoursTone === 'success' ? 'Hours win' : hoursTone === 'danger' ? 'Hours fail' : 'Hours okay',
    body:
      t.gapH < -0.5
        ? `Used ${staffBriefingHrs(-t.gapH)} fewer than planned — efficiency win.`
        : t.gapH > 0.5
          ? `Used ${staffBriefingHrs(t.gapH)} more than planned — cut flex first.`
          : 'Hours matched the plan.',
    tone: hoursTone,
    settings: null,
  })

  return tips
})

function dayKey(d: DayRow): string {
  return s(d.date) || `${s(d.wd)}`
}

function dayBucketLabel(bucketKey: string): string {
  const d = days.value.find((x) => s(x.date) === bucketKey)
  if (!d) return bucketKey.slice(5)
  const day = Number(s(d.date).slice(8, 10))
  return `${s(d.wd)} ${day}`
}

function avg4DayRev(locF: LocFilter, wd: string, teamF: TeamFilter): number {
  if (locF === 'All') {
    const v = avg4.VKB?.[wd]
    const b = avg4.Bea?.[wd]
    const food = (v?.food ?? 0) + (b?.food ?? 0)
    const bev = (v?.bev ?? 0) + (b?.bev ?? 0)
    const rev = (v?.rev ?? 0) + (b?.rev ?? 0)
    return teamF === 'kitchen' ? food : teamF === 'service' ? bev : rev
  }
  const a = avg4[locF]?.[wd]
  if (!a) return 0
  return teamF === 'kitchen' ? a.food : teamF === 'service' ? a.bev : a.rev
}

/** Spread YEAR_AGO period total across days by 4w weekday weights (snapshot has no day-level YoY). */
function yearAgoByDay(list: DayRow[], period: string, locF: LocFilter, teamF: TeamFilter): number[] {
  const ya = yearAgo[period]?.[locF]
  const yaRev = ya?.rev ?? 0
  if (yaRev <= 0 || list.length === 0) return list.map(() => 0)
  const weights = list.map((d) => avg4DayRev(locF, s(d.wd), 'total'))
  const wSum = weights.reduce((a, b) => a + b, 0) || 1
  return list.map((d, i) => {
    const dayTotal = yaRev * (weights[i] / wSum)
    if (teamF === 'total') return dayTotal
    const wdRev = avg4DayRev(locF, s(d.wd), 'total')
    const wdPart = avg4DayRev(locF, s(d.wd), teamF)
    return wdRev > 0 ? dayTotal * (wdPart / wdRev) : 0
  })
}

const revChartData = computed(() => {
  const list = days.value
  const yaDays = yearAgoByDay(list, periodKey.value, loc.value, team.value)
  return list.map((d, i) => {
    const m = dayMetrics(d, team.value)
    return {
      date: dayKey(d),
      actual: m.rev,
      avg4: avg4DayRev(loc.value, s(d.wd), team.value),
      yearAgo: yaDays[i] ?? 0,
    }
  })
})

const revSeries: GroupedBarSeries[] = [
  { key: 'actual', label: 'Actual', color: '#0f766e' },
  { key: 'avg4', label: '4w avg', color: '#94a3b8' },
  { key: 'yearAgo', label: 'Last year', color: '#c2410c' },
]

const prodChartData = computed(() =>
  days.value.map((d) => {
    const m = dayMetrics(d, team.value)
    return {
      date: dayKey(d),
      actual: m.actual > 0 ? m.rev / m.actual : 0,
      planned: m.planned > 0 ? m.rev / m.planned : 0,
    }
  }),
)

const prodSeries: GroupedBarSeries[] = [
  { key: 'planned', label: 'Planned €/h', color: '#94a3b8' },
  { key: 'actual', label: 'Actual €/h', color: '#0f766e' },
]

const prodRefLines = computed((): GroupedBarReferenceLine[] => [
  {
    id: 'prod-win',
    label: `Win ≥€${rules.value.prodWin}`,
    kind: 'flat',
    value: rules.value.prodWin,
    color: '#059669',
    dashArray: '4 4',
  },
  {
    id: 'prod-ok',
    label: `Okay ≥€${rules.value.prodOk}`,
    kind: 'flat',
    value: rules.value.prodOk,
    color: '#d97706',
    dashArray: '4 4',
  },
])

const hoursChartData = computed(() =>
  days.value.map((d) => {
    const m = dayMetrics(d, team.value)
    return { date: dayKey(d), planned: m.planned, actual: m.actual }
  }),
)

const hoursSeries: GroupedBarSeries[] = [
  { key: 'planned', label: 'Planned hours', color: '#94a3b8' },
  { key: 'actual', label: 'Actual hours', color: '#1d4ed8' },
]

const workersChartData = computed(() =>
  days.value.map((d) => ({
    date: dayKey(d),
    total: n(d.workersA),
    kitchen: n(d.kWorkersA),
    service: n(d.sWorkersA),
  })),
)

const workersSeries: GroupedBarSeries[] = [
  { key: 'total', label: 'Total', color: '#334155' },
  { key: 'kitchen', label: 'Kitchen', color: '#c2410c' },
  { key: 'service', label: 'Service', color: '#0284c7' },
]

const laborPctChartData = computed(() => {
  const winAt = rules.value.laborWin
  const lossAbove = rules.value.laborLoss
  return days.value.map((d) => {
    const m = dayMetrics(d, team.value)
    const tone = scoreLabor(m.laborPctA)
    return {
      date: dayKey(d),
      planned: m.laborPctP,
      actualPass: tone === 'success' ? m.laborPctA : 0,
      actualOkay: tone === 'warning' ? m.laborPctA : 0,
      actualFail: tone === 'danger' ? m.laborPctA : 0,
      _winAt: winAt,
      _lossAbove: lossAbove,
    }
  })
})

const laborPctSeries: GroupedBarSeries[] = [
  { key: 'planned', label: 'Planned %', color: '#94a3b8' },
  { key: 'actualPass', label: 'Actual win', color: '#059669' },
  { key: 'actualOkay', label: 'Actual okay', color: '#d97706' },
  { key: 'actualFail', label: 'Actual fail', color: '#dc2626' },
]

const laborPctRefLines = computed((): GroupedBarReferenceLine[] => [
  {
    id: 'labor-win',
    label: `Win ≤${rules.value.laborWin}%`,
    kind: 'flat',
    value: rules.value.laborWin,
    color: '#059669',
    dashArray: '4 4',
  },
  {
    id: 'labor-loss',
    label: `Fail >${rules.value.laborLoss}%`,
    kind: 'flat',
    value: rules.value.laborLoss,
    color: '#b91c1c',
    dashArray: '4 4',
  },
])

const mixKeys = ['ft', 'pt', 'zzp']
const mixLabels = { ft: 'FT', pt: 'PT / nul-uren', zzp: 'ZZP' }
const mixColors = ['#334155', '#0284c7', '#c2410c']

const mixChartData = computed(() =>
  days.value.map((d) => {
    const m = dayMetrics(d, team.value)
    return { date: dayKey(d), ft: m.ftHA, pt: m.ptHA, zzp: m.zzpHA }
  }),
)

function go(next: 'results' | 'forecast'): void {
  view.value = next
  document.getElementById('briefing-scroll')?.scrollTo({ top: 0 })
}
</script>
