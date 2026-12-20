<template>
  <svg
    class="block w-full"
    :viewBox="`0 0 ${width} ${height}`"
    :width="width"
    :height="height"
    aria-hidden="true"
  >
    <polyline
      v-for="(line, idx) in polylines"
      :key="idx"
      fill="none"
      :class="line.strokeClass"
      stroke="currentColor"
      :stroke-width="line.width"
      stroke-linecap="round"
      stroke-linejoin="round"
      :stroke-dasharray="line.dash"
      :points="line.points"
    />
  </svg>
</template>

<script setup lang="ts">
/**
 * @registry-id: StaffBriefingSparkline
 * @created: 2026-11-07T15:30:00.000Z
 * @last-modified: 2026-11-07T19:40:00.000Z
 * @description: Tiny SVG sparkline — multi-series; actual foreground amber
 * @last-fix: [2026-11-07] Amber actual on top; long-dash Avg4; dotted LY
 * @exports-to:
 * ✓ components/staffBriefing/StaffBriefingLanding.vue
 */

export type SparkDash = 'solid' | 'long' | 'dotted'

export type SparkSeries = {
  values: number[]
  strokeClass?: string
  dash?: SparkDash
  /** Drawn last (on top). */
  foreground?: boolean
}

const props = withDefaults(
  defineProps<{
    values?: number[]
    series?: SparkSeries[]
    width?: number
    height?: number
  }>(),
  { width: 72, height: 24 },
)

function dashArray(dash: SparkDash | undefined): string | undefined {
  if (dash === 'long') return '7 3.5'
  if (dash === 'dotted') return '1.2 2.4'
  return undefined
}

function toPoints(vals: number[], min: number, span: number, width: number, height: number): string {
  if (vals.length < 2) return ''
  const n = vals.length
  return vals
    .map((v, i) => {
      const x = (i / (n - 1)) * width
      const y = height - ((v - min) / span) * (height - 2) - 1
      return `${x},${y}`
    })
    .join(' ')
}

const polylines = computed(() => {
  const packs: SparkSeries[] =
    props.series && props.series.length
      ? props.series
      : props.values?.length
        ? [{ values: props.values, strokeClass: 'text-amber-600', foreground: true }]
        : []
  const cleaned = packs
    .map((p) => ({
      ...p,
      values: p.values.filter((v) => Number.isFinite(v)),
    }))
    .filter((p) => p.values.length >= 2)
  if (!cleaned.length) {
    return [] as Array<{ points: string; strokeClass: string; dash: string | undefined; width: number }>
  }

  const all = cleaned.flatMap((p) => p.values)
  const min = Math.min(...all)
  const max = Math.max(...all)
  const span = max - min || 1

  // Background first, foreground last so actual paints on top
  const ordered = [
    ...cleaned.filter((p) => !p.foreground),
    ...cleaned.filter((p) => p.foreground),
  ]

  return ordered.map((p) => ({
    points: toPoints(p.values, min, span, props.width, props.height),
    strokeClass: p.strokeClass ?? 'text-gray-400',
    dash: dashArray(p.dash),
    width: p.foreground ? 1.8 : 1.15,
  }))
})
</script>
