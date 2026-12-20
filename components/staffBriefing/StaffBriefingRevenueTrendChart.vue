<template>
  <div class="space-y-4">
    <div class="rounded-lg border-2 border-gray-900 bg-white p-4 shadow-none">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold uppercase tracking-wide text-gray-600">
          {{ title }}
        </h3>
        <p v-if="pending" class="text-sm text-gray-500">Loading…</p>
        <p v-else-if="!days.length" class="text-sm text-gray-500">No day cache for this week</p>
      </div>
      <svg
        v-if="days.length"
        class="w-full text-gray-300"
        :viewBox="`0 0 ${width} ${height}`"
        role="img"
        :aria-label="ariaLabel"
      >
        <line
          v-for="(gy, i) in gridYs"
          :key="`g-${i}`"
          :x1="padL"
          :x2="width - padR"
          :y1="gy"
          :y2="gy"
          stroke="currentColor"
          stroke-width="0.5"
          class="text-gray-100"
        />
        <!-- Avg26 same weekday (~6 months) -->
        <polyline
          v-if="avg26Points"
          fill="none"
          class="text-slate-400"
          stroke="currentColor"
          stroke-width="1.3"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-dasharray="7 3.5"
          :points="avg26Points"
        />
        <!-- LY same calendar day -->
        <polyline
          v-if="lyPoints"
          fill="none"
          class="text-violet-500"
          stroke="currentColor"
          stroke-width="1.2"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-dasharray="1.5 2.5"
          :points="lyPoints"
        />
        <!-- Avg4 same weekday -->
        <polyline
          v-if="avg4Points"
          fill="none"
          class="text-slate-500"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-dasharray="5 3"
          :points="avg4Points"
        />
        <!-- Actual (foreground) -->
        <polyline
          v-if="actualPoints"
          fill="none"
          class="text-amber-600"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          :points="actualPoints"
        />
        <text
          v-for="(lab, i) in lineLabels"
          :key="`ll-${i}`"
          :x="lab.x"
          :y="lab.y"
          text-anchor="start"
          dominant-baseline="middle"
          :class="lab.className"
          font-size="11"
          font-weight="600"
        >
          {{ lab.text }}
        </text>
        <text
          v-for="(tick, i) in yTicks"
          :key="`yt-${i}`"
          :x="padL - 4"
          :y="tick.y + 3"
          text-anchor="end"
          class="fill-gray-500"
          font-size="11"
        >
          {{ tick.label }}
        </text>
        <text
          v-for="(tick, i) in xTicks"
          :key="`xt-${i}`"
          :x="tick.x"
          :y="height - 6"
          text-anchor="middle"
          class="fill-gray-500"
          font-size="11"
        >
          {{ tick.label }}
        </text>
      </svg>
    </div>
    <div
      v-if="scorecardRows.length"
      class="grid grid-cols-2 gap-2 md:grid-cols-4"
    >
      <div
        v-for="row in scorecardRows"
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
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffBriefingRevenueTrendChart
 * @created: 2026-11-08T00:50:00.000Z
 * @last-modified: 2026-11-08T13:15:00.000Z
 * @description: Drawer — week revenue chart + 4 KPI tiles
 * @last-fix: [2026-11-08] Drop Insights; 4 KPI tiles (Overall/Rev/Prod/Labor)
 * @adr-ref: ADR-023, ADR-013
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 */
import type { BriefingRevenueTrendPayload } from '~/server/utils/dailyBriefing/buildRevenueTrend'
import { staffBriefingNum } from '~/utils/staffBriefing/format'

type ScorecardRow = { label: string; status: string; detail: string }

const props = withDefaults(
  defineProps<{
    venueId: 'All' | 'VKB' | 'Bea'
    endDate: string
    scorecardRows?: ScorecardRow[]
  }>(),
  {
    scorecardRows: () => [],
  },
)

function kpiTileClass (status: string): string {
  if (status === 'Win') return 'border-emerald-400 bg-emerald-50 text-emerald-950'
  if (status === 'Fail') return 'border-red-400 bg-red-50 text-red-950'
  if (status === 'Okay') return 'border-amber-400 bg-amber-50 text-amber-950'
  return 'border-gray-200 bg-gray-50 text-gray-900'
}

const width = 640
const height = 220
const padL = 44
const padR = 56
const padT = 12
const padB = 28

type LineLabel = { text: string; x: number; y: number; className: string }

const trendKey = computed(() => `briefing-rev-trend-${props.venueId}-${props.endDate}`)
const { data, pending } = await useFetch<BriefingRevenueTrendPayload>(
  '/api/daily-briefing/revenue-trend',
  {
    key: trendKey,
    query: computed(() => ({
      venue: props.venueId,
      endDate: props.endDate,
    })),
    watch: [() => props.venueId, () => props.endDate],
  },
)

const days = computed(() => data.value?.days ?? [])
const title = computed(() => {
  const pk = data.value?.periodKey
  const ws = data.value?.weekStart
  const we = data.value?.weekEnd
  if (pk && ws && we) return `${pk} · Mon–Sun ${ws.slice(5)} → ${we.slice(5)} (ex VAT)`
  return 'This week · daily revenue (ex VAT)'
})

const scale = computed(() => {
  const vals: number[] = []
  for (const d of days.value) {
    if (d.actual != null) vals.push(d.actual)
    if (d.avg4 != null) vals.push(d.avg4)
    if (d.avg26 != null) vals.push(d.avg26)
    if (d.yearAgo != null) vals.push(d.yearAgo)
  }
  const finite = vals.filter((v) => Number.isFinite(v) && v >= 0)
  const min = finite.length ? Math.min(...finite) * 0.9 : 0
  const max = finite.length ? Math.max(...finite) * 1.08 : 1
  const span = max - min || 1
  const plotH = height - padT - padB
  const plotW = width - padL - padR
  const n = Math.max(days.value.length, 1)
  return {
    min,
    span,
    plotH,
    n,
    xAt: (i: number) => padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW),
    yAt: (v: number) => padT + plotH - ((v - min) / span) * plotH,
  }
})

function poly (pick: (d: (typeof days.value)[0]) => number | null): string {
  const s = scale.value
  const pts: string[] = []
  days.value.forEach((d, i) => {
    const v = pick(d)
    if (v == null || !Number.isFinite(v)) return
    pts.push(`${s.xAt(i)},${s.yAt(v)}`)
  })
  return pts.length >= 2 ? pts.join(' ') : ''
}

const actualPoints = computed(() => poly((d) => d.actual))
const avg4Points = computed(() => poly((d) => d.avg4))
const avg26Points = computed(() => poly((d) => d.avg26))
const lyPoints = computed(() => poly((d) => d.yearAgo))

/** Last plotted point per series → label just right of the line (nudge if stacked). */
const lineLabels = computed((): LineLabel[] => {
  const s = scale.value
  const list = days.value
  if (!list.length) return []

  const series: Array<{
    text: string
    className: string
    pick: (d: (typeof list)[0]) => number | null
  }> = [
    { text: 'Avg26', className: 'fill-slate-500', pick: (d) => d.avg26 },
    { text: 'LY', className: 'fill-violet-600', pick: (d) => d.yearAgo },
    { text: 'Avg4', className: 'fill-slate-600', pick: (d) => d.avg4 },
    { text: 'Actual', className: 'fill-amber-700', pick: (d) => d.actual },
  ]

  const raw: LineLabel[] = []
  for (const ser of series) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const v = ser.pick(list[i]!)
      if (v == null || !Number.isFinite(v)) continue
      raw.push({
        text: ser.text,
        className: ser.className,
        x: s.xAt(i) + 4,
        y: s.yAt(v),
      })
      break
    }
  }

  raw.sort((a, b) => a.y - b.y)
  const minGap = 11
  for (let i = 1; i < raw.length; i += 1) {
    const prev = raw[i - 1]!
    const cur = raw[i]!
    if (cur.y - prev.y < minGap) cur.y = prev.y + minGap
  }
  const maxY = height - padB - 2
  const minY = padT + 6
  for (const lab of raw) {
    if (lab.y > maxY) lab.y = maxY
    if (lab.y < minY) lab.y = minY
  }
  return raw
})

const gridYs = computed(() => {
  const s = scale.value
  return [0, 0.25, 0.5, 0.75, 1].map((t) => padT + s.plotH * (1 - t))
})

const yTicks = computed(() => {
  const s = scale.value
  return [0, 0.5, 1].map((t) => {
    const v = s.min + s.span * t
    return { y: s.yAt(v), label: staffBriefingNum(v / 1000, 1) + 'k' }
  })
})

const xTicks = computed(() =>
  days.value.map((d, i) => ({
    x: scale.value.xAt(i),
    label: d.wd,
  })),
)

const ariaLabel = computed(
  () => `Daily revenue for ${data.value?.periodKey ?? 'week'}, ${props.venueId}`,
)
</script>
