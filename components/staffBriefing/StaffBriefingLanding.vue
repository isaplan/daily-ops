<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-gray-900">Daily Briefing</h1>
      <p class="mt-1 max-w-3xl text-base leading-relaxed text-gray-700">
        Weather + period glance by venue. Click a card for detail; open full Results/Forecast for graphs and tables.
      </p>
    </div>

    <nav
      class="sticky top-0 z-10 -mx-4 flex flex-wrap gap-1 border-b border-gray-200 bg-[hsl(45,15%,97%)]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6"
      aria-label="Venue sections"
    >
      <button
        v-for="sec in venueSections"
        :key="sec.id"
        type="button"
        class="rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors"
        :class="activeVenue === sec.id ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-white hover:text-gray-900'"
        @click="scrollToVenue(sec.id)"
      >
        {{ sec.label }}
      </button>
    </nav>

    <section
      v-for="sec in venueSections"
      :id="`briefing-venue-${sec.id}`"
      :key="sec.id"
      class="scroll-mt-14 space-y-3"
    >
      <h2 class="text-lg font-semibold text-gray-900">{{ sec.label }}</h2>
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StaffBriefingWeatherCard default-week="this" :results-soft="weatherResultsSoft" />

        <button
          v-for="card in cardsFor(sec.id)"
          :key="card.periodId"
          type="button"
          class="rounded-lg border-2 bg-white p-4 text-left shadow-none transition-colors hover:bg-gray-50"
          :class="card.alert ? 'border-red-600' : 'border-gray-900'"
          @click="openDrawer(sec.id, card)"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wide text-gray-600">{{ card.label }}</p>
            <div class="flex flex-wrap items-center justify-end gap-1">
              <span
                v-if="card.updatedLabel"
                class="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-sky-900"
              >
                {{ card.updatedLabel }}
              </span>
              <span
                v-if="card.badge && !card.updatedLabel"
                class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-900"
              >
                {{ card.badge }}
              </span>
              <span
                v-else-if="card.overall"
                class="rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wide"
                :class="tonePill(card.overall)"
              >
                {{ card.overall }}
              </span>
            </div>
          </div>
          <div class="mt-3 space-y-2.5">
            <!-- 1. Revenue: number left · compares right (tight label→value) -->
            <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-3 rounded-md border border-gray-100 bg-gray-50 px-3 py-2.5">
              <div class="min-w-0">
                <p class="text-xs font-semibold uppercase tracking-wide text-gray-600">Revenue</p>
                <p class="mt-1 text-xl font-semibold tabular-nums text-gray-900">{{ card.revLabel }}</p>
                <p
                  v-if="card.revIncLabel"
                  class="mt-0.5 text-sm tabular-nums text-gray-600"
                >
                  {{ card.revIncLabel }} incl. VAT
                </p>
                <div v-if="card.sparkSeries.length" class="mt-1.5">
                  <StaffBriefingSparkline :series="card.sparkSeries" :width="88" :height="26" />
                  <p v-if="card.sparkLegend" class="mt-1 text-xs leading-snug text-gray-500">
                    {{ card.sparkLegend }}
                  </p>
                </div>
              </div>
              <div class="min-w-0 space-y-1 self-center text-sm tabular-nums">
                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span class="text-gray-600">vs Avg4</span>
                  <span class="font-semibold" :class="toneText(card.avg4Tone)">
                    <template v-if="card.avg4AmountLabel !== '—'">{{ card.avg4AmountLabel }} · </template>{{ card.avg4DeltaLabel }}
                  </span>
                </div>
                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span class="text-gray-600">vs Last year</span>
                  <span class="font-semibold" :class="toneText(card.yearAgoTone)">
                    <template v-if="card.yearAgoAmountLabel !== '—'">{{ card.yearAgoAmountLabel }} · </template>{{ card.yearAgoDeltaLabel }}
                  </span>
                </div>
              </div>
            </div>
            <!-- 2. Productivity -->
            <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-3 rounded-md border border-gray-100 bg-gray-50 px-3 py-2.5">
              <div class="min-w-0">
                <p class="text-xs font-semibold uppercase tracking-wide text-gray-600">Productivity</p>
                <p class="mt-1 text-xl font-semibold tabular-nums" :class="toneText(card.prodTone)">
                  {{ card.prodLabel }}
                </p>
              </div>
              <div class="min-w-0 space-y-1 self-center text-sm tabular-nums">
                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span class="text-gray-600">Kitchen</span>
                  <span class="font-semibold" :class="toneText(card.kitTone)">{{ card.kitLabel }}</span>
                </div>
                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span class="text-gray-600">Service</span>
                  <span class="font-semibold" :class="toneText(card.svcTone)">{{ card.svcLabel }}</span>
                </div>
              </div>
            </div>
            <!-- 3. Labor -->
            <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-3 rounded-md border border-gray-100 bg-gray-50 px-3 py-2.5">
              <div class="min-w-0">
                <p class="text-xs font-semibold uppercase tracking-wide text-gray-600">Labor · Total</p>
                <p class="mt-1 text-xl font-semibold tabular-nums" :class="toneText(card.laborTone)">
                  {{ card.costLabel }}
                </p>
                <p class="mt-0.5 text-sm tabular-nums" :class="toneText(card.laborTone)">
                  {{ card.laborLabel }}
                </p>
              </div>
              <div class="min-w-0 space-y-1 self-center text-sm tabular-nums text-gray-800">
                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span class="text-gray-600">Kitchen</span>
                  <span class="font-semibold">{{ card.costKitLabel }}</span>
                </div>
                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span class="text-gray-600">Service</span>
                  <span class="font-semibold">{{ card.costSvcLabel }}</span>
                </div>
                <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span class="text-gray-600">Other</span>
                  <span class="font-semibold">{{ card.costOtherLabel }}</span>
                </div>
              </div>
            </div>
          </div>
          <p v-if="card.alert" class="mt-3 text-sm font-medium text-red-700">Alert — check roster</p>
        </button>
      </div>
    </section>

    <!-- Bottom drawer — same architecture as DailyOpsKpiDrawer / WorkerDetailsDrawer -->
    <Teleport to="body">
      <Transition name="drawer">
        <div v-if="drawer" class="fixed inset-0 z-40 overflow-hidden">
          <div class="absolute inset-0 bg-black/50" @click="drawer = null" />
          <div class="pointer-events-none absolute inset-x-0 bottom-0 flex max-h-[90vh] flex-col">
            <div
              class="pointer-events-auto flex w-full max-w-full flex-col overflow-hidden rounded-t-2xl border-t-2 border-gray-900 bg-white shadow-2xl"
              :style="{ maxHeight: 'min(90vh, calc(100vh - 2rem))' }"
              role="dialog"
              aria-modal="true"
              :aria-label="drawerTitle"
            >
              <div class="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-4 md:px-16">
                <div>
                  <p class="text-sm font-semibold uppercase tracking-wide text-gray-600">{{ drawer.venueLabel }}</p>
                  <h2 class="text-2xl font-semibold text-gray-900">{{ drawer.card.label }}</h2>
                </div>
                <button
                  type="button"
                  class="rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                  aria-label="Close drawer"
                  @click="drawer = null"
                >
                  <UIcon name="i-lucide-x" class="size-5" />
                </button>
              </div>
              <div
                ref="drawerScrollEl"
                class="min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 md:px-16"
              >
                <div v-if="drawerTrendEndDate" class="mb-6">
                  <StaffBriefingRevenueTrendChart
                    :venue-id="drawer.venueId"
                    :end-date="drawerTrendEndDate"
                    :scorecard-rows="drawer.card.scorecardRows"
                  />
                </div>
                <div
                  v-else-if="drawer.card.scorecardRows.length"
                  class="mb-6 grid grid-cols-2 gap-2 md:grid-cols-4"
                >
                  <div
                    v-for="row in drawer.card.scorecardRows"
                    :key="row.label"
                    class="rounded-lg border px-3 py-3"
                    :class="kpiTileClass(row.status)"
                  >
                    <p class="text-xs font-semibold uppercase tracking-wide opacity-80">{{ row.label }}</p>
                    <p class="mt-1 text-xl font-bold leading-none">{{ row.status }}</p>
                    <p v-if="row.detail" class="mt-2 text-sm font-medium leading-snug tabular-nums">
                      {{ row.detail }}
                    </p>
                  </div>
                </div>
                <div class="mb-6 grid gap-6 md:grid-cols-2">
                  <dl class="space-y-0 text-base">
                    <div
                      v-for="(row, idx) in drawerSummaryRows"
                      :key="row.label"
                      class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 px-3 py-2.5"
                      :class="idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'"
                    >
                      <dt class="text-gray-600">{{ row.label }}</dt>
                      <dd class="text-right font-semibold tabular-nums text-gray-900">{{ row.value }}</dd>
                    </div>
                  </dl>
                  <div v-if="drawerTeamRows.length">
                    <h3 class="mb-2 px-3 text-sm font-semibold uppercase tracking-wide text-gray-600">
                      Labor by team (% of Total)
                    </h3>
                    <dl class="space-y-0 text-base">
                      <div
                        v-for="(row, idx) in drawerTeamRows"
                        :key="row.label"
                        class="px-3 py-2.5"
                        :class="idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'"
                      >
                        <div class="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4">
                          <dt class="text-gray-800">{{ row.label }}</dt>
                          <dd class="text-right font-semibold tabular-nums text-gray-900">{{ row.value }}</dd>
                        </div>
                        <p class="mt-1 text-sm leading-snug text-gray-600">{{ row.hint }}</p>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
              <div
                class="flex shrink-0 flex-wrap gap-2 border-t border-gray-100 px-4 py-3 md:px-16 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
              >
                <button
                  type="button"
                  class="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white"
                  @click="goFull(drawer.card.periodId)"
                >
                  Open full {{ drawer.card.kind === 'forecast' ? 'Forecast' : 'Results' }}
                </button>
                <button
                  type="button"
                  class="rounded-md bg-white px-3 py-2 text-sm font-medium text-gray-800 ring-1 ring-gray-200"
                  @click="drawer = null"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffBriefingLanding
 * @created: 2026-11-06T16:30:00.000Z
 * @last-modified: 2026-11-08T13:15:00.000Z
 * @description: Daily Briefing home — weather + period glance cards + bottom drawer
 * @last-fix: [2026-11-08] Avg4/LY ex-VAT amounts; Overall 2-of-3; drawer 4 KPI tiles; drop Insights
 * @adr-ref: ADR-023, ADR-015, ADR-020, ADR-004, ADR-010, ADR-013
 * @exports-to:
 * ✓ pages/daily-briefing/index.vue
 * ✓ layouts/briefing.vue
 */
import snapshot from '~/utils/staffBriefing/staffBriefingSnapshot.json'
import {
  staffBriefingEur,
  staffBriefingHrs,
  staffBriefingNum,
  staffBriefingPct,
} from '~/utils/staffBriefing/format'
import {
  dayBucketsActual,
  dayBucketsPlan,
  sumBuckets,
  sumLaborFromBuckets,
  type LaborBucketRow,
} from '~/utils/staffBriefing/laborBuckets'
import { classifyWeatherWeek } from '~/utils/dailyOpsWeatherDisplay'
import type { SparkSeries } from '~/components/staffBriefing/StaffBriefingSparkline.vue'
import type { BriefingDayGlancePayload } from '~/server/utils/dailyBriefing/buildDayGlance'
import type { DailyOpsTableOccupancyKpisDto } from '~/types/daily-ops-venue-tables'
import type { WeatherRangePayload } from '~/types/weather'

type VenueId = 'All' | 'VKB' | 'Bea'
type PeriodId = 'yesterday' | 'today' | 'thisWeek' | 'lastWeek' | 'nextWeek'
type BriefingView = 'landing' | 'results' | 'forecast'
type Tone = 'danger' | 'warning' | 'success' | undefined
type DayRow = Record<string, number | string>
type PlanDay = Record<string, number | string>
type KpiRules = { prodWin: number; prodOk: number; laborLoss: number; laborWin: number }

type GlanceCard = {
  periodId: PeriodId
  label: string
  kind: 'results' | 'forecast' | 'live'
  badge: string | null
  revLabel: string
  revIncLabel: string | null
  costLabel: string
  costKitLabel: string
  costSvcLabel: string
  costOtherLabel: string
  prodLabel: string
  kitLabel: string
  svcLabel: string
  laborLabel: string
  avg4DeltaLabel: string
  yearAgoDeltaLabel: string
  /** Ex VAT baseline amounts for compare rows. */
  avg4AmountLabel: string
  yearAgoAmountLabel: string
  avg4Tone: Tone
  yearAgoTone: Tone
  prodTone: Tone
  kitTone: Tone
  svcTone: Tone
  laborTone: Tone
  sparkSeries: SparkSeries[]
  sparkLegend: string | null
  teamBuckets: LaborBucketRow[]
  updatedLabel: string | null
  overall: string | null
  alert: boolean
  alertReason: string
  /** Drawer KPI tiles — Overall first, then Revenue / Productivity / Labor. */
  scorecardRows: Array<{ label: string; status: string; detail: string }>
  /** Result-specific tip; kept for callers, drawer Insights removed. */
  actionTip: string | null
}

const planVsActual = snapshot.PLAN_VS_ACTUAL as Record<string, Record<string, DayRow[]>>
const dayPlans = snapshot.DAY_PLANS as Record<'this' | 'next', Record<'VKB' | 'Bea', PlanDay[]>>
const avg4 = snapshot.AVG4 as Record<string, Record<string, { rev: number; food: number; bev: number }>>
const yearAgo = (snapshot as { YEAR_AGO?: Record<string, Record<string, { rev: number }>> }).YEAR_AGO ?? {}

const view = useState<BriefingView>('dailyBriefingView', () => 'landing')
const rules = useState<KpiRules>('dailyBriefingKpiRules', () => ({
  prodWin: 75,
  prodOk: 65,
  laborLoss: 35,
  laborWin: 32.5,
}))

const venueSections: Array<{ id: VenueId; label: string }> = [
  { id: 'All', label: 'Total' },
  { id: 'VKB', label: 'Van Kinsbergen' },
  { id: 'Bea', label: 'Bea' },
]

const activeVenue = ref<VenueId>('All')
const drawer = ref<{ venueId: VenueId; venueLabel: string; card: GlanceCard } | null>(null)
const drawerScrollEl = ref<HTMLElement | null>(null)

const { data: todayGlance, refresh: refreshTodayGlance } = await useFetch<BriefingDayGlancePayload>(
  '/api/daily-briefing/day-glance',
  { key: 'daily-briefing-day-glance-today', query: { period: 'today' } },
)
const { data: yesterdayGlance } = await useFetch<BriefingDayGlancePayload>(
  '/api/daily-briefing/day-glance',
  { key: 'daily-briefing-day-glance-yesterday', query: { period: 'yesterday' } },
)

const periodMetaEarly = snapshot.PERIODS as Array<{ key: string; label: string; range: string }>
const w1RangeEarly = periodMetaEarly.find((p) => p.key === 'w1')?.range ?? ''
const lastWeekStart = w1RangeEarly.slice(0, 10)
const lastWeekEnd = w1RangeEarly.slice(-10)
const thisWeekDaysEarly = dayPlans.this.VKB
const nextWeekDaysEarly = dayPlans.next.VKB
const thisWeekStart = String(thisWeekDaysEarly[0]?.date ?? '') || lastWeekStart
const thisWeekEnd =
  String(thisWeekDaysEarly[thisWeekDaysEarly.length - 1]?.date ?? '') || lastWeekEnd
const nextWeekStart = String(nextWeekDaysEarly[0]?.date ?? '') || thisWeekEnd
const nextWeekEnd =
  String(nextWeekDaysEarly[nextWeekDaysEarly.length - 1]?.date ?? '') || thisWeekEnd

const { data: weatherThisPayload } = await useFetch<{ ok: boolean; weather: WeatherRangePayload }>(
  '/api/daily-briefing/weather',
  {
    key: 'briefing-tip-weather-this',
    query: { start: thisWeekStart, end: thisWeekEnd },
  },
)
const { data: weatherLastPayload } = await useFetch<{ ok: boolean; weather: WeatherRangePayload }>(
  '/api/daily-briefing/weather',
  {
    key: 'briefing-tip-weather-last',
    query: { start: lastWeekStart, end: lastWeekEnd },
  },
)
const { data: weatherNextPayload } = await useFetch<{ ok: boolean; weather: WeatherRangePayload }>(
  '/api/daily-briefing/weather',
  {
    key: 'briefing-tip-weather-next',
    query: { start: nextWeekStart, end: nextWeekEnd },
  },
)

const { data: occToday } = await useFetch<DailyOpsTableOccupancyKpisDto>(
  '/api/daily-ops/metrics/table-occupancy-kpis',
  { key: 'briefing-tip-occ-today', query: { period: 'today' } },
)
const { data: occYesterday } = await useFetch<DailyOpsTableOccupancyKpisDto>(
  '/api/daily-ops/metrics/table-occupancy-kpis',
  { key: 'briefing-tip-occ-yesterday', query: { period: 'yesterday' } },
)
const { data: occThisWeek } = await useFetch<DailyOpsTableOccupancyKpisDto>(
  '/api/daily-ops/metrics/table-occupancy-kpis',
  { key: 'briefing-tip-occ-this-week', query: { period: 'this-week' } },
)
const { data: occLastWeek } = await useFetch<DailyOpsTableOccupancyKpisDto>(
  '/api/daily-ops/metrics/table-occupancy-kpis',
  { key: 'briefing-tip-occ-last-week', query: { period: 'last-week' } },
)

let todayRefreshTimer: ReturnType<typeof setInterval> | null = null

type WeatherCharacter = 'sunny' | 'rainy' | 'cloudy' | 'mixed' | 'stormy'

function classifyWeatherDay (
  weather: WeatherRangePayload | null | undefined,
  date: string | null | undefined,
): WeatherCharacter | null {
  if (!weather?.daily?.length || !date) return null
  const day = weather.daily.find((d) => d.date === date)
  if (!day) return null
  const code = day.weatherCode
  if (code != null && (code === 95 || code === 96 || code === 99)) return 'stormy'
  if ((day.precipMm ?? 0) >= 1) return 'rainy'
  if (code === 0) return 'sunny'
  if (code != null && code <= 3) return 'mixed'
  return 'cloudy'
}

function occupancyForVenue (
  dto: DailyOpsTableOccupancyKpisDto | null | undefined,
  venueId: VenueId,
): number | null {
  if (!dto) return null
  if (venueId === 'All') {
    return dto.occupancyPct != null && dto.occupancyPct > 0 ? dto.occupancyPct : null
  }
  const needle = venueId === 'VKB' ? 'kinsbergen' : 'bea'
  const venue = dto.venues.find((v) => v.locationName.toLowerCase().includes(needle))
  const pct = venue?.occupancyPct ?? null
  return pct != null && pct > 0 ? pct : null
}

function weekWeatherCharacter (
  weather: WeatherRangePayload | null | undefined,
): WeatherCharacter | null {
  if (!weather?.daily?.length) return null
  return classifyWeatherWeek(weather)?.character ?? null
}

function tipContextForPeriod (
  periodId: PeriodId,
  venueId: VenueId,
): { weatherCharacter: WeatherCharacter | null; occupancyPct: number | null } {
  if (periodId === 'today') {
    return {
      weatherCharacter:
        classifyWeatherDay(weatherThisPayload.value?.weather, todayGlance.value?.businessDate) ??
        weekWeatherCharacter(weatherThisPayload.value?.weather),
      occupancyPct: occupancyForVenue(occToday.value, venueId),
    }
  }
  if (periodId === 'yesterday') {
    const date = yesterdayGlance.value?.businessDate
    return {
      weatherCharacter:
        classifyWeatherDay(weatherThisPayload.value?.weather, date) ??
        classifyWeatherDay(weatherLastPayload.value?.weather, date) ??
        weekWeatherCharacter(weatherLastPayload.value?.weather),
      occupancyPct: occupancyForVenue(occYesterday.value, venueId),
    }
  }
  if (periodId === 'thisWeek') {
    return {
      weatherCharacter: weekWeatherCharacter(weatherThisPayload.value?.weather),
      occupancyPct: occupancyForVenue(occThisWeek.value, venueId),
    }
  }
  if (periodId === 'lastWeek') {
    return {
      weatherCharacter: weekWeatherCharacter(weatherLastPayload.value?.weather),
      occupancyPct: occupancyForVenue(occLastWeek.value, venueId),
    }
  }
  return {
    weatherCharacter: weekWeatherCharacter(weatherNextPayload.value?.weather),
    occupancyPct: null,
  }
}

function weatherLabel (character: string): string {
  if (character === 'stormy') return 'stormy'
  if (character === 'rainy') return 'rainy'
  if (character === 'sunny') return 'sunny'
  if (character === 'cloudy') return 'cloudy'
  return 'mixed'
}

/**
 * Weather + occupancy as impact sentences: negative / positive / despite.
 * Always emits weather when character is known (incl. mixed/cloudy).
 */
function demandContextSentences (
  weatherCharacter: string | null,
  occupancyPct: number | null,
  resultsSoft: boolean,
): string[] {
  const parts: string[] = []
  if (weatherCharacter) {
    const label = weatherLabel(weatherCharacter)
    const tough = weatherCharacter === 'rainy' || weatherCharacter === 'stormy'
    const fair = weatherCharacter === 'sunny'
    if (tough && resultsSoft) {
      parts.push(
        `Weather was ${label} — a negative for walk-ins, so part of the soft volume is likely weather-driven.`,
      )
    } else if (tough && !resultsSoft) {
      parts.push(
        `Despite ${label} weather, results held — demand stood up against a weather headwind.`,
      )
    } else if (fair && resultsSoft) {
      parts.push(
        `Despite ${label} weather, results are soft — softness is not weather-driven; look at roster and booking mix.`,
      )
    } else if (fair && !resultsSoft) {
      parts.push(
        `Weather was ${label} — a positive for demand; protect that pace.`,
      )
    } else if (resultsSoft) {
      parts.push(
        `Weather was ${label} — no strong headwind or tailwind, so softness likely comes from demand or roster, not weather alone.`,
      )
    } else {
      parts.push(
        `Weather was ${label} — no clear weather boost or drag on the week.`,
      )
    }
  }
  if (occupancyPct != null && occupancyPct > 0) {
    if (occupancyPct < 55) {
      parts.push(
        `Bezettingsgraad is only ${staffBriefingPct(occupancyPct)} — soft seats vs roster, so match hours to covers.`,
      )
    } else if (resultsSoft) {
      parts.push(
        `Bezettingsgraad sits at ${staffBriefingPct(occupancyPct)} — seats weren’t empty, so softness is ticket value or hours, not covers alone.`,
      )
    } else {
      parts.push(`Bezettingsgraad sits at ${staffBriefingPct(occupancyPct)}.`)
    }
  }
  return parts
}

function formatUpdatedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null
  const t = new Intl.DateTimeFormat('nl-NL', {
    timeZone: 'Europe/Amsterdam',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))
  return `Updated ${t}`
}

function n(v: number | string | undefined): number {
  return typeof v === 'number' ? v : Number(v) || 0
}
function s(v: number | string | undefined): string {
  return typeof v === 'string' ? v : ''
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
function kpiTileClass (status: string): string {
  if (status === 'Win') return 'border-emerald-400 bg-emerald-50 text-emerald-950'
  if (status === 'Fail') return 'border-red-400 bg-red-50 text-red-950'
  if (status === 'Okay') return 'border-amber-400 bg-amber-50 text-amber-950'
  return 'border-gray-200 bg-gray-50 text-gray-900'
}
function tonePill(status: string): string {
  if (status === 'Win') return 'bg-emerald-100 text-emerald-800'
  if (status === 'Fail') return 'bg-red-100 text-red-800'
  return 'bg-amber-100 text-amber-900'
}
function toneText(tone: Tone): string {
  if (tone === 'success') return 'text-emerald-700 font-semibold'
  if (tone === 'danger') return 'text-red-700 font-semibold'
  if (tone === 'warning') return 'text-amber-700 font-semibold'
  return 'text-gray-800'
}

function mergeDays(a: DayRow[], b: DayRow[]): DayRow[] {
  return a.map((da, i) => {
    const db = b[i] || da
    const out: DayRow = { ...da }
    for (const k of Object.keys(da)) {
      if (typeof da[k] === 'number') out[k] = n(da[k]) + n(db[k])
    }
    out.date = da.date
    out.wd = da.wd
    return out
  })
}

function mergePlans(a: PlanDay[], b: PlanDay[]): PlanDay[] {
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

function daysFor(loc: VenueId, periodKey: string): DayRow[] {
  const block = planVsActual[periodKey]
  if (!block) return []
  if (loc === 'All') return mergeDays(block.VKB ?? [], block.Bea ?? [])
  return block[loc] ?? []
}

function plansFor(loc: VenueId, week: 'this' | 'next'): PlanDay[] {
  const block = dayPlans[week]
  if (loc === 'All') return mergePlans(block.VKB, block.Bea)
  return block[loc]
}

function avg4Rev(loc: VenueId, wd: string, team: 'total' | 'kitchen' | 'service'): number {
  if (loc === 'All') {
    const v = avg4.VKB?.[wd]
    const b = avg4.Bea?.[wd]
    const food = (v?.food ?? 0) + (b?.food ?? 0)
    const bev = (v?.bev ?? 0) + (b?.bev ?? 0)
    const rev = (v?.rev ?? 0) + (b?.rev ?? 0)
    return team === 'kitchen' ? food : team === 'service' ? bev : rev
  }
  const a = avg4[loc]?.[wd]
  if (!a) return 0
  return team === 'kitchen' ? a.food : team === 'service' ? a.bev : a.rev
}

function sumActual(days: DayRow[], team: 'total' | 'kitchen' | 'service') {
  let rev = 0
  for (const d of days) {
    rev += team === 'kitchen' ? n(d.food) : team === 'service' ? n(d.bev) : n(d.rev)
  }
  const buckets = sumBuckets(days.map((d) => dayBucketsActual(d)))
  return sumLaborFromBuckets(buckets, rev, team)
}

function sumPlan(days: PlanDay[], loc: VenueId, team: 'total' | 'kitchen' | 'service') {
  let rev = 0
  for (const d of days) {
    rev += avg4Rev(loc, s(d.wd), team)
  }
  const buckets = sumBuckets(days.map((d) => dayBucketsPlan(d)))
  return sumLaborFromBuckets(buckets, rev, team)
}

function bucketsActual(days: DayRow[]): LaborBucketRow[] {
  return sumBuckets(days.map((d) => dayBucketsActual(d)))
}

function bucketsPlan(days: PlanDay[]): LaborBucketRow[] {
  return sumBuckets(days.map((d) => dayBucketsPlan(d)))
}

function deltaVs(current: number, baseline: number | null): { label: string; tone: Tone; pctAbs: number } {
  if (baseline == null || baseline <= 0 || current <= 0) {
    return { label: '—', tone: undefined, pctAbs: 0 }
  }
  const pct = Math.round(((current - baseline) / baseline) * 1000) / 10
  const arrow = pct > 0 ? '↑' : pct < 0 ? '↓' : '→'
  const tone: Tone = pct >= 2 ? 'success' : pct <= -2 ? 'danger' : 'warning'
  return {
    label: `${arrow} ${pct > 0 ? '+' : ''}${staffBriefingNum(pct, 1)}%`,
    tone,
    pctAbs: Math.abs(pct),
  }
}

function yearAgoAmount(loc: VenueId, mode: 'day' | 'week'): number | null {
  const ya = yearAgo.w1?.[loc]
  const rev = ya?.rev ?? 0
  if (rev <= 0) return null
  return mode === 'day' ? rev / 7 : rev
}

/** Shape LY week total across weekdays using Avg4 weights (scaffold has week totals only). */
function yearAgoDailyByWeekdays(loc: VenueId, weekdays: string[]): number[] {
  const weekTotal = yearAgoAmount(loc, 'week')
  if (weekTotal == null || weekTotal <= 0 || !weekdays.length) return []
  const weights = weekdays.map((wd) => avg4Rev(loc, wd, 'total'))
  const sumW = weights.reduce((a, b) => a + b, 0)
  if (sumW <= 0) return weekdays.map(() => weekTotal / weekdays.length)
  return weights.map((w) => (w / sumW) * weekTotal)
}

function weekSparkSeries(primary: number[], avg: number[], ly: number[]): SparkSeries[] {
  const out: SparkSeries[] = []
  // Paint order handled in sparkline: non-foreground first, actual last
  if (ly.filter((v) => v > 0).length >= 2) {
    out.push({ values: ly, strokeClass: 'text-gray-400', dash: 'dotted' })
  }
  if (avg.filter((v) => v > 0).length >= 2) {
    out.push({ values: avg, strokeClass: 'text-slate-500', dash: 'long' })
  }
  if (primary.filter((v) => v > 0).length >= 2) {
    out.push({
      values: primary,
      strokeClass: 'text-amber-600',
      dash: 'solid',
      foreground: true,
    })
  }
  return out
}

function buildCard(
  periodId: PeriodId,
  label: string,
  kind: GlanceCard['kind'],
  badge: string | null,
  total: ReturnType<typeof sumActual>,
  kit: ReturnType<typeof sumActual>,
  svc: ReturnType<typeof sumActual>,
  teamBuckets: LaborBucketRow[],
  baselineRev: number | null,
  yearAgoRev: number | null,
  sparkSeries: SparkSeries[] = [],
  sparkLegend: string | null = null,
  weatherCharacter: string | null = null,
  occupancyPct: number | null = null,
): GlanceCard {
  const prodTone = scoreProd(total.prod)
  const kitTone = scoreProd(kit.prod)
  const svcTone = scoreProd(svc.prod)
  const laborTone = scoreLabor(total.laborPct)
  const revTone = scoreRev(total.rev, baselineRev)
  const avg4Delta = deltaVs(total.rev, baselineRev)
  const yearAgoDelta = deltaVs(total.rev, yearAgoRev)
  const avg4AmountLabel =
    baselineRev != null && baselineRev > 0 ? staffBriefingEur(baselineRev) : '—'
  const yearAgoAmountLabel =
    yearAgoRev != null && yearAgoRev > 0 ? staffBriefingEur(yearAgoRev) : '—'
  const r = rules.value
  const statusWord = (tone: Tone): string => {
    if (tone === 'success') return 'Win'
    if (tone === 'danger') return 'Fail'
    if (tone === 'warning') return 'Okay'
    return '—'
  }
  const metricRows: GlanceCard['scorecardRows'] = []
  if (revTone) {
    const vsAvg4 = avg4Delta.label !== '—' ? avg4Delta.label : 'n/a'
    const avg4Bit = avg4AmountLabel !== '—' ? `Avg4 ${avg4AmountLabel} · ` : ''
    metricRows.push({
      label: 'Revenue',
      status: statusWord(revTone),
      detail: `${staffBriefingEur(total.rev)} · ${avg4Bit}${vsAvg4}`,
    })
  }
  if (prodTone) {
    metricRows.push({
      label: 'Productivity',
      status: statusWord(prodTone),
      detail: `€${staffBriefingNum(total.prod)}/h · win ≥€${staffBriefingNum(r.prodWin)}/h`,
    })
  }
  if (laborTone) {
    metricRows.push({
      label: 'Labor Costs',
      status: statusWord(laborTone),
      detail: `${staffBriefingPct(total.laborPct)} · loss >${staffBriefingNum(r.laborLoss)}%`,
    })
  }
  const winCount = metricRows.filter((row) => row.status === 'Win').length
  const failCount = metricRows.filter((row) => row.status === 'Fail').length
  const n = metricRows.length
  // ≥2 of 3 Win → Overall Win (ops held even if revenue soft)
  const overall: string | null = !n
    ? null
    : winCount >= 2
      ? 'Win'
      : failCount > 0
        ? 'Fail'
        : metricRows.some((row) => row.status === 'Okay')
          ? 'Okay'
          : 'Win'

  const alertReason = overall && n > 0 ? `${overall} — ${winCount} of ${n} Win` : ''
  const scorecardRows: GlanceCard['scorecardRows'] = overall
    ? [
        { label: 'Overall', status: overall, detail: alertReason },
        ...metricRows,
      ]
    : []

  const alert = overall === 'Fail' || overall === 'Okay'
  const actionTip = badge
    ? null
    : buildActionTip(overall, metricRows, teamBuckets, total, kit, svc, weatherCharacter, occupancyPct)

  const otherCost = teamBuckets
    .filter((b) => b.kind === 'non-production')
    .reduce((s, b) => s + b.cost, 0)
  const laborShare = (cost: number): string => {
    if (cost <= 0) return '—'
    if (total.cost <= 0) return staffBriefingEur(cost)
    const pct = (cost / total.cost) * 100
    return `${staffBriefingEur(cost)} / ${staffBriefingPct(pct)}`
  }

  return {
    periodId,
    label,
    kind,
    badge,
    revLabel: total.rev > 0 ? staffBriefingEur(total.rev) : '—',
    revIncLabel: null,
    costLabel: total.cost > 0 ? staffBriefingEur(total.cost) : '—',
    costKitLabel: laborShare(kit.cost),
    costSvcLabel: laborShare(svc.cost),
    costOtherLabel: laborShare(otherCost),
    prodLabel: total.prod > 0 ? `€${staffBriefingNum(total.prod)}/h` : '—',
    kitLabel: kit.prod > 0 ? `€${staffBriefingNum(kit.prod)}/h` : '—',
    svcLabel: svc.prod > 0 ? `€${staffBriefingNum(svc.prod)}/h` : '—',
    laborLabel: total.rev > 0 ? staffBriefingPct(total.laborPct) : '—',
    avg4DeltaLabel: avg4Delta.label,
    yearAgoDeltaLabel: yearAgoDelta.label,
    avg4AmountLabel,
    yearAgoAmountLabel,
    avg4Tone: avg4Delta.tone,
    yearAgoTone: yearAgoDelta.tone,
    prodTone,
    kitTone,
    svcTone,
    laborTone,
    sparkSeries,
    sparkLegend,
    teamBuckets,
    updatedLabel: null,
    overall: badge ? null : overall,
    alert: Boolean(badge) ? false : alert,
    alertReason,
    scorecardRows: badge ? [] : scorecardRows,
    actionTip,
  }
}

/**
 * Prose continuation for Insights (not a separate tip).
 * Written to follow the trend paragraph as one coherent story.
 */
function buildActionTip (
  overall: string | null,
  rows: GlanceCard['scorecardRows'],
  teamBuckets: LaborBucketRow[],
  total: ReturnType<typeof sumActual>,
  kit: ReturnType<typeof sumActual>,
  svc: ReturnType<typeof sumActual>,
  weatherCharacter: string | null,
  occupancyPct: number | null,
): string | null {
  if (!overall || !rows.length) return null
  const resultsSoft = overall === 'Fail' || overall === 'Okay'
  const focus = rows.filter((r) => r.status === 'Fail')
  const pool = resultsSoft
    ? focus.length
      ? focus
      : rows.filter((r) => r.status === 'Okay')
    : []

  const prodBuckets = teamBuckets.filter((b) => b.kind === 'production')
  const totalProdCost = prodBuckets.reduce((s, b) => s + b.cost, 0)
  const kitCostShare = totalProdCost > 0 ? (kit.cost / totalProdCost) * 100 : 0
  const svcCostShare = totalProdCost > 0 ? (svc.cost / totalProdCost) * 100 : 0
  const kitBucket = prodBuckets.find((b) => b.id === 'kitchen')
  const svcBucket = prodBuckets.find((b) => b.id === 'service')

  const sentences: string[] = []
  for (const row of pool) {
    if (row.label === 'Labor Costs') {
      const laborFail = row.status === 'Fail'
      const target = laborFail ? rules.value.laborLoss : rules.value.laborWin
      const gapEur = total.rev > 0 ? total.rev * ((total.laborPct - target) / 100) : 0
      const teamBits: string[] = []
      if (kitBucket && kitBucket.cost > 0) {
        teamBits.push(`Kitchen ${staffBriefingPct(kitCostShare)}`)
      }
      if (svcBucket && svcBucket.cost > 0) {
        teamBits.push(`Service ${staffBriefingPct(svcCostShare)}`)
      }
      const split =
        teamBits.length === 2
          ? ` — ${teamBits[0]} / ${teamBits[1]} of labor €`
          : teamBits.length
            ? ` — ${teamBits[0]} of labor €`
            : ''
      if (laborFail) {
        sentences.push(
          `Labor is over the line at ${staffBriefingPct(total.laborPct)} (€${staffBriefingNum(Math.abs(gapEur))} above the ${staffBriefingNum(rules.value.laborLoss)}% loss limit)${split}, so cut flex/overtime in Eitje on soft hours before next week locks.`,
        )
      } else {
        sentences.push(
          `Labor is close at ${staffBriefingPct(total.laborPct)}${split}; watch flex so you don’t cross the ${staffBriefingNum(rules.value.laborLoss)}% loss line.`,
        )
      }
    } else if (row.label === 'Productivity') {
      const prodFail = row.status === 'Fail'
      let teamBit = ''
      if (kit.prod > 0 && svc.prod > 0) {
        const kitWeak = kit.prod < rules.value.prodOk
        const svcWeak = svc.prod < rules.value.prodOk
        if (kitWeak && svcWeak) {
          teamBit = ` Both teams are soft (Kitchen €${staffBriefingNum(kit.prod)}/h, Service €${staffBriefingNum(svc.prod)}/h).`
        } else if (kitWeak) {
          teamBit = ` Kitchen is the weak spot at €${staffBriefingNum(kit.prod)}/h while Service holds.`
        } else if (svcWeak) {
          teamBit = ` Service is the weak spot at €${staffBriefingNum(svc.prod)}/h while Kitchen holds.`
        }
      }
      if (prodFail) {
        sentences.push(
          `Productivity is under target at €${staffBriefingNum(total.prod)}/h (win ≥€${staffBriefingNum(rules.value.prodWin)}/h).${teamBit} Trim hours or lift sales on soft days before the next roster.`,
        )
      } else {
        sentences.push(
          `Productivity is only okay at €${staffBriefingNum(total.prod)}/h.${teamBit} Nudge hours down or cover a bit more sales to reach win.`,
        )
      }
    } else if (row.label === 'Revenue') {
      if (row.status === 'Fail') {
        sentences.push(
          'Revenue is short of Avg4 — protect Fri/Sat volume and check bookings on the soft weekdays.',
        )
      } else {
        sentences.push(
          'Revenue is close to Avg4 — keep weekend pace and don’t add idle hours.',
        )
      }
    }
  }

  // Weather/occupancy first so impact is never buried under KPI lines
  const demand = demandContextSentences(weatherCharacter, occupancyPct, resultsSoft)
  const ordered = [...demand, ...sentences]
  if (!ordered.length) return null
  if (resultsSoft) ordered.push('Re-check Forecast after any change.')
  return ordered.join(' ')
}


function buildLiveDayCard(
  periodId: 'today' | 'yesterday',
  label: string,
  glance: BriefingDayGlancePayload | null | undefined,
  venueId: VenueId,
): GlanceCard | null {
  const v = glance?.venues?.[venueId]
  if (!v || (!v.hasRevenue && !v.hasLabor && v.revenue <= 0)) return null

  const total = {
    rev: v.revenue,
    hours: 0,
    cost: v.laborCostTotal,
    prod: v.prodTotal ?? 0,
    laborPct: v.laborPct ?? 0,
  }
  const kit = {
    rev: v.food,
    hours: 0,
    cost: v.laborCostKitchen,
    prod: v.prodKitchen ?? 0,
    laborPct: 0,
  }
  const svc = {
    rev: v.beverage,
    hours: 0,
    cost: v.laborCostService,
    prod: v.prodService ?? 0,
    laborPct: 0,
  }
  const teamBuckets: LaborBucketRow[] = [
    { id: 'kitchen', label: 'Kitchen', cost: v.laborCostKitchen, hours: 0, kind: 'production' },
    { id: 'service', label: 'Service', cost: v.laborCostService, hours: 0, kind: 'production' },
    { id: 'afwas', label: 'Afwas', cost: 0, hours: 0, kind: 'production' },
    {
      id: 'management',
      label: 'Other (non-floor)',
      cost: v.laborCostOther,
      hours: 0,
      kind: 'non-production',
    },
    { id: 'algemeen', label: 'Algemeen', cost: 0, hours: 0, kind: 'non-production' },
    { id: 'ziek', label: 'Ziek', cost: 0, hours: 0, kind: 'non-production' },
    { id: 'verlof', label: 'Verlof', cost: 0, hours: 0, kind: 'non-production' },
  ]
  const tipCtx = tipContextForPeriod(periodId, venueId)
  const card = buildCard(
    periodId,
    label,
    periodId === 'today' ? 'live' : 'results',
    null,
    total,
    kit,
    svc,
    teamBuckets,
    v.avg4Revenue,
    v.yearAgoRevenue,
    [],
    null,
    tipCtx.weatherCharacter,
    tipCtx.occupancyPct,
  )
  card.updatedLabel =
    periodId === 'today' ? formatUpdatedLabel(glance?.lastUpdatedAt) : null
  card.revIncLabel = v.revenueIncVat > 0 ? staffBriefingEur(v.revenueIncVat) : null
  card.badge = null
  return card
}

const weatherResultsSoft = computed(() => {
  const cards = cardsFor('All')
  const yday = cards.find((c) => c.periodId === 'yesterday')
  const last = cards.find((c) => c.periodId === 'lastWeek')
  return (
    yday?.prodTone === 'danger' ||
    yday?.laborTone === 'danger' ||
    last?.prodTone === 'danger' ||
    last?.laborTone === 'danger'
  )
})

function cardsFor(loc: VenueId): GlanceCard[] {
  const lastWeekDays = daysFor(loc, 'w1')
  const lastDay = lastWeekDays.length ? [lastWeekDays[lastWeekDays.length - 1]!] : []
  const thisPlans = plansFor(loc, 'this')
  const nextPlans = plansFor(loc, 'next')

  const last = {
    t: sumActual(lastWeekDays, 'total'),
    k: sumActual(lastWeekDays, 'kitchen'),
    s: sumActual(lastWeekDays, 'service'),
  }
  const yday = {
    t: sumActual(lastDay, 'total'),
    k: sumActual(lastDay, 'kitchen'),
    s: sumActual(lastDay, 'service'),
  }
  const thisW = {
    t: sumPlan(thisPlans, loc, 'total'),
    k: sumPlan(thisPlans, loc, 'kitchen'),
    s: sumPlan(thisPlans, loc, 'service'),
  }
  const nextW = {
    t: sumPlan(nextPlans, loc, 'total'),
    k: sumPlan(nextPlans, loc, 'kitchen'),
    s: sumPlan(nextPlans, loc, 'service'),
  }

  const avg4Week = lastWeekDays.reduce((sum, d) => sum + avg4Rev(loc, s(d.wd), 'total'), 0)
  const avg4Day = lastDay[0] ? avg4Rev(loc, s(lastDay[0].wd), 'total') : null
  const avg4This = thisPlans.reduce((sum, d) => sum + avg4Rev(loc, s(d.wd), 'total'), 0)
  const avg4Next = nextPlans.reduce((sum, d) => sum + avg4Rev(loc, s(d.wd), 'total'), 0)
  const yaWeek = yearAgoAmount(loc, 'week')
  const yaDay = yearAgoAmount(loc, 'day')

  const empty = { rev: 0, hours: 0, cost: 0, prod: 0, laborPct: 0 }
  const lastWds = lastWeekDays.map((d) => s(d.wd))
  const thisWds = thisPlans.map((d) => s(d.wd))
  const nextWds = nextPlans.map((d) => s(d.wd))
  const sparkAvgLast = lastWeekDays.map((d) => avg4Rev(loc, s(d.wd), 'total'))
  const sparkAvgThis = thisPlans.map((d) => avg4Rev(loc, s(d.wd), 'total'))
  const sparkAvgNext = nextPlans.map((d) => avg4Rev(loc, s(d.wd), 'total'))
  const sparkLyLast = yearAgoDailyByWeekdays(loc, lastWds)
  const sparkLyThis = yearAgoDailyByWeekdays(loc, thisWds)
  const sparkLyNext = yearAgoDailyByWeekdays(loc, nextWds)
  const sparkLast = weekSparkSeries(
    lastWeekDays.map((d) => n(d.rev)),
    sparkAvgLast,
    sparkLyLast,
  )
  // This/Next: no sealed daily actual yet — primary = expected (Avg4), + LY
  const sparkThis = weekSparkSeries(sparkAvgThis, [], sparkLyThis)
  const sparkNext = weekSparkSeries(sparkAvgNext, [], sparkLyNext)
  const bucketsLast = bucketsActual(lastWeekDays)
  const bucketsYday = bucketsActual(lastDay)
  const bucketsThis = bucketsPlan(thisPlans)
  const bucketsNext = bucketsPlan(nextPlans)

  const liveToday = buildLiveDayCard('today', 'Today', todayGlance.value, loc)
  const liveYday = buildLiveDayCard('yesterday', 'Yesterday', yesterdayGlance.value, loc)
  const ctxToday = tipContextForPeriod('today', loc)
  const ctxYday = tipContextForPeriod('yesterday', loc)
  const ctxThis = tipContextForPeriod('thisWeek', loc)
  const ctxLast = tipContextForPeriod('lastWeek', loc)
  const ctxNext = tipContextForPeriod('nextWeek', loc)

  return [
    liveToday ??
      buildCard(
        'today',
        'Today',
        'live',
        null,
        empty,
        empty,
        empty,
        [],
        null,
        null,
        [],
        null,
        ctxToday.weatherCharacter,
        ctxToday.occupancyPct,
      ),
    liveYday ??
      buildCard(
        'yesterday',
        'Yesterday',
        'results',
        lastDay.length ? null : 'No data',
        yday.t,
        yday.k,
        yday.s,
        bucketsYday,
        avg4Day,
        yaDay,
        [],
        null,
        ctxYday.weatherCharacter,
        ctxYday.occupancyPct,
      ),
    buildCard(
      'thisWeek',
      'This week',
      'forecast',
      null,
      thisW.t,
      thisW.k,
      thisW.s,
      bucketsThis,
      avg4This,
      yaWeek,
      sparkThis,
      'Amber = expected · Dotted = LY',
      ctxThis.weatherCharacter,
      ctxThis.occupancyPct,
    ),
    buildCard(
      'lastWeek',
      'Last week',
      'results',
      null,
      last.t,
      last.k,
      last.s,
      bucketsLast,
      avg4Week,
      yaWeek,
      sparkLast,
      'Amber = actual · Long dash = Avg4 · Dotted = LY',
      ctxLast.weatherCharacter,
      ctxLast.occupancyPct,
    ),
    buildCard(
      'nextWeek',
      'Next week',
      'forecast',
      'Forecast',
      nextW.t,
      nextW.k,
      nextW.s,
      bucketsNext,
      avg4Next,
      yaWeek,
      sparkNext,
      'Amber = expected · Dotted = LY',
      ctxNext.weatherCharacter,
      ctxNext.occupancyPct,
    ),
  ]
}

function scrollToVenue(id: VenueId): void {
  activeVenue.value = id
  document.getElementById(`briefing-venue-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function scrollDrawerToTop (): void {
  const el = drawerScrollEl.value
  if (el) el.scrollTop = 0
}

async function openDrawer(venueId: VenueId, card: GlanceCard): Promise<void> {
  const venueLabel = venueSections.find((v) => v.id === venueId)?.label ?? venueId
  drawer.value = { venueId, venueLabel, card }
  await nextTick()
  scrollDrawerToTop()
  requestAnimationFrame(() => {
    scrollDrawerToTop()
    requestAnimationFrame(scrollDrawerToTop)
  })
}

const drawerTitle = computed(() =>
  drawer.value ? `${drawer.value.venueLabel} · ${drawer.value.card.label}` : '',
)

const periodMeta = snapshot.PERIODS as Array<{ key: string; label: string; range: string }>
const w1EndDate = (periodMeta.find((p) => p.key === 'w1')?.range ?? '').slice(-10)
const thisWeekEndDate = String(dayPlans.this.VKB[dayPlans.this.VKB.length - 1]?.date ?? w1EndDate)
const nextWeekEndDate = String(dayPlans.next.VKB[dayPlans.next.VKB.length - 1]?.date ?? thisWeekEndDate)

const drawerTrendEndDate = computed((): string | null => {
  if (!drawer.value) return null
  const id = drawer.value.card.periodId
  if (id === 'today') return todayGlance.value?.businessDate ?? null
  if (id === 'yesterday') return yesterdayGlance.value?.businessDate ?? null
  if (id === 'lastWeek') return w1EndDate || null
  if (id === 'thisWeek') return thisWeekEndDate || null
  if (id === 'nextWeek') return nextWeekEndDate || null
  return null
})

const drawerSummaryRows = computed(() => {
  if (!drawer.value) return [] as Array<{ label: string; value: string }>
  const c = drawer.value.card
  return [
    { label: 'Revenue (ex VAT)', value: c.revLabel },
    ...(c.revIncLabel ? [{ label: 'Revenue (incl. VAT)', value: c.revIncLabel }] : []),
    {
      label: 'vs Avg 4 weeks (ex VAT)',
      value:
        c.avg4AmountLabel !== '—'
          ? `${c.avg4AmountLabel} · ${c.avg4DeltaLabel}`
          : c.avg4DeltaLabel,
    },
    {
      label: 'vs Last year (ex VAT)',
      value:
        c.yearAgoAmountLabel !== '—'
          ? `${c.yearAgoAmountLabel} · ${c.yearAgoDeltaLabel}`
          : c.yearAgoDeltaLabel,
    },
    { label: 'Labor € Total (100% registered)', value: c.costLabel },
    { label: 'Labor % Total', value: c.laborLabel },
    { label: 'Kitchen (incl. ½ Afwas)', value: c.costKitLabel },
    { label: 'Service (incl. ½ Afwas)', value: c.costSvcLabel },
    { label: 'Other (mgmt / alg / ziek / verlof)', value: c.costOtherLabel },
    { label: 'Productivity total', value: c.prodLabel },
    { label: 'Kitchen €/h', value: c.kitLabel },
    { label: 'Service €/h', value: c.svcLabel },
  ]
})

const drawerTeamRows = computed(() => {
  if (!drawer.value) return [] as Array<{ label: string; value: string; hint: string }>
  const buckets = drawer.value.card.teamBuckets
  const totalCost = buckets.reduce((s, b) => s + b.cost, 0)
  return buckets
    .filter((b) => b.cost > 0 || b.hours > 0)
    .map((b) => {
      const pct = totalCost > 0 ? (b.cost / totalCost) * 100 : 0
      const hint =
        b.id === 'afwas'
          ? 'Production · 50/50 into Kitchen & Service'
          : b.kind === 'production'
            ? 'Production'
            : 'Non-production (in Total, not in €/h)'
      return {
        label: b.label,
        value: `${staffBriefingEur(b.cost)} · ${staffBriefingPct(pct)} · ${staffBriefingHrs(b.hours)}`,
        hint,
      }
    })
})

function goFull(periodId: PeriodId): void {
  drawer.value = null
  view.value = periodId === 'nextWeek' || periodId === 'thisWeek' ? 'forecast' : 'results'
  document.getElementById('briefing-scroll')?.scrollTo({ top: 0 })
}

function onScrollSpy(): void {
  let current: VenueId = 'All'
  for (const sec of venueSections) {
    const el = document.getElementById(`briefing-venue-${sec.id}`)
    if (!el) continue
    if (el.getBoundingClientRect().top <= 120) current = sec.id
  }
  activeVenue.value = current
}

watch(
  [
    weatherThisPayload,
    weatherLastPayload,
    weatherNextPayload,
    occToday,
    occYesterday,
    occThisWeek,
    occLastWeek,
  ],
  () => {
    if (!drawer.value) return
    const fresh = cardsFor(drawer.value.venueId).find(
      (c) => c.periodId === drawer.value!.card.periodId,
    )
    if (fresh) drawer.value = { ...drawer.value, card: fresh }
  },
)

onMounted(() => {
  document.getElementById('briefing-scroll')?.addEventListener('scroll', onScrollSpy, { passive: true })
  todayRefreshTimer = setInterval(() => {
    void refreshTodayGlance()
  }, 60 * 60 * 1000)
})
onBeforeUnmount(() => {
  document.getElementById('briefing-scroll')?.removeEventListener('scroll', onScrollSpy)
  if (todayRefreshTimer) clearInterval(todayRefreshTimer)
})
</script>

<style scoped>
.drawer-enter-active,
.drawer-leave-active {
  transition: all 300ms ease-out;
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  transform: translateY(100%);
}
.drawer-enter-to,
.drawer-leave-from {
  opacity: 1;
  transform: translateY(0);
}
</style>
