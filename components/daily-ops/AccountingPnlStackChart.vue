<template>
  <div class="overflow-hidden rounded-lg border-2 border-gray-900 bg-white">
    <div class="border-b border-gray-100 px-4 py-3">
      <p class="text-xs font-semibold uppercase tracking-wide text-gray-500">{{ periodLabel }}</p>
      <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-600">
        <span
          v-for="item in legendItems"
          :key="item.key"
          class="inline-flex items-center gap-1.5"
        >
          <span
            class="inline-block h-2.5 w-2.5 rounded-sm"
            :style="{ backgroundColor: item.color }"
          />
          {{ item.label }}
        </span>
      </div>
    </div>
    <div
      ref="containerRef"
      class="scrollbar-hide min-w-0 overflow-x-auto overscroll-contain p-4"
    >
      <svg
        ref="svgRef"
        :width="svgWidth"
        :height="svgHeight"
        class="font-sans"
        role="img"
        :aria-label="ariaLabel"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @registry-id: AccountingPnlStackChart
 * @last-modified: 2026-09-17T01:30:00.000Z
 * @description: Grouped revenue bars by venue (year or month)
 * @last-fix: [2026-09-17] Grouped VKB/BEA/LAT bars + location chart colors
 */
import * as d3 from 'd3'
import type {
  AccountingPnlMonthGridDto,
  AccountingPnlYearGridDto,
} from '~/types/accounting-pnl-benchmark'
import type { AccountingPnlVenueId } from '~/utils/accountingPnlData'
import {
  ACCOUNTING_PNL_LOCATION_ID_TO_VENUE,
  ACCOUNTING_PNL_VENUES,
} from '~/utils/accountingPnlData'
import { formatAccountingPnlCompact } from '~/utils/accountingPnlFormat'

type PnlChartLayout = 'year' | 'month'
type PnlValueMode = 'amount' | 'percent'

type LegendItem = {
  key: AccountingPnlVenueId
  label: string
  color: string
}

type BarDatum = {
  groupKey: string
  groupLabel: string
  venueId: AccountingPnlVenueId
  venueLabel: string
  value: number
  color: string
}

const VENUE_TO_LOCATION_ID: Record<AccountingPnlVenueId, string> = Object.fromEntries(
  Object.entries(ACCOUNTING_PNL_LOCATION_ID_TO_VENUE).map(([locationId, venueId]) => [venueId, locationId]),
) as Record<AccountingPnlVenueId, string>

const FALLBACK_VENUE_COLORS: Record<AccountingPnlVenueId, string> = {
  vkb: '#2563eb',
  bea: '#059669',
  lat: '#d97706',
}

const props = withDefaults(
  defineProps<{
    layout: PnlChartLayout
    periodLabel: string
    yearGrid?: AccountingPnlYearGridDto | null
    monthGrid?: AccountingPnlMonthGridDto | null
    activeVenueIds?: AccountingPnlVenueId[]
    valueMode?: PnlValueMode
    width?: number
    height?: number
  }>(),
  {
    yearGrid: null,
    monthGrid: null,
    activeVenueIds: () => ['vkb', 'bea', 'lat'],
    valueMode: 'amount',
    width: 1536,
    height: 360,
  },
)

const { chartColorFor, colorByLocationId } = useDailyOpsLocationChartColors()

const containerRef = ref<HTMLElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const containerWidth = ref(720)

const svgHeight = computed(() => props.height)
const margin = { top: 12, right: 16, bottom: 40, left: 56 }

const activeVenueSet = computed(() => new Set(props.activeVenueIds))

function colorForVenue (venueId: AccountingPnlVenueId): string {
  const locationId = VENUE_TO_LOCATION_ID[venueId]
  if (locationId && colorByLocationId.value.has(locationId)) {
    return chartColorFor(locationId)
  }
  return FALLBACK_VENUE_COLORS[venueId]
}

const legendItems = computed((): LegendItem[] =>
  ACCOUNTING_PNL_VENUES
    .filter((v) => activeVenueSet.value.has(v.id))
    .map((v) => ({
      key: v.id,
      label: v.shortLabel,
      color: colorForVenue(v.id),
    })),
)

const ariaLabel = computed(() =>
  props.layout === 'year'
    ? 'Revenue by year and venue'
    : 'Revenue by month and venue',
)

function scaledRevenue (revenue: number, groupTotal: number): number {
  if (props.valueMode !== 'percent') return revenue
  if (groupTotal <= 0) return 0
  return (revenue / groupTotal) * 100
}

const barData = computed((): BarDatum[] => {
  if (props.layout === 'year' && props.yearGrid) {
    return props.yearGrid.columns.flatMap((column) => {
      const activeVenues = column.venues.filter((v) => activeVenueSet.value.has(v.key))
      const groupTotal = activeVenues.reduce((sum, v) => sum + v.row.revenue, 0)
      return activeVenues.map((venue) => ({
        groupKey: String(column.year),
        groupLabel: String(column.year),
        venueId: venue.key,
        venueLabel: venue.shortLabel,
        value: scaledRevenue(venue.row.revenue, groupTotal),
        color: colorForVenue(venue.key),
      }))
    })
  }

  if (props.layout === 'month' && props.monthGrid) {
    return props.monthGrid.columns.flatMap((column) => {
      const activeVenues = column.venues.filter((v) => activeVenueSet.value.has(v.key))
      const groupTotal = activeVenues.reduce((sum, v) => sum + v.row.revenue, 0)
      return activeVenues.map((venue) => ({
        groupKey: String(column.month),
        groupLabel: column.label.slice(0, 3),
        venueId: venue.key,
        venueLabel: venue.shortLabel,
        value: scaledRevenue(venue.row.revenue, groupTotal),
        color: colorForVenue(venue.key),
      }))
    })
  }

  return []
})

const svgWidth = computed(() => {
  const groupCount = new Set(barData.value.map((d) => d.groupKey)).size
  const barsPerGroup = Math.max(props.activeVenueIds.filter((id) => activeVenueSet.value.has(id)).length, 1)
  const groupWidth = barsPerGroup * 28 + 36
  return Math.max(containerWidth.value, groupCount * groupWidth + margin.left + margin.right)
})

function formatAxisValue (value: number): string {
  const sign = value < 0 ? '−' : ''
  const abs = Math.abs(value)
  if (props.valueMode === 'percent') return `${sign}${Math.round(abs)}%`
  if (abs >= 1_000_000) return `${sign}€${(abs / 1_000_000).toFixed(1)}M`
  if (abs >= 1_000) return `${sign}€${Math.round(abs / 1_000)}k`
  return `${sign}€${Math.round(abs)}`
}

function formatTooltipValue (value: number): string {
  if (props.valueMode === 'percent') {
    const sign = value < 0 ? '−' : ''
    return `${sign}${Math.round(Math.abs(value) * 10) / 10}%`
  }
  return formatAccountingPnlCompact(value)
}

function createChart () {
  if (!svgRef.value) return

  const svg = d3.select(svgRef.value)
  svg.selectAll('*').remove()

  const data = barData.value
  if (!data.length) return

  const innerWidth = svgWidth.value - margin.left - margin.right
  const innerHeight = svgHeight.value - margin.top - margin.bottom

  const groups = [...new Set(data.map((d) => d.groupKey))]
  const barKeys = props.activeVenueIds.filter((id) => activeVenueSet.value.has(id))

  const x0 = d3.scaleBand()
    .domain(groups)
    .range([0, innerWidth])
    .paddingInner(0.35)
    .paddingOuter(0.08)

  const x1 = d3.scaleBand()
    .domain(barKeys)
    .range([0, x0.bandwidth()])
    .padding(0.12)

  const yMax = d3.max(data, (d) => d.value) ?? 0
  const yMin = d3.min(data, (d) => d.value) ?? 0
  const domainMin = Math.min(0, yMin * 1.08)
  const domainMax = Math.max(0, yMax * 1.05)

  const yScale = d3.scaleLinear()
    .domain([domainMin, domainMax])
    .nice()
    .range([innerHeight, 0])

  const zeroY = yScale(0)

  const g = svg.append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`)

  if (domainMin < 0) {
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', zeroY)
      .attr('y2', zeroY)
      .attr('stroke', '#111827')
      .attr('stroke-width', 1)
  }

  g.selectAll('rect.bar')
    .data(data)
    .enter()
    .append('rect')
    .attr('class', 'bar transition-opacity hover:opacity-80')
    .attr('fill', (d) => d.color)
    .attr('x', (d) => (x0(d.groupKey) ?? 0) + (x1(d.venueId) ?? 0))
    .attr('width', x1.bandwidth())
    .attr('y', (d) => (d.value >= 0 ? yScale(d.value) : zeroY))
    .attr('height', (d) => Math.abs(yScale(d.value) - zeroY))
    .append('title')
    .text((d) => `${d.groupLabel} · ${d.venueLabel}: ${formatTooltipValue(d.value)}`)

  g.append('g')
    .attr('transform', `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x0).tickFormat((_, i) => {
      const groupKey = groups[i]
      return data.find((d) => d.groupKey === groupKey)?.groupLabel ?? String(groupKey)
    }))
    .call((axis) => axis.selectAll('text')
      .attr('class', 'fill-gray-600 text-[11px] font-medium'))

  g.append('g')
    .call(d3.axisLeft(yScale).ticks(6).tickFormat((d) => formatAxisValue(Number(d))))
    .call((axis) => axis.selectAll('text').attr('class', 'fill-gray-500 text-[10px]'))
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  if (containerRef.value) {
    containerWidth.value = containerRef.value.clientWidth
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) containerWidth.value = entry.contentRect.width
    })
    resizeObserver.observe(containerRef.value)
  }
  createChart()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
})

watch([barData, legendItems, () => props.valueMode, svgWidth, svgHeight], () => {
  nextTick(() => createChart())
}, { deep: true })
</script>
