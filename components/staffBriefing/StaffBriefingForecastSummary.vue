<template>
  <div class="space-y-8">
    <StaffBriefingWeatherCard default-week="next" class-name="max-w-lg" />

    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 class="text-xl font-semibold tracking-tight text-gray-900">
          {{ embedded ? `Forecast detail — €${staffBriefingNum(rules.prodWin)}/h` : 'Forecast summary' }}
        </h2>
        <p class="mt-1 max-w-2xl text-sm text-gray-600">
          {{
            embedded
              ? 'Summary KPIs & charts first; day tables below.'
              : `Planned week vs €${staffBriefingNum(rules.prodWin)}/h and labor % rules.`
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
          v-for="w in weekOpts"
          :key="w.key"
          type="button"
          class="rounded-full px-2.5 py-1 text-xs font-medium"
          :class="weekKey === w.key ? 'bg-gray-900 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'"
          @click="weekKey = w.key"
        >
          {{ w.label }}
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
          {{ k.value }}
        </p>
        <p class="mt-1 text-xs text-gray-500">{{ k.subtitle }}</p>
      </div>
    </div>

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

    <div class="grid gap-6 lg:grid-cols-2">
      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:col-span-2">
        <h3 class="text-sm font-semibold text-gray-900">Revenue per day</h3>
        <p class="mb-3 text-xs text-gray-500">
          Forecast (4w weekday) · 4w avg · last year · {{ teamLabel }} · {{ weekLabel }}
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
        <h3 class="text-sm font-semibold text-gray-900">Planned productivity €/h</h3>
        <p class="mb-3 text-xs text-gray-500">{{ weekLabel }} · {{ teamLabel }} · vs win/okay lines</p>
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
        <h3 class="text-sm font-semibold text-gray-900">Planned hours vs target hours</h3>
        <p class="mb-3 text-xs text-gray-500">Target = proj. rev ÷ €{{ staffBriefingNum(rules.prodWin) }}</p>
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
        <h3 class="text-sm font-semibold text-gray-900">Workers planned by team</h3>
        <p class="mb-3 text-xs text-gray-500">Unique people · Total · Kitchen · Service · {{ weekLabel }}</p>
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
        <h3 class="text-sm font-semibold text-gray-900">Planned labor cost %</h3>
        <p class="mb-3 text-xs text-gray-500">
          Win ≤{{ staffBriefingNum(rules.laborWin, 1) }}% · Fail >{{ staffBriefingNum(rules.laborLoss, 1) }}%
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
        <h3 class="text-sm font-semibold text-gray-900">Planned contract mix</h3>
        <p class="mb-3 text-xs text-gray-500">FT · PT / nul-uren · ZZP hours</p>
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
        @click="goDetail"
      >
        Open Forecast detail
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffBriefingForecastSummary
 * @created: 2026-11-03T21:30:00.000Z
 * @last-modified: 2026-11-07T15:40:00.000Z
 * @description: Forecast KPIs + charts (standalone or embedded on Forecast detail)
 * @last-fix: [2026-11-07] Weather card on Forecast (default next week)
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
const embedded = computed(() => props.embedded)

type LocFilter = 'All' | 'VKB' | 'Bea'
type TeamFilter = 'total' | 'kitchen' | 'service'
type WeekKey = 'this' | 'next'
type BriefingView = 'landing' | 'results' | 'forecast'
type Tone = 'danger' | 'warning' | 'success' | undefined
type KpiRules = { prodWin: number; prodOk: number; laborLoss: number; laborWin: number }
type PlanDay = Record<string, number | string>

const dayPlans = snapshot.DAY_PLANS as Record<WeekKey, Record<'VKB' | 'Bea', PlanDay[]>>
const avg4 = snapshot.AVG4 as Record<string, Record<string, { rev: number; food: number; bev: number }>>
const yearAgo = (snapshot as { YEAR_AGO?: Record<string, Record<string, { rev: number; food: number; bev: number }>> })
  .YEAR_AGO ?? {}
const planMeta = snapshot.PLANS as Array<{ key: WeekKey; label: string; range: string }>

const view = useState<BriefingView>('dailyBriefingView', () => 'landing')
const rules = useState<KpiRules>('dailyBriefingKpiRules', () => ({
  prodWin: 75,
  prodOk: 65,
  laborLoss: 35,
  laborWin: 32.5,
}))
type InsightSettings = 'prod' | 'labor'
type InsightId = 'revenue' | 'prod' | 'labor' | 'hours'
const openInsightSettings = ref<InsightId | null>(null)

const loc = ref<LocFilter>('VKB')
const weekKey = ref<WeekKey>('this')
const team = ref<TeamFilter>('total')
const locFilters: LocFilter[] = ['All', 'VKB', 'Bea']
const weekOpts = planMeta
const teamFilters: Array<{ id: TeamFilter; label: string }> = [
  { id: 'total', label: 'Total' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'service', label: 'Service' },
]

const weekLabel = computed(() => planMeta.find((p) => p.key === weekKey.value)?.label ?? '')
const teamLabel = computed(() =>
  team.value === 'total' ? 'Total' : team.value === 'kitchen' ? 'Kitchen' : 'Service',
)

function n(v: number | string | undefined): number {
  return typeof v === 'number' ? v : Number(v) || 0
}
function s(v: number | string | undefined): string {
  return typeof v === 'string' ? v : ''
}

function mergeDays(a: PlanDay[], b: PlanDay[]): PlanDay[] {
  return a.map((da, i) => {
    const db = b[i] || da
    const out: PlanDay = { ...da }
    for (const k of Object.keys(da)) {
      if (typeof da[k] === 'number') out[k] = n(da[k]) + n(db[k])
    }
    out.date = da.date
    out.wd = da.wd
    return out
  })
}

const rawDays = computed(() => {
  const block = dayPlans[weekKey.value]
  if (loc.value === 'All') return mergeDays(block.VKB, block.Bea)
  return block[loc.value]
})

function dayMetrics(d: PlanDay, teamF: TeamFilter) {
  const wd = s(d.wd)
  const avgLoc = loc.value === 'All' ? null : avg4[loc.value]
  let rev = 0
  if (loc.value === 'All') {
    const v = avg4.VKB[wd]
    const b = avg4.Bea[wd]
    const food = (v?.food ?? 0) + (b?.food ?? 0)
    const bev = (v?.bev ?? 0) + (b?.bev ?? 0)
    const total = (v?.rev ?? 0) + (b?.rev ?? 0)
    rev = teamF === 'kitchen' ? food : teamF === 'service' ? bev : total
  } else {
    const a = avgLoc?.[wd]
    rev = teamF === 'kitchen' ? (a?.food ?? 0) : teamF === 'service' ? (a?.bev ?? 0) : (a?.rev ?? 0)
  }
  const planned =
    teamF === 'kitchen'
      ? n(d.kFt) + n(d.kFx)
      : teamF === 'service'
        ? n(d.sFt) + n(d.sFx)
        : n(d.kFt) + n(d.kFx) + n(d.sFt) + n(d.sFx)
  const costP = teamF === 'kitchen' ? n(d.kCostP) : teamF === 'service' ? n(d.sCostP) : n(d.costP)
  const workersP =
    teamF === 'kitchen' ? n(d.kWorkersP) : teamF === 'service' ? n(d.sWorkersP) : n(d.workersP)
  const ftHP = teamF === 'kitchen' ? n(d.kFtHP) : teamF === 'service' ? n(d.sFtHP) : n(d.ftHP)
  const ptHP = teamF === 'kitchen' ? n(d.kPtHP) : teamF === 'service' ? n(d.sPtHP) : n(d.ptHP)
  const zzpHP = teamF === 'kitchen' ? n(d.kZzpHP) : teamF === 'service' ? n(d.sZzpHP) : n(d.zzpHP)
  const laborPct = rev > 0 ? (costP / rev) * 100 : 0
  const prod = planned > 0 ? rev / planned : 0
  const targetH = rev / Math.max(rules.value.prodWin, 1)
  return { rev, planned, costP, workersP, ftHP, ptHP, zzpHP, laborPct, prod, targetH, wd, date: s(d.date) }
}

function scoreProd(prod: number): Tone {
  if (prod >= rules.value.prodWin) return 'success'
  if (prod >= rules.value.prodOk) return 'warning'
  return 'danger'
}
function scoreLabor(pct: number): Tone {
  if (pct > rules.value.laborLoss) return 'danger'
  if (pct > rules.value.laborWin) return 'warning'
  return 'success'
}
function statusFromTone(tone: Tone): string | null {
  if (tone === 'success') return 'Win'
  if (tone === 'danger') return 'Fail'
  if (tone === 'warning') return 'Okay'
  return null
}

const mapped = computed(() => rawDays.value.map((d) => dayMetrics(d, team.value)))

const totals = computed(() => {
  const list = mapped.value
  const rev = list.reduce((s, d) => s + d.rev, 0)
  const planned = list.reduce((s, d) => s + d.planned, 0)
  const costP = list.reduce((s, d) => s + d.costP, 0)
  const targetH = list.reduce((s, d) => s + d.targetH, 0)
  const workers = list.reduce((s, d) => s + d.workersP, 0)
  const prod = planned > 0 ? rev / planned : 0
  const laborPct = rev > 0 ? (costP / rev) * 100 : 0
  const gapH = planned - targetH
  return { rev, planned, costP, targetH, workers, prod, laborPct, gapH }
})

const kpis = computed(() => {
  const t = totals.value
  const prodTone = scoreProd(t.prod)
  const laborTone = scoreLabor(t.laborPct)
  const hoursTone: Tone =
    t.gapH < -1 ? 'success' : t.gapH > 5 ? 'danger' : t.gapH > 1 ? 'warning' : 'success'

  return [
    {
      title: 'Expected revenue',
      subtitle: `${loc.value} · ${weekLabel.value} · ${teamLabel.value} (4w weekday avg)`,
      value: staffBriefingEur(t.rev),
      status: null as string | null,
      tone: undefined as Tone,
    },
    {
      title: 'Productivity (planned)',
      subtitle: `Win ≥€${staffBriefingNum(rules.value.prodWin)} · Okay ≥€${staffBriefingNum(rules.value.prodOk)}`,
      value: `€${staffBriefingNum(Math.round(t.prod))}/h`,
      status: statusFromTone(prodTone),
      tone: prodTone,
    },
    {
      title: 'Labor cost % (planned)',
      subtitle: `Fail >${staffBriefingNum(rules.value.laborLoss, 1)}% · Win ≤${staffBriefingNum(rules.value.laborWin, 1)}%`,
      value: staffBriefingPct(t.laborPct),
      status: statusFromTone(laborTone),
      tone: laborTone,
    },
    {
      title: 'Hours vs target',
      subtitle:
        t.gapH > 0.5
          ? 'Over target hours = cut flex'
          : t.gapH < -0.5
            ? 'Under target = room if busy'
            : 'Matched target',
      value: t.gapH > 0.5 ? `+${staffBriefingHrs(t.gapH)}` : staffBriefingHrs(t.gapH),
      status: statusFromTone(hoursTone),
      tone: hoursTone,
    },
  ]
})

const insights = computed(() => {
  const t = totals.value
  const prodTone = scoreProd(t.prod)
  const laborTone = scoreLabor(t.laborPct)
  const hoursTone: Tone =
    t.gapH < -1 ? 'success' : t.gapH > 5 ? 'danger' : t.gapH > 1 ? 'warning' : 'success'

  return [
    {
      id: 'revenue' as InsightId,
      title: 'Revenue outlook',
      body: `${staffBriefingEur(t.rev)} expected from 4-week weekday averages for ${weekLabel.value}. Not sealed — use for staffing only.`,
      tone: undefined as Tone,
      settings: null as InsightSettings | null,
    },
    {
      id: 'prod' as InsightId,
      title:
        prodTone === 'success'
          ? 'Productivity win (plan)'
          : prodTone === 'danger'
            ? 'Productivity fail (plan)'
            : 'Productivity okay (plan)',
      body: `Planned €${staffBriefingNum(Math.round(t.prod))}/h on ${staffBriefingHrs(t.planned)}. Win ≥€${staffBriefingNum(rules.value.prodWin)}.`,
      tone: prodTone,
      settings: 'prod' as InsightSettings | null,
    },
    {
      id: 'labor' as InsightId,
      title:
        laborTone === 'success' ? 'Labor % win (plan)' : laborTone === 'danger' ? 'Labor % fail (plan)' : 'Labor % okay (plan)',
      body: `Planned labor ${staffBriefingPct(t.laborPct)} of expected rev (${staffBriefingEur(t.costP)}). ≤${staffBriefingNum(rules.value.laborWin, 1)}% keeps margin.`,
      tone: laborTone,
      settings: 'labor' as InsightSettings | null,
    },
    {
      id: 'hours' as InsightId,
      title: hoursTone === 'success' ? 'Hours win (plan)' : hoursTone === 'danger' ? 'Hours fail (plan)' : 'Hours okay (plan)',
      body:
        t.gapH > 0.5
          ? `Plan is ${staffBriefingHrs(t.gapH)} over target (${staffBriefingHrs(t.targetH)} max) — cut flex in Forecast detail.`
          : `Plan within target hours (${staffBriefingHrs(t.targetH)} max @ €${staffBriefingNum(rules.value.prodWin)}/h).`,
      tone: hoursTone,
      settings: null as InsightSettings | null,
    },
  ]
})

function dayBucketLabel(bucketKey: string): string {
  const d = mapped.value.find((x) => x.date === bucketKey)
  if (!d) return bucketKey.slice(5)
  const day = Number(d.date.slice(8, 10))
  return `${d.wd} ${day}`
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

/** YoY week proxy: this/next plan weeks map to YEAR_AGO.w1 weekday-weighted total. */
function yearAgoByPlanDays(list: Array<{ wd: string }>, locF: LocFilter, teamF: TeamFilter): number[] {
  const ya = yearAgo.w1?.[locF]
  const yaRev = ya?.rev ?? 0
  if (yaRev <= 0 || list.length === 0) return list.map(() => 0)
  const weights = list.map((d) => avg4DayRev(locF, d.wd, 'total'))
  const wSum = weights.reduce((a, b) => a + b, 0) || 1
  return list.map((d, i) => {
    const dayTotal = yaRev * (weights[i] / wSum)
    if (teamF === 'total') return dayTotal
    const wdRev = avg4DayRev(locF, d.wd, 'total')
    const wdPart = avg4DayRev(locF, d.wd, teamF)
    return wdRev > 0 ? dayTotal * (wdPart / wdRev) : 0
  })
}

const revChartData = computed(() => {
  const list = mapped.value
  const yaDays = yearAgoByPlanDays(list, loc.value, team.value)
  return list.map((d, i) => ({
    date: d.date,
    forecast: d.rev,
    avg4: avg4DayRev(loc.value, d.wd, team.value),
    yearAgo: yaDays[i] ?? 0,
  }))
})

const revSeries: GroupedBarSeries[] = [
  { key: 'forecast', label: 'Forecast', color: '#0f766e' },
  { key: 'avg4', label: '4w avg', color: '#94a3b8' },
  { key: 'yearAgo', label: 'Last year', color: '#c2410c' },
]

const prodChartData = computed(() =>
  mapped.value.map((d) => ({ date: d.date, planned: d.prod })),
)
const prodSeries: GroupedBarSeries[] = [{ key: 'planned', label: 'Planned €/h', color: '#0f766e' }]
const prodRefLines = computed((): GroupedBarReferenceLine[] => [
  { id: 'prod-win', label: `Win ≥€${rules.value.prodWin}`, kind: 'flat', value: rules.value.prodWin, color: '#059669', dashArray: '4 4' },
  { id: 'prod-ok', label: `Okay ≥€${rules.value.prodOk}`, kind: 'flat', value: rules.value.prodOk, color: '#d97706', dashArray: '4 4' },
])

const hoursChartData = computed(() =>
  mapped.value.map((d) => ({ date: d.date, planned: d.planned, target: d.targetH })),
)
const hoursSeries: GroupedBarSeries[] = [
  { key: 'planned', label: 'Planned hours', color: '#1d4ed8' },
  { key: 'target', label: 'Target hours', color: '#94a3b8' },
]

const workersChartData = computed(() =>
  rawDays.value.map((d) => ({
    date: s(d.date),
    total: n(d.workersP),
    kitchen: n(d.kWorkersP),
    service: n(d.sWorkersP),
  })),
)
const workersSeries: GroupedBarSeries[] = [
  { key: 'total', label: 'Total', color: '#334155' },
  { key: 'kitchen', label: 'Kitchen', color: '#c2410c' },
  { key: 'service', label: 'Service', color: '#0284c7' },
]

const laborPctChartData = computed(() =>
  mapped.value.map((d) => {
    const tone = scoreLabor(d.laborPct)
    return {
      date: d.date,
      pass: tone === 'success' ? d.laborPct : 0,
      okay: tone === 'warning' ? d.laborPct : 0,
      fail: tone === 'danger' ? d.laborPct : 0,
    }
  }),
)
const laborPctSeries: GroupedBarSeries[] = [
  { key: 'pass', label: 'Win', color: '#059669' },
  { key: 'okay', label: 'Okay', color: '#d97706' },
  { key: 'fail', label: 'Fail', color: '#dc2626' },
]
const laborPctRefLines = computed((): GroupedBarReferenceLine[] => [
  { id: 'labor-win', label: `Win ≤${rules.value.laborWin}%`, kind: 'flat', value: rules.value.laborWin, color: '#059669', dashArray: '4 4' },
  { id: 'labor-loss', label: `Fail >${rules.value.laborLoss}%`, kind: 'flat', value: rules.value.laborLoss, color: '#b91c1c', dashArray: '4 4' },
])

const mixKeys = ['ft', 'pt', 'zzp']
const mixLabels = { ft: 'FT', pt: 'PT / nul-uren', zzp: 'ZZP' }
const mixColors = ['#334155', '#0284c7', '#c2410c']
const mixChartData = computed(() =>
  mapped.value.map((d) => ({ date: d.date, ft: d.ftHP, pt: d.ptHP, zzp: d.zzpHP })),
)

function goDetail(): void {
  view.value = 'forecast'
  document.getElementById('briefing-scroll')?.scrollTo({ top: 0 })
}
</script>
