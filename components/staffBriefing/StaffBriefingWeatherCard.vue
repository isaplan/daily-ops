<template>
  <div class="rounded-lg border-2 border-gray-900 bg-white p-4 shadow-none" :class="className">
    <div class="flex items-start justify-between gap-2">
      <p class="text-xs font-semibold uppercase tracking-wide text-gray-600">Weather</p>
      <span
        v-if="weatherWeek"
        class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold"
        :class="weatherWeekCharacterClass(weatherWeek.character)"
      >
        <UIcon :name="weatherWeek.icon" class="size-3.5" />
        {{ weatherWeek.label }}
      </span>
    </div>
    <div class="mt-2 flex flex-wrap gap-1.5">
      <button
        v-for="opt in weatherWeekOpts"
        :key="opt.id"
        type="button"
        class="rounded-md px-2.5 py-1 text-sm font-medium transition-colors"
        :class="
          weatherWeekKey === opt.id
            ? 'bg-gray-900 text-white'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
        "
        @click="weatherWeekKey = opt.id"
      >
        {{ opt.label }}
      </button>
    </div>
    <p class="mt-3 text-base font-semibold text-gray-900">{{ weatherHeadline }}</p>
    <p class="mt-1 text-sm leading-relaxed text-gray-700">{{ weatherStory }}</p>
    <div v-if="weatherDayRows.length" class="mt-3 overflow-hidden rounded-md border border-gray-100">
      <table class="w-full text-left text-sm tabular-nums">
        <thead class="bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
          <tr>
            <th class="px-2 py-1.5 font-medium">Day</th>
            <th class="px-2 py-1.5 font-medium text-right">Max</th>
            <th class="px-2 py-1.5 font-medium text-right">Rain</th>
            <th class="px-2 py-1.5 font-medium text-right">vs LY</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in weatherDayRows"
            :key="row.date"
            class="border-t border-gray-50 text-gray-800"
          >
            <td class="px-2 py-1">{{ row.day }}</td>
            <td class="px-2 py-1 text-right">{{ row.maxLabel }}</td>
            <td class="px-2 py-1 text-right">{{ row.rainLabel }}</td>
            <td class="px-2 py-1 text-right font-semibold" :class="toneText(row.vsLyTone)">
              {{ row.vsLyLabel }}
            </td>
          </tr>
        </tbody>
      </table>
      <p class="border-t border-gray-50 px-2 py-1.5 text-xs text-gray-500">
        vs LY = max °C vs same calendar day last year
        <span v-if="weatherWeekKey === 'next'"> · next week = forecast</span>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffBriefingWeatherCard
 * @created: 2026-11-07T19:10:00.000Z
 * @last-modified: 2026-11-08T02:15:00.000Z
 * @description: Briefing weather tile — This / Last / Next week + day table vs LY
 * @last-fix: [2026-11-08] DO-style border-2 border-gray-900 frame
 * @adr-ref: ADR-015, ADR-023
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 * ✓ components/staffBriefing/StaffBriefingSummary.vue
 * ✓ components/staffBriefing/StaffBriefingForecastSummary.vue
 */
import snapshot from '~/utils/staffBriefing/staffBriefingSnapshot.json'
import { staffBriefingNum } from '~/utils/staffBriefing/format'
import {
  classifyWeatherWeek,
  formatWeatherDayShort,
  weatherWeekCharacterClass,
} from '~/utils/dailyOpsWeatherDisplay'
import type { WeatherRangePayload } from '~/types/weather'

type WeatherWeekKey = 'this' | 'last' | 'next'
type Tone = 'danger' | 'warning' | 'success' | undefined
type PlanDay = Record<string, number | string>

const props = withDefaults(
  defineProps<{
    defaultWeek?: WeatherWeekKey
    /** Soft results (Fail labor/prod) for caption — landing can pass this */
    resultsSoft?: boolean
    className?: string
  }>(),
  { defaultWeek: 'this', resultsSoft: false, className: '' },
)

const periodMeta = snapshot.PERIODS as Array<{ key: string; label: string; range: string }>
const dayPlans = snapshot.DAY_PLANS as Record<'this' | 'next', Record<'VKB' | 'Bea', PlanDay[]>>
const w1Range = periodMeta.find((p) => p.key === 'w1')?.range ?? ''
const lastStart = w1Range.slice(0, 10)
const lastEnd = w1Range.slice(-10)
const thisDays = dayPlans.this.VKB
const nextDays = dayPlans.next.VKB
const thisStart = String(thisDays[0]?.date ?? '') || lastStart
const thisEnd = String(thisDays[thisDays.length - 1]?.date ?? '') || lastEnd
const nextStart = String(nextDays[0]?.date ?? '') || thisEnd
const nextEnd = String(nextDays[nextDays.length - 1]?.date ?? '') || thisEnd

const weatherWeekOpts: Array<{ id: WeatherWeekKey; label: string }> = [
  { id: 'this', label: 'This week' },
  { id: 'last', label: 'Last week' },
  { id: 'next', label: 'Next week' },
]
const weatherWeekKey = ref<WeatherWeekKey>(props.defaultWeek)

watch(
  () => props.defaultWeek,
  (v) => {
    weatherWeekKey.value = v
  },
)

function shiftYmdYears(ymd: string, deltaYears: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  if (!y || !m || !d) return ymd
  const dt = new Date(Date.UTC(y + deltaYears, m - 1, d))
  const yy = dt.getUTCFullYear()
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(dt.getUTCDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function toneText(tone: Tone): string {
  if (tone === 'danger') return 'text-red-700'
  if (tone === 'success') return 'text-emerald-700'
  if (tone === 'warning') return 'text-amber-700'
  return 'text-gray-700'
}

const weatherRange = computed(() => {
  if (weatherWeekKey.value === 'last') return { start: lastStart, end: lastEnd }
  if (weatherWeekKey.value === 'next') return { start: nextStart, end: nextEnd }
  return { start: thisStart, end: thisEnd }
})
const weatherLyRange = computed(() => ({
  start: shiftYmdYears(weatherRange.value.start, -1),
  end: shiftYmdYears(weatherRange.value.end, -1),
}))

const fetchId = useId()
const { data: weatherPayload } = await useFetch<{ ok: boolean; weather: WeatherRangePayload }>(
  '/api/daily-briefing/weather',
  {
    key: `daily-briefing-weather-${fetchId}`,
    query: weatherRange,
    watch: [weatherWeekKey],
  },
)
const { data: weatherLyPayload } = await useFetch<{ ok: boolean; weather: WeatherRangePayload }>(
  '/api/daily-briefing/weather',
  {
    key: `daily-briefing-weather-ly-${fetchId}`,
    query: weatherLyRange,
    watch: [weatherWeekKey],
  },
)

const weather = computed(() => weatherPayload.value?.weather ?? null)
const weatherLy = computed(() => weatherLyPayload.value?.weather ?? null)
const weatherWeek = computed(() => (weather.value ? classifyWeatherWeek(weather.value) : null))

const weatherHeadline = computed(() => {
  const s = weather.value?.summary
  if (!s) return 'Weather unavailable'
  const min = s.avgTempMinC != null ? `${staffBriefingNum(s.avgTempMinC, 1)}°` : '—'
  const max = s.avgTempMaxC != null ? `${staffBriefingNum(s.avgTempMaxC, 1)}°` : '—'
  const rain = s.totalPrecipMm != null ? `${staffBriefingNum(s.totalPrecipMm, 1)} mm` : '—'
  return `${min}–${max} · ${rain} rain`
})

const weatherStory = computed(() => {
  const character = weatherWeek.value?.character
  const soft = props.resultsSoft
  if (weatherWeekKey.value === 'next') {
    if (character === 'rainy' || character === 'stormy') {
      return 'Forecast week · tough weather expected — keep flex tight vs demand.'
    }
    if (character === 'sunny') {
      return 'Forecast week · good weather expected — protect productivity plan.'
    }
    return 'Forecast week · match Eitje roster to expected demand.'
  }
  if (character === 'rainy' || character === 'stormy') {
    if (soft) return 'Tough weather · results still soft — improve Eitje roster (cut flex / match demand).'
    return 'Tough weather · results held — keep the plan tight for next week.'
  }
  if (character === 'sunny') {
    if (soft) return 'Good weather · results under target — improve Eitje roster; demand was there.'
    return 'Good weather · results on track — protect the plan for next week.'
  }
  if (soft) return 'Mixed weather · improvements needed on roster / productivity.'
  if (weatherWeekKey.value === 'this') {
    return 'Mixed weather · watch Today / Yesterday and next-week Forecast.'
  }
  return 'Mixed weather · watch Yesterday alerts and next-week Forecast.'
})

type WeatherDayRow = {
  date: string
  day: string
  maxLabel: string
  rainLabel: string
  vsLyLabel: string
  vsLyTone: Tone
}

const weatherDayRows = computed((): WeatherDayRow[] => {
  const lyByDate = new Map((weatherLy.value?.daily ?? []).map((d) => [d.date, d]))
  return (weather.value?.daily ?? []).map((d) => {
    const ly = lyByDate.get(shiftYmdYears(d.date, -1))
    const max = d.tempMaxC
    const lyMax = ly?.tempMaxC ?? null
    let vsLyLabel = '—'
    let vsLyTone: Tone
    if (max != null && lyMax != null) {
      const delta = Math.round((max - lyMax) * 10) / 10
      const arrow = delta > 0 ? '↑' : delta < 0 ? '↓' : '→'
      vsLyLabel = `${arrow} ${delta > 0 ? '+' : ''}${staffBriefingNum(delta, 1)}°`
      vsLyTone = delta >= 1 ? 'success' : delta <= -1 ? 'danger' : 'warning'
    }
    return {
      date: d.date,
      day: formatWeatherDayShort(d.date),
      maxLabel: max != null ? `${staffBriefingNum(max, 1)}°` : '—',
      rainLabel: d.precipMm != null ? `${staffBriefingNum(d.precipMm, 1)}` : '—',
      vsLyLabel,
      vsLyTone,
    }
  })
})
</script>
