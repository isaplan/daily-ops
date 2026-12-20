<template>
  <div class="flex w-full min-h-[300px]" :style="{ height: `${height}px` }">
    <svg
      v-if="showLeftAxis"
      ref="leftAxisRef"
      :width="margin.left"
      :height="height"
      class="shrink-0 bg-white font-sans"
      aria-hidden="true"
    />
    <div ref="scrollRef" class="min-w-0 flex-1 overflow-x-auto overflow-y-hidden">
      <svg ref="plotRef" :width="plotWidth" :height="height" class="font-sans" />
    </div>
    <svg
      v-if="hasRightAxis"
      ref="rightAxisRef"
      :width="rightAxisWidth"
      :height="height"
      class="shrink-0 bg-white font-sans"
      aria-hidden="true"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed, nextTick } from 'vue'
import * as d3 from 'd3'
import type { StaffChartGranularity } from '~/utils/dailyOpsStaffNav/modes'
import { formatStaffChartBucketLabel } from '~/utils/dailyOpsStaffChartLabels'

export type GroupedBarDataPoint = {
  date: string
  [key: string]: number | string
}

export type GroupedBarSeries = {
  key: string
  label: string
  color: string
}

export type GroupedBarReferenceLine =
  | {
      id: string
      label: string
      kind: 'flat'
      value: number
      fromDate?: string
      toDate?: string
      color?: string
      dashArray?: string
      strokeWidth?: number
      yAxis?: 'left' | 'right'
      strokeLinecap?: 'butt' | 'round' | 'square'
    }
  | {
      id: string
      label: string
      kind: 'series'
      points: Array<{ date: string; value: number }>
      color?: string
      dashArray?: string
      strokeWidth?: number
      yAxis?: 'left' | 'right'
      strokeLinecap?: 'butt' | 'round' | 'square'
      curve?: 'linear' | 'step'
    }

const props = withDefaults(
  defineProps<{
    data: GroupedBarDataPoint[]
    series: GroupedBarSeries[]
    referenceLines?: GroupedBarReferenceLine[]
    dateGranularity?: StaffChartGranularity
    width?: number
    height?: number
    margin?: { top: number; right: number; bottom: number; left: number }
    showBars?: boolean
    formatBarValue?: (value: number, seriesKey?: string) => string
    formatBucketLabel?: (bucketKey: string) => string
    /** Per-series max height — hides meaningful y-axis; use with alwaysShowBarLabels. */
    normalizeSeriesScale?: boolean
    /** Force value labels above bars (e.g. mixed € / count / €·h metrics). */
    alwaysShowBarLabels?: boolean
    hideYAxis?: boolean
  }>(),
  {
    width: 800,
    height: 400,
    referenceLines: () => [],
    dateGranularity: 'week',
    margin: () => ({ top: 28, right: 8, bottom: 52, left: 56 }),
    showBars: true,
    formatBarValue: undefined,
    normalizeSeriesScale: false,
    alwaysShowBarLabels: false,
    hideYAxis: false,
  },
)

const leftAxisRef = ref<SVGSVGElement | null>(null)
const plotRef = ref<SVGSVGElement | null>(null)
const rightAxisRef = ref<SVGSVGElement | null>(null)
const scrollRef = ref<HTMLDivElement | null>(null)

const rightAxisWidth = 56

const hasRightAxis = computed(() =>
  props.referenceLines.some((r) => r.yAxis === 'right'),
)

const showLeftAxis = computed(
  () =>
    !props.hideYAxis &&
    (props.showBars || props.referenceLines.some((r) => r.yAxis !== 'right')),
)

const plotWidth = computed(() => {
  const axisW =
    (showLeftAxis.value ? props.margin.left : 0) +
    (hasRightAxis.value ? rightAxisWidth : 0)
  const minPlot = Math.max(
    props.data.length * (props.series.length * 18 + 24),
    props.width - axisW,
  )
  return minPlot
})

function refValues(lines: GroupedBarReferenceLine[]): number[] {
  const vals: number[] = []
  for (const ref of lines) {
    if (ref.kind === 'flat') vals.push(ref.value)
    else vals.push(...ref.points.map((p) => p.value))
  }
  return vals
}

function eurTick(v: d3.NumberValue): string {
  const n = Number(v)
  if (!Number.isFinite(n)) return ''
  if (Math.abs(n) >= 1000) return `€${Math.round(n / 1000)}k`
  return `€${Math.round(n)}`
}

function defaultBarFormat(value: number, _seriesKey?: string): string {
  const a = Math.abs(value)
  const core = a >= 100 ? String(Math.round(a)) : a >= 10 ? a.toFixed(0) : a.toFixed(1)
  return value < 0 ? `−${core}` : core
}

function formatBar(value: number, seriesKey: string): string {
  return (props.formatBarValue ?? defaultBarFormat)(value, seriesKey)
}

function appendLabelBadge(
  parent: d3.Selection<SVGGElement, unknown, null, undefined>,
  x: number,
  y: number,
  text: string,
  anchor: 'start' | 'middle' | 'end',
) {
  const g = parent
    .append('g')
    .attr('class', 'ref-label-badge')
    .attr('transform', `translate(${x},${y})`)

  const textEl = g
    .append('text')
    .attr('text-anchor', anchor)
    .attr('dy', '-0.45em')
    .attr('class', 'text-[10px] font-semibold')
    .attr('fill', '#111827')
    .text(text)

  const node = textEl.node()
  if (!node) return

  const bbox = node.getBBox()
  const padX = 6
  const padY = 3
  g.insert('rect', 'text')
    .attr('x', bbox.x - padX)
    .attr('y', bbox.y - padY)
    .attr('width', bbox.width + padX * 2)
    .attr('height', bbox.height + padY * 2)
    .attr('rx', 5)
    .attr('fill', 'rgba(255,255,255,0.88)')
    .attr('stroke', 'rgba(17,24,39,0.12)')
}

function createChart() {
  if (!plotRef.value || !props.data.length || !props.series.length) return
  if (showLeftAxis.value && !leftAxisRef.value) return
  if (hasRightAxis.value && !rightAxisRef.value) return

  const innerHeight = props.height - props.margin.top - props.margin.bottom
  const plotInnerWidth = plotWidth.value

  const leftRefs = props.referenceLines.filter((r) => r.yAxis !== 'right')
  const rightRefs = props.referenceLines.filter((r) => r.yAxis === 'right')

  const x0 = d3
    .scaleBand()
    .domain(props.data.map((d) => d.date))
    .range([0, plotInnerWidth])
    .padding(0.2)

  const x1 = d3
    .scaleBand()
    .domain(props.series.map((s) => s.key))
    .range([0, x0.bandwidth()])
    .padding(0.08)

  /** Abs-max per series so normalized bars can go below 0 (Net / Net %). */
  const seriesAbsMax = new Map<string, number>()
  if (props.normalizeSeriesScale) {
    for (const s of props.series) {
      const absMax = d3.max(props.data, (d) => Math.abs(Number(d[s.key]) || 0)) ?? 0
      seriesAbsMax.set(s.key, absMax > 0 ? absMax : 1)
    }
  }

  const scaledBarValue = (seriesKey: string, raw: number): number => {
    if (!props.normalizeSeriesScale) return raw
    const max = seriesAbsMax.get(seriesKey) ?? 1
    return max > 0 ? raw / max : 0
  }

  const leftRefNums = refValues(leftRefs).filter((n) => Number.isFinite(n))
  const rightRefNums = refValues(rightRefs).filter((n) => Number.isFinite(n))

  const barScaled = props.showBars
    ? props.data.flatMap((d) =>
        props.series.map((s) => scaledBarValue(s.key, Number(d[s.key]) || 0)),
      )
    : []

  const leftPlotVals = props.normalizeSeriesScale
    ? barScaled
    : [...barScaled, ...leftRefNums]
  const dataMin = leftPlotVals.length ? Math.min(...leftPlotVals) : 0
  const dataMax = leftPlotVals.length ? Math.max(...leftPlotVals) : 0
  const yMinLeft = Math.min(0, dataMin)
  let yMaxLeft = Math.max(0, dataMax)
  if (props.normalizeSeriesScale) yMaxLeft = Math.max(yMaxLeft, 1)
  if (yMinLeft === 0 && yMaxLeft === 0) yMaxLeft = 1
  const yDomainLeft: [number, number] = [yMinLeft, yMaxLeft]

  const yScale = d3.scaleLinear().domain(yDomainLeft).nice().range([innerHeight, 0])

  const rightMin = Math.min(0, ...(rightRefNums.length ? rightRefNums : [0]))
  const rightMax = Math.max(0, ...(rightRefNums.length ? rightRefNums : [0]), 1)
  const yScaleRight =
    hasRightAxis.value
      ? d3
          .scaleLinear()
          .domain([rightMin < 0 ? rightMin : 0, rightMax > 0 ? rightMax : 1])
          .nice()
          .range([innerHeight, 0])
      : null

  const valueY = (ref: GroupedBarReferenceLine, value: number) =>
    ref.yAxis === 'right' && yScaleRight ? yScaleRight(value) : yScale(value)

  const bucketCenter = (date: string) => (x0(date) ?? 0) + x0.bandwidth() / 2
  const zeroY = yScale(0)
  const bipolar = yDomainLeft[0] < 0

  // —— Left Y-axis (fixed) ——
  if (showLeftAxis.value && leftAxisRef.value) {
    const leftSvg = d3.select(leftAxisRef.value)
    leftSvg.selectAll('*').remove()
    const leftG = leftSvg
      .append('g')
      .attr('transform', `translate(${props.margin.left - 6},${props.margin.top})`)
    leftG.append('g').call(d3.axisLeft(yScale).ticks(6)).attr('class', 'text-xs')
  }

  // —— Right Y-axis (fixed) ——
  if (hasRightAxis.value && rightAxisRef.value && yScaleRight) {
    const rightSvg = d3.select(rightAxisRef.value)
    rightSvg.selectAll('*').remove()
    const rightG = rightSvg.append('g').attr('transform', `translate(0,${props.margin.top})`)
    rightG.append('g').call(d3.axisRight(yScaleRight).ticks(5).tickFormat(eurTick)).attr('class', 'text-xs')
  }

  // —— Scrollable plot ——
  const plotSvg = d3.select(plotRef.value)
  plotSvg.selectAll('*').remove()
  const g = plotSvg.append('g').attr('transform', `translate(0,${props.margin.top})`)

  if (props.showBars) {
    for (const row of props.data) {
      const gx = g.append('g').attr('transform', `translate(${x0(row.date) ?? 0},0)`)

      for (const s of props.series) {
        const raw = Number(row[s.key]) || 0
        if (raw === 0) continue
        const scaled = scaledBarValue(s.key, raw)
        const yVal = yScale(scaled)
        const barTop = Math.min(zeroY, yVal)
        const barH = Math.abs(zeroY - yVal)
        if (barH < 1) continue

        gx.append('rect')
          .attr('x', x1(s.key) ?? 0)
          .attr('y', barTop)
          .attr('width', x1.bandwidth())
          .attr('height', Math.max(barH, 2))
          .attr('fill', s.color)
          .attr('rx', 2)
          .attr('class', 'transition-opacity hover:opacity-80')

        if (props.alwaysShowBarLabels || barH >= 14) {
          const labelY = raw > 0 ? barTop - 4 : barTop + barH + 10
          gx.append('text')
            .attr('x', (x1(s.key) ?? 0) + x1.bandwidth() / 2)
            .attr('y', labelY)
            .attr('text-anchor', 'middle')
            .attr('class', 'text-[9px] font-semibold fill-gray-900')
            .text(formatBar(raw, s.key))
        }
      }
    }
  }

  if (bipolar) {
    g.append('line')
      .attr('x1', 0)
      .attr('x2', plotInnerWidth)
      .attr('y1', zeroY)
      .attr('y2', zeroY)
      .attr('stroke', '#9ca3af')
      .attr('stroke-width', 1)
      .attr('opacity', 0.7)
  }

  const grid = g.append('g').attr('class', 'reference-grid').attr('pointer-events', 'none')
  for (const ref of props.referenceLines) {
    const stroke = ref.color ?? '#9ca3af'
    const dash = ref.dashArray
    const sw = ref.strokeWidth ?? 2
    const yFor = (value: number) => valueY(ref, value)

    const applyStrokeDash = (
      sel: d3.Selection<d3.BaseType, unknown, d3.BaseType, unknown>,
    ) => {
      if (dash) sel.attr('stroke-dasharray', dash)
      else sel.attr('stroke-dasharray', null)
    }

    if (ref.kind === 'flat' && Number.isFinite(ref.value) && ref.value !== 0) {
      const band = x0.bandwidth()
      const xStart =
        ref.fromDate && x0(ref.fromDate) != null ? (x0(ref.fromDate) ?? 0) : 0
      const xEnd =
        ref.toDate && x0(ref.toDate) != null
          ? (x0(ref.toDate) ?? 0) + band
          : plotInnerWidth

      applyStrokeDash(
        grid
          .append('line')
          .attr('x1', xStart)
          .attr('x2', xEnd)
          .attr('y1', yFor(ref.value))
          .attr('y2', yFor(ref.value))
          .attr('stroke', stroke)
          .attr('stroke-width', sw)
          .attr('opacity', 0.95),
      )
      appendLabelBadge(grid, xEnd - 4, yFor(ref.value), ref.label, 'end')
    }

    if (ref.kind === 'series' && ref.points.length > 1) {
      const useStep = ref.curve === 'step'
      const line = d3
        .line<{ date: string; value: number }>()
        .defined((p) => Number.isFinite(p.value) && (useStep || p.value !== 0) && x0(p.date) != null)
        .x((p) => bucketCenter(p.date))
        .y((p) => yFor(p.value))
        .curve(useStep ? d3.curveStepAfter : d3.curveLinear)

      applyStrokeDash(
        grid
          .append('path')
          .datum(ref.points)
          .attr('fill', 'none')
          .attr('stroke', stroke)
          .attr('stroke-width', sw)
          .attr('stroke-linecap', ref.strokeLinecap ?? 'butt')
          .attr('opacity', 0.95)
          .attr('d', line),
      )

      const last = [...ref.points].reverse().find((p) => Number.isFinite(p.value) && p.value !== 0)
      if (last) {
        appendLabelBadge(grid, bucketCenter(last.date), yFor(last.value), ref.label, 'middle')
      }
    }
  }

  g.append('g')
    .attr('transform', `translate(0,${innerHeight})`)
    .call(
      d3
        .axisBottom(x0)
        .tickFormat((d) =>
          props.formatBucketLabel
            ? props.formatBucketLabel(String(d))
            : formatStaffChartBucketLabel(String(d), props.dateGranularity),
        ),
    )
    .selectAll('text')
    .attr('class', 'text-[10px]')
    .attr('transform', 'rotate(-35)')
    .style('text-anchor', 'end')
    .attr('dx', '-0.4em')
    .attr('dy', '0.2em')

  const legend = g.append('g').attr('transform', `translate(0,${-10})`)
  props.series.forEach((s, i) => {
    const lx = i * 90
    legend
      .append('rect')
      .attr('x', lx)
      .attr('y', -10)
      .attr('width', 10)
      .attr('height', 10)
      .attr('fill', s.color)
      .attr('rx', 1)
    legend
      .append('text')
      .attr('x', lx + 14)
      .attr('y', -1)
      .attr('class', 'text-xs fill-gray-700')
      .text(s.label)
  })

  scrollToLatest()
}

function scrollToLatest() {
  nextTick(() => {
    requestAnimationFrame(() => {
      const el = scrollRef.value
      if (!el) return
      el.scrollLeft = Math.max(0, el.scrollWidth - el.clientWidth)
    })
  })
}

onMounted(() => nextTick(createChart))
watch(
  () => [
    props.data,
    props.series,
    props.referenceLines,
    props.width,
    props.height,
    props.dateGranularity,
    props.showBars,
    props.formatBarValue,
    props.formatBucketLabel,
    props.normalizeSeriesScale,
    props.alwaysShowBarLabels,
    props.hideYAxis,
    hasRightAxis.value,
    showLeftAxis.value,
  ],
  () => nextTick(createChart),
  { deep: true, flush: 'post' },
)
</script>
